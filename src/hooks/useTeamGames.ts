import { useEffect, useState } from 'react';
import { apiFootballService } from '../services/apiFootballService';
import type { ApiFixture } from '../types/api-football';

interface GamesResult {
    key: string;
    games: ApiFixture[];
    error: unknown;
}

/**
 * Últimos jogos de um time (uma consulta, guardada por 30 min no serviço). `teamId` nulo não
 * consulta nada. "Carregando" é derivado da chave, sem setState síncrono no efeito.
 * `attempt` muda para refazer a consulta depois de uma falha.
 */
export function useTeamGames(teamId: number | null, attempt = 0) {
    const key = `${teamId}|${attempt}`;
    const [result, setResult] = useState<GamesResult | null>(null);

    useEffect(() => {
        if (teamId === null) return;
        let cancelled = false;
        apiFootballService.getTeamFixtures(teamId)
            .then(games => { if (!cancelled) setResult({ key, games, error: null }); })
            .catch(error => { if (!cancelled) setResult({ key, games: [], error }); });
        return () => { cancelled = true; };
    }, [teamId, key]);

    const current = teamId !== null && result?.key === key ? result : null;
    return {
        games: current?.games ?? [],
        loading: teamId !== null && current === null,
        error: current?.error ?? null,
    };
}
