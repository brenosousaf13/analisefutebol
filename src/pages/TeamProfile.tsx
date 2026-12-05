import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ExternalLink, LayoutGrid, List, Share2 } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { loadTeamExtras, loadTeamProfile, type TeamExtras, type TeamProfileData } from '../services/profileService';
import type { PartidaPreview } from '../services/libraryService';
import {
    buildLibraryItems, formatDay, formatRelative, normalize, type LibraryItem, type MidiaItem,
} from '../utils/libraryModel';
import {
    POSITION_GROUPS, parseTeamRef, playerProfilePath, positionGroup,
    type PositionGroup, type TeamMatchRow, type TeamPlayer,
} from '../utils/profileModel';
import { Crest, MasonryGrid, PitchLines, PlayerAvatar } from '../components/library/ui';
import { ItemCard } from '../components/library/Items';
import type { MenuEntry } from '../components/library/Menus';
import PreviewPanel from '../components/library/PreviewPanel';
import { ErrorState } from '../components/library/States';
import { BackLink, ResultPill, SearchInput, Segmented, SelectChip } from '../components/profile/ProfileParts';
import { useAnalysisActions } from '../components/profile/useAnalysisActions';
import '../components/library/library.css';
import '../components/profile/profile.css';

type TabKey = 'analises' | 'jogadores' | 'midias';
type View = 'grade' | 'lista';
const VIEW_KEY = 'zona14_profile_view_v1';
const ALL = '';

function readView(): View {
    try { return window.localStorage.getItem(VIEW_KEY) === 'lista' ? 'lista' : 'grade'; } catch { return 'grade'; }
}

/* ───────────── partidas ───────────── */

function MatchCard({ row, selected, onSelect }: { row: TeamMatchRow; selected: boolean; onSelect: () => void }) {
    const a = row.analysis;
    return (
        <li className={`lib-card${selected ? ' is-selected' : ''}`}>
            <button type="button" className="lib-card-main" onClick={onSelect} aria-pressed={selected}>
                <span className="lib-cover">
                    <div className="lib-pitch">
                        <PitchLines />
                        <div className="lib-pitch-teams">
                            <Crest logo={a.home_team_logo} name={a.home_team_name} size={44} />
                            <span className="lib-score">{a.home_score + a.away_score > 0 ? `${a.home_score} – ${a.away_score}` : '×'}</span>
                            <Crest logo={a.away_team_logo} name={a.away_team_name} size={44} />
                        </div>
                    </div>
                </span>
                <span className="lib-card-body">
                    <span className="prof-vs"><span className="t">× {row.opponent || 'Adversário'}</span><ResultPill result={row.result} /></span>
                    <span className="lib-title" style={{ marginTop: 4 }}>{a.titulo}</span>
                    <span className="lib-meta" style={{ display: 'block' }}>{[a.competition, a.season, formatDay(a.created_at)].filter(Boolean).join(' · ')}</span>
                </span>
            </button>
        </li>
    );
}

function MatchRowView({ row, selected, onSelect }: { row: TeamMatchRow; selected: boolean; onSelect: () => void }) {
    const a = row.analysis;
    return (
        <button type="button" className={`prof-mrow${selected ? ' is-selected' : ''}`} onClick={onSelect} aria-pressed={selected}>
            <span className="prof-mrow-date">{formatDay(a.created_at)}</span>
            <span className="prof-mrow-match">
                <Crest logo={a.home_team_logo} name={a.home_team_name} size={20} />
                <span className="names">{a.home_team_name} <b>{a.home_score + a.away_score > 0 ? `${a.home_score} × ${a.away_score}` : '×'}</b> {a.away_team_name}</span>
                <Crest logo={a.away_team_logo} name={a.away_team_name} size={20} />
                <ResultPill result={row.result} />
            </span>
            <span className="prof-mrow-comp">{[a.competition, a.season].filter(Boolean).join(' · ') || '—'}</span>
            <span className="prof-mrow-title">{a.titulo}</span>
            <span className="prof-mrow-edit">{formatRelative(a.updated_at)}</span>
        </button>
    );
}

/* ───────────── jogadores ───────────── */

function PlayerCard({ player, team }: { player: TeamPlayer; team: { name: string; logo: string } }) {
    const games = `${player.games} ${player.games === 1 ? 'partida analisada' : 'partidas analisadas'}`;
    const notes = player.notes === 0 ? 'Sem anotação' : `${player.notes} ${player.notes === 1 ? 'anotação' : 'anotações'}`;
    return (
        <Link className={`prof-pcard${player.notes ? '' : ' is-muted'}`} to={playerProfilePath(player, team)}>
            <PlayerAvatar playerId={player.playerId} name={player.name} />
            <span className="prof-pcard-body">
                <span className="nm">{player.number != null && <em>{player.number}</em>}{player.name}</span>
                <span className="ln">{games}</span>
                <span className={`ln${player.notes ? ' is-on' : ''}`}>{notes}</span>
            </span>
        </Link>
    );
}

/* ───────────── página ───────────── */

export default function TeamProfile() {
    const { ref } = useParams();
    const key = useMemo(() => parseTeamRef(ref), [ref]);
    const [params, setParams] = useSearchParams();
    const tab = (['analises', 'jogadores', 'midias'] as const).find(t => t === params.get('aba')) ?? 'analises';
    const selectedKey = params.get('item');
    const patch = (next: Record<string, string | null>) => setParams(prev => {
        const p = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(next)) { if (v) p.set(k, v); else p.delete(k); }
        return p;
    }, { replace: true });

    const [state, setState] = useState<{ ref: string | undefined; status: 'ready' | 'error' | 'missing'; data?: TeamProfileData } | null>(null);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let cancelled = false;
        loadTeamProfile(key)
            .then(data => { if (!cancelled) setState({ ref, status: data ? 'ready' : 'missing', data: data ?? undefined }); })
            .catch(error => { console.error('[Perfil do time]', error); if (!cancelled) setState({ ref, status: 'error' }); });
        return () => { cancelled = true; };
    }, [key, ref, attempt]);
    const status = state && state.ref === ref ? state.status : 'loading';
    const data = status === 'ready' ? state!.data! : null;

    const teamId = data?.team.id;
    const [extras, setExtras] = useState<{ id: number; value: TeamExtras } | null>(null);
    useEffect(() => {
        if (!teamId) return;
        let cancelled = false;
        loadTeamExtras(teamId).then(value => { if (!cancelled) setExtras({ id: teamId, value }); });
        return () => { cancelled = true; };
    }, [teamId]);
    const info = extras && extras.id === teamId ? extras.value : null;

    /* recorte da Biblioteca: prévia igual à dela */
    const items = useMemo(() => (data ? buildLibraryItems(data.library) : []), [data]);
    const analysesById = useMemo(() => new Map((data?.library.analyses ?? []).map(a => [a.id, a])), [data]);
    const sides = useMemo(() => new Map((data?.matches ?? []).map(m => [m.analysis.id, m.side])), [data]);
    const [previewCache] = useState(() => new Map<string, PartidaPreview>());
    const { openEditor, share } = useAnalysisActions(analysesById);
    const selected = selectedKey ? items.find(i => i.key === selectedKey) ?? null : null;
    const select = (k: string | null) => patch({ item: k });

    useEffect(() => {
        if (!selectedKey) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || document.querySelector('.lib-pop, .lib-modal-bg')) return;
            setParams(prev => { const p = new URLSearchParams(prev); p.delete('item'); return p; }, { replace: true });
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [selectedKey, setParams]);

    const menuFor = (item: LibraryItem): MenuEntry[] => item.kind === 'partida'
        ? [
            { label: 'Abrir análise', icon: <ExternalLink size={16} />, onClick: () => openEditor(item.analysisId!) },
            { label: 'Compartilhar', icon: <Share2 size={16} />, onClick: () => void share(item.analysisId!) },
        ]
        : item.kind === 'anotacao' && item.analysisId
            ? [{ label: 'Abrir na análise', icon: <ExternalLink size={16} />, onClick: () => openEditor(item.analysisId!) }]
            : [];

    /* ───── aba Análises ───── */
    const [view, setViewState] = useState<View>(readView);
    const setView = (v: View) => { setViewState(v); try { window.localStorage.setItem(VIEW_KEY, v); } catch { /* sem armazenamento */ } };
    const [competition, setCompetition] = useState(ALL);
    const [season, setSeason] = useState(ALL);
    const [venue, setVenue] = useState<'' | 'home' | 'away'>(ALL);
    const [sort, setSort] = useState<'data' | 'edicao'>('data');
    const matches = useMemo(() => data?.matches ?? [], [data]);
    const competitions = useMemo(() => {
        const counts = new Map<string, number>();
        for (const m of matches) if (m.analysis.competition) counts.set(m.analysis.competition, (counts.get(m.analysis.competition) ?? 0) + 1);
        return [...counts.entries()].sort((a, b) => b[1] - a[1]);
    }, [matches]);
    const seasons = useMemo(() => [...new Set(matches.map(m => m.analysis.season).filter((s): s is string => !!s))].sort().reverse(), [matches]);
    const shownMatches = useMemo(() => {
        const list = matches.filter(m => (!competition || m.analysis.competition === competition)
            && (!season || m.analysis.season === season) && (!venue || m.side === venue));
        return sort === 'edicao' ? [...list].sort((a, b) => b.analysis.updated_at.localeCompare(a.analysis.updated_at)) : list;
    }, [matches, competition, season, venue, sort]);

    /* ───── aba Jogadores ───── */
    const [playerMode, setPlayerMode] = useState<'todos' | 'anotados'>('todos');
    const [playerQuery, setPlayerQuery] = useState('');
    const players = useMemo(() => data?.players ?? [], [data]);
    const noted = players.filter(p => p.notes > 0);
    const shownPlayers = useMemo(() => {
        const q = normalize(playerQuery);
        return players.filter(p => (playerMode === 'todos' || p.notes > 0)
            && (!q || normalize(`${p.name} ${p.number ?? ''}`).includes(q)));
    }, [players, playerMode, playerQuery]);
    const playerGroups = useMemo(() => {
        const positions = info?.positions;
        if (!positions || positions.size === 0) return [{ label: '', players: [...shownPlayers].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')) }];
        const groups = new Map<PositionGroup, TeamPlayer[]>();
        for (const p of shownPlayers) {
            const g = positionGroup(positions.get(p.playerId));
            groups.set(g, [...(groups.get(g) ?? []), p]);
        }
        return POSITION_GROUPS.filter(g => groups.has(g)).map(g => ({
            label: g,
            players: groups.get(g)!.sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name, 'pt-BR')),
        }));
    }, [shownPlayers, info]);
    const seeAllNoted = () => { setPlayerMode('anotados'); setPlayerQuery(''); patch({ aba: 'jogadores', item: null }); window.scrollTo({ top: 0 }); };

    /* ───── aba Mídias ───── */
    const [mediaKind, setMediaKind] = useState<'todas' | 'video' | 'image'>('todas');
    const mediaItems = useMemo(() => items.filter((i): i is MidiaItem => i.kind === 'midia'), [items]);
    const shownMedia = mediaItems.filter(m => mediaKind === 'todas' || m.media.kind === mediaKind);
    const videos = mediaItems.filter(m => m.media.kind === 'video').length;

    /* ───── telas ───── */
    const team = data?.team;
    const teamRef = team ? { name: team.name, logo: team.logo } : { name: '', logo: '' };

    let body: React.ReactNode = null;
    if (status === 'loading') body = <div className="prof-loading"><div className="lib-skel" style={{ height: 96 }} /><div className="lib-skel" style={{ height: 320, marginTop: 24 }} /></div>;
    else if (status === 'error') body = <ErrorState onRetry={() => { setState(null); setAttempt(n => n + 1); }} />;
    else if (status === 'missing') body = (
        <div className="prof-empty">
            <h2>Nenhuma análise com este time</h2>
            <p>O perfil reúne as análises que você criou. Crie uma análise com este time para ele aparecer aqui.</p>
            <Link className="lib-btn" to="/biblioteca">Voltar para a Biblioteca</Link>
        </div>
    );
    else if (data && team) body = (
        <>
            <header className="prof-head">
                <Crest logo={team.logo} name={team.name} size={64} />
                <div className="prof-head-txt">
                    <span className="prof-kicker">Time</span>
                    <h1>{team.name}</h1>
                    <div className="prof-facts">
                        {info?.country && <span>{info.country}</span>}
                        {info?.coach && <span>Técnico: <b>{info.coach}</b></span>}
                    </div>
                </div>
            </header>

            <Segmented<TabKey>
                label="Seções do perfil" value={tab} onChange={t => patch({ aba: t === 'analises' ? null : t, item: null })}
                options={[
                    { value: 'analises', label: 'Análises', count: matches.length },
                    { value: 'jogadores', label: 'Jogadores', count: players.length },
                    { value: 'midias', label: 'Mídias', count: mediaItems.length },
                ]}
            />

            {tab === 'analises' && (
                <section className="prof-section" aria-label="Análises">
                    <div className="prof-toolbar">
                        {competitions.length > 1 && (
                            <Segmented<string>
                                label="Competição" value={competition} onChange={setCompetition}
                                options={[{ value: ALL, label: 'Todas', count: matches.length }, ...competitions.map(([c, n]) => ({ value: c, label: c, count: n }))]}
                            />
                        )}
                        {seasons.length > 1 && <SelectChip label="Temporada" value={season} onChange={setSeason} options={[{ value: ALL, label: 'Todas' }, ...seasons.map(s => ({ value: s, label: s }))]} />}
                        <SelectChip label="Mando" value={venue} onChange={v => setVenue(v as typeof venue)} options={[{ value: ALL, label: 'Todos' }, { value: 'home', label: 'Mandante' }, { value: 'away', label: 'Visitante' }]} />
                        <span className="spacer" />
                        <SelectChip label="Ordem" value={sort} onChange={v => setSort(v as typeof sort)} options={[{ value: 'data', label: 'Mais recentes' }, { value: 'edicao', label: 'Última edição' }]} />
                        <div className="lib-seg" role="group" aria-label="Modo de exibição">
                            <button type="button" aria-pressed={view === 'grade'} aria-label="Grade" title="Grade" onClick={() => setView('grade')}><LayoutGrid size={16} /></button>
                            <button type="button" aria-pressed={view === 'lista'} aria-label="Lista" title="Lista" onClick={() => setView('lista')}><List size={16} /></button>
                        </div>
                    </div>

                    {shownMatches.length === 0 ? <p className="prof-none">Nenhuma análise com esses filtros.</p> : view === 'grade' ? (
                        <MasonryGrid className="lib-grid">
                            {shownMatches.map(row => <MatchCard key={row.analysis.id} row={row} selected={selectedKey === `partida:${row.analysis.id}`} onSelect={() => select(`partida:${row.analysis.id}`)} />)}
                        </MasonryGrid>
                    ) : (
                        <div className="prof-mtable">
                            <div className="prof-mrow is-head" aria-hidden="true"><span>Data</span><span>Partida</span><span className="prof-mrow-comp">Competição</span><span className="prof-mrow-title">Título</span><span className="prof-mrow-edit">Editada</span></div>
                            {shownMatches.map(row => <MatchRowView key={row.analysis.id} row={row} selected={selectedKey === `partida:${row.analysis.id}`} onSelect={() => select(`partida:${row.analysis.id}`)} />)}
                        </div>
                    )}

                    {noted.length > 0 && (
                        <div className="prof-shelf">
                            <div className="prof-shelf-head">
                                <h2>Jogadores mais anotados</h2>
                                <button type="button" className="lib-link" onClick={seeAllNoted}>Ver todos</button>
                            </div>
                            <ul className="prof-shelf-list">
                                {noted.slice(0, 8).map(p => (
                                    <li key={p.key}>
                                        <Link className="prof-chip" to={playerProfilePath(p, teamRef)}>
                                            <PlayerAvatar playerId={p.playerId} name={p.name} />
                                            <span><b>{p.name}</b><small>{p.notes} {p.notes === 1 ? 'anotação' : 'anotações'}</small></span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>
            )}

            {tab === 'jogadores' && (
                <section className="prof-section" aria-label="Jogadores">
                    <div className="prof-toolbar">
                        <Segmented<'todos' | 'anotados'>
                            label="Jogadores" value={playerMode} onChange={setPlayerMode}
                            options={[{ value: 'todos', label: 'Todos', count: players.length }, { value: 'anotados', label: 'Com anotação', count: noted.length }]}
                        />
                        <SearchInput value={playerQuery} onChange={setPlayerQuery} placeholder="Buscar jogador" />
                    </div>
                    {shownPlayers.length === 0 ? <p className="prof-none">Nenhum jogador encontrado.</p> : playerGroups.map(g => (
                        <div key={g.label || 'todos'} className="prof-pgroup">
                            {g.label && <h2 className="prof-pgroup-head">{g.label} <span>{g.players.length}</span></h2>}
                            <div className="prof-pgrid">{g.players.map(p => <PlayerCard key={p.key} player={p} team={teamRef} />)}</div>
                        </div>
                    ))}
                </section>
            )}

            {tab === 'midias' && (
                <section className="prof-section" aria-label="Mídias">
                    {mediaItems.length === 0 ? (
                        <p className="prof-none">Nenhuma mídia ligada às análises deste time. Na Biblioteca, ligue um vídeo ou uma imagem a uma partida dele.</p>
                    ) : (
                        <>
                            <div className="prof-toolbar">
                                <Segmented<'todas' | 'video' | 'image'>
                                    label="Tipo de mídia" value={mediaKind} onChange={setMediaKind}
                                    options={[{ value: 'todas', label: 'Todas', count: mediaItems.length }, { value: 'video', label: 'Vídeos', count: videos }, { value: 'image', label: 'Imagens', count: mediaItems.length - videos }]}
                                />
                            </div>
                            <MasonryGrid className="lib-grid">
                                {shownMedia.map(item => (
                                    <ItemCard
                                        key={item.key} item={item} selected={selectedKey === item.key} checked={false} selectable={false} menu={[]}
                                        partidaTitle={id => analysesById.get(id)?.titulo} onSelect={() => select(item.key)} onOpen={() => select(item.key)} onCheck={() => undefined}
                                    />
                                ))}
                            </MasonryGrid>
                        </>
                    )}
                </section>
            )}
        </>
    );

    return (
        <AppLayout>
            <div className={`lib prof${selected ? ' has-panel' : ''}`}>
                <div className="lib-main">
                    <BackLink />
                    {body}
                </div>
                {selected && (
                    <>
                        <div className="lib-panel-backdrop" onClick={() => select(null)} aria-hidden="true" />
                        <PreviewPanel
                            key={selected.key} item={selected} items={items} analysesById={analysesById} menu={menuFor(selected)} previewCache={previewCache}
                            onClose={() => select(null)} onSelectKey={select} onOpenEditor={openEditor} onShare={id => void share(id)}
                            onEditMedia={() => undefined} sideOf={id => sides.get(id)}
                        />
                    </>
                )}
            </div>
            <Toaster position="bottom-right" />
        </AppLayout>
    );
}
