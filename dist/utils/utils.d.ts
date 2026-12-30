import type { LooseComponent } from '../generator/context';
import type { Message, MessageReference } from 'discord.js';
export type TimestampFormat = {
    dateFormat: string;
    timeFormat: string;
    now: Date;
};
export declare function isForwardReference(reference: MessageReference | null | undefined): boolean;
export declare function isForwardMessage(message: Message | null | undefined): boolean;
export declare function isLibraryStructure(value: unknown): boolean;
export declare function resolveTimestampFormat(options?: {
    dateFormat?: unknown;
    timeFormat?: unknown;
    now?: unknown;
} | null): TimestampFormat;
export declare function formatMessageTimestamp(value: Date | string | number | null | undefined, format?: TimestampFormat | null, yesterdayTemplate?: string): string | undefined;
export declare function isDefined<T>(value: T | undefined | null): value is T;
/**
 * Returns a tuple of [bytes (i.e. 1024), bytesUnit (i.e. KB)]
 */
export declare function formatBytes(bytes: number | null | undefined, decimals?: number): [number, string];
export declare function parseDiscordEmoji(emoji: {
    id?: string | null;
    name?: string | null;
    animated?: boolean | null;
} | null | undefined): string;
/**
 * Converts a stream to a string
 * @param stream - The stream to convert
 */
export declare function streamToString(stream: NodeJS.ReadableStream): Promise<string>;
/**
 * JSON.stringify safe to embed in <script>. Escapes <, >, &, U+2028, U+2029.
 */
export declare function safeJsonForScript(obj: unknown): string;
export declare function safeHref(url: unknown): string;
export declare function safeImageSrc(url: unknown): string | undefined;
export declare function safeLinkHref(url: unknown): string | undefined;
export declare function truncateText(text: string, max: number): string;
export declare function describeError(err: unknown): string;
export declare function safeColor<F extends string | null | undefined = string>(c: unknown, fallback?: F | string): string | F;
export declare function safeImageMime(mime: unknown, fallback?: string): string;
export declare function componentField(component: any, name: string): any;
export declare function embedComponents(embed: any): LooseComponent[];
export declare function isHiddenChannel(channel: unknown): boolean;
export declare function escapeHtml(str: unknown): string;
