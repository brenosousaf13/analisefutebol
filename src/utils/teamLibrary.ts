import type { Player } from '../types/Player';
import type { AnalysisData } from '../services/analysisService';
import { noteSearchKey } from './noteMarkup.ts';

export interface TeamIdentity { name: string; logo?: string }
export interface TeamMatch {
    id: string; home_team_name: string; away_team_name: string;
    home_team_logo?: string | null; away_team_logo?: string | null;
    competition?: string | null; match_date?: string | null; created_at: string;
}
export interface TeamMatchEntry extends TeamMatch { side: 'home' | 'away'; opponent: string; opponentLogo?: string | null }
const logoId = (logo?: string | null) => logo?.match(/\/football\/teams\/(\d+)\.png(?:[?#]|$)/)?.[1];

export function teamMatchSide(team: TeamIdentity, match: TeamMatch): 'home' | 'away' | null {
    const id = logoId(team.logo);
    for (const side of ['home', 'away'] as const) {
        const candidateId = logoId(match[`${side}_team_logo`]);
        const name = noteSearchKey(team.name);
        if (id && candidateId ? id === candidateId : name !== '' && name === noteSearchKey(match[`${side}_team_name`])) return side;
    }
    return null;
}

export function teamMatchEntries(team: TeamIdentity, matches: TeamMatch[]): TeamMatchEntry[] {
    return matches.flatMap(match => {
        const side = teamMatchSide(team, match);
        if (!side) return [];
        return [{ ...match, side, opponent: side === 'home' ? match.away_team_name : match.home_team_name, opponentLogo: side === 'home' ? match.away_team_logo : match.home_team_logo }];
    }).sort((a, b) => (b.match_date || b.created_at).localeCompare(a.match_date || a.created_at));
}

export function teamPlayers(data: Pick<AnalysisData, 'homePlayersDef' | 'homePlayersOff' | 'homeSubstitutes' | 'awayPlayersDef' | 'awayPlayersOff' | 'awaySubstitutes'>, side: 'home' | 'away'): Player[] {
    const items = [...data[`${side}PlayersDef`], ...data[`${side}PlayersOff`], ...data[`${side}Substitutes`]];
    const players = new Map<number, Player>();
    for (const player of items) {
        const previous = players.get(player.id);
        players.set(player.id, { ...player, note: player.note || previous?.note });
    }
    return [...players.values()];
}
