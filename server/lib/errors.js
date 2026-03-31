"use strict";
/**
 * SAP ADT error parsing.
 * The ADT API returns errors in several formats — this extracts the human-readable message
 * and detects specific conditions (upgrade mode, session timeout) that need special handling.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseAdtError = parseAdtError;
exports.formatError = formatError;
exports.formatActivationMessages = formatActivationMessages;
function parseAdtError(error) {
    var _a, _b, _c, _d, _e, _f;
    // Extract message from various error shapes
    let rawMessage = ((_b = (_a = error === null || error === void 0 ? void 0 : error.response) === null || _a === void 0 ? void 0 : _a.data) === null || _b === void 0 ? void 0 : _b.message) ||
        ((_d = (_c = error === null || error === void 0 ? void 0 : error.response) === null || _c === void 0 ? void 0 : _c.data) === null || _d === void 0 ? void 0 : _d['message']) ||
        (typeof ((_e = error === null || error === void 0 ? void 0 : error.response) === null || _e === void 0 ? void 0 : _e.data) === 'string' ? error.response.data : '') ||
        (error === null || error === void 0 ? void 0 : error.message) ||
        'Unknown error';
    // SAP ADT returns "I::000" (or similar X::NNN format) when the ADT resource URL is wrong
    // for the object type — typically means "container object has no source endpoint" or "wrong path".
    if (/^[A-Z]+::\d+$/.test(rawMessage.trim())) {
        rawMessage = `SAP ADT returned opaque error code "${rawMessage.trim()}" — this usually means the URL path is wrong for this object type. ` +
            `If you requested source for a FUGR/F (function group), note that function groups are containers with no direct source — ` +
            `use FUGR/I for includes or FUGR/FF for function modules instead.`;
    }
    // SAP rejects writes to system-generated L-prefix includes with this message.
    // The real issue is that you're trying to write to the generated include instead of the FM endpoint.
    if (rawMessage.includes('This syntax cannot be used for an object name') ||
        rawMessage.includes('syntax cannot be used')) {
        rawMessage =
            `SAP rejected the object name — this typically means you are writing to a system-generated ` +
                `L-prefix include (e.g. /DSN/L010BWE_01U01), which is read-only. ` +
                `Write to the parent function module instead using type=FUGR/FF with the fugr parameter.`;
    }
    const msg = rawMessage.toLowerCase();
    const status = (_f = error === null || error === void 0 ? void 0 : error.response) === null || _f === void 0 ? void 0 : _f.status;
    return {
        message: rawMessage,
        isSessionTimeout: msg.includes('session timed out') ||
            msg.includes('session not found') ||
            msg.includes('not logged on') ||
            status === 401,
        isUpgradeMode: msg.includes('adjustment mode') ||
            msg.includes('in adjustment') ||
            msg.includes('upgradeflag'),
        isLocked: msg.includes('already locked') ||
            msg.includes('locked by user') ||
            msg.includes('enqueue'),
        isNotFound: status === 404 ||
            msg.includes('does not exist') ||
            msg.includes('not found'),
        httpStatus: status,
    };
}
/**
 * Format a user-facing error message, surfacing actionable context.
 */
function formatError(operation, error) {
    const info = parseAdtError(error);
    if (info.isUpgradeMode) {
        return (`${operation} failed: object is in SPAU adjustment mode (upgradeFlag=true). ` +
            `This cannot be resolved via ADT — use SPAU_ENH in SAP GUI to clear the adjustment status first.`);
    }
    if (info.isLocked) {
        return (`${operation} failed: object is locked by another user or session. ` +
            `Check SM12 to see who holds the lock, or wait for it to release.`);
    }
    if (info.isNotFound) {
        return (`${operation} failed: object not found. ` +
            `Verify the name, type, and that the object exists on this system. ` +
            `(${info.message})`);
    }
    return `${operation} failed: ${info.message}`;
}
/**
 * Enrich activation message objects with actionable hints.
 * SAP returns messages like "Syntax error in program" with no guidance — add context.
 */
function formatActivationMessages(messages) {
    if (!messages || messages.length === 0)
        return 'Activation failed — no error messages returned.';
    return messages.map((m) => {
        const type = m.type || 'E';
        const raw = m.shortText || m.objDescr || m.text || JSON.stringify(m);
        const text = typeof raw === 'string' ? raw : String(raw);
        const lower = text.toLowerCase();
        let hint = '';
        if (lower.includes('syntax error') || lower.includes('program contains syntax')) {
            hint = ' → Run abap_syntax_check to see the exact error location.';
        }
        else if (lower.includes('inactive') || lower.includes('not active')) {
            hint = ' → Activate the listed dependent objects first, then retry.';
        }
        else if (lower.includes('cannot be used for an object name') || lower.includes('this syntax cannot')) {
            hint = ' → This object type does not support direct source writes via this path. Check the object type is correct.';
        }
        else if (lower.includes('unmasked') || lower.includes('string template')) {
            hint = ' → Pipe characters (|) are ABAP string template delimiters. Escape literal pipes inside templates with \\|, or use CONCATENATE instead of string templates.';
        }
        else if (lower.includes('locked')) {
            hint = ' → Object is locked. Check SM12 for active locks.';
        }
        return `[${type}] ${text}${hint}`;
    }).join('\n');
}
