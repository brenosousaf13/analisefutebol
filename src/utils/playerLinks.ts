/**
 * Vinculo implicito entre jogador e desenho: uma seta ou linha cujo ponto inicial esta sobre
 * um jogador anda junto com ele. Nada e gravado — o vinculo e calculado na hora em que o
 * jogador comeca a ser arrastado, entao analises antigas tambem funcionam.
 */

export interface LinkPoint {
    /** Identificador de quem possui o ponto (jogador ou desenho). */
    key: string;
    /** Posicao em pixels dentro do campo (mesmo referencial para todos). */
    x: number;
    y: number;
}

/**
 * Devolve as chaves dos desenhos cujo inicio pertence ao jogador `playerKey`.
 *
 * Um inicio pertence ao jogador mais proximo, desde que a distancia seja de no maximo `radius`
 * pixels. Com dois jogadores sobrepostos, so o mais proximo leva o desenho.
 */
export function drawingsLinkedToPlayer(
    playerKey: string,
    players: readonly LinkPoint[],
    starts: readonly LinkPoint[],
    radius: number,
): string[] {
    const linked: string[] = [];
    for (const start of starts) {
        let nearest: string | null = null;
        let best = Infinity;
        for (const player of players) {
            const distance = Math.hypot(player.x - start.x, player.y - start.y);
            if (distance <= radius && distance < best) {
                best = distance;
                nearest = player.key;
            }
        }
        if (nearest === playerKey) linked.push(start.key);
    }
    return linked;
}
