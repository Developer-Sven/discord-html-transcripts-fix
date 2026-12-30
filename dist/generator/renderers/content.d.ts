import type { ReactNode } from 'react';
import type { SingleASTNode } from 'simple-markdown';
import type { RenderMessageContext } from '../context';
import { ChannelType } from 'discord.js';
export declare enum RenderType {
    EMBED = 0,
    REPLY = 1,
    NORMAL = 2,
    WEBHOOK = 3
}
export type RenderContentContext = RenderMessageContext & {
    type: RenderType;
    _internal?: {
        largeEmojis?: boolean;
    };
};
/** A node of the parsed markdown; what it holds besides its type depends on that type. */
type AstNode = SingleASTNode;
/**
 * Renders discord markdown content
 * @param content - The content to render
 * @param context - The context to render the content in
 */
export default function MessageContent({ content, context }: {
    content: string;
    context: RenderContentContext;
}): Promise<import("react").JSX.Element>;
export declare function MessageSingleASTNode({ node, context, }: {
    node: AstNode;
    context: RenderContentContext;
}): Promise<ReactNode>;
export declare function getChannelType(channelType: ChannelType): 'channel' | 'voice' | 'thread' | 'forum';
export {};
