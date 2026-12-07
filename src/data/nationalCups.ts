// Copas nacionais da tela inicial e a 1ª divisão do país de cada uma.
//
// Uma partida de copa só aparece na Home se pelo menos UM dos times for da 1ª divisão
// (ver `isTrackedFixture`). Isso tira da tela os jogos entre times de divisões inferiores
// das fases iniciais e poupa a cota de escalações. Os clubes de cada 1ª divisão ficam em
// `topDivisionClubs.ts`, GERADO por `scripts/generate-top-division-clubs.mjs`.

export interface NationalCup {
    /** ID da copa na API-Football (o mesmo de `trackedLeagues.ts`). */
    cupId: number;
    /** ID da 1ª divisão do mesmo país na API-Football. */
    topLeagueId: number;
    country: string;
}

export const NATIONAL_CUPS: readonly NationalCup[] = [
    { cupId: 73, topLeagueId: 71, country: 'Brasil' },       // Copa do Brasil
    { cupId: 45, topLeagueId: 39, country: 'Inglaterra' },   // FA Cup
    { cupId: 48, topLeagueId: 39, country: 'Inglaterra' },   // EFL Cup
    { cupId: 143, topLeagueId: 140, country: 'Espanha' },    // Copa del Rey
    { cupId: 137, topLeagueId: 135, country: 'Itália' },     // Coppa Italia
    { cupId: 81, topLeagueId: 78, country: 'Alemanha' },     // DFB-Pokal
    { cupId: 66, topLeagueId: 61, country: 'França' },       // Coupe de France
    { cupId: 130, topLeagueId: 128, country: 'Argentina' },  // Copa Argentina
];

export const NATIONAL_CUP_TOP_LEAGUE: ReadonlyMap<number, number> = new Map(
    NATIONAL_CUPS.map(cup => [cup.cupId, cup.topLeagueId]),
);
