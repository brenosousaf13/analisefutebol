/**
 * Vinculo implicito entre jogador e desenho: uma seta ou linha com uma ponta (inicio ou fim)
 * sobre um jogador anda junto com ele. Nada e gravado — o vinculo e calculado na hora em que o
 * jogador comeca a ser arrastado, entao analises antigas tambem funcionam.
 */

export interface LinkPoint {
    /** Identificador de quem possui o ponto (jogador). */
    key: string;
    /** Posicao em pixels dentro do campo (mesmo referencial para todos). */
    x: number;
    y: number;
}

export interface LinkSegment {
    /** Identificador do desenho. */
    key: string;
    start: { x: number; y: number };
    end: { x: number; y: number };
}

/**
 * O que acompanha o jogador:
 *  - `both`: o desenho inteiro se desloca;
 *  - `start` / `end`: so essa ponta se desloca (a outra esta presa a outro jogador).
 */
export type LinkPart = 'both' | 'start' | 'end';

export interface DrawingLink {
    key: string;
    part: LinkPart;
}

/** Aplica o deslocamento (em coordenadas guardadas) so na parte do desenho vinculada ao jogador. */
export function shiftSegment<T extends { startX: number; startY: number; endX: number; endY: number }>(
    segment: T,
    part: LinkPart,
    dx: number,
    dy: number,
): T {
    return {
        ...segment,
        ...(part !== 'end' ? { startX: segment.startX + dx, startY: segment.startY + dy } : {}),
        ...(part !== 'start' ? { endX: segment.endX + dx, endY: segment.endY + dy } : {}),
    };
}

/** Jogador mais proximo de `point`, desde que a ate `radius` pixels. */
function ownerOf(point: { x: number; y: number }, players: readonly LinkPoint[], radius: number): string | null {
    let owner: string | null = null;
    let best = Infinity;
    for (const player of players) {
        const distance = Math.hypot(player.x - point.x, player.y - point.y);
        if (distance <= radius && distance < best) {
            best = distance;
            owner = player.key;
        }
    }
    return owner;
}

/**
 * Desenhos vinculados ao jogador `playerKey`.
 *
 * Cada ponta pertence ao jogador mais proximo dentro de `radius` pixels (com dois jogadores
 * sobrepostos, so o mais proximo leva a ponta). Uma ponta sobre o jogador vincula o desenho:
 * ele inteiro anda junto, a menos que a outra ponta esteja sobre OUTRO jogador — ai so a ponta
 * deste jogador anda, e o desenho continua preso aos dois (como um passe entre eles).
 */
export function linksForPlayer(
    playerKey: string,
    players: readonly LinkPoint[],
    segments: readonly LinkSegment[],
    radius: number,
): DrawingLink[] {
    const links: DrawingLink[] = [];
    for (const segment of segments) {
        const startOwner = ownerOf(segment.start, players, radius);
        const endOwner = ownerOf(segment.end, players, radius);
        const onStart = startOwner === playerKey;
        const onEnd = endOwner === playerKey;
        if (!onStart && !onEnd) continue;

        if (onStart && onEnd) links.push({ key: segment.key, part: 'both' });
        else if (onStart) links.push({ key: segment.key, part: endOwner === null ? 'both' : 'start' });
        else links.push({ key: segment.key, part: startOwner === null ? 'both' : 'end' });
    }
    return links;
}
