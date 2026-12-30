// `sharp` is an optional peer dependency and not installed here. Only what the image
// downloader uses is described, so building this package does not need it.
declare module 'sharp' {
    export default function sharp(input: Buffer): {
        webp(options: Record<string, unknown>): {
            toBuffer(options: { resolveWithObject: true }): Promise<{ data: Buffer; info: { format: string } }>;
        };
    };
}
