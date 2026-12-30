import type { Message } from 'discord.js';
import type { RenderMessageContext } from '../context';
import { t } from '../../utils/i18n';
import { UserFlags } from 'discord.js';
import MessageContent, { RenderType } from './content';
import { isForwardMessage } from '../../utils/utils';

export default async function MessageReply({ message, context }: { message: Message; context: RenderMessageContext }) {
    // A forward carries a message reference too (type Forward). It is rendered from
    // its snapshots, not as a reply; treating it as one put a "Message could not be
    // loaded." reply bar on every forwarded message.
    if (!message.reference || isForwardMessage(message)) return null;

    const isCrossGuild = message.reference.guildId !== message.guild?.id;

    // Cross-guild reply: show a placeholder pill instead of silently dropping.
    if (isCrossGuild) {
        return (
            <discord-reply slot="reply" server>
                <em data-i18n="crossServerReply">{t(context, 'crossServerReply', 'Message from another server')}</em>
            </discord-reply>
        );
    }

    const referencedId = message.reference.messageId;
    const referencedMessage = context.messages.find((m) => m.id === referencedId);
    if (!referencedMessage) return <discord-reply slot="reply">Message could not be loaded.</discord-reply>;

    const isCrossPost =
        referencedMessage.reference &&
        !isForwardMessage(referencedMessage) &&
        referencedMessage.reference.guildId !== message.guild?.id;
    const isCommand = !!referencedMessage.interaction;
    // Special-case: replying to a forwarded-only / Components-V2-only message has empty content
    const hasContent = !!referencedMessage.content;
    // messageSnapshots is a discord.js Collection (size), not an array (length).
    // discord.js before 14.16 has none at all; the forward flag still says what it is.
    const snapshots = referencedMessage.messageSnapshots as { size?: number; length?: number } | undefined;
    const snapshotCount = snapshots?.size ?? snapshots?.length ?? 0;
    const hasSnapshot = snapshotCount > 0 || isForwardMessage(referencedMessage);
    const hasComponents = Array.isArray(referencedMessage.components) && referencedMessage.components.length > 0;
    const hasSticker = referencedMessage.stickers?.size > 0;
    const author =
        referencedMessage.member?.nickname ?? referencedMessage.author.displayName ?? referencedMessage.author.username;
    const avatar = referencedMessage.author.avatarURL?.({ size: 32 }) ?? undefined;
    // displayHexColor is '#000000' for members without a colored role; passed on,
    // that would paint the name black on the dark background.
    const memberHex = referencedMessage.member?.displayHexColor;
    const roleColor = memberHex && memberHex !== '#000000' ? memberHex : undefined;
    const op =
        referencedMessage.author.id === (message?.channel as { ownerId?: string | null } | undefined)?.ownerId &&
        message?.channel?.isThread?.();

    return (
        <discord-reply
            slot="reply"
            edited={!isCommand && referencedMessage.editedAt !== null}
            attachment={referencedMessage.attachments.size > 0}
            author={author}
            avatar={avatar} // Props become HTML attributes, whose names HTML lowercases: `roleColor`
            // arrived as `rolecolor`, which the component does not observe, so reply
            // authors never got their role color.
            role-color={roleColor}
            bot={!isCrossPost && referencedMessage.author.bot}
            verified={referencedMessage.author.flags?.has?.(UserFlags.VerifiedBot)}
            op={op}
            server={isCrossPost ?? undefined}
            command={isCommand}
        >
            {hasContent ? (
                <span data-goto={referencedMessage.id} className="reply-inline">
                    <MessageContent
                        content={referencedMessage.content}
                        context={{ ...context, type: RenderType.REPLY }}
                    />
                </span>
            ) : isCommand ? (
                <em data-goto={referencedMessage.id}>Click to see command.</em>
            ) : hasSnapshot ? (
                <em data-goto={referencedMessage.id}>Click to see forwarded message.</em>
            ) : hasComponents ? (
                <em data-goto={referencedMessage.id}>Click to see message.</em>
            ) : hasSticker ? (
                <em data-goto={referencedMessage.id}>Click to see sticker.</em>
            ) : (
                <em data-goto={referencedMessage.id}>Click to see attachment.</em>
            )}
        </discord-reply>
    );
}
