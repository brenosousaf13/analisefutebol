import React from 'react';

/**
 * Número do jogador (z-num): o mesmo formato da peça em campo, com fundo na "Cor principal"
 * e número e borda em "Borda + número". No banco a borda é tracejada e sem cor (z-num bench).
 */
const PlayerBadge: React.FC<{ number: number; color: string; bgColor?: string; bench?: boolean; size?: number }> = ({
    number, color, bgColor = '#090909', bench = false, size = 22,
}) => (
    <span
        aria-hidden
        className={`z-num${bench ? ' bench' : ''}`}
        style={{
            width: size,
            height: size,
            backgroundColor: bgColor,
            color,
            borderColor: color,
            fontSize: Math.round(size * (String(number).length > 2 ? 0.4 : 0.5)),
        }}
    >
        {number}
    </span>
);

/** Iniciais do técnico ("Abel Ferreira" → "AF"); sem nome, "T". */
const coachInitials = (name?: string) => {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length || /^não informado$/i.test(name ?? '')) return 'T';
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

/** Técnico: avatar do design system (z-avatar) com as iniciais, para não parecer um jogador. */
export const CoachBadge: React.FC<{ size?: number; name?: string }> = ({ size = 24, name }) => (
    <span aria-hidden className="z-avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.44) }}>
        {coachInitials(name)}
    </span>
);

export default PlayerBadge;
