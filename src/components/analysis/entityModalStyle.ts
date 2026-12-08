/** Cor do texto do número em campo sobre a cor principal escolhida: o mesmo par usado nas peças. */
export const MARKER_FALLBACK = { background: '#090909', foreground: '#FFFFFF' } as const;

/** Degradê do topo das janelas de time, jogador e técnico: a cor do time a 34% sumindo para baixo. */
export function teamHeadGradient(color?: string) {
    const hex = /^#([0-9a-f]{6})$/i.exec(color ?? '')?.[1];
    if (!hex) return undefined;
    const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
    return `linear-gradient(180deg, rgba(${r}, ${g}, ${b}, .34), rgba(${r}, ${g}, ${b}, 0))`;
}
