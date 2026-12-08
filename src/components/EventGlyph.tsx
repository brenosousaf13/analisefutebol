import React from 'react';
import { ArrowLeftRight, Clock, Flag, MonitorPlay, Plus, FileText } from 'lucide-react';
import { SoccerBallIcon } from './icons/SoccerBall';

/**
 * Ícone de evento da partida no design system (traço, como o Lucide), no lugar dos emojis antigos.
 * Cartões são retângulos nas cores de aviso/perigo do sistema.
 */
export const EventGlyph: React.FC<{ type: string; size?: number }> = ({ type, size = 16 }) => {
    switch (type) {
        case 'goal': return <span className="inline-grid shrink-0" style={{ width: size, height: size }}><SoccerBallIcon className="h-full w-full" /></span>;
        case 'yellow_card':
        case 'red_card':
            return (
                <span
                    aria-hidden="true"
                    className="inline-block shrink-0 rounded-[2px]"
                    style={{ width: size * 0.62, height: size * 0.85, background: type === 'red_card' ? 'var(--danger)' : 'var(--warning)' }}
                />
            );
        case 'substitution': return <ArrowLeftRight size={size} className="shrink-0" />;
        case 'var': return <MonitorPlay size={size} className="shrink-0" />;
        case 'injury': return <Plus size={size} className="shrink-0" />;
        case 'interval': return <Clock size={size} className="shrink-0" />;
        case 'start':
        case 'end': return <Flag size={size} className="shrink-0" />;
        default: return <FileText size={size} className="shrink-0" />;
    }
};

export default EventGlyph;
