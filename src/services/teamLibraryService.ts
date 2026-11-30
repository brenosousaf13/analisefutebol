import { supabase } from '../lib/supabase';
import { teamMatchEntries, type TeamIdentity, type TeamMatch } from '../utils/teamLibrary.ts';

export async function getTeamMatchLibrary(team: TeamIdentity) {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!user) throw new Error('Entre na sua conta para consultar a biblioteca.');
    const matches: TeamMatch[] = [];
    const pageSize = 500;
    let competition = true;
    for (let offset = 0; ; offset += pageSize) {
        const query = () => supabase.from('analyses')
            .select(`id, home_team_name, away_team_name, home_team_logo, away_team_logo, match_date, created_at${competition ? ', competition' : ''}`)
            .eq('user_id', user.id).order('created_at', { ascending: false }).order('id').range(offset, offset + pageSize - 1);
        let { data, error } = await query();
        if (error && competition && error.message.toLowerCase().includes('competition')) {
            competition = false;
            ({ data, error } = await query());
        }
        if (error) throw error;
        const page = data as unknown as TeamMatch[];
        matches.push(...page);
        if (page.length < pageSize) break;
    }
    return teamMatchEntries(team, matches);
}
