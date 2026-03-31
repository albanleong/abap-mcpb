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
exports.TransportHandlers = void 0;
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const BaseHandler_js_1 = require("./BaseHandler.js");
const urlBuilder_js_1 = require("../lib/urlBuilder.js");
const errors_js_1 = require("../lib/errors.js");
class TransportHandlers extends BaseHandler_js_1.BaseHandler {
    getTools() {
        return [
            {
                name: 'transport_create',
                description: 'Create a new transport request (Workbench transport). ' +
                    'Returns the transport request number (e.g. D23K900123). ' +
                    'Note: a child task is created automatically — objects must be assigned via transport_assign. ' +
                    'After creating, use transport_assign to add objects, then transport_release when ready.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        description: { type: 'string', description: 'Short description for the transport (shown in STMS)' },
                        package: { type: 'string', description: 'Target package, e.g. /DSN/CORE' },
                        objectName: {
                            type: 'string',
                            description: 'Name of one object to anchor the transport to (required by ADT API)'
                        },
                        objectType: {
                            type: 'string',
                            description: 'Type of the anchor object (e.g. CLAS, DDLS/DF)'
                        }
                    },
                    required: ['description', 'package', 'objectName', 'objectType']
                }
            },
            {
                name: 'transport_assign',
                description: 'Assign an existing object to a transport request via no-op save ' +
                    '(lock → read source → write same source with transport number → unlock). ' +
                    'The source is not changed — only the transport linkage is created. ' +
                    'Call abap_activate after assigning if the object is not yet active.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', description: 'Object name' },
                        type: { type: 'string', description: 'Object type (e.g. CLAS, DDLS/DF, PROG/I)' },
                        transport: { type: 'string', description: 'Transport request number. Pass the request number, not the child task.' }
                    },
                    required: ['name', 'type', 'transport']
                }
            },
            {
                name: 'transport_release',
                description: 'Release a transport request. Automatically releases child tasks first, then the parent request. ' +
                    'WARNING: Irreversible. Only call when explicitly asked to release. ' +
                    'NEVER call automatically after activation — always wait for explicit instruction.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        transport: { type: 'string', description: 'Transport request number (e.g. D23K900123)' },
                        ignoreAtc: { type: 'boolean', description: 'Skip ATC checks on release (default false)' }
                    },
                    required: ['transport']
                }
            },
            {
                name: 'transport_list',
                description: 'List open transport requests for a user. Defaults to the current session user.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        user: { type: 'string', description: 'SAP user ID. Omit to use the session user.' }
                    }
                }
            },
            {
                name: 'transport_info',
                description: 'Get the current transport assignment for an object.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', description: 'Object name' },
                        type: { type: 'string', description: 'Object type' }
                    },
                    required: ['name', 'type']
                }
            },
            {
                name: 'transport_contents',
                description: 'List all objects on a transport request (E071). ' +
                    'Returns the PGMID, object type, and object name for every entry. ' +
                    'Use this to audit what will be released or to verify an object was captured.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        transport: { type: 'string', description: 'Transport request number, e.g. D23K900123' }
                    },
                    required: ['transport']
                }
            }
        ];
    }
    handle(toolName, args) {
        return __awaiter(this, void 0, void 0, function* () {
            switch (toolName) {
                case 'transport_create': return this.handleCreate(args);
                case 'transport_assign': return this.handleAssign(args);
                case 'transport_release': return this.handleRelease(args);
                case 'transport_list': return this.handleList(args);
                case 'transport_info': return this.handleInfo(args);
                case 'transport_contents': return this.handleContents(args);
                default: throw new types_js_1.McpError(types_js_1.ErrorCode.MethodNotFound, `Unknown tool: ${toolName}`);
            }
        });
    }
    handleCreate(args) {
        return __awaiter(this, void 0, void 0, function* () {
            const sourceUrl = (0, urlBuilder_js_1.buildSourceUrl)(args.objectName, args.objectType);
            try {
                const result = yield this.withSession(() => this.adtclient.createTransport(sourceUrl, args.description, args.package));
                const transportNumber = (result === null || result === void 0 ? void 0 : result.transportNumber) || result;
                return this.success({
                    transport: transportNumber,
                    message: `Transport created. Use transport_assign to add objects, then transport_release when ready.`
                });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)('transport_create', error));
            }
        });
    }
    handleAssign(args) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!args.name || !args.type || !args.transport) {
                this.fail('transport_assign requires name (object name), type (e.g. CLAS, VIEW), and transport (request number).');
            }
            // Confirm before modifying transport contents
            const confirmed = yield this.confirmWithUser(`Assign ${args.type} ${args.name} to transport ${args.transport}?`, { object: args.name, type: args.type, transport: args.transport });
            if (!confirmed) {
                this.fail(`transport_assign(${args.name}): cancelled by user.`);
            }
            // Metadata-only types (no text source) — assign via transportReference which registers
            // the object on the transport directly without needing lock+read/write+unlock.
            // These types are containers or have no direct text source — assign via transportReference
            // to avoid creating inactive versions of sub-objects (e.g. FUGR lock/write creates inactive SAPL).
            const METADATA_TYPES = new Set(['VIEW', 'TABL', 'DOMA', 'DTEL', 'SHLP', 'SQLT', 'TTYP', 'DEVC', 'FUGR', 'MSAG', 'ENHS']);
            const typeKey = args.type.toUpperCase().split('/')[0];
            const isMetadata = METADATA_TYPES.has(typeKey);
            if (isMetadata) {
                try {
                    yield this.withSession(() => this.adtclient.transportReference('R3TR', typeKey, args.name.toUpperCase(), args.transport));
                    return this.success({
                        message: `${args.name} assigned to transport ${args.transport}`,
                        name: args.name,
                        transport: args.transport
                    });
                }
                catch (error) {
                    this.fail((0, errors_js_1.formatError)(`transport_assign(${args.name})`, error));
                }
            }
            const objectUrl = (0, urlBuilder_js_1.buildObjectUrl)(args.name, args.type);
            const sourceUrl = `${objectUrl}/source/main`;
            let lockHandle = null;
            try {
                const lockResult = yield this.withSession(() => this.adtclient.lock(objectUrl));
                lockHandle = lockResult.LOCK_HANDLE;
                // Read current source — write it back unchanged. The transport param does the assignment.
                const currentSource = yield this.withSession(() => this.adtclient.getObjectSource(sourceUrl));
                yield this.withSession(() => this.adtclient.setObjectSource(sourceUrl, currentSource, lockHandle, args.transport));
                yield this.withSession(() => this.adtclient.unLock(objectUrl, lockHandle));
                lockHandle = null;
                return this.success({
                    message: `${args.name} assigned to transport ${args.transport}`,
                    name: args.name,
                    transport: args.transport
                });
            }
            catch (error) {
                if (lockHandle) {
                    try {
                        yield this.adtclient.unLock(objectUrl, lockHandle);
                    }
                    catch (_) { }
                }
                this.fail((0, errors_js_1.formatError)(`transport_assign(${args.name})`, error));
            }
        });
    }
    handleRelease(args) {
        return __awaiter(this, void 0, void 0, function* () {
            // Elicit confirmation — transport release is irreversible
            const confirmed = yield this.confirmWithUser(`Release transport ${args.transport}? This is IRREVERSIBLE — the transport will be exported and cannot be undone.`, { transport: args.transport });
            if (!confirmed) {
                this.fail(`transport_release(${args.transport}): cancelled by user.`);
            }
            try {
                try {
                    const result = yield this.withSession(() => this.adtclient.transportRelease(args.transport, args.ignoreAtc || false));
                    return this.success({ transport: args.transport, released: true, result });
                }
                catch (firstError) {
                    const msg = ((firstError === null || firstError === void 0 ? void 0 : firstError.message) || '').toLowerCase();
                    if (msg.includes('task') && (msg.includes('not yet released') || msg.includes('referencing'))) {
                        // Get transport details to find child tasks, release them first
                        const info = yield this.withSession(() => this.adtclient.transportInfo(args.transport));
                        const tasks = ((info === null || info === void 0 ? void 0 : info.tasks) || []).map((t) => t.number || t).filter(Boolean);
                        for (const task of tasks) {
                            yield this.withSession(() => this.adtclient.transportRelease(task, args.ignoreAtc || false));
                        }
                        const result = yield this.withSession(() => this.adtclient.transportRelease(args.transport, args.ignoreAtc || false));
                        return this.success({ transport: args.transport, released: true, tasksReleased: tasks, result });
                    }
                    throw firstError;
                }
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`transport_release(${args.transport})`, error));
            }
        });
    }
    handleList(args) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c;
            try {
                // Use provided user, or fall back to the session user
                const user = args.user || this.adtclient.username || ((_a = this.adtclient.h) === null || _a === void 0 ? void 0 : _a.username);
                const transports = yield this.withSession(() => this.adtclient.userTransports(user));
                // The ADT CTS endpoint may return empty arrays even when transports exist.
                // Fall back to querying E070 directly in that case.
                const wb = (_b = transports === null || transports === void 0 ? void 0 : transports.workbench) !== null && _b !== void 0 ? _b : [];
                const cu = (_c = transports === null || transports === void 0 ? void 0 : transports.customizing) !== null && _c !== void 0 ? _c : [];
                if (wb.length === 0 && cu.length === 0 && user) {
                    const h = this.adtclient.h;
                    const e070 = yield this.withSession(() => this.adtclient.tableContents('E070', 200, false, `SELECT trkorr, as4user, trstatus FROM e070 WHERE as4user = '${user.toUpperCase()}' AND trstatus = 'D'`));
                    const rows = (e070 === null || e070 === void 0 ? void 0 : e070.values) || (e070 === null || e070 === void 0 ? void 0 : e070.records) || [];
                    if (rows.length > 0) {
                        return this.success({ transports: { workbench: rows, customizing: [] }, source: 'E070' });
                    }
                }
                return this.success({ transports });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)('transport_list', error));
            }
        });
    }
    handleContents(args) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!args.transport) {
                this.fail('transport_contents requires transport (transport request number, e.g. D25K900123).');
            }
            try {
                const trkorr = args.transport.toUpperCase();
                const result = yield this.withSession(() => this.adtclient.tableContents('E071', 500, false, `SELECT pgmid,object,obj_name FROM e071 WHERE trkorr = '${trkorr}'`));
                const rows = (result === null || result === void 0 ? void 0 : result.values) || (result === null || result === void 0 ? void 0 : result.records) || (result === null || result === void 0 ? void 0 : result.value) || result || [];
                return this.success({
                    transport: trkorr,
                    count: Array.isArray(rows) ? rows.length : 0,
                    objects: rows
                });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`transport_contents(${args.transport})`, error));
            }
        });
    }
    handleInfo(args) {
        return __awaiter(this, void 0, void 0, function* () {
            // Detect common mistake: passing a transport number (e.g. D25K900138) instead of an object name
            const candidate = args.name || args.transport;
            if (candidate && /^[A-Z]\d{2}[KUT]\d{6}$/i.test(String(candidate))) {
                this.fail(`transport_info looks up which transport an OBJECT is assigned to — it takes an object name and type, not a transport number. ` +
                    `To see the objects on transport ${candidate}, use transport_contents with transport="${candidate}".`);
            }
            if (!args.name || !args.type) {
                this.fail('transport_info requires name (object name, e.g. /DSN/MY_CLASS) and type (e.g. CLAS, DDLS). ' +
                    'To see objects on a transport number, use transport_contents.');
            }
            const sourceUrl = (0, urlBuilder_js_1.buildSourceUrl)(args.name, args.type);
            try {
                const info = yield this.withSession(() => this.adtclient.transportInfo(sourceUrl));
                return this.success({ name: args.name, transportInfo: info });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`transport_info(${args.name})`, error));
            }
        });
    }
}
exports.TransportHandlers = TransportHandlers;
