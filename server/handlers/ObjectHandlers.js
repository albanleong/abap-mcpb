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
exports.ObjectHandlers = void 0;
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const BaseHandler_js_1 = require("./BaseHandler.js");
const urlBuilder_js_1 = require("../lib/urlBuilder.js");
const errors_js_1 = require("../lib/errors.js");
const SUPPORTED = (0, urlBuilder_js_1.getSupportedTypes)().join(', ');
class ObjectHandlers extends BaseHandler_js_1.BaseHandler {
    getTools() {
        return [
            {
                name: 'abap_create',
                description: 'Create a new ABAP object. For temporary objects use package=$TMP — no transport needed. ' +
                    'For permanent objects, provide both a named package and transport. ' +
                    'After creation, write source with abap_set_source and activate with abap_activate.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', description: 'Object name, e.g. ZCL_MY_CLASS or /DSN/MY_CLASS' },
                        type: {
                            type: 'string',
                            description: `Object type. Common: CLAS/OC (class), PROG/P (program), PROG/I (include), FUGR/F (function group), DDLS/DF (CDS view), INTF/OI (interface), TABL/DT (table). Full list: ${SUPPORTED}`
                        },
                        package: { type: 'string', description: 'Package name, e.g. $TMP or /DSN/CORE. Also accepted as "devclass".' },
                        devclass: { type: 'string', description: 'Alias for package.' },
                        description: { type: 'string', description: 'Short description shown in ABAP Workbench' },
                        transport: { type: 'string', description: 'Transport number. Required for non-$TMP packages.' }
                    },
                    required: ['name', 'type', 'description']
                }
            },
            {
                name: 'abap_delete',
                description: 'Delete an ABAP object. Locks the object, deletes it, and the lock is released implicitly by the delete. ' +
                    'For objects in a transport, provide the transport number.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', description: 'Object name' },
                        type: { type: 'string', description: `Object type. ${SUPPORTED}` },
                        transport: { type: 'string', description: 'Transport number (required for non-$TMP objects)' }
                    },
                    required: ['name', 'type']
                }
            },
            {
                name: 'abap_activate',
                description: 'Activate an ABAP object, making it the active version. ' +
                    'Must be called after abap_set_source or abap_create. ' +
                    'Returns success:true with empty messages if clean. ' +
                    'Returns success:false with error messages if activation fails — read them, fix the source, and retry. ' +
                    'For FUGR/FF (function modules): activation always targets the parent function group — provide fugr param.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', description: 'Object name' },
                        type: { type: 'string', description: `Object type. ${SUPPORTED}` },
                        fugr: { type: 'string', description: 'Parent function group name. Required when type=FUGR/FF, e.g. /DSN/010BWE.' }
                    },
                    required: ['name', 'type']
                }
            },
            {
                name: 'abap_search',
                description: 'Search for ABAP objects by name pattern. Supports wildcards (*). ' +
                    'Returns object names, types, and ADT URLs. ' +
                    'To find a specific object, use the exact name. To browse, use wildcards like /DSN/BIL_*.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        query: { type: 'string', description: 'Search string. Wildcards (*) supported. E.g. ZCL_MY_* or /DSN/BIL_*' },
                        type: { type: 'string', description: `Filter by object type. ${SUPPORTED}. Omit to search all types.` },
                        max: { type: 'number', description: 'Max results (default 50)' }
                    },
                    required: ['query']
                }
            },
            {
                name: 'abap_object_info',
                description: 'Get metadata for an ABAP object: package, transport layer, active/inactive status, ' +
                    'upgrade flag (upgradeFlag=true means object is in SPAU adjustment mode and cannot be edited via ADT), ' +
                    'and structural information. Use this before attempting to edit an object you are unfamiliar with.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', description: 'Object name' },
                        type: { type: 'string', description: `Object type. ${SUPPORTED}` }
                    },
                    required: ['name', 'type']
                }
            }
        ];
    }
    handle(toolName, args) {
        return __awaiter(this, void 0, void 0, function* () {
            switch (toolName) {
                case 'abap_create': return this.handleCreate(args);
                case 'abap_delete': return this.handleDelete(args);
                case 'abap_activate': return this.handleActivate(args);
                case 'abap_search': return this.handleSearch(args);
                case 'abap_object_info': return this.handleObjectInfo(args);
                default: throw new types_js_1.McpError(types_js_1.ErrorCode.MethodNotFound, `Unknown tool: ${toolName}`);
            }
        });
    }
    handleCreate(args) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            // Accept devclass as alias for package (common SAP terminology)
            if (args.devclass && !args.package)
                args.package = args.devclass;
            if (!args.package) {
                // Elicit the package from the user instead of just failing
                const input = yield this.elicitForm(`abap_create(${args.name}): Which package should this object be created in?`, {
                    package: {
                        type: 'string',
                        title: 'Package',
                        description: 'Package name. Use $TMP for temporary/test objects, or a real package like /DSN/CORE for permanent objects.',
                        default: '$TMP'
                    }
                }, ['package']);
                if (input === null || input === void 0 ? void 0 : input.package) {
                    args.package = input.package;
                }
                else {
                    this.fail('abap_create: package is required (e.g. $TMP or /DSN/MYPACKAGE). Also accepted as "devclass".');
                }
            }
            // Map short types to full subtypes (CLAS → CLAS/OC, PROG → PROG/P, etc.)
            const typeKey = (_a = args.type) === null || _a === void 0 ? void 0 : _a.toUpperCase();
            const createType = ObjectHandlers.CREATE_TYPE_MAP[typeKey] || args.type;
            const packageUrl = (0, urlBuilder_js_1.buildPackageUrl)(args.package);
            try {
                yield this.withSession(() => this.adtclient.createObject(createType, args.name, args.package, args.description, packageUrl, undefined, args.transport));
                return this.success({
                    message: `Created ${args.type} ${args.name}. Now write source with abap_set_source and activate with abap_activate.`,
                    name: args.name,
                    type: args.type,
                    package: args.package
                });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`abap_create(${args.name})`, error));
            }
        });
    }
    handleDelete(args) {
        return __awaiter(this, void 0, void 0, function* () {
            // Elicit confirmation for non-$TMP objects (they're in a real package with a transport)
            if (args.transport) {
                const confirmed = yield this.confirmWithUser(`Delete ${args.type} ${args.name} on transport ${args.transport}? This removes the object from the system.`, { object: args.name, type: args.type, transport: args.transport });
                if (!confirmed) {
                    this.fail(`abap_delete(${args.name}): cancelled by user.`);
                }
            }
            const objectUrl = (0, urlBuilder_js_1.buildObjectUrl)(args.name, args.type);
            let lockHandle = null;
            try {
                const lockResult = yield this.withSession(() => this.adtclient.lock(objectUrl));
                lockHandle = lockResult.LOCK_HANDLE;
                yield this.withSession(() => __awaiter(this, void 0, void 0, function* () {
                    // The library appends ?corrNr=TRANSPORT which some ADT endpoints (e.g. DDLS) reject.
                    // The lock handle already encodes the transport — call DELETE directly without corrNr.
                    const h = this.adtclient.h;
                    yield h.request(objectUrl, { method: 'DELETE', qs: { lockHandle: lockHandle } });
                }));
                lockHandle = null;
                return this.success({ message: `Deleted ${args.type} ${args.name}` });
            }
            catch (error) {
                if (lockHandle) {
                    try {
                        yield this.adtclient.unLock(objectUrl, lockHandle);
                    }
                    catch (_) { }
                }
                this.fail((0, errors_js_1.formatError)(`abap_delete(${args.name})`, error));
            }
        });
    }
    handleActivate(args) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c;
            if (!args.name || !args.type) {
                this.fail('abap_activate requires name (object name) and type (e.g. CLAS, PROG/P).');
            }
            // Function modules can't be activated individually — SAP activates the whole function group.
            // When type is FUGR/FF, activate the parent FUGR instead.
            let activateName;
            let objectUrl;
            if (((_a = args.type) === null || _a === void 0 ? void 0 : _a.toUpperCase()) === 'FUGR/FF') {
                if (!args.fugr) {
                    this.fail(`abap_activate: type FUGR/FF requires the fugr parameter (parent function group name). ` +
                        `Example: fugr="/DSN/010BWE" to activate function group /DSN/010BWE.`);
                }
                activateName = args.fugr.toUpperCase();
                objectUrl = (0, urlBuilder_js_1.buildObjectUrl)(args.fugr, 'FUGR/F');
            }
            else {
                activateName = args.name.toUpperCase();
                objectUrl = (0, urlBuilder_js_1.buildObjectUrl)(args.name, args.type);
            }
            try {
                const result = yield this.withSession(() => this.adtclient.activate(activateName, objectUrl));
                if (result && !result.success) {
                    const errorText = (0, errors_js_1.formatActivationMessages)(result.messages || []);
                    // If the error mentions a dump but gives no ID, try to fetch the most recent dump
                    // automatically — SAP sometimes fails to write the full ST22 entry.
                    let recentDump = undefined;
                    const hasDumpHint = errorText.toLowerCase().includes('dump') || errorText.toLowerCase().includes('runtime');
                    const hasEmptyDumpId = /dump id:\s*\)/i.test(errorText) || /dump id:\s*"?\s*"?\s*\)/i.test(errorText);
                    if (hasDumpHint && hasEmptyDumpId) {
                        try {
                            const feed = yield this.withSession(() => this.adtclient.dumps());
                            const dumps = (feed === null || feed === void 0 ? void 0 : feed.dumps) || [];
                            recentDump = dumps[0] || null;
                        }
                        catch (_) { }
                    }
                    return this.success(Object.assign({ activated: false, name: args.name, errors: errorText }, (recentDump ? {
                        recentDump: {
                            hint: 'Empty dump ID — fetched most recent ST22 entry automatically:',
                            text: recentDump.text,
                            type: recentDump.type,
                            id: recentDump.id
                        }
                    } : {})));
                }
                // Check for still-inactive dependents — offer to activate them
                const inactive = (result === null || result === void 0 ? void 0 : result.inactive) || [];
                const inactiveNames = inactive
                    .map((i) => { var _a; return (_a = i.object) === null || _a === void 0 ? void 0 : _a['adtcore:name']; })
                    .filter(Boolean);
                if (inactiveNames.length > 0) {
                    const activateMore = yield this.confirmWithUser(`${args.name} activated successfully, but ${inactiveNames.length} dependent object(s) are still inactive: ${inactiveNames.join(', ')}. Activate them too?`, { dependents: inactiveNames.join(', ') });
                    if (activateMore) {
                        const activatedDeps = [];
                        const failedDeps = [];
                        for (const dep of inactive) {
                            const depName = (_b = dep.object) === null || _b === void 0 ? void 0 : _b['adtcore:name'];
                            const depUrl = (_c = dep.object) === null || _c === void 0 ? void 0 : _c['adtcore:uri'];
                            if (depName && depUrl) {
                                try {
                                    yield this.withSession(() => this.adtclient.activate(depName, depUrl));
                                    activatedDeps.push(depName);
                                }
                                catch (_) {
                                    failedDeps.push(depName);
                                }
                            }
                        }
                        return this.success({
                            activated: true,
                            name: args.name,
                            dependentsActivated: activatedDeps,
                            dependentsFailed: failedDeps.length > 0 ? failedDeps : undefined
                        });
                    }
                }
                return this.success({
                    activated: true,
                    name: args.name,
                    dependentsStillInactive: inactiveNames.length > 0 ? inactiveNames : []
                });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`abap_activate(${args.name})`, error));
            }
        });
    }
    handleSearch(args) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const results = yield this.withSession(() => this.adtclient.searchObject(args.query, args.type, args.max || 50));
                const count = Array.isArray(results) ? results.length : 0;
                const hint = count === 0 && args.query && !args.query.includes('*')
                    ? ` No results — try adding a wildcard, e.g. "${args.query}*"`
                    : undefined;
                return this.success(Object.assign({ results, count }, (hint ? { hint } : {})));
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`abap_search(${args.query})`, error));
            }
        });
    }
    handleObjectInfo(args) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c, _d;
            // For FUGR/FF (function modules), objectStructure is not meaningful on the FM directly.
            // Redirect to the parent FUGR if available, otherwise explain.
            const effectiveType = ((_a = args.type) === null || _a === void 0 ? void 0 : _a.toUpperCase()) === 'FUGR/FF' ? 'FUGR/F' : args.type;
            const effectiveName = ((_b = args.type) === null || _b === void 0 ? void 0 : _b.toUpperCase()) === 'FUGR/FF'
                ? (args.fugr || args.name) // use fugr param if provided, else fall through and let buildObjectUrl fail clearly
                : args.name;
            const objectUrl = (0, urlBuilder_js_1.buildObjectUrl)(effectiveName, effectiveType);
            try {
                const structure = yield this.withSession(() => this.adtclient.objectStructure(objectUrl));
                // Surface the upgrade flag prominently — if true, edits will fail with "adjustment mode"
                const structureStr = JSON.stringify(structure).toLowerCase();
                const upgradeFlag = (structure === null || structure === void 0 ? void 0 : structure.upgradeFlag) === true ||
                    structureStr.includes('"upgradeflag":true');
                return this.success({
                    name: args.name,
                    type: args.type,
                    structure,
                    upgradeFlag,
                    upgradeWarning: upgradeFlag
                        ? 'WARNING: This object is in SPAU adjustment mode. All lock/edit/delete operations will fail with "Enhancement is in adjustment mode." Use SPAU_ENH in SAP GUI to clear this before editing.'
                        : undefined
                });
            }
            catch (error) {
                const info = (0, errors_js_1.parseAdtError)(error);
                // For FUGRs, objectStructure may return an unusual shape or temporarily fail during
                // activation processing. Surface what we know rather than a raw API error.
                if (((_c = args.type) === null || _c === void 0 ? void 0 : _c.toUpperCase()) === 'FUGR/F' || ((_d = args.type) === null || _d === void 0 ? void 0 : _d.toUpperCase()) === 'FUGR') {
                    this.fail(`abap_object_info(${args.name}): Could not retrieve function group structure. ` +
                        `If the function group is mid-activation or has an active lock, try again after activation completes. ` +
                        `Details: ${info.message}`);
                }
                this.fail((0, errors_js_1.formatError)(`abap_object_info(${args.name})`, error));
            }
        });
    }
}
exports.ObjectHandlers = ObjectHandlers;
// The library's createObject expects full subtypes (CLAS/OC, PROG/P, etc.)
// but AIs often send just the short form. Map them automatically.
ObjectHandlers.CREATE_TYPE_MAP = {
    'CLAS': 'CLAS/OC', 'INTF': 'INTF/OI', 'PROG': 'PROG/P',
    'FUGR': 'FUGR/F', 'DDLS': 'DDLS/DF', 'DDLX': 'DDLX/EX',
    'TABL': 'TABL/DT', 'DTEL': 'DTEL/DE', 'DOMA': 'DOMA/DD',
    'DCLS': 'DCLS/DL', 'SRVD': 'SRVD/SRV', 'SRVB': 'SRVB/SVB',
    'ENHO': 'ENHO/XHH', 'DEVC': 'DEVC/K', 'MSAG': 'MSAG/N',
    'VIEW': 'VIEW/DV',
};
