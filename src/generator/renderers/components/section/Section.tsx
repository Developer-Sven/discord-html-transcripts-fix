import type { ReactNode } from 'react';
import type { LooseComponent, RenderMessageContext } from '../../../context';
import { Component } from '../../components';
import SectionContent from './SectionContent';
import SectionAccessory from './SectionAccessory';

interface DiscordSectionProps {
    children: ReactNode;
    accessory?: LooseComponent;
    id: number;
    context?: RenderMessageContext;
}

export default function DiscordSection({ children, accessory, id, context }: DiscordSectionProps) {
    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'row',
                width: '100%',
                maxWidth: '500px',
                minWidth: 0,
                gap: '12px',
                alignItems: 'flex-start',
                boxSizing: 'border-box',
            }}
        >
            <SectionContent>{children}</SectionContent>
            {accessory ? (
                <SectionAccessory>
                    <Component component={accessory} id={id} context={context} />
                </SectionAccessory>
            ) : null}
        </div>
    );
}
