import type { LibraryItem } from '../../utils/libraryModel';
import type { SavedAnalysisSummary } from '../../services/analysisService';
import { nameMatches, playerProfilePath, teamLogoId, teamProfilePath } from '../../utils/profileModel.ts';

export interface ProfileTeamRef { name: string; logo?: string }

export interface ProfileHit {
    to: string;
    kind: 'time' | 'jogador';
    name: string;
    logo?: string;
    playerId?: number;
    /** Id do time na API-Football (tirado do escudo); com ele dá para descobrir o país. */
    teamId?: number;
    /** Time do jogador: o da análise mais recente (pode ser uma seleção). */
    team?: string;
    /** Times do jogador, do mais recente para o mais antigo (para achar o clube). */
    teams?: ProfileTeamRef[];
    /** Quantidade de análises em que o time aparece / em que o jogador foi anotado. */
    count: number;
}

/** Times (das partidas) e jogadores (das anotações) que já têm perfil na Biblioteca. */
export function buildProfileIndex(items: LibraryItem[], analysesById: Map<string, SavedAnalysisSummary>): ProfileHit[] {
    const hits = new Map<string, ProfileHit>();
    // `analysesById` vem da mais recente para a mais antiga: a posição diz quão recente é a análise.
    const rank = new Map([...analysesById.keys()].map((id, i) => [id, i]));
    const analysesOf = new Map<string, Set<string>>();
    const newest = new Map<string, number>();

    for (const item of items) {
        if (item.kind === 'partida') {
            for (const side of ['home', 'away'] as const) {
                const name = item.analysis[`${side}_team_name`], logo = item.analysis[`${side}_team_logo`];
                const to = name ? teamProfilePath({ name, logo }) : null;
                if (!to) continue;
                const seen = analysesOf.get(to) ?? new Set<string>();
                analysesOf.set(to, seen);
                seen.add(item.analysis.id);
                if (!hits.has(to)) hits.set(to, { to, kind: 'time', name, logo, teamId: teamLogoId(logo), count: 0 });
            }
        } else if (item.kind === 'anotacao') {
            const a = item.analysisId ? analysesById.get(item.analysisId) : undefined;
            const team: ProfileTeamRef = a && a.away_team_name === item.teamName
                ? { name: a.away_team_name, logo: a.away_team_logo }
                : { name: item.teamName, logo: a?.home_team_logo };
            const to = playerProfilePath({ playerId: item.playerId, name: item.playerName }, team);
            const seen = analysesOf.get(to) ?? new Set<string>();
            analysesOf.set(to, seen);
            if (item.analysisId) seen.add(item.analysisId);

            const at = item.analysisId ? rank.get(item.analysisId) ?? Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER;
            let hit = hits.get(to);
            if (!hit) {
                hit = { to, kind: 'jogador', name: item.playerName, playerId: item.playerId, team: team.name, teams: [], count: 0 };
                hits.set(to, hit);
            }
            if (!hit.teams!.some(t => t.name === team.name)) hit.teams!.push({ name: team.name, logo: team.logo });
            // Mantém `teams` do mais recente para o mais antigo e o time do cabeçalho igual ao primeiro.
            const known = newest.get(to);
            if (known === undefined || at < known) {
                newest.set(to, at);
                hit.teams = [{ name: team.name, logo: team.logo }, ...hit.teams!.filter(t => t.name !== team.name)];
                hit.team = team.name;
            }
        }
    }
    for (const hit of hits.values()) hit.count = analysesOf.get(hit.to)?.size ?? 0;
    return [...hits.values()];
}

/** Times primeiro, depois jogadores; dentro de cada grupo, quem tem mais material vem antes. */
export function searchProfiles(index: ProfileHit[], query: string, limit: number): ProfileHit[] {
    return index
        .filter(h => nameMatches(h.name, query))
        .sort((x, y) => (x.kind === y.kind ? y.count - x.count : x.kind === 'time' ? -1 : 1))
        .slice(0, limit);
}
