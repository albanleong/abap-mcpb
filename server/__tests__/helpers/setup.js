"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasLiveConfig = hasLiveConfig;
exports.createClient = createClient;
exports.createHandlers = createHandlers;
exports.parseResult = parseResult;
const abap_adt_api_1 = require("abap-adt-api");
const SourceHandlers_1 = require("../../handlers/SourceHandlers");
const ObjectHandlers_1 = require("../../handlers/ObjectHandlers");
const RunHandlers_1 = require("../../handlers/RunHandlers");
const TransportHandlers_1 = require("../../handlers/TransportHandlers");
const DataHandlers_1 = require("../../handlers/DataHandlers");
const QualityHandlers_1 = require("../../handlers/QualityHandlers");
const GitHandlers_1 = require("../../handlers/GitHandlers");
const SystemHandlers_1 = require("../../handlers/SystemHandlers");
function hasLiveConfig() {
    return !!(process.env.SAP_URL && process.env.SAP_USER && process.env.SAP_PASSWORD);
}
function createClient() {
    const client = new abap_adt_api_1.ADTClient(process.env.SAP_URL, process.env.SAP_USER, process.env.SAP_PASSWORD, process.env.SAP_CLIENT || '', process.env.SAP_LANGUAGE || '');
    client.stateful = abap_adt_api_1.session_types.stateful;
    return client;
}
function createHandlers(client) {
    return {
        source: new SourceHandlers_1.SourceHandlers(client),
        object: new ObjectHandlers_1.ObjectHandlers(client),
        run: new RunHandlers_1.RunHandlers(client),
        transport: new TransportHandlers_1.TransportHandlers(client),
        data: new DataHandlers_1.DataHandlers(client),
        quality: new QualityHandlers_1.QualityHandlers(client),
        git: new GitHandlers_1.GitHandlers(client),
        system: new SystemHandlers_1.SystemHandlers(client),
    };
}
/** Parse the JSON response from a handler's success() method. */
function parseResult(result) {
    var _a, _b;
    if ((_b = (_a = result === null || result === void 0 ? void 0 : result.content) === null || _a === void 0 ? void 0 : _a[0]) === null || _b === void 0 ? void 0 : _b.text) {
        return JSON.parse(result.content[0].text);
    }
    return result;
}
