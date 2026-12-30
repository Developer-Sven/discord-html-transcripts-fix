import debug from 'debug';
import {
    version,
    Collection,
    AttachmentBuilder,
    type Channel,
    type Message,
    type Role,
    type TextBasedChannel,
    type User,
} from 'discord.js';
import render from './generator';
import {
    ExportReturnType,
    type CreateTranscriptOptions,
    type GenerateFromMessagesOptions,
    type ObjectType,
} from './types';
import type { RenderCallbacks } from './generator/context';
import type { ResolveImageCallback } from './downloader/images';
import { TranscriptImageDownloader } from './downloader/images';

const log = debug('discord-html-transcripts-fix');
export { default as DiscordMessages } from './generator/transcript';
export { TranscriptImageDownloader };

// Version check — warn only. NEVER kill host process.
const versionPrefix = version.split('.')[0];
if (versionPrefix !== '14' && versionPrefix !== '15') {
    console.warn(
        `[discord-html-transcripts-fix] Compatible with discord.js v14/v15, you are using v${version}. Continuing anyway.`,
    );
}

/**
 *
 * @param messages The messages to generate a transcript from
 * @param channel  The channel the messages are from (used for header and guild name)
 * @param options  The options to use when generating the transcript
 * @returns        The generated transcript
 */
export async function generateFromMessages<T extends ExportReturnType = ExportReturnType.Attachment>(
    messages: Message[] | Collection<string, Message>,
    channel: Channel,
    options: GenerateFromMessagesOptions<T> = {},
): Promise<ObjectType<T>> {
    const transformedMessages = messages instanceof Collection ? Array.from(messages.values()) : messages;

    // Image-src resolution
    let resolveImageSrc: ResolveImageCallback = options.callbacks?.resolveImageSrc ?? ((attachment) => attachment.url);
    if (options.saveImages) {
        if (options.callbacks?.resolveImageSrc) {
            log('saveImages + resolveImageSrc both set — resolveImageSrc wins');
        } else {
            resolveImageSrc = new TranscriptImageDownloader().build();
            log('using default image downloader');
        }
    }

    // Pre-build resolution maps from messages so mentions resolve to a name even
    // when the user/role/channel isn't in client cache and can't be fetched.
    const userIndex = new Map<string, User>();
    const roleIndex = new Map<string, Role>();
    const channelIndex = new Map<string, Channel>();
    for (const m of transformedMessages) {
        if (m.author) userIndex.set(m.author.id, m.author);
        if (m.member?.user) userIndex.set(m.member.user.id, m.member.user);
        if (m.interaction?.user) userIndex.set(m.interaction.user.id, m.interaction.user);
        if (m.mentions) {
            if (m.mentions.users) for (const [id, u] of m.mentions.users) userIndex.set(id, u);
            if (m.mentions.roles) for (const [id, r] of m.mentions.roles) roleIndex.set(id, r);
            if (m.mentions.channels) for (const [id, c] of m.mentions.channels) channelIndex.set(id, c);
        }
    }
    if (!channel.isDMBased() && channel.guild) {
        // pre-warm every role we can see (cheap — cache only)
        for (const [id, r] of channel.guild.roles.cache) roleIndex.set(id, r);
    }

    const callbacks: RenderCallbacks = {
        resolveImageSrc,
        resolveChannel: async (id: string) =>
            channelIndex.get(id) || channel.client.channels.fetch(id).catch(() => null),
        resolveUser: async (id: string) => userIndex.get(id) || channel.client.users.fetch(id).catch(() => null),
        resolveRole: channel.isDMBased()
            ? () => null
            : async (id: string) => roleIndex.get(id) || channel.guild?.roles.fetch(id).catch(() => null),
        ...(options.callbacks ?? {}),
    };

    // What `render` returns follows from returnType, which the type system cannot see.
    const rendered = await render({
        messages: transformedMessages,
        channel,
        saveImages: options.saveImages ?? false,
        callbacks,
        // A caller with a resolver of their own decides which requests are made.
        fetchMentionedMembers: !options.callbacks?.resolveUser,
        poweredBy: options.poweredBy ?? false,
        footerText: options.footerText ?? 'Exported {number} message{s}.',
        statsFooter: options.statsFooter,
        favicon: options.favicon ?? 'guild',
        hydrate: options.hydrate ?? false,
        language: options.language ?? 'en',
        i18n: options.i18n ?? undefined,
        // These four were missing from this hand-maintained list when they were
        // introduced, so the public API silently dropped them and only the
        // defaults ever applied. Anything the generator reads must be listed here.
        dateFormat: options.dateFormat,
        timeFormat: options.timeFormat,
        inlineAssets: options.inlineAssets ?? false,
        inlineAssetsTimeout: options.inlineAssetsTimeout,
        stream: options.returnType === 'stream' || options.stream === true,
        returnType: options.returnType,
    });

    // Stream pass-through
    if (options.returnType === 'stream' || options.stream === true) {
        return rendered as ObjectType<T>; // Node readable stream
    }

    if (options.returnType === ExportReturnType.Buffer) {
        return Buffer.from(rendered as string) as ObjectType<T>;
    }
    if (options.returnType === ExportReturnType.String) {
        return rendered as ObjectType<T>;
    }
    return new AttachmentBuilder(Buffer.from(rendered as string), {
        name: options.filename ?? `transcript-${channel.id}.html`,
    }) as ObjectType<T>;
}

/**
 *
 * @param channel The channel to create a transcript from
 * @param options The options to use when creating the transcript
 * @returns       The generated transcript
 */
export async function createTranscript<T extends ExportReturnType = ExportReturnType.Attachment>(
    channel: TextBasedChannel,
    options: CreateTranscriptOptions<T> = {},
): Promise<ObjectType<T>> {
    if (!channel.isTextBased()) {
        throw new TypeError(`Provided channel must be text-based, received ${(channel as Channel).type}`);
    }
    let allMessages: Message[] = [];
    let lastMessageId: string | undefined;
    const { limit, filter } = options;
    const resolvedLimit = typeof limit === 'undefined' || limit === -1 ? Infinity : limit;
    while (true) {
        const fetchLimitOptions = { limit: 100, before: lastMessageId };
        if (!lastMessageId) delete fetchLimitOptions.before;
        const messages = await channel.messages.fetch(fetchLimitOptions);
        const filteredMessages = typeof filter === 'function' ? messages.filter(filter) : messages;
        for (const m of filteredMessages.values()) allMessages.push(m);
        lastMessageId = messages.lastKey();
        if (messages.size < 100) break;
        if (allMessages.length >= resolvedLimit) break;
    }
    if (resolvedLimit < allMessages.length) {
        allMessages = allMessages.slice(0, resolvedLimit);
    }
    return generateFromMessages<T>(allMessages.reverse(), channel, options);
}

export default { createTranscript, generateFromMessages };
export * from './types';
