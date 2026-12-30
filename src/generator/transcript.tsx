import type { RenderMessageContext } from './context';
import { ChannelType, type Message } from 'discord.js';
import { isHiddenChannel } from '../utils/utils';
import MessageContent, { RenderType } from './renderers/content';
import DiscordMessage from './renderers/message';
import { TranscriptHeader } from './renderers/components/TranscriptHeader';

/**
 * The core transcript component.
 * Expects window.$discordMessage.profiles to be set for profile information.
 */
export default async function DiscordMessages({ messages, channel, callbacks, ...options }: RenderMessageContext) {
    const dateSeps = options.dateSeps || [];

    return (
        <discord-messages style={{ minHeight: '100vh' }}>
            <TranscriptHeader
                guildName={channel.isDMBased() ? 'Direct Messages' : channel.guild.name}
                guildIcon={channel.isDMBased() ? undefined : (channel.guild.iconURL({ size: 128 }) ?? undefined)}
                channelName={
                    channel.isDMBased()
                        ? channel.type === ChannelType.DM
                            ? (channel.recipient?.tag ?? 'Unknown Recipient')
                            : 'Unknown Recipient'
                        : channel.name
                }
            >
                {channel.isThread() ? (
                    `Thread channel in ${isHiddenChannel(channel.parent) ? 'Unknown Channel' : (channel.parent?.name ?? 'Unknown Channel')}`
                ) : channel.isDMBased() ? (
                    `Direct Messages`
                ) : channel.isVoiceBased() ? (
                    `Voice Text Channel for ${channel.name}`
                ) : channel.type === ChannelType.GuildCategory ? (
                    `Category Channel`
                ) : 'topic' in channel && channel.topic ? (
                    <MessageContent
                        content={channel.topic}
                        context={{ messages, channel, callbacks, type: RenderType.REPLY, ...options }}
                    />
                ) : (
                    `This is the start of #${channel.name} channel.`
                )}
            </TranscriptHeader>
            {messages.map((message, idx) => [
                dateSeps[idx] && (
                    <div key={`sep-${idx}`} className="dht-date-sep">
                        {dateSeps[idx]}
                    </div>
                ),
                <DiscordMessage
                    key={message.id}
                    message={message}
                    context={{ messages, channel, callbacks, ...options }}
                />,
            ])}
            {renderLegacyFooter(messages, options)}
        </discord-messages>
    );
}

// Legacy "Exported X message(s). Powered by …" footer line.
//
// The new stats footer (see renderStatsFooter in generator/index.js) already
// shows the message count and more. To prevent two footers stacking on the
// same transcript, the legacy footer is now mutually exclusive with the
// stats footer: it ONLY renders when the caller has explicitly disabled the
// stats footer via `statsFooter: false` (or `{ enabled: false }`). Setting
// `footerText` or `poweredBy` alone is no longer enough — that used to
// produce a duplicate footer because the stats footer kept rendering.
function renderLegacyFooter(
    messages: Message[],
    options: Omit<RenderMessageContext, 'messages' | 'channel' | 'callbacks'>,
) {
    const statsDisabled =
        options.statsFooter === false || (options.statsFooter && options.statsFooter.enabled === false);
    if (!statsDisabled) return null;
    const customText =
        typeof options.footerText === 'string' && options.footerText.length > 0
            ? options.footerText
                  .replaceAll('{number}', messages.length.toString())
                  .replaceAll('{s}', messages.length > 1 ? 's' : '')
            : null;
    const wantsPowered = !!options.poweredBy;
    const defaultText = !customText ? `Exported ${messages.length} message${messages.length > 1 ? 's' : ''}.` : null;
    const shown = customText || defaultText;
    if (!shown && !wantsPowered) return null;
    return (
        <div style={{ textAlign: 'center', width: '100%' }}>
            {shown}
            {shown && wantsPowered ? ' ' : null}
            {wantsPowered ? (
                <span style={{ textAlign: 'center' }}>
                    {'Powered by '}
                    <a href="https://github.com/ItzDerock/discord-html-transcripts" style={{ color: 'lightblue' }}>
                        discord-html-transcripts
                    </a>
                    .
                </span>
            ) : null}
        </div>
    );
}
