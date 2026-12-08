import React from 'react';
import { X } from 'lucide-react';

/** Escudo de futebol: a análise de UM time. */
export const ShieldIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M12 2.8 4.5 5.4v6.2c0 4.5 3.1 7.9 7.5 9.6 4.4-1.7 7.5-5.1 7.5-9.6V5.4L12 2.8z" />
        <path d="M12 8.4l2.5 1.8-.95 2.9h-3.1l-.95-2.9L12 8.4z" />
    </svg>
);

/** Dois escudos com um "×" entre eles: a análise de uma PARTIDA (confronto). */
export const VersusShieldsIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
    <span className="home-vs-shields" aria-hidden="true">
        <ShieldIcon size={size} />
        <X size={Math.round(size * 0.5)} strokeWidth={2.6} />
        <ShieldIcon size={size} />
    </span>
);
