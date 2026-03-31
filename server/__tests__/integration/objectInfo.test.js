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
describeLive('abap_object_info (live)', () => {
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
    it('returns structure for a class', () => __awaiter(void 0, void 0, void 0, function* () {
        const result = (0, setup_1.parseResult)(yield handlers.object.validateAndHandle('abap_object_info', {
            name: 'CL_ABAP_TYPEDESCR', type: 'CLAS'
        }));
        expect(result.status).toBe('success');
        expect(result.structure).toBeDefined();
        expect(typeof result.upgradeFlag).toBe('boolean');
    }), 15000);
});
