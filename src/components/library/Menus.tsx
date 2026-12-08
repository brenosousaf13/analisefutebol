import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, Film, MoreHorizontal, Plus, Search, SlidersHorizontal, Swords } from 'lucide-react';
import {
    DEFAULT_PREFS, GROUP_LABEL, SORT_LABEL, TAB_LABEL, normalize,
    type FilterOption, type GroupKey, type LibraryPrefs, type SortKey, type TabKey,
} from '../../utils/libraryModel';
import { Popover } from './ui';

/* ───────────── abas (z-seg) ───────────── */

const TAB_ORDER: TabKey[] = ['tudo', 'partidas', 'midias', 'anotacoes'];

export function Tabs({ value, onChange }: { value: TabKey; onChange: (tab: TabKey) => void }) {
    const move = (e: React.KeyboardEvent, index: number) => {
        const next = e.key === 'ArrowRight' ? index + 1 : e.key === 'ArrowLeft' ? index - 1 : null;
        if (next === null) return;
        e.preventDefault();
        const tab = TAB_ORDER[(next + TAB_ORDER.length) % TAB_ORDER.length];
        onChange(tab);
        requestAnimationFrame(() => document.getElementById(`lib-tab-${tab}`)?.focus());
    };
    return (
        <div className="z-seg" role="tablist" aria-label="Tipo de item">
            {TAB_ORDER.map((tab, i) => (
                <button
                    key={tab} id={`lib-tab-${tab}`} type="button" role="tab"
                    aria-selected={value === tab} tabIndex={value === tab ? 0 : -1}
                    onClick={() => onChange(tab)} onKeyDown={e => move(e, i)}
                >
                    {TAB_LABEL[tab]}
                </button>
            ))}
        </div>
    );
}

/* ───────────── filtros ───────────── */

function OptionList({ options, selected, onChange, searchable, empty }: {
    options: FilterOption[]; selected: string[]; onChange: (values: string[]) => void; searchable?: boolean; empty: string;
}) {
    const [term, setTerm] = useState('');
    const shown = useMemo(() => {
        const q = normalize(term);
        return q ? options.filter(o => normalize(o.label).includes(q)) : options;
    }, [options, term]);
    const toggle = (value: string) => onChange(selected.includes(value) ? selected.filter(v => v !== value) : [...selected, value]);

    return (
        <>
            {searchable && (
                <label className="z-input sm lib-pop-search">
                    <Search size={15} />
                    <input value={term} onChange={e => setTerm(e.target.value)} placeholder="Buscar" aria-label="Buscar na lista" autoComplete="off" />
                </label>
            )}
            <div className="lib-pop-list">
                {shown.length === 0 && <p className="z-caption lib-pop-empty">{options.length === 0 ? empty : 'Nada encontrado.'}</p>}
                {shown.map(o => (
                    <label key={o.value} className="it lib-opt">
                        <input type="checkbox" className="z-check" checked={selected.includes(o.value)} onChange={() => toggle(o.value)} />
                        <span className="lib-opt-label">{o.label}</span>
                        <span className="sub z-tnum">{o.count}</span>
                    </label>
                ))}
            </div>
        </>
    );
}

function summary(label: string, options: FilterOption[], selected: string[]): string {
    if (selected.length === 0) return label;
    if (selected.length === 1) return `${label}: ${options.find(o => o.value === selected[0])?.label ?? selected[0]}`;
    return `${label} · ${selected.length}`;
}

export function FilterMenu({ label, options, selected, onChange, empty }: {
    label: string; options: FilterOption[]; selected: string[]; onChange: (values: string[]) => void; empty: string;
}) {
    return (
        <Popover
            label={`Filtrar por ${label.toLowerCase()}`}
            trigger={({ open, toggle }) => (
                <button type="button" className={`z-chip${selected.length ? ' on' : ''}`} onClick={toggle} aria-haspopup="dialog" aria-expanded={open}>
                    {summary(label, options, selected)} <ChevronDown size={14} />
                </button>
            )}
        >
            {() => (
                <>
                    <OptionList options={options} selected={selected} onChange={onChange} searchable={options.length > 8} empty={empty} />
                    {selected.length > 0 && (
                        <div className="lib-pop-foot"><button type="button" className="z-btn ghost sm" onClick={() => onChange([])}>Limpar</button></div>
                    )}
                </>
            )}
        </Popover>
    );
}

/** No celular os tres filtros ficam juntos numa folha de baixo. */
export function MobileFilters({ groups, activeCount, onClear }: {
    groups: Array<{ label: string; options: FilterOption[]; selected: string[]; onChange: (values: string[]) => void; empty: string }>;
    activeCount: number;
    onClear: () => void;
}) {
    return (
        <Popover
            label="Filtros"
            trigger={({ open, toggle }) => (
                <button type="button" className={`z-btn secondary sm${activeCount ? ' on' : ''}`} onClick={toggle} aria-haspopup="dialog" aria-expanded={open}>
                    <SlidersHorizontal size={15} /> Filtros{activeCount ? ` · ${activeCount}` : ''}
                </button>
            )}
        >
            {close => (
                <>
                    {groups.map(g => (
                        <div key={g.label}>
                            <div className="z-lbl">{g.label}</div>
                            <OptionList options={g.options} selected={g.selected} onChange={g.onChange} empty={g.empty} />
                        </div>
                    ))}
                    <div className="lib-pop-foot">
                        <button type="button" className="z-btn ghost sm" onClick={onClear} disabled={activeCount === 0}>Limpar filtros</button>
                        <button type="button" className="z-btn primary sm" onClick={close}>Concluir</button>
                    </div>
                </>
            )}
        </Popover>
    );
}

/* ───────────── visualização ───────────── */

function Radio({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: ReactNode }) {
    return (
        <button type="button" role="menuitemradio" aria-checked={checked} className="it" onClick={onClick}>
            <span className={`z-radio${checked ? ' on' : ''}`} aria-hidden="true" /> {children}
        </button>
    );
}

export function ViewMenu({ prefs, onChange }: { prefs: LibraryPrefs; onChange: (prefs: LibraryPrefs) => void }) {
    const changed = prefs.sort !== DEFAULT_PREFS.sort || prefs.group !== DEFAULT_PREFS.group;
    return (
        <Popover
            label="Visualização" align="end"
            trigger={({ open, toggle }) => (
                <button type="button" className={`z-btn secondary sm${changed ? ' on' : ''}`} onClick={toggle} aria-haspopup="dialog" aria-expanded={open}>
                    <SlidersHorizontal size={15} /> <span className="lib-btn-label">Visualização</span>
                </button>
            )}
        >
            {close => (
                <div role="menu">
                    <div className="z-lbl">Ordenar por</div>
                    {(Object.keys(SORT_LABEL) as SortKey[]).map(key => (
                        <Radio key={key} checked={prefs.sort === key} onClick={() => onChange({ ...prefs, sort: key })}>{SORT_LABEL[key]}</Radio>
                    ))}
                    <div className="z-lbl">Agrupar por</div>
                    {(Object.keys(GROUP_LABEL) as GroupKey[]).map(key => (
                        <Radio key={key} checked={prefs.group === key} onClick={() => onChange({ ...prefs, group: key })}>{GROUP_LABEL[key]}</Radio>
                    ))}
                    <div className="lib-pop-foot">
                        <button type="button" className="z-btn ghost sm" disabled={!changed} onClick={() => onChange({ ...prefs, sort: DEFAULT_PREFS.sort, group: DEFAULT_PREFS.group })}>Restaurar padrão</button>
                        <button type="button" className="z-btn secondary sm" onClick={close}>Fechar</button>
                    </div>
                </div>
            )}
        </Popover>
    );
}

/* ───────────── + Novo ───────────── */

export function NewMenu({ onNewAnalysis, onNewMedia }: { onNewAnalysis: () => void; onNewMedia: () => void }) {
    return (
        <Popover
            label="Criar" align="end"
            trigger={({ open, toggle }) => (
                <button type="button" className="z-btn primary" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label="Novo">
                    <Plus size={16} strokeWidth={2.5} /><span className="lib-btn-label">Novo</span>
                    <ChevronDown size={14} className="lib-btn-label" />
                </button>
            )}
        >
            {close => (
                <div role="menu">
                    <button type="button" role="menuitem" className="it lib-menu-rich" onClick={() => { close(); onNewAnalysis(); }}>
                        <Swords size={17} />
                        <span><b>Análise de partida</b><small>Escolher uma partida ou criar uma personalizada</small></span>
                    </button>
                    <button type="button" role="menuitem" className="it lib-menu-rich" onClick={() => { close(); onNewMedia(); }}>
                        <Film size={17} />
                        <span><b>Mídia</b><small>Colar um link de vídeo ou enviar uma imagem</small></span>
                    </button>
                </div>
            )}
        </Popover>
    );
}

/* ───────────── menu ⋯ de cada item ───────────── */

export interface MenuEntry { label: string; icon: ReactNode; onClick: () => void; danger?: boolean }

export function ItemMenu({ entries, name, className, up, triggerClassName = 'z-ibtn sm' }: {
    entries: MenuEntry[]; name: string; className?: string; up?: boolean; triggerClassName?: string;
}) {
    if (entries.length === 0) return null;
    return (
        <Popover
            label={`Ações de ${name}`} align="end" className={className} up={up}
            trigger={({ open, toggle }) => (
                <button type="button" className={triggerClassName} onClick={e => { e.stopPropagation(); toggle(); }} aria-haspopup="menu" aria-expanded={open} aria-label={`Ações de ${name}`}>
                    <MoreHorizontal size={18} />
                </button>
            )}
        >
            {close => (
                <div role="menu" onClick={e => e.stopPropagation()}>
                    {entries.map(entry => (
                        <button key={entry.label} type="button" role="menuitem" className={`it${entry.danger ? ' danger' : ''}`} onClick={() => { close(); entry.onClick(); }}>
                            {entry.icon} {entry.label}
                        </button>
                    ))}
                </div>
            )}
        </Popover>
    );
}
