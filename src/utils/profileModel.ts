/**
 * Perfis de time e de jogador: quem é quem nas análises do usuário.
 * Funções puras (sem rede, sem React), testadas em scripts/profile-model.test.mjs.
 *
 * Identidade do time: o id da API-Football guardado no endereço do escudo; sem escudo da
 * API (times criados à mão), o nome normalizado. Identidade do jogador: o id da API; os
 * criados à mão (id gerado no aparelho) são reconhecidos pelo nome dentro do time.
 */
import type { SavedAnalysisSummary } from '../services/analysisService';
import { htmlToText, normalize, type LibraryMedia, type PlayerNoteRow } from './libraryModel.ts';

export type Side = 'home' | 'away';

/* ───────────── times ───────────── */

/** Os escudos da API conservam o id da equipe: .../football/teams/131.png */
export function teamLogoId(logo?: string | null): number | undefined {
    const match = logo?.match(/\/football\/teams\/(\d+)\.png(?:[?#]|$)/);
    return match ? Number(match[1]) : undefined;
}

export interface TeamKey { id?: number; nameKey?: string }

/** Endereço do perfil: /time/131 (time da API) ou /time/Nome%20do%20time. */
export function teamProfilePath(team: { name?: string | null; logo?: string | null }): string | null {
    const id = teamLogoId(team.logo);
    if (id) return `/time/${id}`;
    const name = team.name?.trim();
    return name ? `/time/${encodeURIComponent(name)}` : null;
}

export function parseTeamRef(ref: string | undefined): TeamKey {
    const value = (ref ?? '').trim();
    if (/^\d+$/.test(value)) return { id: Number(value) };
    return { nameKey: normalize(value) || undefined };
}

/** Lado do time na análise, ou null quando ele não jogou nela. */
export function sideOf(team: TeamKey, a: Pick<SavedAnalysisSummary, 'home_team_name' | 'away_team_name' | 'home_team_logo' | 'away_team_logo'>): Side | null {
    for (const side of ['home', 'away'] as const) {
        const id = teamLogoId(a[`${side}_team_logo`]);
        if (team.id && id) { if (team.id === id) return side; continue; }
        if (team.nameKey && normalize(a[`${side}_team_name`]) === team.nameKey) return side;
    }
    return null;
}

export type MatchResult = 'V' | 'E' | 'D';

export interface TeamMatchRow {
    analysis: SavedAnalysisSummary;
    side: Side;
    opponent: string;
    opponentLogo: string;
    /** Placar do ponto de vista do time ("2 × 1"); vazio quando a análise não tem placar. */
    score: string;
    result: MatchResult | null;
}

export function matchRow(analysis: SavedAnalysisSummary, side: Side): TeamMatchRow {
    const goalsFor = side === 'home' ? analysis.home_score : analysis.away_score;
    const goalsAgainst = side === 'home' ? analysis.away_score : analysis.home_score;
    // Como na Biblioteca: 0 × 0 é tratado como "sem placar" (a análise livre nasce assim).
    const scored = (analysis.home_score ?? 0) + (analysis.away_score ?? 0) > 0;
    return {
        analysis,
        side,
        opponent: (side === 'home' ? analysis.away_team_name : analysis.home_team_name) || '',
        opponentLogo: (side === 'home' ? analysis.away_team_logo : analysis.home_team_logo) || '',
        score: scored ? `${goalsFor} × ${goalsAgainst}` : '',
        result: scored ? (goalsFor > goalsAgainst ? 'V' : goalsFor < goalsAgainst ? 'D' : 'E') : null,
    };
}

export interface ResolvedTeam { key: TeamKey; name: string; logo: string; id?: number }

/**
 * Descobre o time e as partidas dele. O nome e o escudo vêm da análise mais recente.
 * Depois de achar o time pelo id, o nome também passa a valer: assim entram as análises
 * em que o mesmo time foi gravado sem o escudo da API.
 */
export function resolveTeam(ref: TeamKey, analyses: SavedAnalysisSummary[]): { team: ResolvedTeam; matches: TeamMatchRow[] } | null {
    const byDate = [...analyses].sort((a, b) => b.created_at.localeCompare(a.created_at));
    const first = byDate.find(a => sideOf(ref, a));
    if (!first) return null;
    const firstSide = sideOf(ref, first)!;
    const name = first[`${firstSide}_team_name`];
    const logo = first[`${firstSide}_team_logo`] || '';
    const key: TeamKey = { id: ref.id ?? teamLogoId(logo), nameKey: ref.nameKey ?? normalize(name) };
    const matches: TeamMatchRow[] = [];
    for (const a of byDate) {
        const side = sideOf(key, a);
        if (side) matches.push(matchRow(a, side));
    }
    return { team: { key, name, logo, id: key.id }, matches };
}

/* ───────────── jogadores ───────────── */

/** Jogadores criados à mão têm id gerado no aparelho; só ids da API-Football identificam alguém. */
export function isApiPlayerId(id: number): boolean {
    return Number.isInteger(id) && id > 0 && id < 1e8;
}

/** Uma linha de analysis_players (em campo ou no banco) de uma cena. */
export interface AppearanceRow {
    analysis_id: string;
    board_id?: string | null;
    player_id: number;
    name: string;
    number?: number | null;
    team: string;
    type: string;
    note?: string | null;
}

export function playerKey(playerId: number, name: string): string {
    return isApiPlayerId(playerId) ? String(playerId) : `m:${normalize(name)}`;
}

/** Endereço do perfil do jogador. Os criados à mão levam o nome e o time. */
export function playerProfilePath(player: { playerId: number; name: string }, team?: { name?: string | null; logo?: string | null }): string {
    if (isApiPlayerId(player.playerId)) return `/jogador/${player.playerId}`;
    const teamPath = team ? teamProfilePath(team) : null;
    const teamRef = teamPath ? teamPath.slice('/time/'.length) : '';
    return `/jogador/manual?nome=${encodeURIComponent(player.name)}${teamRef ? `&time=${teamRef}` : ''}`;
}

export interface TeamPlayer {
    key: string;
    playerId: number;
    name: string;
    number: number | null;
    /** Partidas analisadas em que esteve em campo em pelo menos uma cena. */
    games: number;
    /** Partidas em que tem anotação. */
    notes: number;
    lastNoteText: string;
}

/** Jogadores do time nas análises: quem esteve em campo ou ganhou anotação. Mais anotados primeiro. */
export function buildTeamPlayers(matches: TeamMatchRow[], rows: AppearanceRow[], notes: PlayerNoteRow[]): TeamPlayer[] {
    const sideById = new Map(matches.map(m => [m.analysis.id, m]));
    const order = new Map(matches.map((m, i) => [m.analysis.id, i])); // 0 = mais recente
    const players = new Map<string, TeamPlayer & { games_: Set<string>; notes_: Set<string>; seenAt: number; noteAt: number }>();
    const entry = (row: { analysis_id: string; player_id: number; name: string; number?: number | null }) => {
        const key = playerKey(row.player_id, row.name);
        const at = order.get(row.analysis_id) ?? Infinity;
        let p = players.get(key);
        if (!p) {
            p = { key, playerId: row.player_id, name: row.name, number: row.number ?? null, games: 0, notes: 0, lastNoteText: '', games_: new Set(), notes_: new Set(), seenAt: at, noteAt: Infinity };
            players.set(key, p);
        } else if (at < p.seenAt) { // nome e número da análise mais recente
            p.seenAt = at; p.name = row.name; p.number = row.number ?? p.number;
        }
        return p;
    };
    for (const row of rows) {
        const m = sideById.get(row.analysis_id);
        if (!m || row.team !== m.side || row.type !== 'field') continue;
        entry(row).games_.add(row.analysis_id);
    }
    for (const row of notes) {
        const m = sideById.get(row.analysis_id);
        if (!m || row.team !== m.side) continue;
        const text = htmlToText(row.note);
        if (!text) continue;
        const p = entry(row);
        p.notes_.add(row.analysis_id);
        const at = order.get(row.analysis_id) ?? Infinity;
        if (at < p.noteAt || (at === p.noteAt && text.length > p.lastNoteText.length)) { p.noteAt = at; p.lastNoteText = text; }
    }
    return [...players.values()]
        .map(p => ({ key: p.key, playerId: p.playerId, name: p.name, number: p.number, lastNoteText: p.lastNoteText, games: p.games_.size, notes: p.notes_.size }))
        .sort((a, b) => b.notes - a.notes || b.games - a.games || a.name.localeCompare(b.name, 'pt-BR'));
}

/** Grupo de posição a partir da posição do elenco da API ("Goalkeeper", "Defender"...). */
export const POSITION_GROUPS = ['Goleiros', 'Defensores', 'Meio-campistas', 'Atacantes', 'Outros'] as const;
export type PositionGroup = (typeof POSITION_GROUPS)[number];

export function positionGroup(position?: string | null): PositionGroup {
    const p = normalize(position);
    if (p.startsWith('goal') || p === 'g') return 'Goleiros';
    if (p.startsWith('def') || p === 'd') return 'Defensores';
    if (p.startsWith('mid') || p === 'm') return 'Meio-campistas';
    if (p.startsWith('att') || p.startsWith('for') || p === 'f') return 'Atacantes';
    return 'Outros';
}

const POSITION_PT: Record<PositionGroup, string> = { Goleiros: 'Goleiro', Defensores: 'Defensor', 'Meio-campistas': 'Meio-campista', Atacantes: 'Atacante', Outros: '' };
export function positionLabel(position?: string | null): string {
    return POSITION_PT[positionGroup(position)];
}

/* ───────────── perfil do jogador ───────────── */

/** Idade na data `today` a partir do nascimento (AAAA-MM-DD). O perfil da API fica guardado para sempre. */
export function ageFromBirth(birthDate: string | null | undefined, today: Date = new Date()): number | null {
    const m = birthDate?.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const beforeBirthday = today.getMonth() + 1 < mo || (today.getMonth() + 1 === mo && today.getDate() < d);
    const age = today.getFullYear() - y - (beforeBirthday ? 1 : 0);
    return age >= 0 && age < 100 ? age : null;
}

export interface PlayerRef { id?: number; name?: string; team?: TeamKey }

export interface PlayerMatch extends TeamMatchRow {
    teamName: string;
    teamLogo: string;
    noteHtml: string;
    noteText: string;
}

export interface PlayerProfileData {
    playerId: number;
    name: string;
    number: number | null;
    team: { name: string; logo: string } | null;
    /** Só as partidas em que ele esteve em campo, da mais recente para a mais antiga. */
    matches: PlayerMatch[];
}

/** Linhas que são deste jogador (pelo id da API ou, nos criados à mão, pelo nome dentro do time). */
function belongs(ref: PlayerRef, row: AppearanceRow, analysis: SavedAnalysisSummary): boolean {
    if (ref.id && isApiPlayerId(ref.id)) return row.player_id === ref.id;
    if (normalize(row.name) !== normalize(ref.name)) return false;
    if (isApiPlayerId(row.player_id)) return false;
    return !ref.team || sideOf(ref.team, analysis) === row.team;
}

export function buildPlayerProfile(ref: PlayerRef, rows: AppearanceRow[], analyses: SavedAnalysisSummary[]): PlayerProfileData | null {
    const byId = new Map(analyses.map(a => [a.id, a]));
    const perAnalysis = new Map<string, { side: Side; onField: boolean; note: string; text: string; row: AppearanceRow }>();
    for (const row of rows) {
        const analysis = byId.get(row.analysis_id);
        if (!analysis || !belongs(ref, row, analysis)) continue;
        const side: Side = row.team === 'away' ? 'away' : 'home';
        const current = perAnalysis.get(row.analysis_id) ?? { side, onField: false, note: '', text: '', row };
        if (row.type === 'field') current.onField = true;
        // A mesma anotação se repete em cada cena: fica a mais completa.
        const text = htmlToText(row.note);
        if (text.length > current.text.length) { current.text = text; current.note = row.note ?? ''; }
        perAnalysis.set(row.analysis_id, current);
    }
    if (perAnalysis.size === 0) return null;

    const all = [...perAnalysis.entries()]
        .map(([id, v]) => ({ analysis: byId.get(id)!, ...v }))
        .sort((a, b) => b.analysis.created_at.localeCompare(a.analysis.created_at));
    const latest = all[0];
    const matches: PlayerMatch[] = all.filter(x => x.onField).map(x => ({
        ...matchRow(x.analysis, x.side),
        teamName: x.analysis[`${x.side}_team_name`],
        teamLogo: x.analysis[`${x.side}_team_logo`] || '',
        noteHtml: x.note,
        noteText: x.text,
    }));
    return {
        playerId: latest.row.player_id,
        name: latest.row.name,
        number: latest.row.number ?? null,
        team: { name: latest.analysis[`${latest.side}_team_name`], logo: latest.analysis[`${latest.side}_team_logo`] || '' },
        matches,
    };
}

/* ───────────── mídias do time ───────────── */

export function teamMedia(media: LibraryMedia[], matches: TeamMatchRow[]): LibraryMedia[] {
    const ids = new Set(matches.map(m => m.analysis.id));
    return media.filter(m => m.analysis_id && ids.has(m.analysis_id));
}

/** Notas dos jogadores só do lado do time (a prévia do perfil não mostra o adversário). */
export function teamNotes(notes: PlayerNoteRow[], matches: TeamMatchRow[]): PlayerNoteRow[] {
    const side = new Map(matches.map(m => [m.analysis.id, m.side]));
    return notes.filter(n => side.get(n.analysis_id) === n.team);
}

/** Uma busca casa com o nome? (mesma regra da Biblioteca: sem acento, todas as palavras) */
export function nameMatches(name: string, query: string): boolean {
    const q = normalize(query);
    if (q.length < 2) return false;
    const n = normalize(name);
    return q.split(' ').every(t => n.includes(t));
}
