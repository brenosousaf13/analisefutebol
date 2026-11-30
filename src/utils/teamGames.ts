import type { ApiFixture } from '../types/api-football';
import { todayInBrasilia } from './agendaDates';

/** Jogos de um time: os de hoje (já na agenda) somados aos últimos, sem repetir, do mais recente ao mais antigo. */
export function mergeTeamGames(teamId: number, todayGames: ApiFixture[], history: ApiFixture[]): ApiFixture[] {
    const involves = (f: ApiFixture) => f.teams.home.id === teamId || f.teams.away.id === teamId;
    const byId = new Map<number, ApiFixture>();
    for (const f of history) byId.set(f.fixture.id, f);
    for (const f of todayGames) if (involves(f)) byId.set(f.fixture.id, f);
    return [...byId.values()].sort((a, b) => (b.fixture.timestamp ?? 0) - (a.fixture.timestamp ?? 0));
}

/** Agrupa jogos (já em ordem) pelo dia no calendário de Brasília. */
export function groupGamesByDay(games: ApiFixture[]): { day: string; games: ApiFixture[] }[] {
    const groups: { day: string; games: ApiFixture[] }[] = [];
    for (const game of games) {
        const day = todayInBrasilia((game.fixture.timestamp ?? 0) * 1000);
        const last = groups[groups.length - 1];
        if (last && last.day === day) last.games.push(game); else groups.push({ day, games: [game] });
    }
    return groups;
}
