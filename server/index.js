#!/usr/bin/env node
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AbapAdtServer = void 0;
const dotenv_1 = require("dotenv");
const index_js_1 = require("@modelcontextprotocol/sdk/server/index.js");
const stdio_js_1 = require("@modelcontextprotocol/sdk/server/stdio.js");
const streamableHttp_js_1 = require("@modelcontextprotocol/sdk/server/streamableHttp.js");
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const abap_adt_api_1 = require("abap-adt-api");
const http_1 = require("http");
const crypto_1 = require("crypto");
const path_1 = __importDefault(require("path"));
const url_1 = require("url");
const SourceHandlers_js_1 = require("./handlers/SourceHandlers.js");
const ObjectHandlers_js_1 = require("./handlers/ObjectHandlers.js");
const RunHandlers_js_1 = require("./handlers/RunHandlers.js");
const TransportHandlers_js_1 = require("./handlers/TransportHandlers.js");
const DataHandlers_js_1 = require("./handlers/DataHandlers.js");
const QualityHandlers_js_1 = require("./handlers/QualityHandlers.js");
const GitHandlers_js_1 = require("./handlers/GitHandlers.js");
const SystemHandlers_js_1 = require("./handlers/SystemHandlers.js");
const loginPage_js_1 = require("./auth/loginPage.js");
(0, dotenv_1.config)({ path: path_1.default.resolve(__dirname, '../.env') });
class AbapAdtServer extends index_js_1.Server {
    constructor(sapUrl, sapUser, sapPassword, sapClient, sapLanguage) {
        super({ name: 'abap-mcpb', version: '2.0.0' }, { capabilities: { tools: {} } });
        const url = sapUrl || process.env.SAP_URL;
        const user = sapUser || process.env.SAP_USER;
        const pass = sapPassword || process.env.SAP_PASSWORD;
        const client = sapClient || process.env.SAP_CLIENT;
        const language = sapLanguage || process.env.SAP_LANGUAGE;
        if (!url)
            throw new Error('SAP_URL is required.');
        if (!user || !pass)
            throw new Error('SAP_USER and SAP_PASSWORD are required.');
        this.adtClient = new abap_adt_api_1.ADTClient(url, user, pass, client, language);
        this.adtClient.stateful = abap_adt_api_1.session_types.stateful;
        this.sourceHandlers = new SourceHandlers_js_1.SourceHandlers(this.adtClient);
        this.objectHandlers = new ObjectHandlers_js_1.ObjectHandlers(this.adtClient);
        this.runHandlers = new RunHandlers_js_1.RunHandlers(this.adtClient);
        this.transportHandlers = new TransportHandlers_js_1.TransportHandlers(this.adtClient);
        this.dataHandlers = new DataHandlers_js_1.DataHandlers(this.adtClient);
        this.qualityHandlers = new QualityHandlers_js_1.QualityHandlers(this.adtClient);
        this.gitHandlers = new GitHandlers_js_1.GitHandlers(this.adtClient);
        this.systemHandlers = new SystemHandlers_js_1.SystemHandlers(this.adtClient);
        const elicitFn = (params) => this.elicitInput(params);
        for (const handler of this.allHandlers()) {
            handler.setElicit(elicitFn);
        }
        this.setupHandlers();
    }
    allHandlers() {
        return [
            this.sourceHandlers, this.objectHandlers, this.runHandlers,
            this.transportHandlers, this.dataHandlers, this.qualityHandlers,
            this.gitHandlers, this.systemHandlers,
        ];
    }
    setupHandlers() {
        this.setRequestHandler(types_js_1.ListToolsRequestSchema, () => __awaiter(this, void 0, void 0, function* () {
            return ({
                tools: this.allHandlers().flatMap(h => h.getTools())
            });
        }));
        this.setRequestHandler(types_js_1.CallToolRequestSchema, (request) => __awaiter(this, void 0, void 0, function* () {
            const { name, arguments: args } = request.params;
            for (const handler of this.allHandlers()) {
                const tools = handler.getTools().map(t => t.name);
                if (tools.includes(name)) {
                    try {
                        const result = yield handler.validateAndHandle(name, args || {});
                        if (result === null || result === void 0 ? void 0 : result.content)
                            return result;
                        return {
                            content: [{
                                    type: 'text',
                                    text: JSON.stringify(result, (_, v) => typeof v === 'bigint' ? v.toString() : v, 2)
                                }]
                        };
                    }
                    catch (error) {
                        if (error instanceof types_js_1.McpError)
                            throw error;
                        throw new types_js_1.McpError(types_js_1.ErrorCode.InternalError, error.message || 'Unknown error');
                    }
                }
            }
            throw new types_js_1.McpError(types_js_1.ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
        }));
    }
    /** Run in stdio mode (default). Requires SAP_USER/SAP_PASSWORD in env. */
    runStdio() {
        return __awaiter(this, void 0, void 0, function* () {
            const transport = new stdio_js_1.StdioServerTransport();
            yield this.connect(transport);
            const clientCaps = this.getClientCapabilities();
            console.error('abap-mcpb v2.0 running on stdio');
            console.error('Client capabilities:', JSON.stringify(clientCaps, null, 2));
            process.on('SIGINT', () => __awaiter(this, void 0, void 0, function* () { yield this.close(); process.exit(0); }));
            process.on('SIGTERM', () => __awaiter(this, void 0, void 0, function* () { yield this.close(); process.exit(0); }));
        });
    }
}
exports.AbapAdtServer = AbapAdtServer;
function parseFormBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', (chunk) => chunks.push(chunk));
        req.on('end', () => {
            const body = Buffer.concat(chunks).toString();
            const params = {};
            for (const pair of body.split('&')) {
                const [key, val] = pair.split('=').map(decodeURIComponent);
                if (key)
                    params[key] = val || '';
            }
            resolve(params);
        });
        req.on('error', reject);
    });
}
function runHttp() {
    return __awaiter(this, void 0, void 0, function* () {
        const sapUrl = process.env.SAP_URL;
        if (!sapUrl)
            throw new Error('SAP_URL is required even in HTTP mode (all users connect to the same SAP system).');
        const port = parseInt(process.env.MCP_HTTP_PORT || '3000', 10);
        const mcpPath = process.env.MCP_HTTP_PATH || '/mcp';
        const sapClient = process.env.SAP_CLIENT;
        const sapLanguage = process.env.SAP_LANGUAGE;
        // Shared service account (optional fallback — if SAP_USER + SAP_PASSWORD are set, skip login page)
        const sharedUser = process.env.SAP_USER;
        const sharedPass = process.env.SAP_PASSWORD;
        const requireLogin = !sharedUser || !sharedPass;
        const sessions = new Map();
        // Pending sessions: MCP handshake done, but user hasn't logged in yet
        const pendingSessions = new Map();
        // Session → SAP credentials (set after user logs in via /login)
        const sessionCredentials = new Map();
        if (requireLogin) {
            console.error('[HTTP] Per-user auth mode: users will log in via /login page');
        }
        else {
            console.error(`[HTTP] Shared service account mode: ${sharedUser}`);
        }
        const httpServer = (0, http_1.createServer)((req, res) => __awaiter(this, void 0, void 0, function* () {
            var _a;
            const reqUrl = new url_1.URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
            // CORS
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type, mcp-session-id');
            res.setHeader('Access-Control-Expose-Headers', 'mcp-session-id');
            if (req.method === 'OPTIONS') {
                res.writeHead(204);
                res.end();
                return;
            }
            // ── Health check ──
            if (reqUrl.pathname === '/health') {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    status: 'ok',
                    sessions: sessions.size,
                    pendingLogins: pendingSessions.size,
                    authMode: requireLogin ? 'per-user' : 'shared'
                }));
                return;
            }
            // ── Login page (GET) ──
            if (reqUrl.pathname === '/login' && req.method === 'GET') {
                const sessionId = reqUrl.searchParams.get('session') || '';
                res.writeHead(200, { 'Content-Type': 'text/html' });
                res.end((0, loginPage_js_1.renderLoginPage)(sapUrl, sessionId));
                return;
            }
            // ── Login submit (POST) ──
            if (reqUrl.pathname === '/login' && req.method === 'POST') {
                const body = yield parseFormBody(req);
                const sessionId = body.session || '';
                const username = (_a = body.username) === null || _a === void 0 ? void 0 : _a.trim();
                const password = body.password;
                if (!username || !password) {
                    res.writeHead(200, { 'Content-Type': 'text/html' });
                    res.end((0, loginPage_js_1.renderLoginPage)(sapUrl, sessionId, 'Username and password are required.'));
                    return;
                }
                // Validate credentials by attempting an ADT login
                try {
                    const testClient = new abap_adt_api_1.ADTClient(sapUrl, username, password, sapClient, sapLanguage);
                    testClient.stateful = abap_adt_api_1.session_types.stateful;
                    yield testClient.login();
                    yield testClient.logout();
                }
                catch (e) {
                    res.writeHead(200, { 'Content-Type': 'text/html' });
                    res.end((0, loginPage_js_1.renderLoginPage)(sapUrl, sessionId, `SAP login failed: ${e.message || 'Invalid credentials'}`));
                    return;
                }
                // Store credentials for this session
                sessionCredentials.set(sessionId, { user: username, password });
                console.error(`[HTTP] User ${username} authenticated for session ${sessionId}`);
                // If there's a pending session, promote it to active
                const pending = pendingSessions.get(sessionId);
                if (pending) {
                    try {
                        const server = new AbapAdtServer(sapUrl, username, password, sapClient, sapLanguage);
                        yield server.connect(pending.transport);
                        sessions.set(sessionId, { transport: pending.transport, server });
                        pendingSessions.delete(sessionId);
                        console.error(`[HTTP] Session ${sessionId} activated for ${username} (${sessions.size} active)`);
                    }
                    catch (err) {
                        console.error(`[HTTP] Failed to activate session ${sessionId}: ${err.message}`);
                    }
                }
                res.writeHead(200, { 'Content-Type': 'text/html' });
                res.end((0, loginPage_js_1.renderLoginSuccess)());
                return;
            }
            // ── MCP endpoint ──
            if (reqUrl.pathname !== mcpPath && !reqUrl.pathname.startsWith(mcpPath + '?')) {
                res.writeHead(404);
                res.end('Not found');
                return;
            }
            const sessionId = req.headers['mcp-session-id'];
            // Existing active session
            if (sessionId && sessions.has(sessionId)) {
                yield sessions.get(sessionId).transport.handleRequest(req, res);
                return;
            }
            // Invalid session
            if (sessionId && !sessions.has(sessionId) && !pendingSessions.has(sessionId)) {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Session not found' }));
                return;
            }
            // New session
            const transport = new streamableHttp_js_1.StreamableHTTPServerTransport({
                sessionIdGenerator: () => (0, crypto_1.randomUUID)(),
            });
            if (!requireLogin) {
                // Shared service account — create server immediately
                const server = new AbapAdtServer(sapUrl, sharedUser, sharedPass, sapClient, sapLanguage);
                yield server.connect(transport);
                transport.onclose = () => {
                    if (transport.sessionId) {
                        sessions.delete(transport.sessionId);
                        console.error(`[HTTP] Session closed: ${transport.sessionId} (${sessions.size} active)`);
                    }
                };
                yield transport.handleRequest(req, res);
                if (transport.sessionId) {
                    sessions.set(transport.sessionId, { transport, server });
                    console.error(`[HTTP] New session: ${transport.sessionId} [${sharedUser}] (${sessions.size} active)`);
                }
            }
            else {
                // Per-user auth — check if credentials were already provided
                // (This handles the case where the user logged in before starting the MCP session)
                // For now, create the server with credentials if available, otherwise
                // the session will need to be established after login.
                //
                // The MCP handshake needs a connected server. We create a temporary one
                // to handle the init, then the user logs in, and we have the credentials
                // for subsequent tool calls.
                // We need to handle the initial handshake. Create a server with dummy creds
                // that will fail on tool calls but succeed on init/listTools.
                // After the user logs in, we'll replace it with a real one.
                // Actually: create the MCP server without SAP creds — it will list tools fine.
                // Tool calls will fail with "open /login to connect" until creds are provided.
                const server = new AbapAdtServer(sapUrl, 'PENDING', 'PENDING', sapClient, sapLanguage);
                yield server.connect(transport);
                transport.onclose = () => {
                    if (transport.sessionId) {
                        sessions.delete(transport.sessionId);
                        pendingSessions.delete(transport.sessionId);
                        sessionCredentials.delete(transport.sessionId);
                        console.error(`[HTTP] Session closed: ${transport.sessionId}`);
                    }
                };
                yield transport.handleRequest(req, res);
                if (transport.sessionId) {
                    // Check if user already logged in (race condition: login before MCP connect)
                    const creds = sessionCredentials.get(transport.sessionId);
                    if (creds) {
                        const realServer = new AbapAdtServer(sapUrl, creds.user, creds.password, sapClient, sapLanguage);
                        yield realServer.connect(transport);
                        sessions.set(transport.sessionId, { transport, server: realServer });
                        console.error(`[HTTP] New session: ${transport.sessionId} [${creds.user}] (${sessions.size} active)`);
                    }
                    else {
                        pendingSessions.set(transport.sessionId, { transport, sessionId: transport.sessionId });
                        console.error(`[HTTP] Pending login: ${transport.sessionId} — user must visit /login?session=${transport.sessionId}`);
                    }
                }
            }
        }));
        httpServer.listen(port, () => {
            console.error(`abap-mcpb v2.0 running on http://0.0.0.0:${port}${mcpPath}`);
            console.error(`Login page: http://0.0.0.0:${port}/login`);
            console.error(`Health check: http://0.0.0.0:${port}/health`);
            console.error(`SAP system: ${sapUrl}`);
            if (requireLogin) {
                console.error('Auth mode: per-user (users log in via /login page)');
            }
            else {
                console.error(`Auth mode: shared service account (${sharedUser})`);
            }
        });
        process.on('SIGINT', () => { httpServer.close(); process.exit(0); });
        process.on('SIGTERM', () => { httpServer.close(); process.exit(0); });
    });
}
// ─── Global error handlers (visible in Claude Desktop logs via stderr) ───────
process.on('uncaughtException', (err) => {
    console.error('[abap-mcpb] FATAL uncaughtException:', err.message);
    console.error(err.stack);
    process.exit(1);
});
process.on('unhandledRejection', (reason) => {
    console.error('[abap-mcpb] FATAL unhandledRejection:', reason);
});
// ─── Entry point ────────────────────────────────────────────────────────────
console.error('[abap-mcpb] Starting... ENV check:', {
    SAP_URL: process.env.SAP_URL ? 'SET' : 'MISSING',
    SAP_USER: process.env.SAP_USER ? 'SET' : 'MISSING',
    SAP_PASSWORD: process.env.SAP_PASSWORD ? 'SET (hidden)' : 'MISSING',
    SAP_CLIENT: process.env.SAP_CLIENT || '(not set)',
    SAP_LANGUAGE: process.env.SAP_LANGUAGE || '(not set)',
    NODE_TLS_REJECT_UNAUTHORIZED: process.env.NODE_TLS_REJECT_UNAUTHORIZED || '(not set)',
    MCP_TRANSPORT: process.env.MCP_TRANSPORT || 'stdio (default)',
});
const mode = process.env.MCP_TRANSPORT || 'stdio';
if (mode === 'http') {
    runHttp().catch(console.error);
}
else {
    // Stdio mode — requires SAP_USER + SAP_PASSWORD in env
    try {
        const server = new AbapAdtServer();
        server.runStdio().catch((err) => {
            console.error('[abap-mcpb] runStdio failed:', err.message);
            console.error(err.stack);
            process.exit(1);
        });
    }
    catch (err) {
        console.error('[abap-mcpb] Failed to create server:', err.message);
        console.error(err.stack);
        process.exit(1);
    }
}
