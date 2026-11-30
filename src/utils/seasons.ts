// Temporada de uma análise (ex.: "2026" ou "2025/26"), obrigatória na análise livre para a
// Biblioteca ficar organizada. O formato depende do campeonato: no Brasil e na América do Sul a
// temporada é o ano; nas ligas e copas europeias ela atravessa a virada do ano.

export type SeasonFormat = 'year' | 'split';

/**
 * Competições da lista acompanhada que começam em um ano e terminam no seguinte
 * (UEFA, ligas e copas nacionais da Europa e a Liga das Nações). As demais usam o ano.
 */
const SPLIT_SEASON_LEAGUE_IDS: ReadonlySet<number> = new Set([
    2, 3, 848, // Champions, Europa League, Conference
    39, 45, 48, // Inglaterra
    140, 143, // Espanha
    135, 137, // Itália
    78, 81, // Alemanha
    61, 66, // França
    5, // Liga das Nações da UEFA
]);

/** A temporada europeia "2026/27" começa em julho/agosto de 2026. */
const SPLIT_FIRST_MONTH = 7;

export function seasonFormatForLeague(leagueId: number | undefined): SeasonFormat {
    return leagueId !== undefined && SPLIT_SEASON_LEAGUE_IDS.has(leagueId) ? 'split' : 'year';
}

/** Ano em que a temporada que contém a data começou. */
export function seasonStartYear(format: SeasonFormat, isoDate: string): number {
    const year = Number(isoDate.slice(0, 4));
    const month = Number(isoDate.slice(5, 7));
    return format === 'split' && month < SPLIT_FIRST_MONTH ? year - 1 : year;
}

/** 2026 → "2026"; 2025 em formato europeu → "2025/26". */
export function formatSeason(format: SeasonFormat, startYear: number): string {
    return format === 'year' ? String(startYear) : `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`;
}

/** Temporada que contém a data, no formato do campeonato. */
export function seasonForDate(format: SeasonFormat, isoDate: string): string {
    return formatSeason(format, seasonStartYear(format, isoDate));
}

/**
 * Temporadas oferecidas, da mais recente para a mais antiga. A lista parte da temporada de hoje
 * (ou da data da partida, se for mais nova) e sempre inclui a temporada da data escolhida.
 * Em "outra competição" o formato é desconhecido, então a lista traz os dois.
 */
export function seasonOptions(format: SeasonFormat | 'both', today: string, date: string = today, count = 8): string[] {
    const formats: SeasonFormat[] = format === 'both' ? ['year', 'split'] : [format];
    const top = Math.max(...formats.flatMap(f => [seasonStartYear(f, today), seasonStartYear(f, date)]));
    const entries = new Map<string, { start: number; rank: number }>();
    for (const f of formats) {
        for (let start = top; start > top - count; start--) entries.set(formatSeason(f, start), { start, rank: f === 'year' ? 0 : 1 });
        entries.set(seasonForDate(f, date), { start: seasonStartYear(f, date), rank: f === 'year' ? 0 : 1 });
    }
    return [...entries.entries()]
        .sort((a, b) => b[1].start - a[1].start || a[1].rank - b[1].rank)
        .map(([label]) => label);
}

/** Temporada sugerida para a data: o ano; ou, quando o formato é desconhecido, o ano. */
export function suggestedSeason(format: SeasonFormat | 'both', isoDate: string): string {
    return seasonForDate(format === 'both' ? 'year' : format, isoDate);
}

/** Temporada da API-Football (o ano em que ela começa) escrita no formato do campeonato. */
export function apiSeasonLabel(leagueId: number | undefined, apiSeason: number | undefined): string | undefined {
    if (!apiSeason) return undefined;
    return formatSeason(seasonFormatForLeague(leagueId), apiSeason);
}
