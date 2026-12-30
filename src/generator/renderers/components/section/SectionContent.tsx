import type { ReactNode } from 'react';
export default function SectionContent({ children }: { children: ReactNode }) {
    return (
        <div
            className="dht-section-content"
            style={{
                // Block flow so inline content (mentions, strong, br, text) flows
                // naturally inside the section instead of becoming flex rows.
                display: 'block',
                flex: 1,
                minWidth: 0,
                overflowWrap: 'anywhere',
                wordBreak: 'break-word',
                lineHeight: 1.4,
            }}
        >
            {children}
        </div>
    );
}
