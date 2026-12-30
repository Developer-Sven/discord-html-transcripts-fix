import type { Guild, GuildMember, Message, User } from 'discord.js';
import type { ReactNode } from 'react';
import type { RenderMessageContext } from '../context';
export default function SystemMessage({ message, context }: {
    message: Message;
    context: RenderMessageContext;
}): Promise<import("react").JSX.Element | undefined>;
export declare function Highlight({ children, color, userId }: {
    children: ReactNode;
    color?: string;
    userId?: string;
}): import("react").JSX.Element;
export declare function JoinMessage({ member, fallbackUser, actor, guild, seed, context, }: {
    member: GuildMember | null;
    fallbackUser: User;
    actor?: User | null;
    guild?: Guild | null;
    seed?: string;
    context: RenderMessageContext;
}): (string | import("react").JSX.Element)[];
