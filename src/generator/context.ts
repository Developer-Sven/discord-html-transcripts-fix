import type { Awaitable, Channel, Message, Role, User } from 'discord.js';
import type { ResolveImageCallback } from '../downloader/images';
import type { Dictionaries } from '../utils/i18n';
import type { TimestampFormat } from '../utils/utils';

export type RenderCallbacks = {
    resolveImageSrc: ResolveImageCallback;
    resolveChannel: (channelId: string) => Awaitable<Channel | null>;
    resolveUser: (userId: string) => Awaitable<User | null>;
    resolveRole: (roleId: string) => Awaitable<Role | null>;
};

export type StatsFooterOptions = false | { enabled?: boolean; template?: string };

export type TranscriptStats = {
    messageCount: number;
    participantCount: number;
    imageCount: number;
    firstTs: number | null;
    lastTs: number | null;
    spanMs: number | null;
};

export type RenderMessageContext = {
    messages: Message[];
    channel: Channel;
    callbacks: RenderCallbacks;
    poweredBy?: boolean;
    footerText?: string;
    saveImages: boolean;
    favicon: 'guild' | string;
    hydrate: boolean;
    /** Fetch the guild member of users that only the text mentions, for their popup. */
    fetchMentionedMembers?: boolean;
    statsFooter?: StatsFooterOptions;
    language?: string;
    dateFormat?: string;
    timeFormat?: string;
    inlineAssets?: boolean;
    inlineAssetsTimeout?: number;
    stream?: boolean;
    returnType?: string;

    // Worked out once per transcript by `render` and handed down.
    lang?: string;
    /** Overrides as the caller passed them; complete dictionaries once rendering started. */
    i18n?: Partial<Dictionaries>;
    dateSeps?: (string | null)[];
    stats?: TranscriptStats;
    timestampFormat?: TimestampFormat;
};

/**
 * A message component as the renderer meets it: a discord.js structure of any supported
 * 14.x, or the raw JSON nested in one that this discord.js version does not know yet.
 * No single discord.js type covers that, so its fields are read loosely.
 */
export type LooseComponent = {
    type: number;
    [field: string]: any;
};
