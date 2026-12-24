import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown, ExternalLink, LayoutGrid, List, Search, Share2, Shield, Swords, X } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { loadTeamExtras, loadTeamProfile, type TeamExtras, type TeamProfileData } from '../services/profileService';
import type { PartidaPreview } from '../services/libraryService';
import {
    MIN_QUERY, applyRefinements, buildFilterOptions, buildLibraryItems, formatDay, groupItems, normalize, sortItems,
    type FilterOption, type LibraryItem, type MidiaItem, type PartidaItem,
} from '../utils/libraryModel';
import {
    POSITION_GROUPS, parseTeamRef, playerProfilePath, positionGroup,
    type PositionGroup, type TeamMatchRow, type TeamPlayer,
} from '../utils/profileModel';
import { Crest, MasonryGrid, PlayerAvatar } from '../components/library/ui';
import { isSingleTeam } from '../utils/singleTeam';
import { AnalysisCover, ItemCard, MatchMeta } from '../components/library/Items';
import { FilterMenu, MobileFilters, ViewMenu, type MenuEntry } from '../components/library/Menus';
import { useLibraryPrefs } from '../components/library/useLibraryPrefs';
import PreviewPanel from '../components/library/PreviewPanel';
import { ErrorState, NoResults } from '../components/library/States';
import { BackLink, ResultPill, Segmented } from '../components/profile/ProfileParts';
import { useAnalysisActions } from '../components/profile/useAnalysisActions';
import '../components/library/library.css';
import '../components/profile/profile.css';

type TabKey = 'analises' | 'jogadores' | 'midias';

/* ───────────── partidas ───────────── */

/** Análise de um time só: não há adversário para citar. */
const SINGLE_TEAM_LABEL = 'Análise do time';

function MatchCard({ row, selected, onSelect }: { row: TeamMatchRow; selected: boolean; onSelect: () => void }) {
    const a = row.analysis;
    return (
        <li className={`z-card lib-card${selected ? ' on' : ''}`}>
            <button type="button" className="lib-card-main" onClick={onSelect} aria-pressed={selected}>
                <span className="cv"><AnalysisCover analysis={a} /></span>
                <span className="bd">
                    <span className="tt has-pill"><ResultPill result={row.result} /><span className="prof-ellipsis">{isSingleTeam(a.away_team_name) ? SINGLE_TEAM_LABEL : `vs ${row.opponent || 'Adversário'}`}</span></span>
                    <MatchMeta competition={[a.competition, a.season].filter(Boolean).join(' · ')} when={formatDay(a.created_at)} />
                </span>
            </button>
            <span className="kind"><span className="z-badge onmedia"><Swords size={12} />Partida</span></span>
        </li>
    );
}

function MatchRowView({ row, selected, onSelect }: { row: TeamMatchRow; selected: boolean; onSelect: () => void }) {
    const a = row.analysis;
    return (
        <button type="button" className={`z-row prof-mrow${selected ? ' on' : ''}`} onClick={onSelect} aria-pressed={selected}>
            <span className="prof-mrow-date z-tnum">{formatDay(a.created_at)}</span>
            <span className="prof-mrow-match">
                {isSingleTeam(a.away_team_name) ? <span className="nm">{SINGLE_TEAM_LABEL}</span> : <>
                    <span className="prof-vs">vs</span>
                    <Crest logo={row.opponentLogo} name={row.opponent} size={30} />
                    <span className="nm">{row.opponent || 'Adversário'}</span>
                </>}
                <ResultPill result={row.result} />
            </span>
            <span className="prof-mrow-comp">{[a.competition, a.season].filter(Boolean).join(' · ') || '—'}</span>
        </button>
    );
}

/* ───────────── jogadores ───────────── */

function PlayerCard({ player, team }: { player: TeamPlayer; team: { name: string; logo: string } }) {
    const games = `${player.games} ${player.games === 1 ? 'partida analisada' : 'partidas analisadas'}`;
    const notes = player.notes === 0 ? 'Sem anotação' : `${player.notes} ${player.notes === 1 ? 'anotação' : 'anotações'}`;
    return (
        <Link className={`z-card prof-pcard${player.notes ? '' : ' is-muted'}`} to={playerProfilePath(player, team)}>
            <PlayerAvatar playerId={player.playerId} name={player.name} size={44} />
            <span className="prof-pcard-body">
                <span className="prof-pcard-nm">{player.number != null && <span className="z-num">{player.number}</span>}<span className="prof-ellipsis">{player.name}</span></span>
                <span className="prof-pcard-ln">{games}</span>
                <span className={`prof-pcard-ln${player.notes ? ' is-on' : ''}`}>{notes}</span>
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
            if (e.key !== 'Escape' || document.querySelector('[data-lib-pop], .z-modal-layer')) return;
            const target = e.target as HTMLElement | null;
            if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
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
    // Mesmas preferências, busca e filtros da Biblioteca, aplicados só às partidas deste time.
    const [prefs, setPrefs] = useLibraryPrefs();
    const listView = prefs.view === 'lista';
    const [queryInput, setQueryInput] = useState('');
    const [competitions, setCompetitions] = useState<string[]>([]);
    const [seasons, setSeasons] = useState<string[]>([]);
    const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
    const matches = useMemo(() => data?.matches ?? [], [data]);
    const rowsById = useMemo(() => new Map(matches.map(m => [m.analysis.id, m])), [matches]);
    const partidaItems = useMemo(
        () => items.filter((i): i is PartidaItem => i.kind === 'partida' && !!i.analysisId && rowsById.has(i.analysisId)),
        [items, rowsById],
    );
    const competitionOptions = useMemo(() => buildFilterOptions(partidaItems).competicoes, [partidaItems]);
    const seasonOptions = useMemo<FilterOption[]>(() => {
        const counts = new Map<string, number>();
        for (const i of partidaItems) if (i.season) counts.set(i.season, (counts.get(i.season) ?? 0) + 1);
        return [...counts.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([value, count]) => ({ value, label: value, count }));
    }, [partidaItems]);
    const shownMatches = useMemo(
        () => sortItems(
            applyRefinements(partidaItems, { query: queryInput, times: [], jogadores: [], competicoes: competitions })
                .filter(i => seasons.length === 0 || seasons.includes(i.season)),
            prefs.sort,
        ) as PartidaItem[],
        [partidaItems, queryInput, competitions, seasons, prefs.sort],
    );
    const matchGroups = useMemo(() => groupItems(shownMatches, prefs.group), [shownMatches, prefs.group]);
    const filterCount = competitions.length + seasons.length;
    const refining = normalize(queryInput).length >= MIN_QUERY || filterCount > 0;
    const clearFilters = () => { setCompetitions([]); setSeasons([]); };
    const filterGroups = [
        { label: 'Competição', options: competitionOptions, selected: competitions, onChange: setCompetitions, empty: 'Nenhuma competição ainda.' },
        ...(seasonOptions.length > 0 ? [{ label: 'Temporada', options: seasonOptions, selected: seasons, onChange: setSeasons, empty: 'Nenhuma temporada ainda.' }] : []),
    ];

    /* ───── aba Elenco ───── */
    const players = useMemo(() => data?.players ?? [], [data]);
    const playerGroups = useMemo(() => {
        const positions = info?.positions;
        if (!positions || positions.size === 0) return [{ label: '', players: [...players].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')) }];
        const groups = new Map<PositionGroup, TeamPlayer[]>();
        for (const p of players) {
            const g = positionGroup(positions.get(p.playerId));
            groups.set(g, [...(groups.get(g) ?? []), p]);
        }
        return POSITION_GROUPS.filter(g => g !== 'Outros' && groups.has(g)).map(g => ({
            label: g,
            players: groups.get(g)!.sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name, 'pt-BR')),
        }));
    }, [players, info]);

    /* ───── aba Mídias ───── */
    const [mediaKind, setMediaKind] = useState<'todas' | 'video' | 'image'>('todas');
    const mediaItems = useMemo(() => items.filter((i): i is MidiaItem => i.kind === 'midia'), [items]);
    const shownMedia = mediaItems.filter(m => mediaKind === 'todas' || m.media.kind === mediaKind);

    /* ───── telas ───── */
    const team = data?.team;
    const teamRef = team ? { name: team.name, logo: team.logo } : { name: '', logo: '' };

    /* Cabeçalho e abas ficam acima da grade da prévia, como na Biblioteca: o painel começa na linha dos cartões. */
    const top = data && team ? (
        <>
            <header className="prof-head">
                <Crest logo={team.logo} name={team.name} size={64} />
                <div className="prof-head-txt">
                    <h1 className="z-display">{team.name}</h1>
                    <div className="prof-facts">
                        {info?.country && !info.national && <span>{info.country}</span>}
                        {info?.coach && <span>Técnico: <b>{info.coach}</b></span>}
                    </div>
                </div>
            </header>

            {/* Mesma barra da Biblioteca: abas à esquerda, Visualização e Grade/Lista à direita; filtros e busca embaixo. */}
            <div className="lib-toolbar">
                <Segmented<TabKey>
                    label="Seções do perfil" value={tab} onChange={t => patch({ aba: t === 'analises' ? null : t, item: null })}
                    options={[
                        { value: 'analises', label: 'Partidas' },
                        { value: 'jogadores', label: 'Elenco' },
                        { value: 'midias', label: 'Mídias' },
                    ]}
                />
                {tab === 'analises' && (
                    <div className="lib-tools">
                        <div className="lib-filters-mobile">
                            <MobileFilters groups={filterGroups} activeCount={filterCount} onClear={clearFilters} />
                        </div>
                        <ViewMenu prefs={prefs} onChange={setPrefs} />
                        <div className="z-seg icons" role="group" aria-label="Modo de exibição">
                            <button type="button" aria-pressed={!listView} aria-label="Grade" title="Grade" onClick={() => setPrefs({ ...prefs, view: 'grade' })}><LayoutGrid size={16} /></button>
                            <button type="button" aria-pressed={listView} aria-label="Lista" title="Lista" onClick={() => setPrefs({ ...prefs, view: 'lista' })}><List size={16} /></button>
                        </div>
                    </div>
                )}
            </div>
            {tab === 'analises' && (
                <div className="lib-filterbar">
                    <div className="lib-filters">
                        {filterGroups.map(g => <FilterMenu key={g.label} {...g} />)}
                        {filterCount > 0 && <button type="button" className="z-btn ghost sm" onClick={clearFilters}>Limpar filtros</button>}
                    </div>
                    <div className="z-input z-search sm lib-search">
                        <Search size={16} />
                        <input
                            type="text" value={queryInput} onChange={e => setQueryInput(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Escape') setQueryInput(''); }}
                            placeholder="Busque nas análises" aria-label="Busque nas análises" autoComplete="off" spellCheck={false}
                        />
                        {queryInput && (
                            <button type="button" className="z-search-clear" onClick={() => setQueryInput('')} aria-label="Limpar busca"><X size={15} /></button>
                        )}
                    </div>
                </div>
            )}
        </>
    ) : null;

    const renderMatches = () => (
        <>
            {listView && (
                <div className="prof-mtable">
                    <div className="prof-mrow is-head z-lbl" aria-hidden="true"><span>Data</span><span>Partida</span><span className="prof-mrow-comp">Competição</span></div>
                </div>
            )}
            {matchGroups.map(g => {
                const hidden = collapsed.has(g.key) && prefs.group !== 'nenhum';
                const rows = g.items.map(i => rowsById.get(i.analysisId!)).filter((r): r is TeamMatchRow => !!r);
                return (
                    <section key={g.key} className="lib-group" aria-label={g.label || undefined}>
                        {prefs.group !== 'nenhum' && (
                            <button type="button" className="lib-group-head" aria-expanded={!hidden}
                                onClick={() => setCollapsed(prev => { const next = new Set(prev); if (next.has(g.key)) next.delete(g.key); else next.add(g.key); return next; })}>
                                <ChevronDown size={16} /> {g.label} <span className="n z-tnum">{g.items.length}</span>
                            </button>
                        )}
                        {!hidden && (listView
                            ? <div className="prof-mlist">{rows.map(row => <MatchRowView key={row.analysis.id} row={row} selected={selectedKey === `partida:${row.analysis.id}`} onSelect={() => select(`partida:${row.analysis.id}`)} />)}</div>
                            : <MasonryGrid className="lib-grid">{rows.map(row => <MatchCard key={row.analysis.id} row={row} selected={selectedKey === `partida:${row.analysis.id}`} onSelect={() => select(`partida:${row.analysis.id}`)} />)}</MasonryGrid>)}
                    </section>
                );
            })}
        </>
    );

    let body: React.ReactNode = null;
    if (status === 'loading') body = <div className="prof-loading" aria-busy="true" aria-label="Carregando"><div className="z-skel prof-skel-head" /><div className="z-skel prof-skel-body" /></div>;
    else if (status === 'error') body = <ErrorState onRetry={() => { setState(null); setAttempt(n => n + 1); }} />;
    else if (status === 'missing') body = (
        <div className="lib-empty-wrap">
            <div className="z-empty" role="status">
                <div className="ic"><Shield size={24} /></div>
                <h2>Nenhuma análise com este time</h2>
                <p>O perfil reúne as análises que você criou. Crie uma análise com este time para ele aparecer aqui.</p>
                <div className="acts"><Link className="z-btn secondary" to="/biblioteca">Voltar para a Biblioteca</Link></div>
            </div>
        </div>
    );
    else if (data && team) body = (
        <>
            {tab === 'analises' && (
                <section aria-label="Partidas">
                    {shownMatches.length === 0
                        ? (refining ? <NoResults query={queryInput} onClear={() => { setQueryInput(''); clearFilters(); }} /> : <p className="z-caption prof-none">Nenhuma análise com este time.</p>)
                        : renderMatches()}
                </section>
            )}

            {tab === 'jogadores' && (
                <section className="prof-section" aria-label="Elenco">
                    {players.length === 0 ? <p className="z-caption prof-none">Nenhum jogador encontrado.</p> : playerGroups.map(g => (
                        <div key={g.label || 'todos'} className="prof-pgroup">
                            {g.label && <h2 className="z-lbl prof-pgroup-head">{g.label} <span className="z-tnum">{g.players.length}</span></h2>}
                            <div className="prof-pgrid">{g.players.map(p => <PlayerCard key={p.key} player={p} team={teamRef} />)}</div>
                        </div>
                    ))}
                </section>
            )}

            {tab === 'midias' && (
                <section className="prof-section" aria-label="Mídias">
                    {mediaItems.length === 0 ? (
                        <p className="z-caption prof-none">Nenhuma mídia ligada às análises deste time. Na Biblioteca, ligue um vídeo ou uma imagem a uma partida dele.</p>
                    ) : (
                        <>
                            <div className="prof-toolbar">
                                <Segmented<'todas' | 'video' | 'image'>
                                    label="Tipo de mídia" value={mediaKind} onChange={setMediaKind}
                                    options={[{ value: 'todas', label: 'Todas' }, { value: 'video', label: 'Vídeos' }, { value: 'image', label: 'Imagens' }]}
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
            <div className="lib-page prof">
                <BackLink />
                {top}
                {/* A prévia acompanha a lista: começa na mesma linha dos cartões (igual à Biblioteca). */}
                <div className={`lib${selected ? ' has-panel' : ''}`}>
                    <div className="lib-main">{body}</div>
                    {selected && (
                        <>
                            <div className="z-scrim lib-panel-backdrop" onClick={() => select(null)} aria-hidden="true" />
                            <PreviewPanel
                                key={selected.key} item={selected} items={items} analysesById={analysesById} menu={menuFor(selected)} previewCache={previewCache}
                                onClose={() => select(null)} onSelectKey={select} onOpenEditor={openEditor} onShare={id => void share(id)}
                                onEditMedia={() => undefined} sideOf={id => sides.get(id)}
                            />
                        </>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
