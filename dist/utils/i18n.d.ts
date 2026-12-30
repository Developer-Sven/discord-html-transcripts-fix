export type Dictionaries = Record<string, Record<string, string>>;
/** The string `key` in the language of the transcript, else in English, else `fallback`. */
export declare function t(context: {
    lang?: string;
    i18n?: Partial<Dictionaries>;
} | null | undefined, key: string, fallback?: string): string;
