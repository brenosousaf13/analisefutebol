import type { ApiFixture } from '../types/api-football';
import { FRIENDLY_NATIONS, INTERNATIONAL_FRIENDLIES_ID } from '../data/friendlyNations';
import { TRACKED_LEAGUE_IDS } from '../data/trackedLeagues';
import { NATIONAL_CUP_TOP_LEAGUE } from '../data/nationalCups';
import { TOP_DIVISION_CLUBS } from '../data/topDivisionClubs';
import { normalizeTeamText } from './teamSearch';

const norm = (name: string) => normalizeTeamText(name.replace(/&/g, ' and '));

const NATION_NAMES: ReadonlySet<string> = new Set(
    FRIENDLY_NATIONS.flatMap(nation => nation.apiNames.flatMap(name => [norm(name), norm(name.replace('&', 'and'))])),
);

/** Sufixos da API para equipes que não são a seleção principal: U23, U20, feminina, olímpica… */
const NOT_MAIN_TEAM = /(^|\s)(u\s?\d{2}|w|women|olympic|olympics|olimpica|b|ii|xi)$|\bu\s?\d{2}\b/;

/** Seleção principal: o nome não carrega sufixo de categoria de base, feminino ou olímpico. */
export function isMainNationalTeam(name: string | undefined): boolean {
    if (!name) return false;
    return !NOT_MAIN_TEAM.test(norm(name));
}

export function isFriendlyNation(name: string | undefined): boolean {
    return !!name && NATION_NAMES.has(norm(name));
}

/** Por copa nacional: IDs dos times da 1ª divisão do país. Copa sem lista não filtra nada. */
const CUP_TOP_CLUB_IDS: ReadonlyMap<number, ReadonlySet<number>> = new Map(
    [...NATIONAL_CUP_TOP_LEAGUE].map(([cupId, topLeagueId]) => [
        cupId,
        new Set((TOP_DIVISION_CLUBS[topLeagueId] ?? []).map(([id]) => id)),
    ]),
);

/**
 * Copa nacional: pelo menos UM dos times precisa ser da 1ª divisão do país. Corta os jogos
 * entre times de divisões inferiores das fases iniciais. Sem lista de clubes para a copa
 * (arquivo não gerado) ou sem ID de time na resposta, o jogo passa: na dúvida, mostra.
 */
export function isRelevantCupFixture(fixture: ApiFixture): boolean {
    const topClubs = CUP_TOP_CLUB_IDS.get(fixture.league?.id);
    if (!topClubs) return true;
    if (topClubs.size === 0) return true;
    const { home, away } = fixture.teams ?? {};
    if (home?.id === undefined || away?.id === undefined) return true;
    return topClubs.has(home.id) || topClubs.has(away.id);
}

/**
 * Regra de cada jogo na tela inicial. A competição precisa estar na lista acompanhada;
 * nas copas nacionais, pelo menos UM time precisa ser da 1ª divisão; e nos amistosos
 * internacionais, as DUAS equipes precisam ser seleções principais e pelo menos UMA delas
 * precisa estar em "paises amistosos.txt".
 */
export function isTrackedFixture(fixture: ApiFixture): boolean {
    const leagueId = fixture.league?.id;
    if (!TRACKED_LEAGUE_IDS.has(leagueId)) return false;
    if (!isRelevantCupFixture(fixture)) return false;
    if (leagueId !== INTERNATIONAL_FRIENDLIES_ID) return true;
    const { home, away } = fixture.teams ?? {};
    if (!isMainNationalTeam(home?.name) || !isMainNationalTeam(away?.name)) return false;
    return isFriendlyNation(home?.name) || isFriendlyNation(away?.name);
}
