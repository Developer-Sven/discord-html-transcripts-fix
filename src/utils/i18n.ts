export type Dictionaries = Record<string, Record<string, string>>;

/** The string `key` in the language of the transcript, else in English, else `fallback`. */
export function t(
    context: { lang?: string; i18n?: Partial<Dictionaries> } | null | undefined,
    key: string,
    fallback?: string,
): string {
    const dict = context?.i18n?.[context?.lang ?? ''] || context?.i18n?.en || {};
    return dict[key] || fallback || key;
}
