import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowRightLeft, ArrowUpToLine, Check, ChevronLeft, MoreHorizontal, Pencil, Search } from 'lucide-react';
import type { Player } from '../types/Player';
import type { TeamIdentity } from '../utils/teamLibrary';
import { playerNoteHtml } from '../utils/playerNotes';
import { isEmptyHtml } from '../utils/sanitizeHtml';
import { EntityCloseButton, EntityModalFrame, TeamChip } from './analysis/EntityModal';
import { useEntityCloseHandler, useEntityEscape, useEntityModal } from './analysis/entityModalContext';
import PlayerPhoto from './PlayerPhoto';
import PlayerLibrary from './analysis/PlayerLibrary';
import PillTabs from './ui/PillTabs';

const RichTextEditor = lazy(() => import('./analysis/RichTextEditor'));

interface Props {
    player: Player | null;
    isOpen: boolean;
    onClose: () => void;
    onSave: (player: Player) => void;
    onChange?: (player: Player) => void;
    team?: TeamIdentity;
    teamBgColor?: string;
    currentAnalysisId?: string;
    readOnly?: boolean;
    onError?: (message: string) => void;
    benchPlayers?: Player[];
    onSubstitute?: (starter: Player, replacement: Player) => void;
    onSendToBench?: (player: Player) => void;
    onPromoteToStarter?: (player: Player) => void;
    substituteListTitle?: string;
    /** Abre já com o número em edição (o nome não é editável) ("Editar" no menu do jogador). */
    startEditing?: boolean;
    /** Abre por cima de outro modal (as notas do time): o fundo escurece menos. */
    stacked?: boolean;
    /** Onde abrir: Notas (padrão), Biblioteca ou a lista de substituição (barra do jogador no celular). */
    initialView?: PlayerModalView;
}

export type PlayerModalView = 'notes' | 'library' | 'swap';

const ICON_BUTTON = 'grid h-9 w-9 shrink-0 place-items-center rounded-control border border-line-strong bg-surface-base/60 text-content-secondary transition-colors hover:bg-surface-hover hover:text-content-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary';
const FIELD = 'mt-1.5 h-10 w-full rounded-control border border-line-strong bg-surface-base/70 px-3 text-base text-content-primary outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/30';
const MENU_ITEM = 'flex w-full items-center gap-2.5 rounded-control px-3 py-2.5 text-left text-sm font-medium text-content-primary transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none';

export default function PlayerEditModal(props: Props) {
    return props.isOpen && props.player ? <PlayerModal key={props.player.id} {...props} player={props.player} /> : null;
}

function PlayerModal(props: Omit<Props, 'player' | 'isOpen'> & { player: Player }) {
    const id = useId();
    return <EntityModalFrame size="compact" zIndex={140} stacked={props.stacked} labelId={id} onClose={props.onClose}><PlayerBody {...props} labelId={id} /></EntityModalFrame>;
}

function PlayerBody({ player, onClose, onSave, onChange, team, currentAnalysisId, readOnly = false, onError, benchPlayers = [], onSubstitute, onSendToBench, onPromoteToStarter, substituteListTitle = 'Substituir jogador', startEditing = false, initialView = 'notes', labelId }: Omit<Props, 'player' | 'isOpen' | 'stacked'> & { player: Player; labelId: string }) {
    const { requestClose } = useEntityModal();
    const [draft, setDraft] = useState(player);
    const draftRef = useRef(player);
    const [note, setNote] = useState(() => playerNoteHtml(player.note));
    const [tab, setTab] = useState(initialView === 'library' ? 'library' : 'notes');
    const [libraryVisited, setLibraryVisited] = useState(initialView === 'library');
    const [editing, setEditing] = useState(startEditing && !readOnly);
    const [number, setNumber] = useState(String(player.number));
    const [error, setError] = useState('');
    const [menu, setMenu] = useState(false);
    const [view, setView] = useState<'main' | 'swap'>(initialView === 'swap' && !!onSubstitute && !readOnly ? 'swap' : 'main');
    const [search, setSearch] = useState('');
    const pencilRef = useRef<HTMLButtonElement>(null);
    const moreRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const numberRef = useRef<HTMLInputElement>(null);
    const id = labelId, tabsId = useId();
    useEffect(() => {
        if (!startEditing || readOnly) return;
        const frame = requestAnimationFrame(() => { numberRef.current?.focus(); numberRef.current?.select(); });
        return () => cancelAnimationFrame(frame);
    }, [startEditing, readOnly]);
    useEffect(() => {
        if (!menu) return;
        menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
        const outside = (event: PointerEvent) => {
            const target = event.target as Node;
            if (!menuRef.current?.contains(target) && !moreRef.current?.contains(target)) setMenu(false);
        };
        document.addEventListener('pointerdown', outside);
        return () => document.removeEventListener('pointerdown', outside);
    }, [menu]);
    const change = (next: Player) => { draftRef.current = next; setDraft(next); onChange?.(next); };
    const close = () => {
        if (!readOnly && !onChange && draftRef.current !== player) onSave(draftRef.current);
        onClose();
    };
    const closeEdit = () => { setEditing(false); setError(''); pencilRef.current?.focus(); };
    const closeMenu = () => { setMenu(false); moreRef.current?.focus(); };
    const hasActions = !readOnly && !!(onSendToBench || onPromoteToStarter || onSubstitute);
    const matches = benchPlayers.filter(p => p.name.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')) || String(p.number).includes(search));
    const panel = (name: string) => ({ role: 'tabpanel' as const, id: tabsId + '-panel-' + name, 'aria-labelledby': tabsId + '-tab-' + name });

    useEntityEscape(() => {
        if (editing) { closeEdit(); return true; }
        if (menu) { closeMenu(); return true; }
        if (view === 'swap') { setView('main'); setSearch(''); return true; }
        return false;
    });
    useEntityCloseHandler(close);

    return <>
        <header className="relative shrink-0">
            <div className="flex justify-end gap-1.5 px-3 pt-3 sm:absolute sm:right-6 sm:top-4 sm:z-10 sm:p-0">
                {!readOnly && <button ref={pencilRef} type="button" aria-label="Editar número do jogador" aria-expanded={editing} onClick={() => { setNumber(String(draft.number)); setEditing(value => !value); setMenu(false); setError(''); requestAnimationFrame(() => numberRef.current?.focus()); }} className={ICON_BUTTON}><Pencil size={17} /></button>}
                {hasActions && <div className="relative">
                    <button ref={moreRef} type="button" aria-label="Ações do jogador" aria-haspopup="menu" aria-expanded={menu} onClick={() => { setMenu(value => !value); setEditing(false); }} className={ICON_BUTTON}><MoreHorizontal size={18} /></button>
                    {menu && <>
                        <div aria-hidden className="fixed inset-0 z-20 bg-black/40 sm:hidden" onClick={closeMenu} />
                        <div ref={menuRef} role="menu" aria-label="Ações do jogador" onKeyDown={event => {
                            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
                            event.preventDefault();
                            const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
                            const at = items.indexOf(document.activeElement as HTMLElement);
                            items[(at + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
                        }} className="fixed inset-x-3 bottom-3 z-30 rounded-card border border-line-strong bg-surface-raised p-1.5 shadow-pop sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:mt-1.5 sm:w-60 sm:p-1">
                            {onSendToBench && <button type="button" role="menuitem" onClick={() => { onSendToBench(draft); requestClose(onClose); }} className={MENU_ITEM}><ArrowDownToLine size={16} className="text-content-muted" />Enviar para o banco</button>}
                            {onPromoteToStarter && <button type="button" role="menuitem" onClick={() => { onPromoteToStarter(draft); requestClose(onClose); }} className={MENU_ITEM}><ArrowUpToLine size={16} className="text-content-muted" />Enviar para o campo</button>}
                            {onSubstitute && <button type="button" role="menuitem" onClick={() => { setMenu(false); setView('swap'); setSearch(''); }} className={MENU_ITEM}><ArrowRightLeft size={16} className="text-content-muted" />Substituir por…<span aria-hidden className="ml-auto text-content-muted">›</span></button>}
                        </div>
                    </>}
                </div>}
                <EntityCloseButton label="Fechar anotações do jogador" />
            </div>
            <div className="flex items-end gap-3 px-5 pt-1 sm:gap-5 sm:px-8 sm:pt-6">
                <div className={editing ? 'hidden sm:contents' : 'contents'}><PlayerPhoto player={draft} /></div>
                {!editing && <span className="shrink-0 pb-3 text-4xl font-extrabold leading-none tabular-nums tracking-tight text-content-primary sm:pb-4 sm:text-5xl">{draft.number}</span>}
                <div className={editing ? 'sr-only' : 'min-w-0 flex-1 pb-3 sm:pb-4 sm:pr-32'}>
                    <h2 id={id} title={draft.name} className="truncate text-lg font-extrabold leading-tight tracking-tight text-content-primary sm:text-[26px]">{draft.name}</h2>
                    {team?.name && <div className="mt-1.5 flex"><TeamChip name={team.name} logo={team.logo} /></div>}
                </div>
                {editing && <form className="flex min-w-0 flex-1 flex-wrap items-end gap-3 pb-3 sm:pb-4 sm:pr-24" onSubmit={event => {
                    event.preventDefault();
                    const shirt = Number(number);
                    if (!number.trim() || !Number.isSafeInteger(shirt) || shirt < 0 || shirt > 999) { setError('Informe um número inteiro entre 0 e 999.'); return; }
                    change({ ...draftRef.current, number: shirt }); closeEdit();
                }}>
                    <label className="w-24 text-xs font-medium text-content-secondary">Número<input ref={numberRef} value={number} inputMode="numeric" type="number" min="0" max="999" step="1" required onChange={event => setNumber(event.target.value)} className={FIELD} /></label>
                    <div className="flex items-center gap-2">
                        <button type="button" onClick={closeEdit} className="h-10 rounded-control px-3 text-sm font-medium text-content-secondary transition-colors hover:bg-surface-hover hover:text-content-primary">Cancelar</button>
                        <button type="submit" className="inline-flex h-10 items-center gap-2 rounded-control bg-brand-primary px-4 text-sm font-semibold text-nav-dark transition-opacity hover:opacity-90"><Check size={16} />Aplicar</button>
                    </div>
                    {error && <p role="alert" className="w-full text-sm text-red-300">{error}</p>}
                </form>}
            </div>
        </header>
        <div className="z14-entity-body mt-3.5">
        <div className={view === 'main' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
            <div className="shrink-0 px-5 pb-3.5 pt-3.5 sm:px-8"><PillTabs stretch id={tabsId} label="Jogador" value={tab} onChange={value => { setTab(value); if (value === 'library') setLibraryVisited(true); }} tabs={[{ value: 'notes', label: 'Notas' }, { value: 'library', label: 'Biblioteca', disabled: readOnly }]} /></div>
            <div {...panel('notes')} className={tab === 'notes' ? 'z14-entity-fade flex min-h-0 flex-1 flex-col' : 'hidden'}>
                <Suspense fallback={<div role="status" className="flex flex-1 items-center justify-center text-sm text-content-secondary">Carregando notas…</div>}><RichTextEditor teamName={draft.name} value={note} placeholder="Escreva as notas do jogador. Digite / para inserir uma imagem." onChange={html => { setNote(html); change({ ...draftRef.current, note: isEmptyHtml(html) ? '' : html }); }} readOnly={readOnly} onError={onError} /></Suspense>
            </div>
            <div {...panel('library')} className={tab === 'library' ? 'z14-entity-fade min-h-0 flex-1 overflow-y-auto' : 'hidden'}>{libraryVisited && !readOnly && <PlayerLibrary player={draft} team={team} currentAnalysisId={currentAnalysisId} currentNote={note} />}</div>
        </div>
        {view === 'swap' && <div className="z14-entity-fade flex min-h-0 flex-1 flex-col px-5 pb-5 pt-4 sm:px-8">
            <div className="mb-3 flex items-center gap-2">
                <button type="button" aria-label="Voltar" onClick={() => { setView('main'); setSearch(''); }} className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-content-secondary transition-colors hover:bg-surface-hover hover:text-content-primary"><ChevronLeft size={20} /></button>
                <h3 className="min-w-0 truncate text-base font-bold text-content-primary">{substituteListTitle}</h3>
            </div>
            <label className="relative mb-3 block"><span className="sr-only">Buscar jogador para substituição</span><Search aria-hidden size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-content-muted" /><input autoFocus aria-label="Buscar jogador para substituição" placeholder="Nome ou número" value={search} onChange={event => setSearch(event.target.value)} className="h-10 w-full rounded-control border border-line-strong bg-surface-overlay pl-9 pr-3 text-base text-content-primary outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/30" /></label>
            <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
                {matches.length ? matches.map(replacement => <li key={replacement.id}><button type="button" onClick={() => { onSubstitute?.(draft, replacement); requestClose(onClose); }} className="flex w-full items-center gap-3 rounded-card border border-line bg-surface-raised px-3 py-2 text-left transition-colors hover:bg-surface-hover">
                    <PlayerPhoto player={replacement} variant="row" />
                    <span className="rounded-full border border-line bg-surface-overlay px-2 py-0.5 text-xs font-semibold tabular-nums text-content-secondary">#{replacement.number}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-content-primary">{replacement.name}</span>
                    <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-overlay text-content-secondary"><ArrowRightLeft size={14} /></span>
                </button></li>) : <li className="px-1 py-3 text-sm text-content-muted">Nenhum jogador disponível.</li>}
            </ul>
        </div>}
        </div>
    </>;
}
