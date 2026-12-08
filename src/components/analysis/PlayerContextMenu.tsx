import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, ChevronRight, NotebookPen, Pencil, Search, UserMinus, UserPlus } from 'lucide-react';
import type { Player } from '../../types/Player';
import { sortRoster } from '../../utils/rosterOrder';
import PlayerBadge from './PlayerBadge';

export interface PlayerMenuTarget {
    player: Player;
    team: 'home' | 'away';
    /** Em campo (peça ou lista "Em campo") ou no banco. */
    location: 'field' | 'bench';
    x: number;
    y: number;
}

interface Props extends PlayerMenuTarget {
    teamColor: string;
    teamBgColor: string;
    /** Banco (para quem está em campo) ou titulares (para quem está no banco). */
    candidates: Player[];
    onSubstitute: (replacement: Player) => void;
    onRemove: () => void;
    onPromote: () => void;
    onNotes: () => void;
    onEdit: () => void;
    onClose: () => void;
}

const MENU_W = 248;
const SUB_W = 248;
const GAP = 4;

/**
 * Menu do botão direito sobre um jogador (peça no campo ou linha do elenco).
 * Atalhos: S substituir, Del retirar, Enter colocar em campo, N anotar, F2 editar, Esc fecha.
 */
export default function PlayerContextMenu({
    player, location, x, y, teamColor, teamBgColor, candidates,
    onSubstitute, onRemove, onPromote, onNotes, onEdit, onClose,
}: Props) {
    const menuRef = useRef<HTMLDivElement>(null);
    const subRef = useRef<HTMLDivElement>(null);
    const subItemRef = useRef<HTMLButtonElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);
    const [subOpen, setSubOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);

    const onField = location === 'field';
    const list = useMemo(() => {
        const q = query.trim().toLocaleLowerCase('pt-BR');
        const sorted = sortRoster(candidates);
        return q ? sorted.filter(p => p.name.toLocaleLowerCase('pt-BR').includes(q) || String(p.number) === q || String(p.number).startsWith(q)) : sorted;
    }, [candidates, query]);
    const activeIndex = Math.min(active, Math.max(0, list.length - 1));

    // Mantém o menu dentro da tela: perto da borda direita/inferior ele abre para o outro lado.
    useLayoutEffect(() => {
        const el = menuRef.current;
        if (!el) return;
        const h = el.offsetHeight;
        const left = x + MENU_W + 8 > window.innerWidth ? Math.max(8, x - MENU_W) : x;
        const top = y + h + 8 > window.innerHeight ? Math.max(8, window.innerHeight - h - 8) : y;
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
        el.style.visibility = 'visible';
        el.focus({ preventScroll: true });
    }, [x, y]);

    useLayoutEffect(() => {
        const sub = subRef.current;
        if (!subOpen || !sub || !subItemRef.current || !menuRef.current) return;
        const item = subItemRef.current.getBoundingClientRect();
        const menuLeft = menuRef.current.getBoundingClientRect().left;
        const h = sub.offsetHeight;
        const right = menuLeft + MENU_W + GAP;
        const left = right + SUB_W + 8 > window.innerWidth ? Math.max(8, menuLeft - SUB_W - GAP) : right;
        sub.style.left = `${left}px`;
        sub.style.top = `${Math.max(8, Math.min(item.top - 8, window.innerHeight - h - 8))}px`;
        sub.style.visibility = 'visible';
    }, [subOpen, list.length]);
    useEffect(() => { if (subOpen) searchRef.current?.focus({ preventScroll: true }); }, [subOpen]);

    useEffect(() => {
        const outside = (e: PointerEvent) => {
            const t = e.target as Node;
            if (!menuRef.current?.contains(t) && !subRef.current?.contains(t)) onClose();
        };
        const close = () => onClose();
        document.addEventListener('pointerdown', outside, true);
        window.addEventListener('resize', close);
        window.addEventListener('blur', close);
        return () => {
            document.removeEventListener('pointerdown', outside, true);
            window.removeEventListener('resize', close);
            window.removeEventListener('blur', close);
        };
    }, [onClose]);

    const openSub = () => { setQuery(''); setActive(0); setSubOpen(true); };
    const closeSub = () => { setSubOpen(false); menuRef.current?.focus({ preventScroll: true }); };
    const pick = (replacement: Player | undefined) => { if (replacement) { onSubstitute(replacement); onClose(); } };
    const run = (fn: () => void) => () => { fn(); onClose(); };

    const onMenuKey = (e: React.KeyboardEvent) => {
        e.stopPropagation();
        const key = e.key.toLowerCase();
        if (e.key === 'Escape') { e.preventDefault(); onClose(); }
        else if (key === 's' || e.key === 'ArrowRight') { e.preventDefault(); openSub(); }
        else if (onField && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); run(onRemove)(); }
        else if (!onField && e.key === 'Enter' && e.target === menuRef.current) { e.preventDefault(); run(onPromote)(); }
        else if (key === 'n') { e.preventDefault(); run(onNotes)(); }
        else if (e.key === 'F2') { e.preventDefault(); run(onEdit)(); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]') ?? [])];
            const i = items.indexOf(document.activeElement as HTMLButtonElement);
            const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
            items[next]?.focus();
        }
    };

    const onSubKey = (e: React.KeyboardEvent) => {
        e.stopPropagation();
        if (e.key === 'Escape' || (e.key === 'ArrowLeft' && !query)) { e.preventDefault(); closeSub(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(Math.min(list.length - 1, activeIndex + 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(0, activeIndex - 1)); }
        else if (e.key === 'Enter') { e.preventDefault(); pick(list[activeIndex]); }
    };

    return createPortal(<>
        <div
            ref={menuRef}
            role="menu"
            tabIndex={-1}
            aria-label={`Ações de ${player.name}`}
            onKeyDown={onMenuKey}
            onContextMenu={e => e.preventDefault()}
            className="z-menu fixed outline-none"
            style={{ left: x, top: y, width: MENU_W, visibility: 'hidden' }}
        >
            <div className="hd">
                <PlayerBadge number={player.number} color={teamColor} bgColor={teamBgColor} bench={!onField} size={24} />
                <div className="min-w-0">
                    <span className="block truncate">{player.name}</span>
                    <small>{onField ? 'Em campo' : 'No banco'}</small>
                </div>
            </div>
            <hr />
            {!onField && <button type="button" role="menuitem" className="it" onClick={run(onPromote)}><UserPlus size={16} />Colocar em campo<span className="z-kbd">Enter</span></button>}
            <button
                ref={subItemRef}
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={subOpen}
                className={`it ${subOpen ? 'is-active' : ''}`}
                onClick={() => (subOpen ? closeSub() : openSub())}
                onMouseEnter={() => { if (!subOpen) openSub(); }}
            >
                <ArrowLeftRight size={16} />{onField ? 'Substituir' : 'Substituir um titular'}
                <span className="z-kbd">S</span><ChevronRight size={14} className="-mr-0.5 !text-z-text-3" />
            </button>
            <button type="button" role="menuitem" className="it" onClick={run(onNotes)} onMouseEnter={() => subOpen && closeSub()}><NotebookPen size={16} />Anotar<span className="z-kbd">N</span></button>
            <button type="button" role="menuitem" className="it" onClick={run(onEdit)} onMouseEnter={() => subOpen && closeSub()}><Pencil size={16} />Editar<span className="z-kbd">F2</span></button>
            {/* A ação perigosa fica por último, em vermelho. */}
            {onField && <>
                <hr />
                <button type="button" role="menuitem" className="it danger" onClick={run(onRemove)} onMouseEnter={() => subOpen && closeSub()}><UserMinus size={16} />Retirar do campo<span className="z-kbd">Del</span></button>
            </>}
        </div>

        {subOpen && (
            <div
                ref={subRef}
                role="menu"
                aria-label={onField ? 'Quem entra' : 'Quem sai'}
                onKeyDown={onSubKey}
                onContextMenu={e => e.preventDefault()}
                className="z-menu fixed flex max-h-[min(420px,calc(100dvh-16px))] flex-col"
                style={{ left: 0, top: 0, width: SUB_W, visibility: 'hidden' }}
            >
                <p className="z-caption px-2.5 pb-2 pt-1.5 !font-semibold">
                    {onField ? <>Sai <b className="font-extrabold text-z-text">{player.number} {player.name}</b>. Quem entra?</> : <>Entra <b className="font-extrabold text-z-text">{player.number} {player.name}</b>. Quem sai?</>}
                </p>
                <label className="z-input sm mb-1.5">
                    <Search size={15} />
                    <input
                        ref={searchRef}
                        value={query}
                        onChange={e => { setQuery(e.target.value); setActive(0); }}
                        placeholder={onField ? 'Nome ou número no banco' : 'Nome ou número do titular'}
                        aria-label="Buscar jogador"
                    />
                </label>
                <div className="min-h-0 flex-1 overflow-y-auto">
                    {list.length === 0 ? (
                        <p className="z-caption px-2.5 py-3">{candidates.length === 0 ? (onField ? 'Banco vazio.' : 'Nenhum titular em campo.') : 'Nenhum jogador encontrado.'}</p>
                    ) : list.map((p, i) => (
                        <button
                            key={p.id}
                            type="button"
                            role="menuitem"
                            onMouseEnter={() => setActive(i)}
                            onClick={() => pick(p)}
                            className={`it ${i === activeIndex ? 'is-active' : ''}`}
                        >
                            <PlayerBadge number={p.number} color={teamColor} bgColor={teamBgColor} bench={onField} />
                            <span className="min-w-0 flex-1 truncate">{p.name}</span>
                        </button>
                    ))}
                </div>
                <hr />
                <div className="z-caption flex gap-3 px-2.5 pb-1">
                    <span><span className="z-kbd">Enter</span> confirma</span><span><span className="z-kbd">Esc</span> volta</span>
                </div>
            </div>
        )}
    </>, document.body);
}
