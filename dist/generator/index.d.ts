import type { RenderMessageContext } from './context';
import { Readable } from 'stream';
export type { RenderMessageContext } from './context';
export default function render({ messages, channel, callbacks, ...options }: RenderMessageContext): Promise<string | Readable>;
export declare function renderToStream(args: RenderMessageContext): Promise<Readable>;
