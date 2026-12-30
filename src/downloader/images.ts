import { request } from 'undici';
import debug from 'debug';
import type { APIAttachment, APIMessage, Awaitable } from 'discord.js';
import { safeImageMime } from '../utils/utils';

/**
 * Subset of sharp's `WebpOptions`. `sharp` is an OPTIONAL peer dependency — it is
 * only needed for `.withCompression(..., convertToWebP)`. Typing it locally (instead
 * of `import('sharp')`) means consumers who don't use compression are not forced to
 * install sharp and don't get a "Cannot find module 'sharp'" error when type-checking.
 */
export interface WebpOptions {
    quality?: number;
    alphaQuality?: number;
    lossless?: boolean;
    nearLossless?: boolean;
    smartSubsample?: boolean;
    effort?: number;
    loop?: number;
    delay?: number | number[];
    minSize?: boolean;
    mixed?: boolean;
    force?: boolean;
    [option: string]: unknown;
}

type SharpModule = typeof import('sharp');

/**
 * Callback used to save an image attachment.
 * The returned string is the URL that will be used in the transcript.
 *
 * `undefined` indicates to use the original attachment URL.
 * `null` indicates to not include the attachment in the transcript.
 * `string` indicates to use the returned URL as the attachment URL (base64 or remote image).
 */
export type ResolveImageCallback = (
    attachment: APIAttachment,
    message: APIMessage,
) => Awaitable<string | null | undefined>;

type ImageResult = string | undefined;
type Limiter = (fn: () => Promise<ImageResult>) => Promise<ImageResult>;

const errorText = (err: unknown): unknown => (err as Error | undefined)?.message || err;

// Small inline concurrency limiter — no extra dep
function createLimiter(max: number): Limiter {
    let active = 0;
    const queue: {
        fn: () => Promise<ImageResult>;
        resolve: (value: ImageResult) => void;
        reject: (reason: unknown) => void;
    }[] = [];
    const next = () => {
        if (active >= max || queue.length === 0) return;
        active++;
        const { fn, resolve, reject } = queue.shift()!;
        fn().then(
            (v) => {
                active--;
                resolve(v);
                next();
            },
            (e) => {
                active--;
                reject(e);
                next();
            },
        );
    };
    return (fn) =>
        new Promise((resolve, reject) => {
            queue.push({ fn, resolve, reject });
            next();
        });
}

/**
 * Builder to build a image saving callback.
 */
export class TranscriptImageDownloader {
    private static log = debug('discord-html-transcripts:TranscriptImageDownloader');
    private log = TranscriptImageDownloader.log;
    private maxFileSize?: number;
    private maxConcurrent = 6;
    private compression?: { quality: number; convertToWebP: boolean; options: Omit<WebpOptions, 'quality' | 'force'> };
    private _sharpModule: SharpModule | null = null;
    private _limit: Limiter | null = null;

    /**
     * Sets the maximum file size for *each* individual image.
     * @param size The maximum file size in kilobytes
     */
    withMaxSize(size: number): this {
        this.maxFileSize = size;
        return this;
    }

    /**
     * Sets the maximum number of images downloaded concurrently.
     * @param n Concurrency (default 6)
     */
    withConcurrency(n: number): this {
        this.maxConcurrent = Math.max(1, Number(n) || 1);
        return this;
    }

    /**
     * Sets the compression quality for each image. This requires `sharp` to be installed.
     * Optionally, images can be converted to WebP format which is smaller in size.
     * @param quality The quality of the image (1 lowest - 100 highest). Lower quality means smaller file size.
     * @param convertToWebP Whether to convert the image to WebP format
     */
    withCompression(quality = 80, convertToWebP = false, options: Omit<WebpOptions, 'quality' | 'force'> = {}): this {
        if (quality < 1 || quality > 100) throw new Error('Quality must be between 1 and 100');
        // Hoist the sharp import so we don't pay it per image
        import('sharp')
            .then((s) => {
                this._sharpModule = s;
            })
            .catch((err) => {
                this.log('sharp import failed: %s', errorText(err));
            });
        this.compression = { quality, convertToWebP, options };
        return this;
    }

    /**
     * Builds the image saving callback.
     */
    build(): ResolveImageCallback {
        if (!this._limit) this._limit = createLimiter(this.maxConcurrent);
        const limit = this._limit;
        return async (attachment) => {
            if (!attachment.width || !attachment.height) return undefined;
            if (this.maxFileSize && attachment.size > this.maxFileSize * 1024) return undefined;
            return limit(() => this._fetchOne(attachment));
        };
    }

    private async _fetchOne(attachment: APIAttachment): Promise<ImageResult> {
        this.log('fetch %s %s', attachment.id, attachment.url);
        const response = await request(attachment.url).catch((err) => {
            this.log('download failed for %s: %s', attachment.id, errorText(err));
            return null;
        });
        if (!response) return undefined;
        // SECURITY: only accept success responses — avoid embedding HTML/error bodies as images.
        if (response.statusCode < 200 || response.statusCode >= 300) {
            this.log('non-2xx status for %s: %d', attachment.id, response.statusCode);
            try {
                await response.body.arrayBuffer();
            } catch (_e) {}
            return undefined;
        }
        const rawMime = response.headers['content-type'];
        const mime = safeImageMime(typeof rawMime === 'string' ? rawMime : '', 'image/png');
        const arr = await response.body.arrayBuffer();
        const buffer = Buffer.from(arr);
        // SECURITY: enforce post-download size against the configured cap (metadata-only check is insufficient).
        if (this.maxFileSize && buffer.length > this.maxFileSize * 1024) {
            this.log('payload exceeded cap for %s (%d > %d)', attachment.id, buffer.length, this.maxFileSize * 1024);
            return undefined;
        }
        this.log('fetched %s (%d bytes, mime=%s)', attachment.id, buffer.length, mime);
        if (this.compression) {
            const sharp = this._sharpModule || (this._sharpModule = await import('sharp'));
            this.log('compressing %s with sharp', attachment.id);
            const sharpbuf = await sharp
                .default(buffer)
                .webp({
                    quality: this.compression.quality,
                    force: this.compression.convertToWebP,
                    effort: 2,
                    ...this.compression.options,
                })
                .toBuffer({ resolveWithObject: true });
            return `data:image/${sharpbuf.info.format};base64,${sharpbuf.data.toString('base64')}`;
        }
        return `data:${mime};base64,${buffer.toString('base64')}`;
    }
}
