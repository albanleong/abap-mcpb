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
exports.SourceHandlers = void 0;
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const BaseHandler_js_1 = require("./BaseHandler.js");
const urlBuilder_js_1 = require("../lib/urlBuilder.js");
const errors_js_1 = require("../lib/errors.js");
const SUPPORTED = (0, urlBuilder_js_1.getSupportedTypes)().join(', ');
class SourceHandlers extends BaseHandler_js_1.BaseHandler {
    getTools() {
        return [
            {
                name: 'abap_get_source',
                description: 'Get the ABAP source code for any object by name and type. ' +
                    'No URL construction needed — just provide the object name and type. ' +
                    `Supported types: ${SUPPORTED}. ` +
                    'For namespaced objects pass the raw name including slashes, e.g. /DSN/MY_CLASS.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        name: {
                            type: 'string',
                            description: 'Object name, e.g. ZCL_MY_CLASS or /DSN/MY_CLASS'
                        },
                        type: {
                            type: 'string',
                            description: `Object type. FUGR/F = function group CONTAINER (no source — use abap_get_function_group to get all its source). FUGR/I = specific function group include (auto-discovers parent). FUGR/FF = specific function module source — provide fugr param if known. Other common: CLAS, PROG/I, PROG/P, DDLS/DF, ENHO/XHH. Full list: ${SUPPORTED}`
                        },
                        fugr: {
                            type: 'string',
                            description: 'Parent function group name. Required for FUGR/FF if auto-discovery fails. E.g. if FM is /DSN/010BWE_SC, fugr is /DSN/010BWE.'
                        }
                    },
                    required: ['name', 'type']
                }
            },
            {
                name: 'abap_set_source',
                description: 'Write ABAP source code for an object. Handles lock → write → unlock automatically. ' +
                    'For objects outside $TMP, provide a transport number. ' +
                    'IMPORTANT: After writing source, call abap_activate to make it active.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        name: {
                            type: 'string',
                            description: 'Object name, e.g. ZCL_MY_CLASS or /DSN/MY_CLASS'
                        },
                        type: {
                            type: 'string',
                            description: `Object type. Common: CLAS, PROG/I, DDLS/DF, ENHO/XHH, FUGR/FF (function module). Full list: ${SUPPORTED}`
                        },
                        source: {
                            type: 'string',
                            description: 'Full ABAP source code to write'
                        },
                        transport: {
                            type: 'string',
                            description: 'Transport request number (e.g. D23K900123). Required for objects outside $TMP. Omit for $TMP objects.'
                        },
                        fugr: {
                            type: 'string',
                            description: 'Parent function group name. Required for FUGR/FF if auto-discovery fails. E.g. if FM is /DSN/010BWE_SC, fugr is /DSN/010BWE.'
                        }
                    },
                    required: ['name', 'type', 'source']
                }
            },
            {
                name: 'abap_get_function_group',
                description: 'Get all source for a function group in one call: top include, all user includes (U01..UXX), ' +
                    'and all function module sources. Returns a map of include/FM name → source. ' +
                    'Use this instead of multiple abap_get_source calls when you need to understand or search a whole function group.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        name: {
                            type: 'string',
                            description: 'Function group name, e.g. /DSN/010BWE or ZBILLING'
                        }
                    },
                    required: ['name']
                }
            }
        ];
    }
    handle(toolName, args) {
        return __awaiter(this, void 0, void 0, function* () {
            switch (toolName) {
                case 'abap_get_source': return this.handleGetSource(args);
                case 'abap_set_source': return this.handleSetSource(args);
                case 'abap_get_function_group': return this.handleGetFunctionGroup(args);
                default: throw new types_js_1.McpError(types_js_1.ErrorCode.MethodNotFound, `Unknown tool: ${toolName}`);
            }
        });
    }
    handleGetSource(args) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            try {
                let sourceUrl;
                if (urlBuilder_js_1.NESTED_TYPES.has((_a = args.type) === null || _a === void 0 ? void 0 : _a.toUpperCase())) {
                    const resolved = yield this.resolveNestedUrl(args.name, args.type, args.fugr);
                    sourceUrl = resolved.sourceUrl;
                }
                else {
                    sourceUrl = (0, urlBuilder_js_1.buildSourceUrl)(args.name, args.type);
                }
                const source = yield this.withSession(() => this.adtclient.getObjectSource(sourceUrl));
                return this.success({ source, name: args.name, type: args.type });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`abap_get_source(${args.name})`, error));
            }
        });
    }
    handleSetSource(args) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            let objectUrl;
            let sourceUrl;
            if (urlBuilder_js_1.NESTED_TYPES.has((_a = args.type) === null || _a === void 0 ? void 0 : _a.toUpperCase())) {
                try {
                    const resolved = yield this.resolveNestedUrl(args.name, args.type, args.fugr);
                    objectUrl = resolved.objectUrl;
                    sourceUrl = resolved.sourceUrl;
                }
                catch (error) {
                    this.fail((0, errors_js_1.formatError)(`abap_set_source(${args.name}) resolve`, error));
                }
            }
            else {
                objectUrl = (0, urlBuilder_js_1.buildObjectUrl)(args.name, args.type);
                sourceUrl = `${objectUrl}/source/main`;
            }
            let lockHandle = null;
            try {
                const lockResult = yield this.withSession(() => this.adtclient.lock(objectUrl));
                lockHandle = lockResult.LOCK_HANDLE;
                yield this.withSession(() => this.adtclient.setObjectSource(sourceUrl, args.source, lockHandle, args.transport));
                yield this.withSession(() => this.adtclient.unLock(objectUrl, lockHandle));
                lockHandle = null;
                return this.success({
                    message: `Source written. Call abap_activate(${args.name}, ${args.type}) to activate.`,
                    name: args.name,
                    type: args.type
                });
            }
            catch (error) {
                if (lockHandle) {
                    try {
                        yield this.adtclient.unLock(objectUrl, lockHandle);
                    }
                    catch (_) { }
                }
                // If the error is about a missing transport, elicit it from the user and retry
                const errMsg = ((error === null || error === void 0 ? void 0 : error.message) || '').toLowerCase();
                if (!args.transport && (errMsg.includes('transport') || errMsg.includes('correction') || errMsg.includes('request'))) {
                    const input = yield this.elicitForm(`abap_set_source(${args.name}): This object requires a transport. Which transport should the change be recorded on?`, {
                        transport: {
                            type: 'string',
                            title: 'Transport',
                            description: 'Transport request number (e.g. D25K900161)'
                        }
                    }, ['transport']);
                    if (input === null || input === void 0 ? void 0 : input.transport) {
                        args.transport = input.transport;
                        return this.handleSetSource(args); // retry with the transport
                    }
                }
                this.fail((0, errors_js_1.formatError)(`abap_set_source(${args.name})`, error));
            }
        });
    }
    handleGetFunctionGroup(args) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!args.name) {
                this.fail('abap_get_function_group requires name (function group name, e.g. /DSN/010BWE or ZBILLING).');
            }
            const fgroupName = args.name.toUpperCase();
            const fgroupEncoded = fgroupName.replace(/\//g, '%2f').toLowerCase();
            const fgroupUrl = `/sap/bc/adt/functions/groups/${fgroupEncoded}`;
            const objectStructureUrl = `${fgroupUrl}/objectstructure`;
            const sources = {};
            const errors = {};
            try {
                // Fetch the /objectstructure endpoint for this function group.
                // This returns an XML tree of abapsource:objectStructureElement children, each with
                // an atom:link href pointing to the source URL for includes (FUGR/I) and FMs (FUGR/FF).
                // The FUGR base URL only returns top-level navigation links (versions, objectstructure link, etc.)
                // and does NOT contain the include/FM hrefs — those are only in /objectstructure.
                const h = this.adtclient.h;
                const response = yield this.withSession(() => __awaiter(this, void 0, void 0, function* () { return h.request(objectStructureUrl, { headers: { Accept: '*/*' } }); }));
                const rawXml = response.body || '';
                // Parse atom:link hrefs from the objectStructureElement children.
                // Includes:  href matches /includes/...
                // FMs:       href matches /fmodules/.../source/main (no fragment)
                // Skip entries with a fragment (#type=...) — those are sub-symbols within an include, not the include itself.
                const seen = new Set();
                const links = [];
                // Match all href values in atom:link elements
                const hrefRegex = /href="([^"#]+\/(?:includes|fmodules)\/[^"#]+\/source\/main)"/g;
                let m;
                while ((m = hrefRegex.exec(rawXml)) !== null) {
                    const href = m[1];
                    if (seen.has(href))
                        continue;
                    seen.add(href);
                    // Derive a readable name from the URL (last path segment before /source/main)
                    const nameMatch = href.match(/\/(?:includes|fmodules)\/([^/]+)\/source\/main$/);
                    const name = nameMatch
                        ? decodeURIComponent(nameMatch[1]).toUpperCase()
                        : href;
                    // Make sure href is absolute
                    const sourceUrl = href.startsWith('/') ? href : `/${href}`;
                    links.push({ name, sourceUrl });
                }
                // Fetch source for each include and FM in parallel
                yield Promise.all(links.map((_a) => __awaiter(this, [_a], void 0, function* ({ name, sourceUrl }) {
                    try {
                        const src = yield this.withSession(() => this.adtclient.getObjectSource(sourceUrl));
                        sources[name] = src;
                    }
                    catch (e) {
                        errors[name] = e.message || 'Unknown error';
                    }
                })));
                return this.success({
                    functionGroup: fgroupName,
                    includeCount: Object.keys(sources).length,
                    sources,
                    errors: Object.keys(errors).length > 0 ? errors : undefined
                });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`abap_get_function_group(${args.name})`, error));
            }
        });
    }
}
exports.SourceHandlers = SourceHandlers;
