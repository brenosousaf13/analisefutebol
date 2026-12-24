import { Image as ImageIcon, Play } from 'lucide-react';
import {
    KIND_LABEL, competitionLabel, formatDay, formatRelative,
    type AnotacaoItem, type LibraryItem, type MidiaItem, type PartidaItem, type SortKey,
} from '../../utils/libraryModel';
import { Checkbox, Crest, PlayerAvatar } from './ui';
import { isSingleTeam } from '../../utils/singleTeam';
import { detailText, linkedText, matchTitle, providerLabel, scoreText } from './helpers';
import { ItemMenu, type MenuEntry } from './Menus';

/** Linhas do campo (decoração das capas e da miniatura da lista). */
export function PitchLines() {
    return (
        <svg className="lib-lines" viewBox="0 0 105 62" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <g fill="none" stroke="var(--pitch-line)" strokeWidth=".6">
                <rect x="3" y="3" width="99" height="56" />
                <line x1="52.5" y1="3" x2="52.5" y2="59" />
                <circle cx="52.5" cy="31" r="8" />
                <rect x="3" y="13" width="14" height="36" /><rect x="88" y="13" width="14" height="36" />
                <rect x="3" y="23" width="5" height="16" /><rect x="97" y="23" width="5" height="16" />
            </g>
        </svg>
    );
}

/* ───────────── capas ───────────── */

/** Capa de uma partida: miniatura salva ou campo com os dois escudos e o placar. */
export function AnalysisCover({ analysis: a }: { analysis: PartidaItem['analysis'] }) {
    if (a.thumbnail_url) return <img src={a.thumbnail_url} alt="" loading="lazy" decoding="async" />;
    const score = scoreText(a);
    return (
        <span className="lib-pitch">
            <PitchLines />
            <span className="lib-pitch-teams">
                <Crest logo={a.home_team_logo} name={a.home_team_name} size={48} />
                {score && <span className="lib-score z-tnum">{score}</span>}
                {!isSingleTeam(a.away_team_name) && <Crest logo={a.away_team_logo} name={a.away_team_name} size={48} />}
            </span>
        </span>
    );
}

function PartidaCover({ item }: { item: PartidaItem }) {
    return <AnalysisCover analysis={item.analysis} />;
}

function MediaCover({ item }: { item: MidiaItem }) {
    const m = item.media;
    const image = m.kind === 'image' ? m.url : m.thumbnail_url;
    return (
        <>
            {image ? <img src={image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <span className="lib-vid" />}
            {m.kind === 'video' && <span className="lib-vid-play" aria-hidden="true"><Play size={20} fill="currentColor" /></span>}
        </>
    );
}

export function ItemThumb({ item }: { item: LibraryItem }) {
    if (item.kind === 'anotacao') return <PlayerAvatar playerId={item.playerId} name={item.playerName} size={48} />;
    if (item.kind === 'midia') {
        const m = item.media;
        const image = m.kind === 'image' ? m.url : m.thumbnail_url;
        return (
            <span className="lib-thumb" aria-hidden="true">
                {image ? <img src={image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <span className="lib-vid" />}
                {m.kind === 'video' && <span className="lib-thumb-play"><Play size={12} fill="currentColor" /></span>}
            </span>
        );
    }
    const a = item.analysis;
    return (
        <span className="lib-thumb is-pitch" aria-hidden="true">
            {a.thumbnail_url ? <img src={a.thumbnail_url} alt="" loading="lazy" decoding="async" /> : (
                <span className="lib-thumb-crests">
                    <Crest logo={a.home_team_logo} name={a.home_team_name} size={20} />
                    {!isSingleTeam(a.away_team_name) && <Crest logo={a.away_team_logo} name={a.away_team_name} size={20} />}
                </span>
            )}
        </span>
    );
}

function KindBadge({ item }: { item: LibraryItem }) {
    if (item.kind === 'midia') {
        return (
            <span className="kind">
                <span className="z-badge onmedia">
                    {item.media.kind === 'image' ? <><ImageIcon size={12} />Imagem</> : <><Play size={12} fill="currentColor" />Vídeo</>}
                </span>
            </span>
        );
    }
    return null;
}

/* ───────────── card da grade (z-card) ───────────── */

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

export function ItemCard({ item, selected, checked, selectable, partidaTitle, onSelect, onOpen, onCheck }: ItemViewProps) {
    const linked = linkedText(item, partidaTitle);
    const when = formatDay(item.createdAt);
    const classes = `z-card lib-card${selected ? ' on' : ''}${checked ? ' is-checked' : ''}`;

    return (
        <li className={classes}>
            <button type="button" className="lib-card-main" onClick={onSelect} onDoubleClick={onOpen} aria-pressed={selected}>
                {item.kind === 'anotacao' ? <NoteBody item={item} when={when} /> : (
                    <>
                        <span className="cv">
                            {item.kind === 'partida' ? <PartidaCover item={item} /> : <MediaCover item={item} />}
                        </span>
                        <span className="bd">
                            <span className="tt">{item.kind === 'partida' ? matchTitle(item.analysis) : item.title}</span>
                            {item.kind === 'partida'
                                ? <MatchMeta competition={competitionLabel(item)} when={when} />
                                : <span className="mt">{[providerLabel(item.media), item.analysisId ? linked : when].join(' · ')}</span>}
                        </span>
                    </>
                )}
            </button>
            <KindBadge item={item} />
            {selectable && <span className="lib-card-check"><Checkbox checked={checked} onChange={onCheck} label={`Selecionar ${item.title}`} /></span>}
        </li>
    );
}

/** "Competição · data" de uma partida: a competição vem antes e, se não couber, é ela que encurta; a data fica sempre inteira. */
export function MatchMeta({ competition, when }: { competition: string; when: string }) {
    return (
        <span className="mt lib-match-meta">
            {competition && <><span className="c" title={competition}>{competition}</span><span aria-hidden="true">·</span></>}
            <span className="d">{when}</span>
        </span>
    );
}

function NoteBody({ item, when }: { item: AnotacaoItem; when: string }) {
    const match = item.opponentName ? `${item.teamName} × ${item.opponentName}` : item.teamName;
    return (
        <>
            <span className="nt">
                <b className="lib-note-who">
                    <PlayerAvatar playerId={item.playerId} name={item.playerName} size={64} />
                    <span className="lib-note-name">{item.playerName}</span>
                </b>
                <span className="lib-note-text">{item.noteText}</span>
            </span>
            <span className="bd">
                <span className="mt">{[match, when].filter(Boolean).join(' · ')}</span>
            </span>
        </>
    );
}

/* ───────────── linha da lista (z-row) ───────────── */

export function ListHeader({ sort, onSort, allChecked, someChecked, onCheckAll, canSelect }: {
    sort: SortKey; onSort: (sort: SortKey) => void; allChecked: boolean; someChecked: boolean; onCheckAll: (checked: boolean) => void; canSelect: boolean;
}) {
    return (
        <div className="lib-row is-head z-lbl">
            <span className="lib-col-check">{canSelect && <Checkbox checked={allChecked || someChecked} onChange={onCheckAll} label="Selecionar todos os itens visíveis" />}</span>
            <span />
            <span><button type="button" className={`lib-sort${sort === 'nome' ? ' is-on' : ''}`} onClick={() => onSort('nome')}>Análise{sort === 'nome' ? ' ↓' : ''}</button></span>
            <span className="lib-col-extra lib-col-comp">Competição</span>
            <span className="lib-col-extra"><button type="button" className={`lib-sort${sort === 'edicao' ? ' is-on' : ''}`} onClick={() => onSort('edicao')}>Editado{sort === 'edicao' ? ' ↓' : ''}</button></span>
            <span />
        </div>
    );
}

export function ItemRow({ item, selected, checked, selectable, menu, onSelect, onOpen, onCheck }: ItemViewProps) {
    const detail = detailText(item);
    const subline = [KIND_LABEL[item.kind], competitionLabel(item), formatRelative(item.updatedAt)].filter(Boolean).join(' · ');
    const name = item.kind === 'partida' ? matchTitle(item.analysis) : item.title;
    return (
        <div
            role="group" aria-label={item.title} tabIndex={0} data-lib-row
            className={`z-row hoverable lib-row${selected ? ' on' : ''}`}
            aria-current={selected ? 'true' : undefined}
            onClick={onSelect} onDoubleClick={onOpen}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(); } }}
        >
            <span className="lib-col-check">{selectable && <Checkbox checked={checked} onChange={onCheck} label={`Selecionar ${item.title}`} />}</span>
            <ItemThumb item={item} />
            {item.kind === 'anotacao' ? (
                <div className="lib-cell name" title={item.noteText}>
                    <span className="lib-row-who">
                        <span className="lib-row-player">{item.playerName}</span>
                        <small>{item.number ? `#${item.number} · ` : ''}{item.teamName}</small>
                    </span>
                    <small className="lib-row-line">{item.noteText}</small>
                </div>
            ) : (
                <div className="lib-cell name" title={name}>
                    {name}
                    {detail && <small className="lib-desktop-only">{detail}</small>}
                    <small className="lib-subline">{subline}</small>
                </div>
            )}
            <span className="lib-cell lib-col-extra lib-col-comp">{competitionLabel(item) || '—'}</span>
            <span className="lib-cell lib-col-extra">{formatRelative(item.updatedAt)}</span>
            <ItemMenu entries={menu} name={item.title} className="lib-row-menu" />
        </div>
    );
}
