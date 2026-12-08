import type { Player } from '../types/Player';

/**
 * Forma minima de escalacao aceita — declarada estruturalmente para servir tanto
 * ao `ApiLineup` de types/api-football quanto ao `Lineup` de services/apiFootball.
 */
export interface LineupLike {
    startXI: Array<{ player: { id: number; name: string; number: number; grid: string | null; pos?: string } }>;
    substitutes?: Array<{ player: { id: number; name: string; number: number; pos?: string } }>;
}

/** Lado do campo: o mandante fica à esquerda e o visitante à direita. */
export type LineupSide = 'home' | 'away';

/** "G" é goleiro na API-Football; sem `pos` a posição é desconhecida (undefined, não false). */
const goalkeeperFlag = (pos?: string): boolean | undefined => pos ? pos === 'G' : undefined;

// Faixa ocupada pelos titulares ao longo do comprimento do campo, medida a partir do
// próprio gol do time (0 = linha de fundo): o goleiro perto do gol, o ataque perto do meio.
const X_GOALKEEPER = 6;
const X_ATTACK = 44;

/**
 * Converte o `grid` da API-Football ("linha:coluna") em posicoes percentuais no campo
 * horizontal (x = comprimento, y = largura; o mandante ataca para a direita).
 *
 * A API descreve a formacao como um campo vertical visto do gol do proprio time: as linhas
 * sao numeradas a partir da defesa (1 = goleiro) e as colunas da esquerda para a direita do
 * time. Aqui a formacao e girada 90 graus:
 *  - mandante (`home`, sentido horario): a defesa vai para a esquerda e a coluna 1 (a
 *    esquerda do time) fica no topo;
 *  - visitante (`away`, sentido anti-horario): a defesa vai para a direita e a coluna 1 fica
 *    embaixo — ou seja, e o espelho em ponto do mandante.
 * Dentro de cada linha os jogadores sao distribuidos em intervalos iguais.
 *
 * Jogadores sem `grid` (a API nem sempre devolve) sao ignorados aqui — cabe ao
 * chamador decidir se entram como reservas.
 */
export function lineupToPlayers(lineup: LineupLike, side: LineupSide = 'home'): Player[] {
    const rows = new Map<number, LineupLike['startXI'][number]['player'][]>();

    for (const item of lineup.startXI ?? []) {
        const grid = item.player.grid;
        if (!grid) continue;

        const line = Number(grid.split(':')[0]);
        if (!Number.isFinite(line)) continue;

        const bucket = rows.get(line);
        if (bucket) bucket.push(item.player);
        else rows.set(line, [item.player]);
    }

    if (rows.size === 0) return [];

    const maxLine = Math.max(...rows.keys());
    const step = maxLine > 1 ? (X_ATTACK - X_GOALKEEPER) / (maxLine - 1) : 0;

    const players: Player[] = [];

    for (const [line, rowPlayers] of rows) {
        rowPlayers.sort(
            (a, b) => Number(a.grid?.split(':')[1] ?? 0) - Number(b.grid?.split(':')[1] ?? 0),
        );

        const count = rowPlayers.length;
        const depth = X_GOALKEEPER + (line - 1) * step;

        rowPlayers.forEach((p, index) => {
            const across = (100 / (count + 1)) * (index + 1);
            players.push({
                id: p.id,
                name: p.name,
                number: p.number,
                position: side === 'home'
                    ? { x: depth, y: across }
                    : { x: 100 - depth, y: 100 - across },
                isStarter: true,
                isGoalkeeper: goalkeeperFlag(p.pos),
            });
        });
    }

    return players;
}

/** Reservas nao tem posicao em campo; ficam centralizados ate serem arrastados. */
export function substitutesToPlayers(lineup: LineupLike): Player[] {
    return (lineup.substitutes ?? []).map(item => ({
        id: item.player.id,
        name: item.player.name,
        number: item.player.number,
        position: { x: 50, y: 50 },
        isStarter: false,
        isGoalkeeper: goalkeeperFlag(item.player.pos),
    }));
}
