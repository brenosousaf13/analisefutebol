import { supabase } from '../lib/supabase';
import { analysisService } from './analysisService';
import { apiFootballService } from './apiFootballService';
import { coachAtDate } from './analysisCoaches';
import { loadLibrary, type LibraryData } from './libraryService';
import {
    buildPlayerProfile, buildTeamPlayers, isApiPlayerId, resolveTeam, teamMedia, teamNotes,
    type AppearanceRow, type PlayerProfileData, type PlayerRef, type ResolvedTeam, type TeamKey, type TeamMatchRow, type TeamPlayer,
} from '../utils/profileModel';
import { FRIENDLY_NATIONS } from '../data/friendlyNations';

/** PostgREST devolve no máximo 1000 linhas por consulta: lê em páginas. */
const PAGE = 1000;
const IDS_PER_QUERY = 40;

async function readPages<T>(query: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
    const out: T[] = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await query(from, from + PAGE - 1);
        if (error) throw new Error(error.message);
        const page = (data ?? []) as T[];
        out.push(...page);
        if (page.length < PAGE) return out;
    }
}

/** Quem esteve em campo em cada cena das análises (sem as anotações, que vêm da Biblioteca). */
async function loadFieldRows(analysisIds: string[]): Promise<AppearanceRow[]> {
    const chunks: string[][] = [];
    for (let i = 0; i < analysisIds.length; i += IDS_PER_QUERY) chunks.push(analysisIds.slice(i, i + IDS_PER_QUERY));
    const pages = await Promise.all(chunks.map(ids => readPages<AppearanceRow>((from, to) => supabase
        .from('analysis_players')
        .select('analysis_id, player_id, name, number, team, type')
        .in('analysis_id', ids)
        .eq('type', 'field')
        .order('analysis_id').order('id')
        .range(from, to))));
    return pages.flat();
}

export interface TeamProfileData {
    team: ResolvedTeam;
    matches: TeamMatchRow[];
    players: TeamPlayer[];
    /** Recorte da Biblioteca só com o time: partidas dele, anotações do lado dele e mídias ligadas. */
    library: LibraryData;
}

export async function loadTeamProfile(ref: TeamKey): Promise<TeamProfileData | null> {
    const library = await loadLibrary();
    const resolved = resolveTeam(ref, library.analyses);
    if (!resolved) return null;
    const { team, matches } = resolved;
    const notes = teamNotes(library.notes, matches);
    const rows = await loadFieldRows(matches.map(m => m.analysis.id));
    return {
        team,
        matches,
        players: buildTeamPlayers(matches, rows, notes),
        library: {
            ...library,
            analyses: matches.map(m => m.analysis),
            notes,
            media: teamMedia(library.media, matches),
        },
    };
}

export interface TeamExtras { country: string; coach: string; positions: Map<number, string> }

/** País, técnico e posições do elenco (API-Football, com cache). Nada aqui derruba a tela. */
export async function loadTeamExtras(teamId: number): Promise<TeamExtras> {
    const [info, coaches, squad] = await Promise.all([
        apiFootballService.getTeamInfo(teamId).catch(() => null),
        apiFootballService.getTeamCoaches(teamId).catch(() => []),
        apiFootballService.getSquad(teamId).catch(() => []),
    ]);
    return {
        country: countryPt(info?.country),
        coach: coachAtDate(coaches, teamId) ?? '',
        positions: new Map(squad.map(p => [p.id, p.position])),
    };
}

export async function loadPlayerProfile(ref: PlayerRef): Promise<PlayerProfileData | null> {
    const [analyses, rows] = await Promise.all([
        analysisService.getMyAnalyses({ status: 'todas', orderBy: 'created_at', orderDirection: 'desc' }),
        readPages<AppearanceRow>((from, to) => {
            let query = supabase.from('analysis_players').select('analysis_id, board_id, player_id, name, number, team, type, note');
            query = ref.id && isApiPlayerId(ref.id) ? query.eq('player_id', ref.id) : query.ilike('name', ref.name ?? '');
            return query.order('analysis_id').order('id').range(from, to);
        }),
    ]);
    return buildPlayerProfile(ref, rows, analyses);
}

export interface PlayerExtras { age: number | null; nationality: string; position: string; photo: string; number: number | null }

export async function loadPlayerExtras(playerId: number, teamId?: number): Promise<PlayerExtras | null> {
    const profile = await apiFootballService.getPlayerProfile(playerId).catch(() => null);
    if (profile) return { age: profile.age, nationality: countryPt(profile.nationality), position: profile.position, photo: profile.photo, number: profile.number };
    // Sem o perfil, o elenco do time (já guardado por 24 h) ainda dá idade e posição.
    if (!teamId) return null;
    const squad = await apiFootballService.getSquad(teamId).catch(() => []);
    const p = squad.find(s => s.id === playerId);
    return p ? { age: p.age ?? null, nationality: '', position: p.position, photo: p.photo, number: p.number } : null;
}

/** "Brazil" -> "Brasil" (as seleções da lista de amistosos têm o nome em português). */
function countryPt(name?: string | null): string {
    if (!name) return '';
    const hit = FRIENDLY_NATIONS.find(n => n.apiNames.some(api => api.toLowerCase() === name.toLowerCase()));
    return hit?.name ?? name;
}
