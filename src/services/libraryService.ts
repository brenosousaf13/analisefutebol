import { supabase } from '../lib/supabase';
import { analysisService, type SavedAnalysisSummary } from './analysisService';
import { uploadNoteImage } from './storageService';
import { htmlToText, truncate, type LibraryMedia, type PlayerNoteRow } from '../utils/libraryModel';

/** Quantas analises entram em cada consulta de anotacoes (limite de tamanho do endereco). */
const NOTES_CHUNK = 60;

export interface LibraryData {
    analyses: SavedAnalysisSummary[];
    notes: PlayerNoteRow[];
    media: LibraryMedia[];
    /** false quando a tabela library_media ainda nao existe no banco. */
    mediaAvailable: boolean;
    /** true quando as anotacoes nao puderam ser lidas (a Biblioteca segue sem elas). */
    notesFailed: boolean;
}

interface DbError { code?: string; message?: string }

function isMissingTable(error: DbError | null): boolean {
    if (!error) return false;
    // PGRST205: tabela fora do cache da API. 42P01: tabela inexistente no Postgres.
    const message = error.message ?? '';
    return error.code === 'PGRST205' || error.code === '42P01' || (/library_media/i.test(message) && /(not find|does not exist)/i.test(message));
}

async function loadMedia(): Promise<{ media: LibraryMedia[]; available: boolean }> {
    const { data, error } = await supabase
        .from('library_media')
        .select('id, kind, url, provider, thumbnail_url, title, analysis_id, created_at, updated_at')
        .order('created_at', { ascending: false });
    if (error) {
        if (!isMissingTable(error)) console.warn('[Biblioteca] Não foi possível ler as mídias:', error.message);
        return { media: [], available: !isMissingTable(error) };
    }
    return { media: (data ?? []) as LibraryMedia[], available: true };
}

async function loadNotes(analysisIds: string[]): Promise<{ notes: PlayerNoteRow[]; failed: boolean }> {
    if (analysisIds.length === 0) return { notes: [], failed: false };
    const chunks: string[][] = [];
    for (let i = 0; i < analysisIds.length; i += NOTES_CHUNK) chunks.push(analysisIds.slice(i, i + NOTES_CHUNK));
    const results = await Promise.all(chunks.map(ids => supabase
        .from('analysis_players')
        .select('analysis_id, player_id, name, number, team, note')
        .in('analysis_id', ids)
        .not('note', 'is', null)
        .neq('note', '')));
    const failed = results.find(r => r.error);
    if (failed?.error) {
        console.warn('[Biblioteca] Não foi possível ler as anotações dos jogadores:', failed.error.message);
        return { notes: [], failed: true };
    }
    return { notes: results.flatMap(r => (r.data ?? []) as PlayerNoteRow[]), failed: false };
}

/** Carrega tudo o que a Biblioteca mostra. Partidas sao obrigatorias; o resto degrada sem derrubar a tela. */
export async function loadLibrary(): Promise<LibraryData> {
    const [analyses, mediaResult] = await Promise.all([
        analysisService.getMyAnalyses({ status: 'todas', orderBy: 'created_at', orderDirection: 'desc' }),
        loadMedia(),
    ]);
    const notesResult = await loadNotes(analyses.map(a => a.id));
    return {
        analyses,
        notes: notesResult.notes,
        media: mediaResult.media,
        mediaAvailable: mediaResult.available,
        notesFailed: notesResult.failed,
    };
}

/* ───────────── midias ───────────── */

export interface NewMedia {
    kind: 'video' | 'image';
    url: string;
    provider?: string | null;
    thumbnailUrl?: string | null;
    title: string;
    analysisId?: string | null;
}

export class MediaTableMissingError extends Error {
    constructor() { super('As mídias ainda não foram ativadas no banco de dados.'); }
}

export async function createMedia(input: NewMedia): Promise<LibraryMedia> {
    const { data, error } = await supabase
        .from('library_media')
        .insert({
            kind: input.kind,
            url: input.url,
            provider: input.provider ?? null,
            thumbnail_url: input.thumbnailUrl ?? null,
            title: input.title.trim().slice(0, 200),
            analysis_id: input.analysisId ?? null,
        })
        .select('id, kind, url, provider, thumbnail_url, title, analysis_id, created_at, updated_at')
        .single();
    if (error) {
        if (isMissingTable(error)) throw new MediaTableMissingError();
        throw new Error(error.message);
    }
    return data as LibraryMedia;
}

export async function updateMedia(id: string, changes: { title: string; analysisId: string | null }): Promise<void> {
    const { error } = await supabase
        .from('library_media')
        .update({ title: changes.title.trim().slice(0, 200), analysis_id: changes.analysisId, updated_at: new Date().toISOString() })
        .eq('id', id);
    if (error) throw new Error(error.message);
}

export async function deleteMedia(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const { error } = await supabase.from('library_media').delete().in('id', ids);
    if (error) throw new Error(error.message);
}

/** Envia uma imagem ao armazenamento (mesmas regras das imagens de anotacao: ate 5 MB). */
export function uploadMediaImage(file: File): Promise<string> {
    return uploadNoteImage(file);
}

/* ───────────── previa de uma partida ───────────── */

export interface PitchPlayer { id: number; number: number | null; name: string; x: number; y: number }
export interface PreviewScene { id: string | null; title: string; home: PitchPlayer[]; away: PitchPlayer[] }
export interface PartidaPreview {
    scenes: PreviewScene[];
    /** Borda e número das peças (a "cor" do time no editor). */
    homeColor: string;
    awayColor: string;
    /** Fundo das peças (a "cor principal" do time no editor). */
    homeBgColor: string;
    awayBgColor: string;
    /** Trecho das notas coletivas (dos dois times), em texto simples. */
    collectiveNote: string;
    /** Trecho das notas de cada time (o perfil de um time mostra só a dele). */
    sideNotes: { home: string; away: string };
}

interface PlayerRow {
    board_id: string | null; player_id: number; name: string; number: number | null;
    team: string; type: string; variant: string | null; x: number; y: number;
}

/**
 * Le o necessario para a previa lateral, sem o efeito colateral de getAnalysis
 * (que registra "ultimo acesso"). Cada cena mostra o time da casa atacando e o
 * visitante defendendo, como a tela de visualizacao faz com a posse de bola da casa.
 */
export async function loadPartidaPreview(id: string): Promise<PartidaPreview> {
    const [analysisRes, boardsRes, playersRes] = await Promise.all([
        supabase.from('analyses').select('*').eq('id', id).single(),
        supabase.from('analysis_boards').select('id, title, order').eq('analysis_id', id).order('order', { ascending: true }),
        supabase.from('analysis_players').select('board_id, player_id, name, number, team, type, variant, x, y').eq('analysis_id', id),
    ]);
    if (analysisRes.error) throw new Error(analysisRes.error.message);
    if (boardsRes.error) throw new Error(boardsRes.error.message);
    if (playersRes.error) throw new Error(playersRes.error.message);

    const analysis = analysisRes.data as Record<string, string | null>;
    const players = (playersRes.data ?? []) as PlayerRow[];
    const boards = (boardsRes.data ?? []) as Array<{ id: string; title: string | null }>;

    const pick = (boardId: string | null, team: 'home' | 'away', variant: 'offensive' | 'defensive'): PitchPlayer[] =>
        players
            .filter(p => (p.board_id ?? null) === boardId && p.team === team && p.type === 'field' && (p.variant || 'defensive') === variant)
            .map(p => ({ id: p.player_id, number: p.number, name: p.name, x: p.x, y: p.y }));

    const scene = (boardId: string | null, title: string): PreviewScene => {
        let home = pick(boardId, 'home', 'offensive');
        let away = pick(boardId, 'away', 'defensive');
        if (home.length === 0 && away.length === 0) { // cena antiga so com a variante oposta
            home = pick(boardId, 'home', 'defensive');
            away = pick(boardId, 'away', 'offensive');
        }
        return { id: boardId, title, home, away };
    };

    const scenes = [scene(null, 'Cena 1'), ...boards.map((b, i) => scene(b.id, b.title?.trim() || `Cena ${i + 2}`))];
    const home = htmlToText(analysis.home_note_html || analysis.notas_casa);
    const away = htmlToText(analysis.away_note_html || analysis.notas_visitante);
    const text = [home, away].filter(Boolean).join(' · ');

    return {
        scenes: scenes.filter((s, i) => i === 0 || s.home.length + s.away.length > 0),
        homeColor: analysis.home_team_color || '#EF4444',
        awayColor: analysis.away_team_color || '#3B82F6',
        homeBgColor: analysis.home_team_bg_color || '#090909',
        awayBgColor: analysis.away_team_bg_color || '#090909',
        collectiveNote: truncate(text, 260),
        sideNotes: { home: truncate(home, 260), away: truncate(away, 260) },
    };
}

/** Link publico de uma analise (reaproveita o que ja existe). */
export async function getPublicLink(analysisId: string): Promise<string> {
    const token = await analysisService.generateShareLink(analysisId);
    return `${window.location.origin}/s/${token}`;
}