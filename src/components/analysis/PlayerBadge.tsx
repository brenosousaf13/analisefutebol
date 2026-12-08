import React from 'react';

/**
 * Número do jogador no mesmo formato da peça em campo: quadrado de cantos
 * arredondados, fundo na "Cor principal" e número e borda em "Borda + número".
 * No banco a borda é tracejada.
 */
const PlayerBadge: React.FC<{ number: number; color: string; bgColor?: string; bench?: boolean; size?: number }> = ({
    number, color, bgColor = '#090909', bench = false, size = 22,
}) => (
    <span
        aria-hidden
        className="grid shrink-0 place-items-center font-bold tabular-nums leading-none"
        style={{
            width: size,
            height: size,
            borderRadius: Math.round(size * 0.3),
            backgroundColor: bgColor,
            color,
            border: `1.5px ${bench ? 'dashed' : 'solid'} ${color}`,
            fontSize: Math.round(size * (String(number).length > 2 ? 0.38 : 0.46)),
            opacity: bench ? 0.9 : 1,
        }}
    >
        {number}
    </span>
);

/**
 * "T" do técnico: o mesmo quadrado do número do jogador, mas sem fundo e em cinza
 * (letra e borda), para não parecer um jogador.
 */
export const CoachBadge: React.FC<{ size?: number }> = ({ size = 20 }) => (
    <span
        aria-hidden
        className="grid shrink-0 place-items-center border-[1.5px] border-solid border-content-muted font-bold leading-none text-content-muted"
        style={{
            width: size,
            height: size,
            borderRadius: Math.round(size * 0.3),
            fontSize: Math.round(size * 0.46),
        }}
    >
        T
    </span>
);

export default PlayerBadge;