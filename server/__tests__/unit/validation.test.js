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
const SourceHandlers_1 = require("../../handlers/SourceHandlers");
const ObjectHandlers_1 = require("../../handlers/ObjectHandlers");
const RunHandlers_1 = require("../../handlers/RunHandlers");
const TransportHandlers_1 = require("../../handlers/TransportHandlers");
const DataHandlers_1 = require("../../handlers/DataHandlers");
const QualityHandlers_1 = require("../../handlers/QualityHandlers");
const GitHandlers_1 = require("../../handlers/GitHandlers");
const SystemHandlers_1 = require("../../handlers/SystemHandlers");
/**
 * Collect all tool definitions without a real ADT client.
 * getTools() returns static definitions — no client needed.
 */
function getAllTools() {
    const entries = [
        { name: 'SourceHandlers', cls: SourceHandlers_1.SourceHandlers },
        { name: 'ObjectHandlers', cls: ObjectHandlers_1.ObjectHandlers },
        { name: 'RunHandlers', cls: RunHandlers_1.RunHandlers },
        { name: 'TransportHandlers', cls: TransportHandlers_1.TransportHandlers },
        { name: 'DataHandlers', cls: DataHandlers_1.DataHandlers },
        { name: 'QualityHandlers', cls: QualityHandlers_1.QualityHandlers },
        { name: 'GitHandlers', cls: GitHandlers_1.GitHandlers },
        { name: 'SystemHandlers', cls: SystemHandlers_1.SystemHandlers },
    ];
    const result = [];
    for (const { name, cls } of entries) {
        const handler = new cls(null);
        for (const tool of handler.getTools()) {
            result.push({ handlerName: name, tool, handler });
        }
    }
    return result;
}
describe('tool definitions: structural integrity', () => {
    const allTools = getAllTools();
    it('every tool has a non-empty name', () => {
        for (const { tool } of allTools) {
            expect(typeof tool.name).toBe('string');
            expect(tool.name.length).toBeGreaterThan(0);
        }
    });
    it('every tool has a non-empty description', () => {
        for (const { tool } of allTools) {
            expect(typeof tool.description).toBe('string');
            expect(tool.description.length).toBeGreaterThan(0);
        }
    });
    it('every tool has inputSchema.type = "object"', () => {
        for (const { tool } of allTools) {
            expect(tool.inputSchema.type).toBe('object');
        }
    });
    it('no duplicate tool names across all handlers', () => {
        const names = allTools.map(({ tool }) => tool.name);
        expect(names.length).toBe(new Set(names).size);
    });
    it('required fields are all listed in properties', () => {
        for (const { tool } of allTools) {
            const required = tool.inputSchema.required || [];
            const props = Object.keys(tool.inputSchema.properties || {});
            for (const field of required) {
                expect(props).toContain(field);
            }
        }
    });
    it('total tool count matches expected', () => {
        // Update this if tools are added or removed
        expect(allTools.length).toBeGreaterThanOrEqual(20);
    });
});
describe('validateAndHandle: missing required params produce clean errors', () => {
    const allTools = getAllTools();
    // For each tool that has required fields, verify that calling with {} throws
    // a clean McpError mentioning "missing required parameter" and the field names.
    for (const { tool, handler } of allTools) {
        const required = tool.inputSchema.required || [];
        if (required.length === 0)
            continue;
        it(`${tool.name}: rejects empty args`, () => __awaiter(void 0, void 0, void 0, function* () {
            yield expect(handler.validateAndHandle(tool.name, {}))
                .rejects.toThrow(/missing required parameter/);
        }));
        it(`${tool.name}: error lists all missing field names`, () => __awaiter(void 0, void 0, void 0, function* () {
            try {
                yield handler.validateAndHandle(tool.name, {});
                fail('Should have thrown');
            }
            catch (e) {
                for (const field of required) {
                    expect(e.message).toContain(field);
                }
            }
        }));
        // Verify that passing ONE required field still reports the others as missing
        if (required.length > 1) {
            it(`${tool.name}: partial args still reports remaining missing fields`, () => __awaiter(void 0, void 0, void 0, function* () {
                const partial = { [required[0]]: 'test_value' };
                try {
                    yield handler.validateAndHandle(tool.name, partial);
                    fail('Should have thrown');
                }
                catch (e) {
                    // The first required field should NOT be in the error
                    // The remaining should be listed
                    for (const field of required.slice(1)) {
                        expect(e.message).toContain(field);
                    }
                }
            }));
        }
    }
});
describe('validateAndHandle: tools with no required fields', () => {
    const allTools = getAllTools();
    const noRequired = allTools.filter(({ tool }) => (tool.inputSchema.required || []).length === 0);
    for (const { tool, handler } of noRequired) {
        it(`${tool.name}: accepts empty args without validation error`, () => __awaiter(void 0, void 0, void 0, function* () {
            // This will proceed past validation to the handler, which will likely fail
            // because the ADT client is null. The key assertion: it does NOT throw a
            // "missing required parameter" error.
            try {
                yield handler.validateAndHandle(tool.name, {});
            }
            catch (e) {
                expect(e.message).not.toContain('missing required parameter');
            }
        }));
    }
});
