import type { LibraryItem } from '../../utils/libraryModel';
import type { SavedAnalysisSummary } from '../../services/analysisService';
import { nameMatches, playerProfilePath, teamProfilePath } from '../../utils/profileModel';

export interface ProfileHit {
    to: string;
    kind: 'time' | 'jogador';
    name: string;
    logo?: string;
    playerId?: number;
    team?: string;
    count: number;
}

/** Times (das partidas) e jogadores (das anotações) que já têm perfil na Biblioteca. */
export function buildProfileIndex(items: LibraryItem[], analysesById: Map<string, SavedAnalysisSummary>): ProfileHit[] {
    const hits = new Map<string, ProfileHit>();
    for (const item of items) {
        if (item.kind === 'partida') {
            for (const side of ['home', 'away'] as const) {
                const name = item.analysis[`${side}_team_name`], logo = item.analysis[`${side}_team_logo`];
                const to = name ? teamProfilePath({ name, logo }) : null;
                if (!to) continue;
                const hit = hits.get(to);
                if (hit) hit.count += 1;
                else hits.set(to, { to, kind: 'time', name, logo, count: 1 });
            }
        } else if (item.kind === 'anotacao') {
            const a = item.analysisId ? analysesById.get(item.analysisId) : undefined;
            const team = a && a.away_team_name === item.teamName ? { name: a.away_team_name, logo: a.away_team_logo } : { name: item.teamName, logo: a?.home_team_logo };
            const to = playerProfilePath({ playerId: item.playerId, name: item.playerName }, team);
            const hit = hits.get(to);
            if (hit) hit.count += 1;
            else hits.set(to, { to, kind: 'jogador', name: item.playerName, playerId: item.playerId, team: item.teamName, count: 1 });
        }
    }
    return [...hits.values()];
}

/** Times primeiro, depois jogadores; dentro de cada grupo, quem tem mais material vem antes. */
export function searchProfiles(index: ProfileHit[], query: string, limit: number): ProfileHit[] {
    return index
        .filter(h => nameMatches(h.name, query))
        .sort((x, y) => (x.kind === y.kind ? y.count - x.count : x.kind === 'time' ? -1 : 1))
        .slice(0, limit);
}

