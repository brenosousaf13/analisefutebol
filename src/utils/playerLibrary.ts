import type { Player } from '../types/Player';
import type { TeamIdentity, TeamMatch } from './teamLibrary.ts';
import { teamMatchSide } from './teamLibrary.ts';
import { noteSearchKey } from './noteMarkup.ts';

export interface PlayerLibraryRow { analysis_id: string; player_id: number; name: string; number: number; note?: string | null; team: string; variant?: string | null; board_id?: string | null; is_manual?: boolean }
export interface PlayerLibraryEntry extends TeamMatch { opponent: string; opponentLogo?: string | null; notes: { scene: string; note: string }[] }

/** IDs stay stable when the player is renamed. Never match two different players by shirt/name. */
export function playerLibraryEntries(player: Player, rows: PlayerLibraryRow[], matches: TeamMatch[], team?: TeamIdentity): PlayerLibraryEntry[] {
    const grouped = new Map<string, PlayerLibraryRow[]>();
    for (const row of rows) {
        if (row.player_id !== player.id) continue;
        if (player.isManual && (!row.is_manual || noteSearchKey(row.name) !== noteSearchKey(player.name))) continue;
        const items = grouped.get(row.analysis_id) || [];
        items.push(row); grouped.set(row.analysis_id, items);
    }
    return matches.flatMap(match => {
        const records = grouped.get(match.id);
        if (!records?.length) return [];
        const actualSide = records[0].team === 'home' ? 'home' : 'away';
        if (player.isManual && team && teamMatchSide(team, match) !== actualSide) return [];
        const seen = new Set<string>();
        const notes = records.flatMap(row => {
            const note = row.note?.trim() || '';
            if (!note || seen.has(note)) return [];
            seen.add(note);
            return [{ scene: row.board_id ? 'Anotação em cena' : 'Anotação da partida', note }];
        });
        return [{ ...match, opponent: actualSide === 'home' ? match.away_team_name : match.home_team_name, opponentLogo: actualSide === 'home' ? match.away_team_logo : match.home_team_logo, notes }];
    }).sort((a, b) => (b.match_date || b.created_at).localeCompare(a.match_date || a.created_at));
}
