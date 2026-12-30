export declare function clearInlineAssetCache(): void;
/**
 * Replaces the third-party CDN references in a rendered transcript with inline
 * copies — the component runtime and the gg sans font from jsDelivr, the emoji
 * from cdnjs — so the file renders without either.
 *
 * Discord's own CDN is deliberately left alone: avatars always load from it, and
 * attachment images do unless `saveImages` is set.
 *
 * Never throws: if anything cannot be fetched the original reference is kept,
 * which still renders correctly as long as the CDNs are reachable.
 */
export declare function inlineExternalAssets(html: string, options?: {
    timeout?: unknown;
}): Promise<string>;
