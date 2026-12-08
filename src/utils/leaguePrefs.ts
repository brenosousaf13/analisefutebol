import { TRACKED_LEAGUES } from '../data/trackedLeagues.ts';

/**
 * Ligas que o usuário escondeu da Home ("Minha conta" > Ligas).
 *
 * Guardamos as **ocultas**, não as visíveis: assim uma liga nova na lista de
 * `trackedLeagues.ts` aparece sozinha para quem nunca mexeu na preferência.
 * A preferência vale só neste aparelho (mesmo critério do tema).
 */
export const HIDDEN_LEAGUES_KEY = 'zona14_home_hidden_leagues_v1';

/** Lê o texto salvo. Qualquer coisa que não seja uma lista de números vira "nada oculto". */
export function parseHiddenLeagues(raw: string | null): Set<number> {
    if (!raw) return new Set();
    try {
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) return new Set();
        return new Set(parsed.filter((id): id is number => typeof id === 'number' && Number.isFinite(id)));
    } catch {
        return new Set();
    }
}

export function serializeHiddenLeagues(hidden: ReadonlySet<number>): string {
    return JSON.stringify([...hidden].sort((a, b) => a - b));
}

/** Tira das partidas as ligas ocultas. Sem nenhuma oculta, devolve a própria lista. */
export function filterHiddenLeagues<T extends { league?: { id?: number } }>(
    fixtures: T[],
    hidden: ReadonlySet<number>,
): T[] {
    if (hidden.size === 0) return fixtures;
    return fixtures.filter(fixture => {
        const id = fixture.league?.id;
        return id === undefined || !hidden.has(id);
    });
}

export interface LeagueChoiceGroup {
    group: string;
    leagues: { id: number; name: string }[];
}

/** As ligas acompanhadas, agrupadas na ordem do arquivo (a mesma da tela inicial). */
export function leagueChoiceGroups(): LeagueChoiceGroup[] {
    const groups: LeagueChoiceGroup[] = [];
    for (const league of TRACKED_LEAGUES) {
        let current = groups.find(item => item.group === league.group);
        if (!current) {
            current = { group: league.group, leagues: [] };
            groups.push(current);
        }
        current.leagues.push({ id: league.id, name: league.name });
    }
    return groups;
}

/** Marca ou desmarca várias ligas de uma vez, sem mexer nas outras. */
export function setLeaguesHidden(
    hidden: ReadonlySet<number>,
    ids: readonly number[],
    makeHidden: boolean,
): Set<number> {
    const next = new Set(hidden);
    for (const id of ids) {
        if (makeHidden) next.add(id); else next.delete(id);
    }
    return next;
}
