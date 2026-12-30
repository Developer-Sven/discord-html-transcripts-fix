import type { ReactNode } from 'react';
// The first user-perceived character of a word. word[0] is one UTF-16 code unit —
// half of a character outside the Basic Multilingual Plane (fancy-font letters, emoji),
// which cannot be encoded — and would also cut an accent off its letter or an emoji
// sequence apart.
const segmenter =
    typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
        : null;
function firstCharacter(word: string): string {
    if (segmenter) {
        for (const { segment } of segmenter.segment(word)) return segment;
        return '';
    }
    const codePoint = word.codePointAt(0);
    return codePoint === undefined ? '' : String.fromCodePoint(codePoint);
}

export type TranscriptHeaderProps = {
    guildName: string;
    channelName: string | null;
    guildIcon?: string;
    children?: ReactNode;
};

export function TranscriptHeader(props: TranscriptHeaderProps) {
    // If guild has no icon, we take first letter of guild name words
    // i.e. Guild A -> GA
    // and OneWordGuildName -> O
    if (typeof props.guildName !== 'string') {
        console.warn(
            '[discord-html-transcripts-fix] the server has no name (an unavailable guild?); the header shows none',
        );
    }
    const words = String(props.guildName ?? '')
        .split(/\s+/)
        .filter(Boolean);
    const placeholder =
        words.length > 1 ? firstCharacter(words[0]) + firstCharacter(words[1]) : firstCharacter(words[0] ?? '');
    return (
        <div className="discord-header">
            <div className="discord-header-icon">
                {props.guildIcon ? (
                    <img src={props.guildIcon} alt="guild icon" />
                ) : (
                    <div>
                        <span>{placeholder}</span>
                    </div>
                )}
            </div>
            <div className="discord-header-text">
                <div className="discord-header-text-guild">{props.guildName}</div>
                <div className="discord-header-text-channel">#{props.channelName}</div>
                {props.children}
            </div>
        </div>
    );
}
