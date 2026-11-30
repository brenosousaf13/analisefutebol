/**
 * Regras da Biblioteca: montar os itens, filtrar, ordenar e agrupar.
 * Tudo aqui e funcao pura (sem rede, sem React), para ser testada em isolamento.
 */
import type { SavedAnalysisSummary } from '../services/analysisService';

export type LibraryKind = 'partida' | 'midia' | 'anotacao';
export type TabKey = 'tudo' | 'partidas' | 'midias' | 'anotacoes';
export type SortKey = 'recentes' | 'edicao' | 'nome';
export type GroupKey = 'nenhum' | 'mes' | 'tipo' | 'competicao';
export type ViewKey = 'grade' | 'lista';

export interface LibraryMedia {
    id: string;
    kind: 'video' | 'image';
    url: string;
    provider?: string | null;
    thumbnail_url?: string | null;
    title: string;
    analysis_id?: string | null;
    created_at: string;
    updated_at: string;
}

/** Linha de analysis_players que tem anotacao escrita. */
export interface PlayerNoteRow {
    analysis_id: string;
    player_id: number;
    name: string;
    number?: number | null;
    team: string;
    note: string;
}

interface ItemBase {
    key: string;
    kind: LibraryKind;
    title: string;
    createdAt: string;
    updatedAt: string;
    competition: string;
    /** Temporada da partida ("2026", "2025/26"); vazia nas análises antigas. */
    season: string;
    teams: string[];
    players: string[];
    searchText: string;
    analysisId: string | null;
}
export interface PartidaItem extends ItemBase { kind: 'partida'; analysis: SavedAnalysisSummary }
export interface MidiaItem extends ItemBase { kind: 'midia'; media: LibraryMedia }
export interface AnotacaoItem extends ItemBase {
    kind: 'anotacao';
    playerId: number;
    playerName: string;
    playerKey: string;
    number: number | null;
    teamName: string;
    /** Adversário do time do jogador naquela partida (rodapé "vs Adversário"). */
    opponentName: string;
    noteHtml: string;
    noteText: string;
}
export type LibraryItem = PartidaItem | MidiaItem | AnotacaoItem;

export const KIND_LABEL: Record<LibraryKind, string> = { partida: 'Partida', midia: 'Mídia', anotacao: 'Anotação' };
export const TAB_LABEL: Record<TabKey, string> = { tudo: 'Tudo', partidas: 'Partidas', midias: 'Mídias', anotacoes: 'Jogadores' };
export const TAB_KINDS: Record<TabKey, LibraryKind[]> = {
    tudo: ['partida', 'midia', 'anotacao'], partidas: ['partida'], midias: ['midia'], anotacoes: ['anotacao'],
};
export const SORT_LABEL: Record<SortKey, string> = { recentes: 'Mais recentes', edicao: 'Última edição', nome: 'Nome (A a Z)' };
export const GROUP_LABEL: Record<GroupKey, string> = { nenhum: 'Nenhum', mes: 'Mês', tipo: 'Tipo', competicao: 'Competição' };
export const NO_COMPETITION = 'Sem competição';

/** "Brasileirão Série A · 2026": o campeonato e, quando existe, a temporada. */
export function competitionLabel(item: { competition: string; season?: string }): string {
    return [item.competition, item.season].filter(Boolean).join(' · ');
}

/* ───────────── texto ───────────── */

/** Minusculas, sem acento e sem espacos nas pontas: a chave de comparacao. */
export function normalize(value: string | null | undefined): string {
    return (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

const ENTITIES: Record<string, string> = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };

/** Texto puro de uma anotacao em HTML (ou de uma antiga, que e texto simples). */
export function htmlToText(html: string | null | undefined): string {
    if (!html) return '';
    return html
        .replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6]|\/blockquote)\s*\/?>/gi, ' ')
        .replace(/<[^>]+>/g, '')
        .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, m => ENTITIES[m] ?? m)
        .replace(/\s+/g, ' ')
        .trim();
}

export function truncate(text: string, max: number): string {
    return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/* ───────────── montagem dos itens ───────────── */

export function buildLibraryItems(input: {
    analyses: SavedAnalysisSummary[];
    notes: PlayerNoteRow[];
    media: LibraryMedia[];
}): LibraryItem[] {
    const byId = new Map(input.analyses.map(a => [a.id, a]));

    // Anotacao do jogador: a mesma nota se repete em cada cena e variante da analise.
    // Fica uma por (analise, jogador, lado), a mais completa.
    const best = new Map<string, { row: PlayerNoteRow; text: string }>();
    for (const row of input.notes) {
        if (!byId.has(row.analysis_id)) continue;
        const text = htmlToText(row.note);
        if (!text) continue;
        const k = `${row.analysis_id}:${row.player_id}:${row.team}`;
        const current = best.get(k);
        if (!current || text.length > current.text.length) best.set(k, { row, text });
    }

    const playersByAnalysis = new Map<string, Set<string>>();
    const anotacoes: AnotacaoItem[] = [];
    for (const [k, { row, text }] of best) {
        const analysis = byId.get(row.analysis_id)!;
        const teamName = row.team === 'away' ? analysis.away_team_name : analysis.home_team_name;
        const opponentName = (row.team === 'away' ? analysis.home_team_name : analysis.away_team_name) ?? '';
        const set = playersByAnalysis.get(analysis.id) ?? new Set<string>();
        set.add(row.name);
        playersByAnalysis.set(analysis.id, set);
        anotacoes.push({
            key: `anotacao:${k}`,
            kind: 'anotacao',
            title: truncate(text, 90) || row.name,
            createdAt: analysis.created_at,
            updatedAt: analysis.updated_at,
            competition: analysis.competition ?? '',
            season: analysis.season ?? '',
            teams: [teamName],
            players: [row.name],
            searchText: normalize([row.name, teamName, analysis.competition, analysis.season, text, analysis.titulo].join(' ')),
            analysisId: analysis.id,
            playerId: row.player_id,
            playerName: row.name,
            playerKey: `${normalize(row.name)}|${normalize(teamName)}`,
            number: row.number ?? null,
            teamName,
            opponentName,
            noteHtml: row.note,
            noteText: text,
        });
    }

    const partidas: PartidaItem[] = input.analyses.map(analysis => {
        const players = [...(playersByAnalysis.get(analysis.id) ?? [])];
        return {
            key: `partida:${analysis.id}`,
            kind: 'partida',
            title: analysis.titulo,
            createdAt: analysis.created_at,
            updatedAt: analysis.updated_at,
            competition: analysis.competition ?? '',
            season: analysis.season ?? '',
            // A análise de um time só tem o lado visitante sem nome.
            teams: [analysis.home_team_name, analysis.away_team_name].filter(Boolean),
            players,
            searchText: normalize([analysis.titulo, analysis.home_team_name, analysis.away_team_name, analysis.competition, analysis.season, analysis.descricao, ...players].join(' ')),
            analysisId: analysis.id,
            analysis,
        };
    });

    const midias: MidiaItem[] = input.media.map(media => {
        const analysis = media.analysis_id ? byId.get(media.analysis_id) : undefined;
        const teams = analysis ? [analysis.home_team_name, analysis.away_team_name].filter(Boolean) : [];
        return {
            key: `midia:${media.id}`,
            kind: 'midia',
            title: media.title,
            createdAt: media.created_at,
            updatedAt: media.updated_at,
            competition: analysis?.competition ?? '',
            season: analysis?.season ?? '',
            teams,
            players: [],
            searchText: normalize([media.title, analysis?.titulo, ...teams, analysis?.competition, analysis?.season].join(' ')),
            analysisId: analysis?.id ?? null,
            media,
        };
    });

    return [...partidas, ...midias, ...anotacoes];
}

/* ───────────── filtros ───────────── */

export interface LibraryFilters {
    tab: TabKey;
    query: string;
    times: string[];
    jogadores: string[];
    competicoes: string[];
}
export const EMPTY_FILTERS: LibraryFilters = { tab: 'tudo', query: '', times: [], jogadores: [], competicoes: [] };

/** A busca so vale a partir de 2 letras, como na tela anterior. */
export const MIN_QUERY = 2;

function matchesQuery(item: LibraryItem, query: string): boolean {
    const q = normalize(query);
    if (q.length < MIN_QUERY) return true;
    return q.split(' ').every(token => item.searchText.includes(token));
}

/** Aplica busca e filtros (Time, Jogador, Competicao), sem olhar a aba. */
export function applyRefinements(items: LibraryItem[], f: Pick<LibraryFilters, 'query' | 'times' | 'jogadores' | 'competicoes'>): LibraryItem[] {
    const times = new Set(f.times), jogadores = new Set(f.jogadores), competicoes = new Set(f.competicoes);
    return items.filter(item => {
        if (!matchesQuery(item, f.query)) return false;
        if (times.size && !item.teams.some(t => times.has(normalize(t)))) return false;
        if (jogadores.size && !item.players.some(p => jogadores.has(normalize(p)))) return false;
        if (competicoes.size && !(item.competition && competicoes.has(normalize(item.competition)))) return false;
        return true;
    });
}

export function countByTab(items: LibraryItem[]): Record<TabKey, number> {
    const counts = { tudo: items.length, partidas: 0, midias: 0, anotacoes: 0 };
    for (const item of items) {
        if (item.kind === 'partida') counts.partidas++;
        else if (item.kind === 'midia') counts.midias++;
        else counts.anotacoes++;
    }
    return counts;
}

export function filterByTab(items: LibraryItem[], tab: TabKey): LibraryItem[] {
    return tab === 'tudo' ? items : items.filter(item => TAB_KINDS[tab].includes(item.kind));
}

export interface FilterOption { value: string; label: string; count: number }
export interface FilterOptions { times: FilterOption[]; jogadores: FilterOption[]; competicoes: FilterOption[] }

function tally(labels: string[]): FilterOption[] {
    const map = new Map<string, FilterOption>();
    for (const label of labels) {
        const value = normalize(label);
        if (!value) continue;
        const entry = map.get(value) ?? { value, label: label.trim(), count: 0 };
        entry.count++;
        map.set(value, entry);
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

/** Opcoes dos tres filtros, so com o que existe no acervo. */
export function buildFilterOptions(items: LibraryItem[]): FilterOptions {
    const times: string[] = [], jogadores: string[] = [], competicoes: string[] = [];
    for (const item of items) {
        for (const t of new Set(item.teams.map(normalize))) {
            const label = item.teams.find(x => normalize(x) === t)!;
            times.push(label);
        }
        for (const p of new Set(item.players.map(normalize))) {
            const label = item.players.find(x => normalize(x) === p)!;
            jogadores.push(label);
        }
        if (item.competition) competicoes.push(item.competition);
    }
    return { times: tally(times), jogadores: tally(jogadores), competicoes: tally(competicoes) };
}

/* ───────────── ordem e grupos ───────────── */

function time(value: string): number {
    const t = Date.parse(value);
    return Number.isNaN(t) ? 0 : t;
}

export function sortItems(items: LibraryItem[], sort: SortKey): LibraryItem[] {
    const copy = [...items];
    copy.sort((a, b) => {
        let result = 0;
        if (sort === 'nome') result = a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' });
        else if (sort === 'edicao') result = time(b.updatedAt) - time(a.updatedAt);
        else result = time(b.createdAt) - time(a.createdAt);
        return result || a.key.localeCompare(b.key);
    });
    return copy;
}

export interface LibraryGroup { key: string; label: string; items: LibraryItem[] }

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/** Divide os itens (ja ordenados) em grupos. Grupo sem item nunca existe. */
export function groupItems(items: LibraryItem[], group: GroupKey): LibraryGroup[] {
    if (group === 'nenhum') return items.length ? [{ key: 'todos', label: '', items }] : [];

    const buckets = new Map<string, LibraryGroup>();
    const add = (key: string, label: string, item: LibraryItem) => {
        const bucket = buckets.get(key) ?? { key, label, items: [] };
        bucket.items.push(item);
        buckets.set(key, bucket);
    };

    for (const item of items) {
        if (group === 'mes') {
            const d = new Date(item.createdAt);
            if (Number.isNaN(d.getTime())) add('0000-00', 'Sem data', item);
            else add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, `${MONTHS[d.getMonth()]} de ${d.getFullYear()}`, item);
        } else if (group === 'tipo') {
            add(item.kind, { partida: 'Partidas', midia: 'Mídias', anotacao: 'Jogadores' }[item.kind], item);
        } else {
            add(item.competition ? normalize(item.competition) : '~sem', item.competition || NO_COMPETITION, item);
        }
    }

    const list = [...buckets.values()];
    if (group === 'mes') list.sort((a, b) => b.key.localeCompare(a.key));
    else if (group === 'tipo') {
        const order: LibraryKind[] = ['partida', 'midia', 'anotacao'];
        list.sort((a, b) => order.indexOf(a.key as LibraryKind) - order.indexOf(b.key as LibraryKind));
    } else list.sort((a, b) => a.key === '~sem' ? 1 : b.key === '~sem' ? -1 : a.label.localeCompare(b.label, 'pt-BR'));
    return list;
}

/* ───────────── datas ───────────── */

const SHORT_MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function formatDay(iso: string, now: Date = new Date()): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const base = `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
    return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** "há 5 min", "há 2 h", "há 3 d" e, depois de uma semana, "14 nov". */
export function formatRelative(iso: string, now: Date = new Date()): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const minutes = Math.floor((now.getTime() - d.getTime()) / 60000);
    if (minutes < 1) return 'agora';
    if (minutes < 60) return `há ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `há ${hours} h`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `há ${days} d`;
    return formatDay(iso, now);
}

/* ───────────── preferencias e endereco ───────────── */

export interface LibraryPrefs { sort: SortKey; group: GroupKey; view: ViewKey }
export const DEFAULT_PREFS: LibraryPrefs = { sort: 'recentes', group: 'nenhum', view: 'grade' };
export const PREFS_KEY = 'zona14_library_prefs_v1';

export function parsePrefs(raw: string | null): LibraryPrefs {
    try {
        const value = raw ? JSON.parse(raw) as Partial<LibraryPrefs> : {};
        return {
            sort: value.sort && value.sort in SORT_LABEL ? value.sort : DEFAULT_PREFS.sort,
            group: value.group && value.group in GROUP_LABEL ? value.group : DEFAULT_PREFS.group,
            view: value.view === 'lista' || value.view === 'grade' ? value.view : DEFAULT_PREFS.view,
        };
    } catch {
        return { ...DEFAULT_PREFS };
    }
}

const TAB_PARAM: Record<TabKey, string> = { tudo: 'tudo', partidas: 'partidas', midias: 'midias', anotacoes: 'anotacoes' };

function readList(params: URLSearchParams, name: string): string[] {
    return (params.get(name) ?? '').split(',').map(v => { try { return decodeURIComponent(v); } catch { return v; } }).map(v => v.trim()).filter(Boolean);
}

export interface LibraryUrlState extends LibraryFilters { item: string | null }

export function readUrlState(params: URLSearchParams): LibraryUrlState {
    const tab = params.get('tipo') as TabKey | null;
    return {
        tab: tab && tab in TAB_PARAM ? tab : 'tudo',
        query: params.get('q') ?? '',
        times: readList(params, 'time'),
        jogadores: readList(params, 'jogador'),
        competicoes: readList(params, 'competicao'),
        item: params.get('item') || null,
    };
}

/** Escreve so o que difere do padrao, para o endereco ficar curto. */
export function writeUrlState(state: LibraryUrlState): URLSearchParams {
    const params = new URLSearchParams();
    if (state.query.trim()) params.set('q', state.query);
    if (state.tab !== 'tudo') params.set('tipo', state.tab);
    const lists: Array<[string, string[]]> = [['time', state.times], ['jogador', state.jogadores], ['competicao', state.competicoes]];
    for (const [name, values] of lists) if (values.length) params.set(name, values.map(encodeURIComponent).join(','));
    if (state.item) params.set('item', state.item);
    return params;
}