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
exports.SystemHandlers = void 0;
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const BaseHandler_js_1 = require("./BaseHandler.js");
const abap_adt_api_1 = require("abap-adt-api");
const errors_js_1 = require("../lib/errors.js");
class SystemHandlers extends BaseHandler_js_1.BaseHandler {
    getTools() {
        return [
            {
                name: 'login',
                description: 'Establish a stateful session with the SAP system. ' +
                    'Most tools call this automatically via withSession() — you only need to call login() explicitly ' +
                    'before abap_run (which requires a fresh session for the classrun endpoint).',
                inputSchema: { type: 'object', properties: {} }
            },
            {
                name: 'healthcheck',
                description: 'Verify connectivity to the SAP system. Returns system ID and login status.',
                inputSchema: { type: 'object', properties: {} }
            },
            {
                name: 'abap_get_dump',
                description: 'Retrieve recent ABAP short dumps (ST22). ' +
                    'Returns dump list with error text, program, and timestamp. ' +
                    'Use after a failed abap_run or to investigate customer-reported short dumps. ' +
                    'Optionally filter by a search query (e.g. program name or error class).',
                inputSchema: {
                    type: 'object',
                    properties: {
                        query: {
                            type: 'string',
                            description: 'Optional filter — program name, error class, or free text. Omit to get all recent dumps.'
                        }
                    }
                }
            },
            {
                name: 'raw_http',
                description: 'Execute a raw HTTP request to the SAP ADT API. ' +
                    'Use this for operations not covered by other tools — specifically: ' +
                    '(1) SITO objects (require Content-Type: application/json for source writes), ' +
                    '(2) SICF path management, ' +
                    '(3) Any ADT endpoint not exposed as a dedicated tool. ' +
                    'For SITO source writes: method=PUT, path=/sap/bc/adt/ddls/SITO_NAME/source/main?lockHandle=LOCK, ' +
                    'contentType=application/json, body=<JSON source>.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        method: {
                            type: 'string',
                            description: 'HTTP method: GET, POST, PUT, DELETE, PATCH'
                        },
                        path: {
                            type: 'string',
                            description: 'ADT path starting with /sap/bc/adt/..., including any query parameters'
                        },
                        body: {
                            type: 'string',
                            description: 'Request body (for POST, PUT, PATCH)'
                        },
                        contentType: {
                            type: 'string',
                            description: 'Content-Type header. Default: application/xml. Use application/json for SITO.'
                        },
                        accept: {
                            type: 'string',
                            description: 'Accept header. Default: application/xml.'
                        }
                    },
                    required: ['method', 'path']
                }
            }
        ];
    }
    handle(toolName, args) {
        return __awaiter(this, void 0, void 0, function* () {
            switch (toolName) {
                case 'login': return this.handleLogin();
                case 'healthcheck': return this.handleHealthcheck();
                case 'abap_get_dump': return this.handleGetDump(args);
                case 'raw_http': return this.handleRawHttp(args);
                default: throw new types_js_1.McpError(types_js_1.ErrorCode.MethodNotFound, `Unknown tool: ${toolName}`);
            }
        });
    }
    handleLogin() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                this.adtclient.stateful = abap_adt_api_1.session_types.stateful;
                const result = yield this.adtclient.login();
                return this.success({ loggedIn: true, result });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)('login', error));
            }
        });
    }
    handleHealthcheck() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                this.adtclient.stateful = abap_adt_api_1.session_types.stateful;
                yield this.adtclient.login();
                return this.success({ healthy: true, timestamp: new Date().toISOString() });
            }
            catch (error) {
                return this.success({ healthy: false, error: error.message, timestamp: new Date().toISOString() });
            }
        });
    }
    handleGetDump(args) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const feed = yield this.withSession(() => this.adtclient.dumps(args.query));
                const dumps = feed.dumps || [];
                return this.success({
                    count: dumps.length,
                    dumps: dumps.map((d) => ({
                        id: d.id,
                        text: d.text,
                        type: d.type,
                        author: d.author,
                        categories: (d.categories || []).map((c) => c.label || c.term)
                    }))
                });
            }
            catch (error) {
                this.fail(`abap_get_dump failed: ${error.message || 'Unknown error'}`);
            }
        });
    }
    handleRawHttp(args) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!args.method || !args.path) {
                this.fail('raw_http requires method (GET, POST, PUT, DELETE, PATCH) and path (/sap/bc/adt/...).');
            }
            try {
                // Access the underlying HTTP client directly
                const h = this.adtclient.h;
                if (!h) {
                    this.fail('raw_http: Cannot access underlying HTTP client. The abap-adt-api version may not expose it.');
                }
                const response = yield this.withSession(() => __awaiter(this, void 0, void 0, function* () {
                    const options = {
                        method: args.method.toUpperCase(),
                        headers: {}
                    };
                    if (args.contentType) {
                        options.headers['Content-Type'] = args.contentType;
                    }
                    if (args.accept) {
                        options.headers['Accept'] = args.accept;
                    }
                    if (args.body) {
                        options.body = args.body;
                    }
                    return h.request(args.path, options);
                }));
                return this.success({
                    status: response.status || response.statusCode,
                    body: response.body || response.data
                });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`raw_http(${args.method} ${args.path})`, error));
            }
        });
    }
}
exports.SystemHandlers = SystemHandlers;
