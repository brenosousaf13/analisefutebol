// Gera src/data/topDivisionClubs.ts: os clubes da 1ª divisão de cada país com copa acompanhada.
//
// Custo: UMA consulta por país (`/teams?league=…&season=…`), 7 no total. O app NÃO chama a API para
// isso — a lista é um arquivo estático. Rode de novo quando começar uma temporada (subida/descida):
//
//   node scripts/generate-top-division-clubs.mjs 2026
//
// A chave vem de .env.local (VITE_API_FOOTBALL_KEY) e nunca é impressa. O plano gratuito só
// aceita temporadas antigas (2022–2024 em 12/2026): com o plano pago, passe a temporada atual.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NATIONAL_CUPS } from '../src/data/nationalCups.ts';

const season = Number(process.argv[2]);
if (!Number.isInteger(season)) {
    console.error('Uso: node scripts/generate-top-division-clubs.mjs <temporada>   (ex.: 2024)');
    process.exit(1);
}

const root = new URL('..', import.meta.url);
const env = readFileSync(new URL('.env.local', root), 'utf8');
const key = /^VITE_API_FOOTBALL_KEY=(.*)$/m.exec(env)?.[1]?.trim().replace(/^["']|["']$/g, '');
if (!key) { console.error('VITE_API_FOOTBALL_KEY não encontrada em .env.local'); process.exit(1); }

const leagues = [...new Map(NATIONAL_CUPS.map(cup => [cup.topLeagueId, cup.country])).entries()];
const clubs = {};
for (const [leagueId, country] of leagues) {
    const response = await fetch(`https://v3.football.api-sports.io/teams?league=${leagueId}&season=${season}`, {
        headers: { 'x-apisports-key': key },
    });
    const body = await response.json();
    const errors = Object.values(body.errors ?? {});
    if (!response.ok || errors.length || !Array.isArray(body.response) || body.response.length === 0) {
        console.error(`Falhou em ${country} (liga ${leagueId}):`, errors.join(' | ') || `HTTP ${response.status}, ${body.results ?? 0} times`);
        process.exit(1);
    }
    clubs[leagueId] = body.response.map(item => [item.team.id, item.team.name]).sort((a, b) => a[0] - b[0]);
    console.log(`${country} (liga ${leagueId}): ${clubs[leagueId].length} clubes`);
    await new Promise(resolve => setTimeout(resolve, 1500)); // folga para o limite por minuto
}

const lines = Object.entries(clubs).map(([leagueId, list]) =>
    `    ${leagueId}: [\n${list.map(([id, name]) => `        [${id}, ${JSON.stringify(name)}],`).join('\n')}\n    ],`);
const out = `// GERADO por scripts/generate-top-division-clubs.mjs — não edite à mão.
// Clubes da 1ª divisão de cada país com copa nacional acompanhada (ver nationalCups.ts).
// Temporada de referência: ${season}. Regere quando começar a temporada (subidas e descidas).

export const TOP_DIVISION_SEASON = ${season};

/** Por ID da 1ª divisão: pares [id do time na API-Football, nome]. */
export const TOP_DIVISION_CLUBS: Readonly<Record<number, ReadonlyArray<readonly [number, string]>>> = {
${lines.join('\n')}
};
`;
writeFileSync(fileURLToPath(new URL('src/data/topDivisionClubs.ts', root)), out);
console.log('Gerado src/data/topDivisionClubs.ts (temporada ' + season + ').');
