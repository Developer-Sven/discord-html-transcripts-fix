"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.t = t;
/** The string `key` in the language of the transcript, else in English, else `fallback`. */
function t(context, key, fallback) {
    const dict = context?.i18n?.[context?.lang ?? ''] || context?.i18n?.en || {};
    return dict[key] || fallback || key;
}
//# sourceMappingURL=i18n.js.map