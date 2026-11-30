import { Play } from 'lucide-react';
import {
    KIND_LABEL, competitionLabel, formatDay, formatRelative,
    type AnotacaoItem, type LibraryItem, type MidiaItem, type PartidaItem, type SortKey,
} from '../../utils/libraryModel';
import { Checkbox, Crest, PitchLines } from './ui';
import { detailText, initials, linkedText, providerLabel } from './helpers';
import { ItemMenu, type MenuEntry } from './Menus';

function scoreText(a: PartidaItem['analysis']): string {
    return a.home_score + a.away_score > 0 ? `${a.home_score} – ${a.away_score}` : '×';
}

/* ───────────── capas ───────────── */

function PartidaCover({ item }: { item: PartidaItem }) {
    const a = item.analysis;
    if (a.thumbnail_url) return <img src={a.thumbnail_url} alt="" loading="lazy" decoding="async" />;
    return (
        <div className="lib-pitch">
            <PitchLines />
            <div className="lib-pitch-teams">
                <Crest logo={a.home_team_logo} name={a.home_team_name} size={44} />
                <span className="lib-score">{scoreText(a)}</span>
                <Crest logo={a.away_team_logo} name={a.away_team_name} size={44} />
            </div>
        </div>
    );
}

function MediaCover({ item }: { item: MidiaItem }) {
    const m = item.media;
    const image = m.kind === 'image' ? m.url : m.thumbnail_url;
    return (
        <>
            {image ? <img src={image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <div className="lib-ph-video">{providerLabel(m)}</div>}
            {m.kind === 'video' && <span className="lib-play" aria-hidden="true"><Play size={18} fill="currentColor" /></span>}
        </>
    );
}

export function ItemThumb({ item }: { item: LibraryItem }) {
    if (item.kind === 'anotacao') return <span className="lib-thumb circ" aria-hidden="true">{initials(item.playerName)}</span>;
    if (item.kind === 'midia') {
        const m = item.media;
        const image = m.kind === 'image' ? m.url : m.thumbnail_url;
        return (
            <span className="lib-thumb" aria-hidden="true">
                {image && <img src={image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />}
                {m.kind === 'video' && <span className={`vid${image ? ' has-img' : ''}`}><Play size={14} fill="currentColor" /></span>}
            </span>
        );
    }
    const a = item.analysis;
    return (
        <span className="lib-thumb" aria-hidden="true">
            {a.thumbnail_url ? <img src={a.thumbnail_url} alt="" loading="lazy" decoding="async" /> : (
                <>
                    <PitchLines />
                    <span style={{ position: 'relative', display: 'flex', gap: 2 }}>
                        <Crest logo={a.home_team_logo} name={a.home_team_name} size={18} />
                        <Crest logo={a.away_team_logo} name={a.away_team_name} size={18} />
                    </span>
                </>
            )}
        </span>
    );
}

/* ───────────── card da grade ───────────── */

export interface ItemViewProps {
    item: LibraryItem;
    selected: boolean;
    checked: boolean;
    selectable: boolean;
    menu: MenuEntry[];
    partidaTitle: (id: string) => string | undefined;
    onSelect: () => void;
    onOpen: () => void;
    onCheck: (checked: boolean) => void;
}

export function ItemCard({ item, selected, checked, selectable, menu, partidaTitle, onSelect, onOpen, onCheck }: ItemViewProps) {
    const linked = linkedText(item, partidaTitle);
    const when = formatDay(item.createdAt);
    const classes = `lib-card${item.kind === 'anotacao' ? ' is-note' : ''}${selected ? ' is-selected' : ''}${checked ? ' is-checked' : ''}`;

    return (
        <li className={classes}>
            {selectable && <span className="lib-card-check"><Checkbox checked={checked} onChange={onCheck} label={`Selecionar ${item.title}`} /></span>}
            <button type="button" className="lib-card-main" onClick={onSelect} onDoubleClick={onOpen} aria-pressed={selected}>
                {item.kind === 'anotacao' ? <NoteBody item={item} when={when} partida={item.analysisId ? partidaTitle(item.analysisId) : undefined} /> : (
                    <>
                        <span className="lib-cover">
                            {item.kind === 'partida' ? <PartidaCover item={item} /> : <MediaCover item={item} />}
                            <span className="lib-kind">{item.kind === 'midia' ? (item.media.kind === 'image' ? 'Imagem' : 'Vídeo') : KIND_LABEL[item.kind]}</span>
                        </span>
                        <span className="lib-card-body">
                            <span className="lib-title">{item.title}</span>
                            <span className="lib-meta" style={{ display: 'block' }}>
                                {item.kind === 'partida'
                                    ? [competitionLabel(item), when].filter(Boolean).join(' · ')
                                    : [providerLabel(item.media), item.analysisId ? linked : when].join(' · ')}
                            </span>
                        </span>
                    </>
                )}
            </button>
            <ItemMenu entries={menu} name={item.title} className="lib-card-menu" />
        </li>
    );
}

function NoteBody({ item, when, partida }: { item: AnotacaoItem; when: string; partida?: string }) {
    return (
        <>
            <span className="lib-note-head">
                <span className="lib-avatar" aria-hidden="true">{initials(item.playerName)}</span>
                <span style={{ minWidth: 0 }}>
                    <span className="lib-title" style={{ WebkitLineClamp: 1 }}>{item.playerName}</span>
                    <span className="lib-meta" style={{ display: 'block' }}>{item.number ? `#${item.number} · ` : ''}{item.teamName}</span>
                </span>
            </span>
            <span className="lib-note-text">{item.noteText}</span>
            <span className="lib-note-foot">Anotação · {when}{partida ? ` · ${partida}` : ''}</span>
        </>
    );
}

/* ───────────── linha da lista ───────────── */

export function ListHeader({ sort, onSort, allChecked, someChecked, onCheckAll, canSelect }: {
    sort: SortKey; onSort: (sort: SortKey) => void; allChecked: boolean; someChecked: boolean; onCheckAll: (checked: boolean) => void; canSelect: boolean;
}) {
    return (
        <div className="lib-row is-head">
            <span className="lib-col-check">{canSelect && <Checkbox checked={allChecked || someChecked} onChange={onCheckAll} label="Selecionar todos os itens visíveis" />}</span>
            <span />
            <span><button type="button" className={`lib-sort${sort === 'nome' ? ' is-on' : ''}`} onClick={() => onSort('nome')}>Nome{sort === 'nome' ? ' ↓' : ''}</button></span>
            <span className="lib-col-extra">Tipo</span>
            <span className="lib-col-extra lib-col-linked">Ligado a</span>
            <span className="lib-col-extra lib-col-comp">Competição</span>
            <span className="lib-col-extra"><button type="button" className={`lib-sort${sort === 'edicao' ? ' is-on' : ''}`} onClick={() => onSort('edicao')}>Editado{sort === 'edicao' ? ' ↓' : ''}</button></span>
            <span />
        </div>
    );
}

export function ItemRow({ item, selected, checked, selectable, menu, partidaTitle, onSelect, onOpen, onCheck }: ItemViewProps) {
    const detail = detailText(item);
    const linked = linkedText(item, partidaTitle);
    const subline = [KIND_LABEL[item.kind], competitionLabel(item), formatRelative(item.updatedAt)].filter(Boolean).join(' · ');
    return (
        <div
            role="group" aria-label={item.title} tabIndex={0} data-lib-row
            className={`lib-row${selected ? ' is-selected' : ''}`}
            aria-current={selected ? 'true' : undefined}
            onClick={onSelect} onDoubleClick={onOpen}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(); } }}
        >
            <span className="lib-col-check">{selectable && <Checkbox checked={checked} onChange={onCheck} label={`Selecionar ${item.title}`} />}</span>
            <ItemThumb item={item} />
            <div className="lib-cell name" title={item.title}>
                {item.title}
                {detail && <small className="lib-desktop-only">{detail}</small>}
                <small className="lib-subline">{subline}</small>
            </div>
            <span className="lib-col-extra"><span className="lib-pill">{KIND_LABEL[item.kind]}</span></span>
            <span className="lib-cell lib-col-extra lib-col-linked" title={linked}>{linked}</span>
            <span className="lib-cell lib-col-extra lib-col-comp">{competitionLabel(item) || '—'}</span>
            <span className="lib-cell lib-col-extra">{formatRelative(item.updatedAt)}</span>
            <ItemMenu entries={menu} name={item.title} className="lib-row-menu" />
        </div>
    );
}