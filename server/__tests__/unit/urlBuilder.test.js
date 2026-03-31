"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const urlBuilder_1 = require("../../lib/urlBuilder");
describe('encodeAbapName', () => {
    it('lowercases plain name', () => {
        expect((0, urlBuilder_1.encodeAbapName)('ZCL_TEST')).toBe('zcl_test');
    });
    it('encodes namespace slashes', () => {
        expect((0, urlBuilder_1.encodeAbapName)('/DSN/CL_TEST')).toBe('%2fdsn%2fcl_test');
    });
    it('encodes dollar sign', () => {
        expect((0, urlBuilder_1.encodeAbapName)('$TMP')).toBe('%24tmp');
    });
    it('handles double-namespace object', () => {
        expect((0, urlBuilder_1.encodeAbapName)('/DSN/CL_S4CM_CMB_CONTRACT')).toBe('%2fdsn%2fcl_s4cm_cmb_contract');
    });
    it('throws on empty string', () => {
        expect(() => (0, urlBuilder_1.encodeAbapName)('')).toThrow('Object name is required');
    });
    it('throws on undefined', () => {
        expect(() => (0, urlBuilder_1.encodeAbapName)(undefined)).toThrow();
    });
    it('throws on null', () => {
        expect(() => (0, urlBuilder_1.encodeAbapName)(null)).toThrow();
    });
});
describe('buildObjectUrl', () => {
    // Classes
    it('CLAS', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZCL_TEST', 'CLAS')).toBe('/sap/bc/adt/oo/classes/zcl_test');
    });
    it('CLAS/OC (alias)', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZCL_TEST', 'CLAS/OC')).toBe('/sap/bc/adt/oo/classes/zcl_test');
    });
    it('namespaced CLAS', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('/DSN/CL_TEST', 'CLAS')).toBe('/sap/bc/adt/oo/classes/%2fdsn%2fcl_test');
    });
    // Interfaces
    it('INTF/OI', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZIF_TEST', 'INTF/OI')).toBe('/sap/bc/adt/oo/interfaces/zif_test');
    });
    // Programs
    it('PROG/P', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZPROG', 'PROG/P')).toBe('/sap/bc/adt/programs/programs/zprog');
    });
    it('PROG/I (includes — different path)', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZINCL', 'PROG/I')).toBe('/sap/bc/adt/programs/includes/zincl');
    });
    // Function groups
    it('FUGR/F', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('/DSN/010BWE', 'FUGR/F')).toBe('/sap/bc/adt/functions/groups/%2fdsn%2f010bwe');
    });
    // CDS
    it('DDLS/DF', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('/DSN/C_CPR_SQL_VIEW', 'DDLS/DF')).toBe('/sap/bc/adt/ddic/ddl/sources/%2fdsn%2fc_cpr_sql_view');
    });
    it('DDLX/EX', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZEXT', 'DDLX/EX')).toBe('/sap/bc/adt/ddic/ddlx/sources/zext');
    });
    // DDIC objects
    it('TABL/DT', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZTABLE', 'TABL/DT')).toBe('/sap/bc/adt/ddic/tables/ztable');
    });
    it('TABL/DS (structures)', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZSTRUCT', 'TABL/DS')).toBe('/sap/bc/adt/ddic/structures/zstruct');
    });
    it('DTEL/DE', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZDTEL', 'DTEL/DE')).toBe('/sap/bc/adt/ddic/dataelements/zdtel');
    });
    it('DOMA/DD', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZDOMA', 'DOMA/DD')).toBe('/sap/bc/adt/ddic/domains/zdoma');
    });
    // Access control
    it('DCLS/DL', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZDCLS', 'DCLS/DL')).toBe('/sap/bc/adt/dcls/zdcls');
    });
    // RAP / OData
    it('BDEF', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZBDEF', 'BDEF')).toBe('/sap/bc/adt/bo/behaviordefinitions/zbdef');
    });
    it('SRVD/SRV', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZSRVD', 'SRVD/SRV')).toBe('/sap/bc/adt/srvd/zsrvd');
    });
    it('SRVB/SVB', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZSRVB', 'SRVB/SVB')).toBe('/sap/bc/adt/srvb/zsrvb');
    });
    // Enhancements
    it('ENHO/XHH', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZENHO', 'ENHO/XHH')).toBe('/sap/bc/adt/enhancements/enhoxhh/zenho');
    });
    it('ENHS', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZENHS', 'ENHS')).toBe('/sap/bc/adt/enhancements/spots/zenhs');
    });
    // Packages
    it('DEVC', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZPACKAGE', 'DEVC')).toBe('/sap/bc/adt/packages/zpackage');
    });
    // Message classes
    it('MSAG/N', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZMSG', 'MSAG/N')).toBe('/sap/bc/adt/messageclass/zmsg');
    });
    // Views
    it('VIEW/DV', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZVIEW', 'VIEW/DV')).toBe('/sap/bc/adt/ddic/views/zview');
    });
    // Table types
    it('TTYP', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZTTYP', 'TTYP')).toBe('/sap/bc/adt/ddic/tabletypes/zttyp');
    });
    // Search helps
    it('SHLP', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZSHLP', 'SHLP')).toBe('/sap/bc/adt/ddic/searchhelps/zshlp');
    });
    // Case insensitivity for type
    it('accepts lowercase type', () => {
        expect((0, urlBuilder_1.buildObjectUrl)('ZCL_TEST', 'clas/oc')).toBe('/sap/bc/adt/oo/classes/zcl_test');
    });
    // Error cases
    it('throws on unknown type', () => {
        expect(() => (0, urlBuilder_1.buildObjectUrl)('FOO', 'BOGUS/XX')).toThrow('Unknown object type');
    });
    it('throws on empty name', () => {
        expect(() => (0, urlBuilder_1.buildObjectUrl)('', 'CLAS')).toThrow('Object name is required');
    });
    it('throws on empty type', () => {
        expect(() => (0, urlBuilder_1.buildObjectUrl)('ZCL_TEST', '')).toThrow('Object type is required');
    });
    it('throws on undefined name', () => {
        expect(() => (0, urlBuilder_1.buildObjectUrl)(undefined, 'CLAS')).toThrow();
    });
    it('throws on undefined type', () => {
        expect(() => (0, urlBuilder_1.buildObjectUrl)('ZCL_TEST', undefined)).toThrow();
    });
});
describe('buildSourceUrl', () => {
    it('appends /source/main', () => {
        expect((0, urlBuilder_1.buildSourceUrl)('ZCL_TEST', 'CLAS')).toBe('/sap/bc/adt/oo/classes/zcl_test/source/main');
    });
    it('works with namespaced objects', () => {
        expect((0, urlBuilder_1.buildSourceUrl)('/DSN/CL_TEST', 'CLAS')).toBe('/sap/bc/adt/oo/classes/%2fdsn%2fcl_test/source/main');
    });
    it('propagates errors from buildObjectUrl', () => {
        expect(() => (0, urlBuilder_1.buildSourceUrl)('', 'CLAS')).toThrow();
    });
});
describe('buildFunctionModuleUrl', () => {
    it('builds namespaced FM URL', () => {
        expect((0, urlBuilder_1.buildFunctionModuleUrl)('/DSN/010BWE', '/DSN/010BWE_SC'))
            .toBe('/sap/bc/adt/functions/groups/%2fdsn%2f010bwe/fmodules/%2fdsn%2f010bwe_sc');
    });
    it('builds plain FM URL', () => {
        expect((0, urlBuilder_1.buildFunctionModuleUrl)('ZBILLING', 'ZBILLING_CALC'))
            .toBe('/sap/bc/adt/functions/groups/zbilling/fmodules/zbilling_calc');
    });
});
describe('buildFunctionIncludeUrl', () => {
    it('builds namespaced include URL', () => {
        expect((0, urlBuilder_1.buildFunctionIncludeUrl)('/DSN/010BWE', '/DSN/010BWE_01'))
            .toBe('/sap/bc/adt/functions/groups/%2fdsn%2f010bwe/includes/%2fdsn%2f010bwe_01');
    });
});
describe('buildPackageUrl', () => {
    it('handles $TMP', () => {
        expect((0, urlBuilder_1.buildPackageUrl)('$TMP')).toBe('/sap/bc/adt/packages/%24tmp');
    });
    it('handles namespaced package', () => {
        expect((0, urlBuilder_1.buildPackageUrl)('/DSN/CORE')).toBe('/sap/bc/adt/packages/%2fdsn%2fcore');
    });
    it('handles plain package', () => {
        expect((0, urlBuilder_1.buildPackageUrl)('ZPACKAGE')).toBe('/sap/bc/adt/packages/zpackage');
    });
});
describe('getSupportedTypes', () => {
    const types = (0, urlBuilder_1.getSupportedTypes)();
    it('returns array', () => {
        expect(Array.isArray(types)).toBe(true);
    });
    it('includes major types', () => {
        expect(types).toContain('CLAS');
        expect(types).toContain('PROG');
        expect(types).toContain('DDLS');
        expect(types).toContain('FUGR');
        expect(types).toContain('TABL');
        expect(types).toContain('INTF');
    });
    it('is sorted', () => {
        expect(types).toEqual([...types].sort());
    });
    it('contains only primary types (no slashes)', () => {
        expect(types.every(t => !t.includes('/'))).toBe(true);
    });
});
describe('NESTED_TYPES', () => {
    it('contains FUGR/I and FUGR/FF', () => {
        expect(urlBuilder_1.NESTED_TYPES.has('FUGR/I')).toBe(true);
        expect(urlBuilder_1.NESTED_TYPES.has('FUGR/FF')).toBe(true);
    });
    it('does not contain regular FUGR types', () => {
        expect(urlBuilder_1.NESTED_TYPES.has('FUGR')).toBe(false);
        expect(urlBuilder_1.NESTED_TYPES.has('FUGR/F')).toBe(false);
    });
    it('does not contain non-FUGR types', () => {
        expect(urlBuilder_1.NESTED_TYPES.has('CLAS')).toBe(false);
        expect(urlBuilder_1.NESTED_TYPES.has('PROG/P')).toBe(false);
    });
});
