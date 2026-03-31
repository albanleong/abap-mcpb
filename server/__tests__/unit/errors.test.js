"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const errors_1 = require("../../lib/errors");
describe('parseAdtError', () => {
    describe('message extraction', () => {
        it('from response.data.message', () => {
            const info = (0, errors_1.parseAdtError)({ response: { data: { message: 'Object not found' } } });
            expect(info.message).toBe('Object not found');
        });
        it('from string response.data', () => {
            const info = (0, errors_1.parseAdtError)({ response: { data: 'Raw error string' } });
            expect(info.message).toBe('Raw error string');
        });
        it('from error.message', () => {
            const info = (0, errors_1.parseAdtError)({ message: 'Connection refused' });
            expect(info.message).toBe('Connection refused');
        });
        it('defaults to Unknown error for empty object', () => {
            expect((0, errors_1.parseAdtError)({}).message).toBe('Unknown error');
        });
        it('defaults to Unknown error for null', () => {
            expect((0, errors_1.parseAdtError)(null).message).toBe('Unknown error');
        });
        it('defaults to Unknown error for undefined', () => {
            expect((0, errors_1.parseAdtError)(undefined).message).toBe('Unknown error');
        });
    });
    describe('opaque error codes', () => {
        it('enriches I::000', () => {
            const info = (0, errors_1.parseAdtError)({ response: { data: 'I::000' } });
            expect(info.message).toContain('URL path is wrong');
        });
        it('enriches E::123', () => {
            const info = (0, errors_1.parseAdtError)({ response: { data: 'E::123' } });
            expect(info.message).toContain('URL path is wrong');
        });
        it('enriches with FUGR hint', () => {
            const info = (0, errors_1.parseAdtError)({ response: { data: 'I::000' } });
            expect(info.message).toContain('FUGR/I');
        });
        it('does not enrich normal messages', () => {
            const info = (0, errors_1.parseAdtError)({ message: 'Normal error' });
            expect(info.message).not.toContain('URL path is wrong');
        });
    });
    describe('L-prefix include detection', () => {
        it('detects "This syntax cannot be used for an object name"', () => {
            const info = (0, errors_1.parseAdtError)({ message: 'This syntax cannot be used for an object name' });
            expect(info.message).toContain('system-generated');
            expect(info.message).toContain('FUGR/FF');
        });
        it('detects partial match "syntax cannot be used"', () => {
            const info = (0, errors_1.parseAdtError)({ message: 'The syntax cannot be used here' });
            expect(info.message).toContain('system-generated');
        });
    });
    describe('session timeout', () => {
        it('detects "session timed out"', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Session timed out' }).isSessionTimeout).toBe(true);
        });
        it('detects "session not found"', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Session not found' }).isSessionTimeout).toBe(true);
        });
        it('detects "not logged on"', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Not logged on' }).isSessionTimeout).toBe(true);
        });
        it('detects HTTP 401', () => {
            expect((0, errors_1.parseAdtError)({ response: { status: 401 } }).isSessionTimeout).toBe(true);
        });
        it('false for normal errors', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Object not found' }).isSessionTimeout).toBe(false);
        });
    });
    describe('upgrade mode', () => {
        it('detects "adjustment mode"', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Enhancement is in adjustment mode' }).isUpgradeMode).toBe(true);
        });
        it('detects "in adjustment"', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Object is in adjustment' }).isUpgradeMode).toBe(true);
        });
        it('detects "upgradeflag"', () => {
            expect((0, errors_1.parseAdtError)({ message: 'upgradeFlag set' }).isUpgradeMode).toBe(true);
        });
        it('false for normal errors', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Object not found' }).isUpgradeMode).toBe(false);
        });
    });
    describe('locked', () => {
        it('detects "already locked"', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Object already locked' }).isLocked).toBe(true);
        });
        it('detects "locked by user"', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Locked by user PMCF' }).isLocked).toBe(true);
        });
        it('detects "enqueue"', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Enqueue failed' }).isLocked).toBe(true);
        });
        it('false for normal errors', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Object not found' }).isLocked).toBe(false);
        });
    });
    describe('not found', () => {
        it('detects HTTP 404', () => {
            expect((0, errors_1.parseAdtError)({ response: { status: 404 } }).isNotFound).toBe(true);
        });
        it('detects "does not exist"', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Object does not exist' }).isNotFound).toBe(true);
        });
        it('detects "not found"', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Resource not found' }).isNotFound).toBe(true);
        });
        it('false for normal errors', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Syntax error' }).isNotFound).toBe(false);
        });
    });
    describe('httpStatus', () => {
        it('extracts from response', () => {
            expect((0, errors_1.parseAdtError)({ response: { status: 500 } }).httpStatus).toBe(500);
        });
        it('undefined when no response', () => {
            expect((0, errors_1.parseAdtError)({ message: 'Error' }).httpStatus).toBeUndefined();
        });
    });
});
describe('formatError', () => {
    it('upgrade mode → mentions SPAU', () => {
        const result = (0, errors_1.formatError)('abap_delete(FOO)', { message: 'Enhancement is in adjustment mode' });
        expect(result).toContain('SPAU');
        expect(result).toContain('upgradeFlag');
    });
    it('locked → mentions SM12', () => {
        const result = (0, errors_1.formatError)('abap_set_source(FOO)', { message: 'Object already locked' });
        expect(result).toContain('SM12');
    });
    it('not found → mentions verify name', () => {
        const result = (0, errors_1.formatError)('abap_get_source(FOO)', { response: { status: 404 } });
        expect(result).toContain('not found');
        expect(result).toContain('Verify');
    });
    it('generic → includes raw message', () => {
        const result = (0, errors_1.formatError)('abap_search(FOO)', { message: 'Connection reset' });
        expect(result).toContain('Connection reset');
    });
    it('always includes operation name', () => {
        expect((0, errors_1.formatError)('test_op', { message: 'fail' })).toContain('test_op');
    });
});
describe('formatActivationMessages', () => {
    it('handles empty array', () => {
        expect((0, errors_1.formatActivationMessages)([])).toContain('no error messages');
    });
    it('handles null', () => {
        expect((0, errors_1.formatActivationMessages)(null)).toContain('no error messages');
    });
    it('formats type prefix', () => {
        const result = (0, errors_1.formatActivationMessages)([{ type: 'E', shortText: 'Syntax error in line 10' }]);
        expect(result).toContain('[E]');
        expect(result).toContain('Syntax error');
    });
    it('adds syntax check hint', () => {
        const result = (0, errors_1.formatActivationMessages)([{ type: 'E', shortText: 'Program contains syntax errors' }]);
        expect(result).toContain('abap_syntax_check');
    });
    it('adds inactive dependency hint', () => {
        const result = (0, errors_1.formatActivationMessages)([{ type: 'W', shortText: 'Object is not active' }]);
        expect(result).toContain('Activate the listed dependent');
    });
    it('adds pipe/string template hint', () => {
        const result = (0, errors_1.formatActivationMessages)([{ type: 'E', shortText: 'Unmasked symbol | in string template' }]);
        expect(result).toContain('Escape literal pipes');
    });
    it('adds locked hint', () => {
        const result = (0, errors_1.formatActivationMessages)([{ type: 'E', shortText: 'Object is locked' }]);
        expect(result).toContain('SM12');
    });
    it('uses objDescr fallback', () => {
        const result = (0, errors_1.formatActivationMessages)([{ type: 'E', objDescr: 'ZCLAS ZCL_FOO' }]);
        expect(result).toContain('ZCL_FOO');
    });
    it('handles non-string shortText (number)', () => {
        const result = (0, errors_1.formatActivationMessages)([{ type: 'E', shortText: 42 }]);
        expect(result).toContain('[E]');
        expect(result).toContain('42');
        // Should not crash — text.toLowerCase() must work on coerced value
    });
    it('handles non-string shortText (object)', () => {
        const result = (0, errors_1.formatActivationMessages)([{ type: 'E', shortText: { msg: 'nested' } }]);
        expect(result).toContain('[E]');
        // Should not crash
    });
    it('handles message with no text fields (JSON fallback)', () => {
        const result = (0, errors_1.formatActivationMessages)([{ type: 'E' }]);
        expect(result).toContain('[E]');
    });
    it('joins multiple messages with newlines', () => {
        const result = (0, errors_1.formatActivationMessages)([
            { type: 'E', shortText: 'Error one' },
            { type: 'W', shortText: 'Warning two' }
        ]);
        expect(result).toContain('Error one');
        expect(result).toContain('Warning two');
        expect(result.split('\n')).toHaveLength(2);
    });
    it('defaults type to E when missing', () => {
        const result = (0, errors_1.formatActivationMessages)([{ shortText: 'Something failed' }]);
        expect(result).toContain('[E]');
    });
});
