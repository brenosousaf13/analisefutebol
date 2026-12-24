import type { ApiLeague } from '../types/api-football';
import { TRACKED_LEAGUE_IDS } from '../data/trackedLeagues.ts';
import { leagueDisplayName } from './leagueDisplay.ts';
import { formatSeason, seasonFormatForLeague } from './seasons.ts';

export interface TeamCompetition {
    /** Nome em português quando a competição é acompanhada; senão, o da API. */
    name: string;
    /** "2026" ou "2026/27", da temporada que a API informa como atual. */
    season: string;
}

/** Amistosos (seleções e clubes): só valem quando o time não disputa mais nada. */
const FRIENDLY_LEAGUE_IDS: ReadonlySet<number> = new Set([10, 667]);
const DAY_MS = 24 * 60 * 60 * 1000;

const currentSeason = (item: ApiLeague) => item.seasons.find(s => s.current) ?? item.seasons[item.seasons.length - 1];

/**
 * O campeonato principal de um time, entre os que ele disputa agora (`/leagues?team=…&current=true`):
 * a liga nacional (de preferência uma acompanhada; entre as outras, a de calendário mais longo, para
 * o estadual não passar na frente do nacional). Quem não tem liga, como as seleções, fica com a
 * competição acompanhada mais recente; amistosos por último.
 */
export function mainCompetition(leagues: ApiLeague[]): TeamCompetition | null {
    const entries = leagues.flatMap(item => {
        const season = item.league && currentSeason(item);
        if (!season) return [];
        const days = (Date.parse(season.end) - Date.parse(season.start)) / DAY_MS;
        return [{
            item, season,
            national: item.league.type === 'League' && item.country?.name !== 'World',
            tracked: TRACKED_LEAGUE_IDS.has(item.league.id),
            friendly: FRIENDLY_LEAGUE_IDS.has(item.league.id),
            days: Number.isFinite(days) ? days : 0,
        }];
    });
    entries.sort((a, b) =>
        Number(a.friendly) - Number(b.friendly)
        || Number(b.national) - Number(a.national)
        || Number(b.tracked) - Number(a.tracked)
        || (a.national ? b.days - a.days : (b.season.end ?? '').localeCompare(a.season.end ?? '')));
    const best = entries[0];
    if (!best) return null;
    const { id } = best.item.league;
    // Fora da lista acompanhada, o formato sai do calendário: a temporada que vira o ano é "2026/27".
    const format = best.tracked ? seasonFormatForLeague(id)
        : best.national && best.season.start?.slice(0, 4) !== best.season.end?.slice(0, 4) ? 'split' : 'year';
    return { name: leagueDisplayName(best.item.league), season: formatSeason(format, best.season.year) };
}
