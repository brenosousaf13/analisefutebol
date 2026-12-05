import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast, { Toaster } from 'react-hot-toast';
import { ChevronDown, Copy, ExternalLink, LayoutGrid, List, Pencil, Search, Share2, Trash2, X } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import NewAnalysisModal from '../components/NewAnalysisModal';
import { analysisService } from '../services/analysisService';
import { deleteMedia, getPublicLink, loadLibrary, type LibraryData, type PartidaPreview } from '../services/libraryService';
import {
    MIN_QUERY, PREFS_KEY, applyRefinements, buildFilterOptions, buildLibraryItems, countByTab, filterByTab,
    groupItems, parsePrefs, readUrlState, sortItems, writeUrlState,
    type LibraryItem, type LibraryPrefs, type LibraryUrlState, type MidiaItem, type SortKey,
} from '../utils/libraryModel';
import { ConfirmDialog, Crest, MasonryGrid, PlayerAvatar } from '../components/library/ui';
import { FilterMenu, MobileFilters, NewMenu, Tabs, ViewMenu, type MenuEntry } from '../components/library/Menus';
import { ItemCard, ItemRow, ListHeader, type ItemViewProps } from '../components/library/Items';
import ProfileSearchResults from '../components/library/ProfileSearch';
import { buildProfileIndex, searchProfiles, type ProfileHit } from '../components/library/profileIndex';
import PreviewPanel from '../components/library/PreviewPanel';
import MediaDialog from '../components/library/MediaDialog';
import { EmptyAll, EmptyTab, ErrorState, NoResults, SkeletonList } from '../components/library/States';
import '../components/library/library.css';

const PAGE_SIZE = 60;

function readPrefs(): LibraryPrefs {
    let stored: string | null = null;
    try { stored = window.localStorage.getItem(PREFS_KEY); } catch { /* sem armazenamento */ }
    const prefs = parsePrefs(stored);
    // Primeira visita no celular: a lista é a visão padrão.
    if (stored === null && window.matchMedia('(max-width: 719px)').matches) return { ...prefs, view: 'lista' };
    return prefs;
}

const isSelectable = (item: LibraryItem) => item.kind !== 'anotacao';

export default function Library() {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const url = useMemo(() => readUrlState(params), [params]);
    const urlRef = useRef<LibraryUrlState>(url);
    useEffect(() => { urlRef.current = url; });
    const patchUrl = useCallback((patch: Partial<LibraryUrlState>) => {
        setParams(previous => writeUrlState({ ...readUrlState(previous), ...patch }), { replace: true });
    }, [setParams]);

    /* ───── dados ───── */
    const [data, setData] = useState<LibraryData | null>(null);
    const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
    const dataRef = useRef<LibraryData | null>(null);
    useEffect(() => { dataRef.current = data; });
    const [previewCache] = useState(() => new Map<string, PartidaPreview>());

    const [reloadToken, setReloadToken] = useState(0);
    const reload = useCallback(() => setReloadToken(n => n + 1), []);
    useEffect(() => {
        let cancelled = false;
        loadLibrary()
            .then(next => { if (!cancelled) { setData(next); setStatus('ready'); } })
            .catch(error => {
                if (cancelled) return;
                console.error('[Biblioteca] Erro ao carregar:', error);
                if (dataRef.current) toast.error('Não foi possível atualizar a Biblioteca.');
                else setStatus('error');
            });
        return () => { cancelled = true; };
    }, [reloadToken]);

    const items = useMemo(() => (data ? buildLibraryItems(data) : []), [data]);
    const analysesById = useMemo(() => new Map((data?.analyses ?? []).map(a => [a.id, a])), [data]);
    const partidaTitle = useCallback((id: string) => analysesById.get(id)?.titulo, [analysesById]);

    /* ───── busca (instantânea na tela; o endereço acompanha depois de uma pausa) ───── */
    const [queryInput, setQueryInput] = useState(url.query);
    const lastQuery = useRef(url.query);
    useEffect(() => {
        const timer = window.setTimeout(() => {
            if (queryInput !== lastQuery.current) { lastQuery.current = queryInput; patchUrl({ query: queryInput }); }
        }, 350);
        return () => window.clearTimeout(timer);
    }, [queryInput, patchUrl]);

    /* ───── preferências (ficam no navegador) ───── */
    const [prefs, setPrefsState] = useState<LibraryPrefs>(readPrefs);
    const setPrefs = (next: LibraryPrefs) => {
        setPrefsState(next);
        try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* sem armazenamento: vale só nesta visita */ }
    };

    /* ───── lista na tela ───── */
    const refined = useMemo(
        () => applyRefinements(items, { query: queryInput, times: url.times, jogadores: url.jogadores, competicoes: url.competicoes }),
        [items, queryInput, url.times, url.jogadores, url.competicoes],
    );
    const counts = useMemo(() => countByTab(refined), [refined]);
    const options = useMemo(() => buildFilterOptions(items), [items]);
    const tabbed = useMemo(() => filterByTab(refined, url.tab), [refined, url.tab]);
    const sorted = useMemo(() => sortItems(tabbed, prefs.sort), [tabbed, prefs.sort]);
    const groups = useMemo(() => groupItems(sorted, prefs.group), [sorted, prefs.group]);

    /* ───── perfis: a busca do topo e os atalhos da busca da Biblioteca ───── */
    const profileIndex = useMemo(() => buildProfileIndex(items, analysesById), [items, analysesById]);
    const profileHits = useMemo(
        () => (queryInput.trim().length < MIN_QUERY ? [] : searchProfiles(profileIndex, queryInput, 8)),
        [profileIndex, queryInput],
    );
    const [profileQuery, setProfileQuery] = useState('');
    const [profileOpen, setProfileOpen] = useState(false);
    const [profileActive, setProfileActive] = useState(0);
    const profileResults = useMemo(
        () => (profileQuery.trim().length < MIN_QUERY ? [] : searchProfiles(profileIndex, profileQuery, 12)),
        [profileIndex, profileQuery],
    );
    useEffect(() => {
        if (!profileOpen) return;
        const onDown = (e: MouseEvent) => { if (!(e.target as Element).closest?.('[data-search-box]')) setProfileOpen(false); };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, [profileOpen]);
    const pickProfile = (hit: ProfileHit) => { setProfileOpen(false); setProfileQuery(''); navigate(hit.to); };
    const onProfileKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (profileResults.length === 0) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setProfileOpen(true);
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setProfileActive(i => (Math.min(i, profileResults.length - 1) + step + profileResults.length) % profileResults.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            pickProfile(profileResults[Math.min(profileActive, profileResults.length - 1)]);
        }
    };

    const filterCount = url.times.length + url.jogadores.length + url.competicoes.length;
    const searching = queryInput.trim().length >= MIN_QUERY;
    const refining = searching || filterCount > 0;

    const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
    const filterKey = [url.tab, queryInput, url.times, url.jogadores, url.competicoes, prefs.sort, prefs.group].join('|');
    const [limitState, setLimitState] = useState({ key: '', n: PAGE_SIZE });
    const limit = limitState.key === filterKey ? limitState.n : PAGE_SIZE;

    const visibleGroups = useMemo(() => {
        const out: Array<(typeof groups)[number] & { hidden: boolean; shown: LibraryItem[] }> = [];
        let remaining = limit;
        for (const g of groups) {
            const hidden = collapsed.has(g.key) && prefs.group !== 'nenhum';
            const take = hidden ? 0 : Math.min(remaining, g.items.length);
            remaining -= take;
            if (take > 0 || hidden) out.push({ ...g, hidden, shown: g.items.slice(0, take) });
        }
        return out;
    }, [groups, limit, collapsed, prefs.group]);
    const shownCount = visibleGroups.reduce((n, g) => n + g.shown.length, 0);
    const hiddenByCollapse = groups.filter(g => collapsed.has(g.key) && prefs.group !== 'nenhum').reduce((n, g) => n + g.items.length, 0);
    const hasMore = shownCount + hiddenByCollapse < sorted.length;

    /* ───── seleção e prévia ───── */
    const selected = url.item ? items.find(i => i.key === url.item) ?? null : null;
    const [checked, setChecked] = useState<Set<string>>(new Set());
    const checkedItems = useMemo(() => items.filter(i => checked.has(i.key) && isSelectable(i)), [items, checked]);
    const selectableShown = visibleGroups.flatMap(g => g.shown).filter(isSelectable);
    const allChecked = selectableShown.length > 0 && selectableShown.every(i => checked.has(i.key));

    const select = (key: string) => patchUrl({ item: key });
    const closePanel = useCallback(() => patchUrl({ item: null }), [patchUrl]);
    const toggleCheck = (key: string, on: boolean) => setChecked(prev => { const next = new Set(prev); if (on) next.add(key); else next.delete(key); return next; });

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (document.querySelector('.lib-pop, .lib-modal-bg')) return;
            const target = e.target as HTMLElement | null;
            if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
            if (checked.size > 0) setChecked(new Set());
            else if (urlRef.current.item) closePanel();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [checked, closePanel]);

    /* ───── ações ───── */
    const [newAnalysisOpen, setNewAnalysisOpen] = useState(false);
    const [mediaDialog, setMediaDialog] = useState<{ editing: MidiaItem | null; file: File | null } | null>(null);
    const [pendingDelete, setPendingDelete] = useState<LibraryItem[] | null>(null);
    const [deleting, setDeleting] = useState(false);

    const openEditor = (analysisId: string) => {
        const tipo = analysesById.get(analysisId)?.tipo;
        navigate(tipo === 'analise_completa' ? `/analysis-complete/saved/${analysisId}` : `/analysis/saved/${analysisId}`);
    };
    const openItem = (item: LibraryItem) => { if (item.kind === 'midia') select(item.key); else if (item.analysisId) openEditor(item.analysisId); };

    const share = async (analysisId: string) => {
        try {
            await navigator.clipboard.writeText(await getPublicLink(analysisId));
            toast.success('Link copiado.');
        } catch {
            toast.error('Não foi possível copiar o link.');
        }
    };
    const duplicate = async (analysisId: string) => {
        try {
            await analysisService.duplicateAnalysis(analysisId);
            toast.success('Análise duplicada.');
            reload();
        } catch {
            toast.error('Não foi possível duplicar a análise.');
        }
    };
    const confirmDelete = async () => {
        if (!pendingDelete) return;
        setDeleting(true);
        const analyses = pendingDelete.filter(i => i.kind === 'partida');
        const medias = pendingDelete.filter((i): i is MidiaItem => i.kind === 'midia');
        const results = await Promise.allSettled([
            ...analyses.map(i => analysisService.deleteAnalysis(i.analysisId!)),
            deleteMedia(medias.map(m => m.media.id)),
        ]);
        const failed = results.filter(r => r.status === 'rejected').length;
        analyses.forEach(i => previewCache.delete(i.analysisId!));
        setChecked(new Set());
        setPendingDelete(null);
        setDeleting(false);
        if (urlRef.current.item && pendingDelete.some(i => i.key === urlRef.current.item)) closePanel();
        if (failed) toast.error('Alguns itens não puderam ser excluídos.'); else toast.success(pendingDelete.length === 1 ? 'Item excluído.' : `${pendingDelete.length} itens excluídos.`);
        reload();
    };

    const menuFor = (item: LibraryItem): MenuEntry[] => {
        if (item.kind === 'partida') {
            return [
                { label: 'Abrir análise', icon: <ExternalLink size={16} />, onClick: () => openEditor(item.analysisId!) },
                { label: 'Duplicar', icon: <Copy size={16} />, onClick: () => void duplicate(item.analysisId!) },
                { label: 'Compartilhar', icon: <Share2 size={16} />, onClick: () => void share(item.analysisId!) },
                { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: () => setPendingDelete([item]) },
            ];
        }
        if (item.kind === 'midia') {
            return [
                { label: 'Editar', icon: <Pencil size={16} />, onClick: () => setMediaDialog({ editing: item, file: null }) },
                { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: () => setPendingDelete([item]) },
            ];
        }
        return item.analysisId ? [{ label: 'Abrir na análise', icon: <ExternalLink size={16} />, onClick: () => openEditor(item.analysisId!) }] : [];
    };

    const viewProps = (item: LibraryItem): ItemViewProps & { key: string } => ({
        key: item.key, item, selected: selected?.key === item.key, checked: checked.has(item.key), selectable: isSelectable(item),
        menu: menuFor(item), partidaTitle, onSelect: () => select(item.key), onOpen: () => openItem(item), onCheck: on => toggleCheck(item.key, on),
    });

    /* ───── arrastar imagem para dentro da tela ───── */
    const [dragging, setDragging] = useState(false);
    const dragDepth = useRef(0);
    const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes('Files');
    const dragHandlers = {
        onDragEnter: (e: React.DragEvent) => { if (hasFiles(e)) { dragDepth.current++; setDragging(true); } },
        onDragOver: (e: React.DragEvent) => { if (hasFiles(e)) e.preventDefault(); },
        onDragLeave: (e: React.DragEvent) => { if (hasFiles(e) && --dragDepth.current <= 0) { dragDepth.current = 0; setDragging(false); } },
        onDrop: (e: React.DragEvent) => {
            if (!hasFiles(e)) return;
            e.preventDefault(); dragDepth.current = 0; setDragging(false);
            const file = Array.from(e.dataTransfer.files).find(f => f.type.startsWith('image/'));
            if (file) setMediaDialog({ editing: null, file }); else toast.error('Solte uma imagem (PNG, JPG, WEBP, GIF ou AVIF).');
        },
    };

    const onListKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        const rows = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-lib-row]'));
        const index = rows.indexOf(document.activeElement as HTMLElement);
        if (index < 0) return;
        e.preventDefault();
        const next = rows[Math.min(rows.length - 1, Math.max(0, index + (e.key === 'ArrowDown' ? 1 : -1)))];
        next.focus(); next.click();
    };

    /* ───── textos ───── */
    const clearAll = () => { setQueryInput(''); lastQuery.current = ''; patchUrl({ query: '', times: [], jogadores: [], competicoes: [] }); };
    const plural = (n: number) => `${n} ${n === 1 ? 'item' : 'itens'}`;
    const inTab = filterByTab(items, url.tab).length;
    const countText = status !== 'ready' ? 'Carregando…' : refining ? `${tabbed.length} de ${plural(inTab)}` : plural(tabbed.length);
    const mediaAvailable = data?.mediaAvailable ?? true;

    const filterGroups = [
        { label: 'Time', options: options.times, selected: url.times, onChange: (times: string[]) => patchUrl({ times }), empty: 'Nenhum time ainda.' },
        { label: 'Jogador', options: options.jogadores, selected: url.jogadores, onChange: (jogadores: string[]) => patchUrl({ jogadores }), empty: 'Nenhum jogador com anotação ainda.' },
        { label: 'Competição', options: options.competicoes, selected: url.competicoes, onChange: (competicoes: string[]) => patchUrl({ competicoes }), empty: 'Nenhuma competição ainda.' },
    ];

    const sortBy = (sort: SortKey) => setPrefs({ ...prefs, sort });
    const listView = prefs.view === 'lista';

    const renderGroups = () => (
        <div onKeyDown={listView ? onListKeyDown : undefined}>
            {listView && (
                <div className="lib-table">
                    <ListHeader sort={prefs.sort} onSort={sortBy} allChecked={allChecked} someChecked={selectableShown.some(i => checked.has(i.key))} canSelect={selectableShown.length > 0}
                        onCheckAll={on => setChecked(prev => { const next = new Set(prev); selectableShown.forEach(i => on ? next.add(i.key) : next.delete(i.key)); return next; })} />
                </div>
            )}
            {visibleGroups.map(g => (
                <section key={g.key} className="lib-group" aria-label={g.label || undefined}>
                    {prefs.group !== 'nenhum' && (
                        <button type="button" className="lib-group-head" aria-expanded={!g.hidden}
                            onClick={() => setCollapsed(prev => { const next = new Set(prev); if (next.has(g.key)) next.delete(g.key); else next.add(g.key); return next; })}>
                            <ChevronDown size={16} /> {g.label} <span className="n">{g.items.length}</span>
                        </button>
                    )}
                    {!g.hidden && (listView
                        ? <div>{g.shown.map(item => { const { key, ...p } = viewProps(item); return <ItemRow key={key} {...p} />; })}</div>
                        : <MasonryGrid className="lib-grid">{g.shown.map(item => { const { key, ...p } = viewProps(item); return <ItemCard key={key} {...p} />; })}</MasonryGrid>)}
                </section>
            ))}
            {hasMore && (
                <div className="lib-more">
                    <button type="button" className="lib-btn" onClick={() => setLimitState({ key: filterKey, n: limit + PAGE_SIZE })}>
                        Mostrar mais ({sorted.length - shownCount - hiddenByCollapse} restantes)
                    </button>
                </div>
            )}
        </div>
    );

    let content: React.ReactNode;
    if (status === 'loading') content = <SkeletonList view={prefs.view} />;
    else if (status === 'error') content = <ErrorState onRetry={() => { setStatus('loading'); reload(); }} />;
    else if (items.length === 0) content = <EmptyAll onNewAnalysis={() => setNewAnalysisOpen(true)} onNewMedia={() => setMediaDialog({ editing: null, file: null })} />;
    else if (sorted.length === 0) content = refining
        ? <NoResults query={queryInput} onClear={clearAll} />
        : <EmptyTab tab={url.tab} mediaAvailable={mediaAvailable} onNewAnalysis={() => setNewAnalysisOpen(true)} onNewMedia={() => setMediaDialog({ editing: null, file: null })} />;
    else content = renderGroups();

    return (
        <AppLayout
            search={{
                value: profileQuery,
                onChange: v => { setProfileQuery(v); setProfileActive(0); setProfileOpen(true); },
                onFocus: () => setProfileOpen(true),
                onKeyDown: onProfileKey,
                placeholder: 'Buscar perfil de time ou jogador',
                dropdown: profileOpen && profileQuery.trim().length >= MIN_QUERY && status === 'ready'
                    ? <ProfileSearchResults hits={profileResults} active={Math.min(profileActive, profileResults.length - 1)} onPick={pickProfile} onHover={setProfileActive} />
                    : null,
            }}
        >
            <div className="lib-page" {...dragHandlers}>
                {dragging && <div className="lib-drop">Solte a imagem para adicionar à Biblioteca</div>}
                <div className="lib-top">
                    <div className="z14-page-head">
                        <div>
                            <h1>Biblioteca</h1>
                            <p className="lib-head-count" aria-live="polite">{countText}</p>
                        </div>
                        <NewMenu onNewAnalysis={() => setNewAnalysisOpen(true)} onNewMedia={() => setMediaDialog({ editing: null, file: null })} />
                    </div>

                    {status === 'ready' && data?.notesFailed && (
                        <div className="lib-banner" role="alert">
                            <span>Não foi possível carregar as anotações dos jogadores.</span><span className="spacer" />
                            <button type="button" className="lib-link" onClick={reload}>Tentar de novo</button>
                        </div>
                    )}

                    {checkedItems.length > 0 ? (
                        <div className="lib-selbar" role="region" aria-label="Itens selecionados">
                            <span>{checkedItems.length} {checkedItems.length === 1 ? 'selecionado' : 'selecionados'}</span>
                            <span className="spacer" />
                            <button type="button" className="lib-btn is-danger" onClick={() => setPendingDelete(checkedItems)}><Trash2 size={15} /> Excluir</button>
                            <button type="button" className="lib-icon-btn" onClick={() => setChecked(new Set())} aria-label="Limpar seleção"><X size={18} /></button>
                        </div>
                    ) : (
                        <>
                            <div className="lib-toolbar">
                                <Tabs value={url.tab} counts={status === 'ready' ? counts : null} onChange={tab => patchUrl({ tab })} />
                                <div className="lib-tools">
                                    <div className="lib-filters-mobile">
                                        <MobileFilters groups={filterGroups} activeCount={filterCount} onClear={() => patchUrl({ times: [], jogadores: [], competicoes: [] })} />
                                    </div>
                                    <ViewMenu prefs={prefs} onChange={setPrefs} />
                                    <div className="lib-seg" role="group" aria-label="Modo de exibição">
                                        <button type="button" aria-pressed={!listView} aria-label="Grade" title="Grade" onClick={() => setPrefs({ ...prefs, view: 'grade' })}><LayoutGrid size={16} /></button>
                                        <button type="button" aria-pressed={listView} aria-label="Lista" title="Lista" onClick={() => setPrefs({ ...prefs, view: 'lista' })}><List size={16} /></button>
                                    </div>
                                </div>
                            </div>
                            <div className="lib-filterbar">
                                <div className="lib-filters">
                                    {filterGroups.map(g => <FilterMenu key={g.label} {...g} />)}
                                    {filterCount > 0 && <button type="button" className="lib-link" onClick={() => patchUrl({ times: [], jogadores: [], competicoes: [] })}>Limpar filtros</button>}
                                </div>
                                <div className="z14-search lib-search">
                                    <Search size={16} />
                                    <input
                                        type="text" value={queryInput} onChange={e => setQueryInput(e.target.value)}
                                        onKeyDown={e => { if (e.key === 'Escape') setQueryInput(''); }}
                                        placeholder="Busque na biblioteca" aria-label="Busque na biblioteca" autoComplete="off" spellCheck={false}
                                    />
                                    {queryInput && (
                                        <button type="button" className="z14-search-clear" onClick={() => setQueryInput('')} aria-label="Limpar busca"><X size={15} /></button>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                    {status === 'ready' && profileHits.length > 0 && checkedItems.length === 0 && (
                        <nav className="lib-profile-hits" aria-label="Perfis">
                            <span className="lbl">Perfis</span>
                            {profileHits.map(h => (
                                <Link key={h.to} className="lib-chip" to={h.to}>
                                    {h.kind === 'time' ? <Crest logo={h.logo} name={h.name} size={18} /> : <PlayerAvatar playerId={h.playerId ?? 0} name={h.name} />}
                                    {h.name}<small>{h.kind === 'time' ? 'Time' : 'Jogador'}</small>
                                </Link>
                            ))}
                        </nav>
                    )}
                </div>

                {/* A prévia acompanha a lista: começa na mesma linha dos cartões. */}
                <div className={`lib${selected ? ' has-panel' : ''}`}>
                    <div className="lib-main">{content}</div>
                    {selected && (
                        <>
                            <div className="lib-panel-backdrop" onClick={closePanel} aria-hidden="true" />
                            <PreviewPanel
                                key={selected.key} item={selected} items={items} analysesById={analysesById} menu={menuFor(selected)} previewCache={previewCache}
                                onClose={closePanel} onSelectKey={select} onOpenEditor={openEditor} onShare={id => void share(id)}
                                onEditMedia={item => setMediaDialog({ editing: item, file: null })}
                            />
                        </>
                    )}
                </div>
            </div>

            <NewAnalysisModal isOpen={newAnalysisOpen} onClose={() => setNewAnalysisOpen(false)} />

            {mediaDialog && (
                <MediaDialog
                    editing={mediaDialog.editing} initialFile={mediaDialog.file} partidas={data?.analyses ?? []} available={mediaAvailable}
                    onClose={() => setMediaDialog(null)}
                    onSaved={created => { setMediaDialog(null); reload(); if (created) patchUrl({ item: `midia:${created.id}`, tab: 'tudo' }); }}
                />
            )}

            {pendingDelete && (
                <ConfirmDialog
                    title={pendingDelete.length === 1 ? `Excluir “${pendingDelete[0].title}”?` : `Excluir ${pendingDelete.length} itens?`}
                    description={pendingDelete.some(i => i.kind === 'partida')
                        ? 'Esta ação não pode ser desfeita. Ao excluir uma partida, as anotações de jogadores escritas nela também saem da Biblioteca. As mídias ligadas continuam, sem ligação.'
                        : 'Esta ação não pode ser desfeita.'}
                    confirmLabel={pendingDelete.length === 1 ? 'Excluir' : `Excluir ${pendingDelete.length} itens`}
                    busy={deleting} onConfirm={() => void confirmDelete()} onClose={() => setPendingDelete(null)}
                />
            )}
            <Toaster position="bottom-right" />
        </AppLayout>
    );
}