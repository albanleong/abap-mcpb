"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseHandler = void 0;
const abap_adt_api_1 = require("abap-adt-api");
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const logger_1 = require("../lib/logger");
const errors_1 = require("../lib/errors");
const urlBuilder_1 = require("../lib/urlBuilder");
class BaseHandler {
    constructor(adtclient) {
        this.logger = (0, logger_1.createLogger)(this.constructor.name);
        this.adtclient = adtclient;
    }
    /** Inject the server's elicitInput function after construction. */
    setElicit(fn) {
        this._elicit = fn;
    }
    /**
     * Request confirmation from the user via MCP elicitation.
     * Falls back to proceeding without confirmation if elicitation is not available.
     */
    confirmWithUser(message, details) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b;
            if (!this._elicit)
                return true;
            try {
                const properties = {
                    confirm: { type: 'boolean', title: 'Confirm', description: message, default: false }
                };
                if (details) {
                    for (const [key, value] of Object.entries(details)) {
                        properties[key] = { type: 'string', title: key, description: value, default: value };
                    }
                }
                const result = yield this._elicit({
                    message,
                    requestedSchema: { type: 'object', properties, required: ['confirm'] }
                });
                if (result.action !== 'accept')
                    return false;
                return ((_a = result.content) === null || _a === void 0 ? void 0 : _a.confirm) === true;
            }
            catch (e) {
                console.error(`[ELICIT] confirmWithUser failed: ${e.message}`, e.code || '', ((_b = e.stack) === null || _b === void 0 ? void 0 : _b.split('\n')[1]) || '');
                return true;
            }
        });
    }
    /**
     * Request structured input from the user via MCP elicitation.
     * Returns the user's input or null if they declined/cancelled/elicitation unavailable.
     * Use for: missing parameters, disambiguation, choices.
     */
    elicitForm(message, properties, required) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this._elicit) {
                console.error('[ELICIT] no elicit function injected');
                return null;
            }
            try {
                const params = {
                    message,
                    requestedSchema: Object.assign({ type: 'object', properties }, (required ? { required } : {}))
                };
                console.error(`[ELICIT] sending: ${message}`);
                const result = yield this._elicit(params);
                console.error(`[ELICIT] response: action=${result.action}, content=${JSON.stringify(result.content)}`);
                if (result.action === 'accept' && result.content) {
                    return result.content;
                }
                return null;
            }
            catch (e) {
                console.error(`[ELICIT] elicitForm THREW: ${e.message}`, e.code || '');
                return null;
            }
        });
    }
    /**
     * Ask the user to pick from a list of options.
     * Returns the selected value or null if declined/cancelled/unavailable.
     */
    elicitChoice(message, fieldName, options, defaultValue) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            const result = yield this.elicitForm(message, {
                [fieldName]: Object.assign({ type: 'string', title: fieldName, enum: options }, (defaultValue ? { default: defaultValue } : {}))
            }, [fieldName]);
            return (_a = result === null || result === void 0 ? void 0 : result[fieldName]) !== null && _a !== void 0 ? _a : null;
        });
    }
    /**
     * Execute an ADT operation with automatic re-login on session timeout.
     * Every handler should wrap client calls in this — it makes session errors invisible to users.
     */
    withSession(fn) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                return yield fn();
            }
            catch (error) {
                const info = (0, errors_1.parseAdtError)(error);
                if (info.isSessionTimeout) {
                    this.logger.info('Session expired — re-logging in automatically');
                    try {
                        this.adtclient.stateful = abap_adt_api_1.session_types.stateful;
                        yield this.adtclient.login();
                        return yield fn();
                    }
                    catch (loginError) {
                        throw new types_js_1.McpError(types_js_1.ErrorCode.InternalError, `Session expired and re-login failed: ${loginError.message || 'Unknown error'}`);
                    }
                }
                throw error;
            }
        });
    }
    success(data) {
        return {
            content: [{
                    type: 'text',
                    text: JSON.stringify(Object.assign({ status: 'success' }, data), null, 2)
                }]
        };
    }
    fail(message) {
        throw new types_js_1.McpError(types_js_1.ErrorCode.InternalError, message);
    }
    /**
     * Resolve the ADT object and source URLs for nested types (FUGR/I, FUGR/FF).
     * FUGR/I: searchObject with typed query returns the include's nested URL directly.
     * FUGR/FF: see resolveFunctionModuleUrl — requires special handling.
     */
    resolveNestedUrl(name, type, fugr) {
        return __awaiter(this, void 0, void 0, function* () {
            if (type.toUpperCase() === 'FUGR/FF') {
                return this.resolveFunctionModuleUrl(name, fugr);
            }
            const results = yield this.withSession(() => this.adtclient.searchObject(name.toUpperCase(), type.toUpperCase(), 5));
            if (!results || results.length === 0) {
                throw new Error(`Could not find ${type} object named ${name}. Verify the name and that it exists on this system.`);
            }
            const match = results.find((r) => (r.name || r['adtcore:name'] || '').toUpperCase() === name.toUpperCase()) || results[0];
            const objectUrl = match.url || match['adtcore:uri'] || match.uri;
            if (!objectUrl) {
                throw new Error(`Search found ${name} but returned no URL. Result: ${JSON.stringify(match)}`);
            }
            return { objectUrl, sourceUrl: `${objectUrl}/source/main` };
        });
    }
    /**
     * Resolve the ADT URL for a function module.
     * ADT endpoint: /functions/groups/{fugr}/fmodules/{fm}/source/main
     *
     * If fugr is provided, construct directly.
     * Otherwise, do a broad search (no type filter) and look for a result whose URL
     * contains /functions/groups/ so we can extract the parent FUGR.
     */
    resolveFunctionModuleUrl(fmName, fugr) {
        return __awaiter(this, void 0, void 0, function* () {
            if (fugr) {
                const objectUrl = (0, urlBuilder_1.buildFunctionModuleUrl)(fugr, fmName);
                return { objectUrl, sourceUrl: `${objectUrl}/source/main` };
            }
            const results = yield this.withSession(() => this.adtclient.searchObject(fmName.toUpperCase(), '', 10));
            if (results && results.length > 0) {
                for (const r of results) {
                    const url = r.url || r['adtcore:uri'] || r.uri || '';
                    if ((r.name || r['adtcore:name'] || '').toUpperCase() === fmName.toUpperCase() && url.includes('/fmodules/')) {
                        return { objectUrl: url, sourceUrl: `${url}/source/main` };
                    }
                }
                for (const r of results) {
                    const url = r.url || r['adtcore:uri'] || r.uri || '';
                    const fugrMatch = url.match(/\/functions\/groups\/([^/]+)/);
                    if (fugrMatch) {
                        const objectUrl = `/sap/bc/adt/functions/groups/${fugrMatch[1]}/fmodules/${(0, urlBuilder_1.encodeAbapName)(fmName)}`;
                        return { objectUrl, sourceUrl: `${objectUrl}/source/main` };
                    }
                }
            }
            throw new Error(`FUGR/FF: could not auto-discover parent function group for "${fmName}". ` +
                `Provide the fugr parameter explicitly (e.g. fugr="/DSN/010BWE" for FM /DSN/010BWE_SC).`);
        });
    }
    /**
     * Validate required parameters from the tool schema, then dispatch to the handler.
     * This prevents "Cannot read properties of undefined" crashes by checking required
     * fields BEFORE any handler logic runs — one guard for all 25 tools.
     */
    validateAndHandle(toolName, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const tool = this.getTools().find(t => t.name === toolName);
            if (!tool) {
                throw new types_js_1.McpError(types_js_1.ErrorCode.MethodNotFound, `Unknown tool: ${toolName}`);
            }
            const required = tool.inputSchema.required || [];
            const missing = required.filter((f) => {
                const val = args === null || args === void 0 ? void 0 : args[f];
                return val === undefined || val === null || val === '';
            });
            if (missing.length > 0) {
                this.fail(`${toolName}: missing required parameter(s): ${missing.join(', ')}`);
            }
            return this.handle(toolName, args);
        });
    }
}
exports.BaseHandler = BaseHandler;
