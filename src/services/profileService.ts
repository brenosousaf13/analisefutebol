import { supabase } from '../lib/supabase';
import { analysisService } from './analysisService';
import { apiFootballService, cachedLookup } from './apiFootballService';
import { coachAtDate } from './analysisCoaches';
import { loadLibrary, type LibraryData } from './libraryService';
import {
    ageFromBirth, buildPlayerProfile, buildTeamPlayers, isApiPlayerId, resolveTeam, teamLogoId, teamMedia, teamNotes,
    type AppearanceRow, type PlayerMatch, type PlayerProfileData, type PlayerRef, type ResolvedTeam, type TeamKey, type TeamMatchRow, type TeamPlayer,
} from '../utils/profileModel';
import { FRIENDLY_NATIONS } from '../data/friendlyNations';
import { normalize } from '../utils/libraryModel';

/** Técnico e elenco mudam devagar: no perfil valem por 60 dias. */
const SLOW_CHANGING_TTL_MS = 60 * 24 * 60 * 60 * 1000;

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

export interface TeamExtras { country: string; national: boolean; coach: string; positions: Map<number, string> }

/**
 * País (sem prazo), técnico e posições do elenco (60 dias). Os dois últimos têm cache próprio do
 * perfil: o elenco usado para criar análises continua com o prazo curto de antes. Se a API falhar,
 * fica o último resultado guardado; sem nenhum, a informação some da tela. Nada aqui derruba a tela.
 */
export async function loadTeamExtras(teamId: number): Promise<TeamExtras> {
    const [info, coach, positions] = await Promise.all([
        apiFootballService.getTeamInfo(teamId).catch(() => null),
        cachedLookup(`zona14_profile_coach_v1_${teamId}`, SLOW_CHANGING_TTL_MS, async () => {
            const name = coachAtDate(await apiFootballService.getTeamCoaches(teamId), teamId);
            if (!name) throw new Error('Técnico não encontrado.'); // não apaga o último conhecido
            return name;
        }).catch(() => ''),
        cachedLookup(`zona14_profile_positions_v1_${teamId}`, SLOW_CHANGING_TTL_MS, async () => {
            const squad = await apiFootballService.getSquad(teamId);
            if (squad.length === 0) throw new Error('Elenco indisponível.'); // getSquad devolve [] quando falha
            return squad.map(p => [p.id, p.position] as [number, string]);
        }).catch(() => [] as Array<[number, string]>),
    ]);
    // Seleção: o nome do time é o próprio país (mesma regra de loadPlayerClub).
    const national = !!info?.country && normalize(info.name) === normalize(info.country);
    return { country: countryPt(info?.country), national, coach, positions: new Map(positions) };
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

/**
 * Clube do jogador: o time mais recente das partidas dele que não é seleção (o nome de uma
 * seleção é o próprio país). Sem nenhum clube entre as análises, devolve null e a tela
 * mantém o time da última análise. Cada equipe custa no máximo uma consulta (guardada sem prazo).
 */
export async function loadPlayerClub(matches: Pick<PlayerMatch, 'teamName' | 'teamLogo'>[]): Promise<{ name: string; logo: string } | null> {
    const seen = new Set<string>();
    for (const m of matches) {
        const id = teamLogoId(m.teamLogo);
        const key = id != null ? `id${id}` : normalize(m.teamName);
        if (seen.has(key)) continue;
        seen.add(key);
        if (id == null) return { name: m.teamName, logo: m.teamLogo };
        const info = await apiFootballService.getTeamInfo(id).catch(() => null);
        if (!info) continue;
        if (!info.country || normalize(info.name) !== normalize(info.country)) return { name: m.teamName, logo: m.teamLogo };
    }
    return null;
}

export interface PlayerExtras { age: number | null; nationality: string; position: string; photo: string; number: number | null }

export async function loadPlayerExtras(playerId: number, teamId?: number): Promise<PlayerExtras | null> {
    const profile = await apiFootballService.getPlayerProfile(playerId).catch(() => null);
    if (profile) return { age: ageFromBirth(profile.birthDate) ?? profile.age, nationality: countryPt(profile.nationality), position: profile.position, photo: profile.photo, number: profile.number };
    // Sem o perfil (nunca carregado e a API não respondeu), o elenco guardado ainda dá idade e posição.
    if (!teamId) return null;
    const squad = await apiFootballService.getSquad(teamId).catch(() => []);
    const p = squad.find(s => s.id === playerId);
    return p ? { age: p.age ?? null, nationality: '', position: p.position, photo: p.photo, number: p.number } : null;
}

/** País de um time pelo id da API (guardado sem prazo). Vazio se a API não responder. */
export async function loadTeamCountry(teamId: number): Promise<string> {
    const info = await apiFootballService.getTeamInfo(teamId).catch(() => null);
    return countryPt(info?.country);
}

/** "Brazil" -> "Brasil" (as seleções da lista de amistosos têm o nome em português). */
function countryPt(name?: string | null): string {
    if (!name) return '';
    const hit = FRIENDLY_NATIONS.find(n => n.apiNames.some(api => api.toLowerCase() === name.toLowerCase()));
    return hit?.name ?? name;
}
