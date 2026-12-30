import type { CSSProperties, ReactNode } from 'react';
import { safeColor } from '../../../utils/utils';

function colorToHex(color: unknown): string | null {
    if (color == null) return null;
    if (typeof color === 'string') {
        return color.startsWith('#') ? color : '#' + color.replace(/^0x/i, '');
    }
    if (typeof color === 'number') {
        return '#' + color.toString(16).padStart(6, '0');
    }
    return null;
}

export default function DiscordContainer({
    children,
    accentColor,
    spoiler,
}: {
    children: ReactNode;
    accentColor?: unknown;
    spoiler?: boolean;
}) {
    // SECURITY: route accentColor through safeColor so an attacker-controlled
    // string can't smuggle CSS into the inline borderLeft.
    const raw = colorToHex(accentColor);
    const hex = raw ? safeColor(raw, null) : null;
    // FIX: previous layout was display:flex;flex-direction:column;gap:8px which
    // forced every direct child — including inline <strong>, <br>, mention
    // <span> and text nodes — to become its own vertical flex item. That broke
    // sentences across multiple lines and made role mentions fill the entire
    // row. Use normal block flow instead so inline content lays out the way
    // Discord renders it.
    const style: CSSProperties = {
        display: 'block',
        width: '100%',
        maxWidth: '500px',
        minWidth: 0,
        backgroundColor: '#3f4248',
        padding: '16px',
        borderLeft: hex ? `4px solid ${hex}` : '1px solid #4f5359',
        borderTop: '1px solid #4f5359',
        borderRight: '1px solid #4f5359',
        borderBottom: '1px solid #4f5359',
        marginTop: '2px',
        marginBottom: '2px',
        borderRadius: '10px',
        boxSizing: 'border-box',
        lineHeight: 1.4,
        color: '#dbdee1',
        wordBreak: 'break-word',
        overflowWrap: 'anywhere',
    };
    const node = (
        <div className="dht-v2-container" style={style}>
            {children}
        </div>
    );
    if (spoiler) {
        return <span className="discord-spoiler">{node}</span>;
    }
    return node;
}
