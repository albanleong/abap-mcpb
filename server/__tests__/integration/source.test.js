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
const describeLive = (0, setup_1.hasLiveConfig)() ? describe : describe.skip;
describeLive('abap_get_source (live)', () => {
    let client;
    let handlers;
    beforeAll(() => __awaiter(void 0, void 0, void 0, function* () {
        client = (0, setup_1.createClient)();
        handlers = (0, setup_1.createHandlers)(client);
        yield client.login();
    }), 15000);
    afterAll(() => __awaiter(void 0, void 0, void 0, function* () {
        try {
            yield client.logout();
        }
        catch (_) { }
    }));
    it('reads class source (CLAS)', () => __awaiter(void 0, void 0, void 0, function* () {
        const result = (0, setup_1.parseResult)(yield handlers.source.validateAndHandle('abap_get_source', {
            name: 'CL_ABAP_TYPEDESCR', type: 'CLAS'
        }));
        expect(result.status).toBe('success');
        expect(typeof result.source).toBe('string');
        expect(result.source.length).toBeGreaterThan(0);
    }), 15000);
    it('reads program source (PROG/P)', () => __awaiter(void 0, void 0, void 0, function* () {
        // SAPLSAGG is a standard SAP program that exists on every system
        const result = (0, setup_1.parseResult)(yield handlers.source.validateAndHandle('abap_get_source', {
            name: 'SAPLSAGG', type: 'PROG/I'
        }));
        expect(result.status).toBe('success');
        expect(typeof result.source).toBe('string');
    }), 15000);
});
