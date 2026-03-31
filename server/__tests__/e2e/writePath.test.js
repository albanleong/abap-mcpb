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
const setup_1 = require("../helpers/setup");
const describeE2E = (0, setup_1.hasLiveConfig)() ? describe : describe.skip;
describeE2E('write path: PROG lifecycle', () => {
    let client;
    let handlers;
    // Unique name to avoid collisions
    const progName = `ZMCPTEST${Date.now().toString(36).toUpperCase().slice(-6)}`;
    beforeAll(() => __awaiter(void 0, void 0, void 0, function* () {
        client = (0, setup_1.createClient)();
        handlers = (0, setup_1.createHandlers)(client);
        yield client.login();
    }), 30000);
    afterAll(() => __awaiter(void 0, void 0, void 0, function* () {
        // Best-effort cleanup — delete the test program even if a test failed
        try {
            yield handlers.object.validateAndHandle('abap_delete', { name: progName, type: 'PROG/P' });
        }
        catch (_) { }
        try {
            yield client.logout();
        }
        catch (_) { }
    }), 30000);
    it('step 1: create program in $TMP', () => __awaiter(void 0, void 0, void 0, function* () {
        const result = (0, setup_1.parseResult)(yield handlers.object.validateAndHandle('abap_create', {
            name: progName,
            type: 'PROG/P',
            package: '$TMP',
            description: 'MCP regression test - safe to delete'
        }));
        expect(result.status).toBe('success');
        expect(result.name).toBe(progName);
    }), 30000);
    it('step 2: write source', () => __awaiter(void 0, void 0, void 0, function* () {
        const source = `REPORT ${progName.toLowerCase()}.\nWRITE: / 'MCP regression test passed'.`;
        const result = (0, setup_1.parseResult)(yield handlers.source.validateAndHandle('abap_set_source', {
            name: progName,
            type: 'PROG/P',
            source
        }));
        expect(result.status).toBe('success');
    }), 30000);
    it('step 3: syntax check passes', () => __awaiter(void 0, void 0, void 0, function* () {
        const result = (0, setup_1.parseResult)(yield handlers.quality.validateAndHandle('abap_syntax_check', {
            name: progName,
            type: 'PROG/P'
        }));
        expect(result.status).toBe('success');
    }), 30000);
    it('step 4: activate', () => __awaiter(void 0, void 0, void 0, function* () {
        const result = (0, setup_1.parseResult)(yield handlers.object.validateAndHandle('abap_activate', {
            name: progName,
            type: 'PROG/P'
        }));
        expect(result.status).toBe('success');
        expect(result.activated).toBe(true);
    }), 30000);
    it('step 5: delete', () => __awaiter(void 0, void 0, void 0, function* () {
        const result = (0, setup_1.parseResult)(yield handlers.object.validateAndHandle('abap_delete', {
            name: progName,
            type: 'PROG/P'
        }));
        expect(result.status).toBe('success');
    }), 30000);
    it('step 6: confirm deletion (search returns 0)', () => __awaiter(void 0, void 0, void 0, function* () {
        const result = (0, setup_1.parseResult)(yield handlers.object.validateAndHandle('abap_search', {
            query: progName
        }));
        expect(result.count).toBe(0);
    }), 15000);
});
