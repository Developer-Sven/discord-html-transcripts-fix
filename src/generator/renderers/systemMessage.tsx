import type { Guild, GuildMember, Message, User } from 'discord.js';
import type { HTMLAttributes, ReactNode } from 'react';
import type { RenderMessageContext } from '../context';
import { t } from '../../utils/i18n';
import { MessageType } from 'discord.js';
import { formatMessageTimestamp, isHiddenChannel } from '../../utils/utils';
import MessageContent, { RenderType } from './content';

export default async function SystemMessage({ message, context }: { message: Message; context: RenderMessageContext }) {
    const author = message.author;
    const authorName = author?.displayName ?? author?.username ?? 'Unknown';
    const color = message.member?.roles?.color?.hexColor;
    const authorId = author?.id;
    const ctx = context || {};
    // Preformatted for the same reason as in message.js: skyra only formats real
    // Date objects, and an attribute always arrives as a string — so an ISO value
    // was rendered verbatim. This also keeps system messages worded like the
    // regular ones (today / yesterday / full date).
    const ts = formatMessageTimestamp(
        message.createdAt,
        ctx.timestampFormat,
        t(ctx, 'yesterdayAt', 'Yesterday at {time}'),
    );

    switch (message.type) {
        case MessageType.RecipientAdd:
        case MessageType.UserJoin:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="join">
                    <JoinMessage
                        member={message.member}
                        fallbackUser={author}
                        actor={message.actor}
                        guild={message.guild}
                        seed={message.id}
                        context={ctx}
                    />
                </discord-system-message>
            );

        case MessageType.ChannelPinnedMessage: {
            const refId = message.reference?.messageId;
            // Discord renders this as: "{user} pinned {a message} to this channel."
            // where "a message" is the clickable jump link. The i18n key `pinned`
            // accepts a `{message}` placeholder; if absent (legacy dict), we fall
            // back to flat text + a trailing " (jump)".
            const template = t(ctx, 'pinned', 'pinned {message} to this channel.');
            const linkLabel = t(ctx, 'pinnedLink', 'a message');
            const linkEl = refId ? (
                <i data-goto={refId} className="dht-jump" role="button" tabIndex={0}>
                    {linkLabel}
                </i>
            ) : (
                <strong>{linkLabel}</strong>
            );
            const parts = template.includes('{message}') ? template.split('{message}') : null;
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="pin">
                    {parts ? (
                        <>
                            <Highlight color={color} userId={authorId}>
                                {authorName}
                            </Highlight>{' '}
                            {parts[0]}
                            {linkEl}
                            {parts[1]}
                        </>
                    ) : (
                        <>
                            <Highlight color={color} userId={authorId}>
                                {authorName}
                            </Highlight>{' '}
                            <span data-i18n="pinned">{template}</span>
                            {refId ? (
                                <i data-goto={refId} className="dht-jump" role="button" tabIndex={0}>
                                    {' (jump)'}
                                </i>
                            ) : null}
                        </>
                    )}
                </discord-system-message>
            );
        }

        case MessageType.GuildBoost:
        case MessageType.GuildBoostTier1:
        case MessageType.GuildBoostTier2:
        case MessageType.GuildBoostTier3:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="boost">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>{' '}
                    <span data-i18n="boosted">{t(ctx, 'boosted', 'boosted the server!')}</span>
                </discord-system-message>
            );

        case MessageType.ThreadStarterMessage:
        case MessageType.ThreadCreated: {
            const refId = message.reference?.messageId;
            const label = message.content || 'New thread';
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="thread">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>{' '}
                    <span data-i18n="threadStarted">{t(ctx, 'threadStarted', 'started a thread:')}</span>{' '}
                    {refId ? (
                        <i data-goto={refId} className="dht-jump" role="button" tabIndex={0}>
                            {label}
                        </i>
                    ) : (
                        <i>{label}</i>
                    )}
                </discord-system-message>
            );
        }

        case MessageType.ChannelNameChange:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="edit">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>{' '}
                    <span data-i18n="changedChannelName">
                        {t(ctx, 'changedChannelName', 'changed the channel name:')}
                    </span>{' '}
                    <strong>{message.content}</strong>
                </discord-system-message>
            );

        case MessageType.ChannelIconChange:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="edit">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>{' '}
                    <span data-i18n="changedChannelIcon">
                        {t(ctx, 'changedChannelIcon', 'changed the channel icon.')}
                    </span>
                </discord-system-message>
            );

        case MessageType.ChatInputCommand:
        case MessageType.ContextMenuCommand: {
            const cmd = message.interaction?.commandName ? '/' + message.interaction.commandName : 'a command';
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="call">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>{' '}
                    <span data-i18n="usedCommand">{t(ctx, 'usedCommand', 'used')}</span> <strong>{cmd}</strong>
                </discord-system-message>
            );
        }

        case MessageType.Call:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="call">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>{' '}
                    <span data-i18n="startedCall">{t(ctx, 'startedCall', 'started a call.')}</span>
                </discord-system-message>
            );

        case MessageType.ChannelFollowAdd: {
            const followText = t(ctx, 'addedFollow', 'added {target} to follow this channel.');
            const parts = followText.split('{target}');
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="edit">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>{' '}
                    {parts[0]}
                    <span className="dht-mention dht-mention--channel">#{message.content || 'channel'}</span>
                    {parts[1] || ''}
                </discord-system-message>
            );
        }

        case MessageType.RecipientRemove:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="leave">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>{' '}
                    <span data-i18n="left">{t(ctx, 'left', 'left.')}</span>
                </discord-system-message>
            );

        case MessageType.AutoModerationAction: {
            // Discord packs detail into the first embed: rule_name, matched_keyword, action_type, channel_id
            const e = message.embeds?.[0];
            const fields = Array.isArray(e?.fields) ? e.fields : [];
            const ruleName = fields.find((f) => /rule_name|rule name/i.test(f.name))?.value || e?.title || '';
            const matchedKeyword = fields.find((f) => /matched_keyword|keyword/i.test(f.name))?.value || '';
            const action = fields.find((f) => /action_type|action/i.test(f.name))?.value || '';
            const blocked = e?.description || '';
            const channelField = fields.find((f) => /channel/i.test(f.name))?.value;
            // A bare id in today's payloads; tolerate the <#id> mention form as well.
            const channelId = channelField
                ? (String(channelField).match(/\d{17,20}/)?.[0] ?? String(channelField))
                : null;
            // The raw `<#id>` mention syntax used to be printed verbatim; name the
            // channel when this server knows it.
            const automodChannel = channelId ? message.guild?.channels?.cache?.get(channelId) : null;
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="boost">
                    <span data-i18n="autoModBlocked">{t(ctx, 'autoModBlocked', 'AutoMod blocked a message.')}</span>
                    {ruleName && (
                        <span className="dht-automod-rule">
                            {' · Rule: '}
                            <strong>{ruleName}</strong>
                        </span>
                    )}
                    {action && (
                        <span className="dht-automod-rule">
                            {' · Action: '}
                            {action}
                        </span>
                    )}
                    {matchedKeyword && (
                        <span className="dht-automod-rule">
                            {' · Matched: '}
                            <code>{matchedKeyword}</code>
                        </span>
                    )}
                    {blocked && <blockquote className="dht-automod-content">{blocked}</blockquote>}
                    {channelId && (
                        <span className="dht-automod-rule">
                            {' · In #'}
                            {(!isHiddenChannel(automodChannel) && automodChannel?.name) || channelId}
                        </span>
                    )}
                </discord-system-message>
            );
        }
        case MessageType.StageStart:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="call">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>
                    {' started a stage: '}
                    <strong>{message.content || ''}</strong>
                </discord-system-message>
            );
        case MessageType.StageEnd:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="leave">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>
                    {' ended the stage.'}
                </discord-system-message>
            );
        case MessageType.StageSpeaker:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="call">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>
                    {' is now a speaker.'}
                </discord-system-message>
            );
        case MessageType.StageRaiseHand:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="call">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>
                    {' requested to speak.'}
                </discord-system-message>
            );
        case MessageType.StageTopic:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="edit">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>
                    {' changed the stage topic: '}
                    <strong>{message.content || ''}</strong>
                </discord-system-message>
            );
        case MessageType.GuildApplicationPremiumSubscription:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="boost">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>
                    {' subscribed '}
                    <strong>{message.applicationId ? `app ${message.applicationId}` : 'an app'}</strong>
                    {' to this server.'}
                </discord-system-message>
            );

        case MessageType.RoleSubscriptionPurchase: {
            const roleName = message.roleSubscriptionData?.tierName || message.content || 'a role';
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="boost">
                    <Highlight color={color} userId={authorId}>
                        {authorName}
                    </Highlight>{' '}
                    {t(ctx, 'roleSubPurchased', 'subscribed to {role}!').replace('{role}', () => roleName)}
                </discord-system-message>
            );
        }

        case MessageType.GuildIncidentReportRaid:
        case MessageType.GuildIncidentReportFalseAlarm:
        case MessageType.GuildIncidentAlertModeEnabled:
        case MessageType.GuildIncidentAlertModeDisabled:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="boost">
                    <span data-i18n="serverAlert">{t(ctx, 'serverAlert', 'Server safety alert.')}</span>
                </discord-system-message>
            );

        case MessageType.PollResult:
            return (
                <discord-system-message key={message.id} id={`m-${message.id}`} timestamp={ts} type="edit">
                    <span data-i18n="pollEnded">{t(ctx, 'pollEnded', 'A poll ended.')}</span>
                </discord-system-message>
            );

        // These render through the normal pipeline
        case MessageType.Default:
        case MessageType.Reply:
            return undefined;

        // A type without its own wording here — Server Discovery notices, invite
        // reminders, premium upsells, purchase notifications, or anything Discord adds
        // later. Dropping it left a silent gap in the record; a neutral line keeps it,
        // with whatever text Discord sent, and names the type on hover.
        default: {
            const typeName = typeof MessageType[message.type] === 'string' ? MessageType[message.type] : null;
            return (
                <discord-system-message
                    key={message.id}
                    id={`m-${message.id}`}
                    timestamp={ts}
                    type="alert"
                    title={typeName ? `${typeName} (${message.type})` : `type ${message.type}`}
                    data-system-type={message.type}
                >
                    <span data-i18n="systemMessage">{t(ctx, 'systemMessage', 'System message')}</span>
                    {message.content && (
                        <>
                            {': '}
                            <MessageContent content={message.content} context={{ ...ctx, type: RenderType.NORMAL }} />
                        </>
                    )}
                </discord-system-message>
            );
        }
    }
}

export function Highlight({ children, color, userId }: { children: ReactNode; color?: string; userId?: string }) {
    const safe = typeof color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : 'white';
    const props: HTMLAttributes<HTMLElement> & { [data: `data-${string}`]: string } = { style: { color: safe } };
    // Wire up the user popup the same way mentions and message authors do.
    if (typeof userId === 'string' && userId) {
        props.className = 'dht-sys-author';
        props['data-mention-type'] = 'user';
        props['data-mention-id'] = userId;
    }
    return <i {...props}>{children}</i>;
}

const allJoinMessages = [
    '{user} just joined the server - glhf!',
    '{user} just joined. Everyone, look busy!',
    '{user} just joined. Can I get a heal?',
    '{user} joined your party.',
    '{user} joined. You must construct additional pylons.',
    'Ermagherd. {user} is here.',
    'Welcome, {user}. Stay awhile and listen.',
    'Welcome, {user}. We were expecting you ( ͡° ͜ʖ ͡°)',
    'Welcome, {user}. We hope you brought pizza.',
    'Welcome {user}. Leave your weapons by the door.',
    'A wild {user} appeared.',
    'Swoooosh. {user} just landed.',
    'Brace yourselves {user} just joined the server.',
    '{user} just joined. Hide your bananas.',
    '{user} just arrived. Seems OP - please nerf.',
    '{user} just slid into the server.',
    'A {user} has spawned in the server.',
    'Big {user} showed up!',
    "Where's {user}? In the server!",
    '{user} hopped into the server. Kangaroo!!',
    '{user} just showed up. Hold my beer.',
    'Challenger approaching - {user} has appeared!',
    "It's a bird! It's a plane! Nevermind, it's just {user}.",
    "It's {user}! Praise the sun! \\\\[T]/",
    'Never gonna give {user} up. Never gonna let {user} down.',
    'Ha! {user} has joined! You activated my trap card!',
    'Cheers, love! {user} is here!',
    'Hey! Listen! {user} has joined!',
    "We've been expecting you {user}",
    "It's dangerous to go alone, take {user}!",
    "{user} has joined the server! It's super effective!",
    '{user} is here, as the prophecy foretold.',
    "{user} has arrived. Party's over.",
    'Ready player {user}',
    '{user} is here to kick butt and chew bubblegum. And {user} is all out of gum.',
    "Hello. Is it {user} you're looking for?",
];

// Deterministic — seed off message.id so the message text stays stable across re-renders.
function pickJoinMessage(seed?: string): string {
    if (!seed) return allJoinMessages[0];
    try {
        // Hash snowflake → index. BigInt safe for snowflakes.
        let n = 0;
        for (let i = 0; i < seed.length; i++) n = (n * 31 + seed.charCodeAt(i)) >>> 0;
        return allJoinMessages[n % allJoinMessages.length];
    } catch (_e) {
        return allJoinMessages[0];
    }
}

export function JoinMessage({
    member,
    fallbackUser,
    actor,
    guild,
    seed,
    context,
}: {
    member: GuildMember | null;
    fallbackUser: User;
    actor?: User | null;
    guild?: Guild | null;
    seed?: string;
    context: RenderMessageContext;
}) {
    const template = pickJoinMessage(seed);
    const uid = member?.id || fallbackUser?.id;
    const joined = template
        .split('{user}')
        .flatMap((item, i) => [
            item,
            <Highlight key={i} color={member?.roles?.color?.hexColor} userId={uid}>
                {member?.nickname ?? fallbackUser.displayName ?? fallbackUser.username}
            </Highlight>,
        ])
        .slice(0, -1);
    // Discord names who added a bot in `actor` (discord.js 14.29).
    if (!actor?.id || actor.id === uid) return joined;
    const actorMember = guild?.members?.cache?.get(actor.id);
    const [before, after = ''] = t(context, 'addedBy', 'added by {user}').split('{user}');
    return [
        ...joined,
        ` (${before}`,
        <Highlight key="actor" color={actorMember?.roles?.color?.hexColor} userId={actor.id}>
            {actorMember?.nickname ?? actor.displayName ?? actor.username}
        </Highlight>,
        `${after})`,
    ];
}
