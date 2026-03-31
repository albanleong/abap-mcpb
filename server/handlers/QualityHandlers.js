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
exports.QualityHandlers = void 0;
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const BaseHandler_js_1 = require("./BaseHandler.js");
const urlBuilder_js_1 = require("../lib/urlBuilder.js");
const errors_js_1 = require("../lib/errors.js");
class QualityHandlers extends BaseHandler_js_1.BaseHandler {
    getTools() {
        return [
            {
                name: 'abap_syntax_check',
                description: 'Run a syntax check on an ABAP object. Returns errors and warnings. ' +
                    'Use this after writing source to verify correctness before activating. ' +
                    'Supports all types including FUGR/FF (function modules).',
                inputSchema: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', description: 'Object name' },
                        type: { type: 'string', description: 'Object type (e.g. CLAS, PROG/I, FUGR/FF)' },
                        fugr: { type: 'string', description: 'Parent function group — required for FUGR/FF if auto-discovery fails' }
                    },
                    required: ['name', 'type']
                }
            },
            {
                name: 'abap_atc_run',
                description: 'Run ABAP Test Cockpit (ATC) checks on an object. ' +
                    'Returns findings grouped by severity (error, warning, info). ' +
                    'Clean core compliance issues appear here.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', description: 'Object name' },
                        type: { type: 'string', description: 'Object type' },
                        variant: { type: 'string', description: 'ATC check variant to use (default: DEFAULT)' }
                    },
                    required: ['name', 'type']
                }
            }
        ];
    }
    handle(toolName, args) {
        return __awaiter(this, void 0, void 0, function* () {
            switch (toolName) {
                case 'abap_syntax_check': return this.handleSyntaxCheck(args);
                case 'abap_atc_run': return this.handleAtcRun(args);
                default: throw new types_js_1.McpError(types_js_1.ErrorCode.MethodNotFound, `Unknown tool: ${toolName}`);
            }
        });
    }
    handleSyntaxCheck(args) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            if (!args.name || !args.type) {
                this.fail('abap_syntax_check requires name (object name) and type (e.g. CLAS, PROG/I).');
            }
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
                const result = yield this.withSession(() => this.adtclient.syntaxCheck(sourceUrl, sourceUrl, source));
                return this.success({ name: args.name, syntaxResult: result });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`abap_syntax_check(${args.name})`, error));
            }
        });
    }
    handleAtcRun(args) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!args.name || !args.type) {
                this.fail('abap_atc_run requires name (object name) and type (e.g. CLAS, PROG/P). ' +
                    'To check a transport\'s objects, first list them with transport_contents, then run ATC per object.');
            }
            const objectUrl = (0, urlBuilder_js_1.buildObjectUrl)(args.name, args.type);
            const variant = args.variant || 'DEFAULT';
            try {
                // Step 1: Register the check variant and get the worklist ID
                // The ADT API requires a worklist ID (from atcCheckVariant), not the variant name string.
                // Passing the variant name directly to createAtcRun causes a silent fallback to DEFAULT.
                const worklistId = yield this.withSession(() => this.adtclient.atcCheckVariant(variant));
                // Step 2: Trigger an ATC run using the resolved worklist ID
                const runResult = yield this.withSession(() => this.adtclient.createAtcRun(worklistId, objectUrl, 100));
                // Step 3: Retrieve the full worklist with findings
                const worklist = yield this.withSession(() => this.adtclient.atcWorklists(runResult.id, runResult.timestamp, '', false));
                // Step 3: Flatten and group findings by severity
                const grouped = { error: [], warning: [], info: [] };
                let totalFindings = 0;
                for (const obj of (worklist.objects || [])) {
                    for (const f of (obj.findings || [])) {
                        totalFindings++;
                        const finding = {
                            object: obj.name,
                            objectType: obj.type,
                            checkId: f.checkId,
                            checkTitle: f.checkTitle,
                            messageTitle: f.messageTitle,
                            priority: f.priority,
                            location: f.location ? {
                                uri: f.location.uri,
                                line: f.location.range ? f.location.range.start.line : undefined,
                                column: f.location.range ? f.location.range.start.column : undefined
                            } : undefined,
                            exemptionKind: f.exemptionKind || ''
                        };
                        if (f.priority === 1) {
                            grouped.error.push(finding);
                        }
                        else if (f.priority === 2) {
                            grouped.warning.push(finding);
                        }
                        else {
                            grouped.info.push(finding);
                        }
                    }
                }
                return this.success({
                    name: args.name,
                    variant,
                    runId: runResult.id,
                    findings: grouped,
                    totalFindings
                });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`abap_atc_run(${args.name})`, error));
            }
        });
    }
}
exports.QualityHandlers = QualityHandlers;
