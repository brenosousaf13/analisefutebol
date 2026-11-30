import React from 'react';

const rad = (deg: number) => deg * Math.PI / 180;
const at = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))] as const;
const pts = (list: readonly (readonly [number, number])[]) => list.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
const pentagon = (cx: number, cy: number, r: number, startDeg: number) => pts([0, 1, 2, 3, 4].map(i => at(cx, cy, r, startDeg + i * 72)));

/**
 * Bola de futebol tradicional vista de frente: gomos brancos, pentágono preto
 * no centro e cinco pentágonos cortados na borda, ligados por costuras.
 */
export const SoccerBall: React.FC<{ className?: string }> = ({ className }) => {
    const c = 50;
    const angles = [0, 1, 2, 3, 4].map(i => -90 + i * 72);
    // Poucos detalhes, para continuar legível em ~20 px: pentágono central, cinco
    // pentágonos cortados na borda e uma costura grossa ligando cada um ao centro.
    const seams = angles.map(a => {
        const inner = at(c, c, 17, a), outer = at(c, c, 36, a);
        return `M${inner[0].toFixed(2)} ${inner[1].toFixed(2)}L${outer[0].toFixed(2)} ${outer[1].toFixed(2)}`;
    }).join('');
    return (
        <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
            <defs>
                <clipPath id="z14-ball-clip"><circle cx="50" cy="50" r="47" /></clipPath>
            </defs>
            <circle cx="50" cy="50" r="47" fill="#ffffff" />
            <g clipPath="url(#z14-ball-clip)">
                <path d={seams} stroke="#161616" strokeWidth="6" strokeLinecap="round" fill="none" />
                {angles.map(a => {
                    const [x, y] = at(c, c, 52, a);
                    return <polygon key={a} points={pentagon(x, y, 20, a + 180)} fill="#161616" />;
                })}
                <polygon points={pentagon(c, c, 22, -90)} fill="#161616" />
            </g>
            <circle cx="50" cy="50" r="47" fill="none" stroke="#161616" strokeWidth="5" />
        </svg>
    );
};

/**
 * Ícone da barra de ferramentas (traço, como os ícones do Lucide). `off` risca a bola.
 */
export const SoccerBallIcon: React.FC<{ className?: string; off?: boolean }> = ({ className, off = false }) => {
    const c = 12;
    const angles = [0, 1, 2, 3, 4].map(i => -90 + i * 72);
    const spokes = angles.map(a => {
        const p1 = at(c, c, 3.6, a), p2 = at(c, c, 7.4, a);
        return `M${p1[0].toFixed(2)} ${p1[1].toFixed(2)}L${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
    }).join('');
    const outer = angles.map(a => {
        const m = at(c, c, 7.4, a);
        const e1 = at(c, c, 10, a - 22), e2 = at(c, c, 10, a + 22);
        return `M${m[0].toFixed(2)} ${m[1].toFixed(2)}L${e1[0].toFixed(2)} ${e1[1].toFixed(2)}M${m[0].toFixed(2)} ${m[1].toFixed(2)}L${e2[0].toFixed(2)} ${e2[1].toFixed(2)}`;
    }).join('');
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <polygon points={pentagon(c, c, 3.6, -90)} fill="currentColor" />
            <path d={spokes + outer} strokeWidth="1.5" />
            {off && <path d="M3 3L21 21" strokeWidth="2" />}
        </svg>
    );
};