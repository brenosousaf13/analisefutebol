import { supabase } from '../lib/supabase';
import type { Player } from '../types/Player';
import type { TeamIdentity, TeamMatch } from '../utils/teamLibrary';
import { playerLibraryEntries, type PlayerLibraryRow } from '../utils/playerLibrary';

export async function getPlayerMatchLibrary(player: Player, team?: TeamIdentity) {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!user) throw new Error('Entre na sua conta para consultar a biblioteca.');
    const rows: PlayerLibraryRow[] = [];
    // The inner join scopes every page to the authenticated owner's analyses.
    for (let start = 0; ; start += 500) {
        const { data, error } = await supabase.from('analysis_players')
            .select('analysis_id, player_id, name, number, note, team, variant, board_id, is_manual, analyses!inner(user_id)')
            .eq('player_id', player.id).eq('analyses.user_id', user.id).order('analysis_id').order('id').range(start, start + 499);
        if (error) throw error;
        const page = data as unknown as PlayerLibraryRow[];
        rows.push(...page);
        if (page.length < 500) break;
    }
    const ids = [...new Set(rows.map(row => row.analysis_id))];
    const matches: TeamMatch[] = [];
    let withCompetition = true;
    for (let start = 0; start < ids.length; start += 100) {
        const query = () => supabase.from('analyses').select(`id, home_team_name, away_team_name, home_team_logo, away_team_logo, match_date, created_at${withCompetition ? ', competition' : ''}`)
            .eq('user_id', user.id).in('id', ids.slice(start, start + 100));
        let { data, error } = await query();
        if (error && withCompetition && error.message.toLowerCase().includes('competition')) { withCompetition = false; ({ data, error } = await query()); }
        if (error) throw error;
        matches.push(...data as unknown as TeamMatch[]);
    }
    return playerLibraryEntries(player, rows, matches, team);
}
