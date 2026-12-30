import type { ReactNode } from 'react';
export default function SectionAccessory({ children }: { children?: ReactNode }) {
    if (!children) return null;
    return (
        <div
            className="dht-section-accessory"
            style={{
                display: 'flex',
                flex: '0 0 auto',
                justifyContent: 'flex-end',
                alignItems: 'center',
            }}
        >
            {children}
        </div>
    );
}
