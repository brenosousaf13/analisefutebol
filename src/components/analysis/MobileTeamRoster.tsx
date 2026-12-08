import { useState } from 'react';
import { ArrowRightLeft, ArrowUpToLine, ChevronRight, NotebookPen } from 'lucide-react';
import type { Player } from '../../types/Player';
import PlayerBadge, { CoachBadge } from './PlayerBadge';
import { isEmptyHtml } from '../../utils/sanitizeHtml';

const hasNote = (note?: string) => !!note && !isEmptyHtml(note);

/**
 * Aba "Elenco" da folha do time no celular: técnico (abre as notas dele), em campo e banco.
 * Tocar num titular abre a folha do jogador; tocar num reserva mostra as ações dele logo abaixo.
 */
export default function MobileTeamRoster({ starters, bench, color, bgColor, coachName, coachNote, onCoach, onOpenPlayer, onPromote, onSwap, readOnly = false }: {
    starters: Player[];
    bench: Player[];
    color: string;
    bgColor: string;
    coachName: string;
    coachNote?: string;
    onCoach: () => void;
    onOpenPlayer: (player: Player) => void;
    onPromote?: (player: Player) => void;
    onSwap?: (player: Player) => void;
    readOnly?: boolean;
}) {
    const [openBench, setOpenBench] = useState<number | null>(null);
    const row = 'flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left transition-colors active:bg-surface-hover';
    const section = 'px-3 pb-1.5 pt-4 text-[11px] font-semibold uppercase tracking-[.06em] text-content-muted';
    const action = 'flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-control bg-surface-overlay px-2 text-[13px] font-semibold text-content-primary transition-colors active:bg-surface-hover';

    return <div className="px-2 pb-4 pt-2">
        <button type="button" onClick={onCoach} className={row}>
            <CoachBadge size={30} />
            <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-content-primary">{coachName || 'Técnico não informado'}</span>
                <span className="block text-xs text-content-muted">Técnico{hasNote(coachNote) ? ' · com anotação' : ''}</span>
            </span>
            <NotebookPen size={16} className="shrink-0 text-content-muted" />
        </button>

        <div className={section}>Em campo · {starters.length}</div>
        <ul>
            {starters.map(player => <li key={player.id}>
                <button type="button" onClick={() => onOpenPlayer(player)} className={row}>
                    <PlayerBadge number={player.number} color={color} bgColor={bgColor} size={30} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-content-primary">{player.name}</span>
                    {hasNote(player.note) && <NotebookPen aria-label="Tem anotação" size={15} className="shrink-0 text-content-muted" />}
                    <ChevronRight size={16} className="shrink-0 text-content-muted" />
                </button>
            </li>)}
        </ul>

        <div className={section}>Banco · {bench.length}</div>
        {bench.length === 0 && <p className="px-3 py-2 text-sm text-content-muted">Nenhum reserva.</p>}
        <ul>
            {bench.map(player => {
                const open = openBench === player.id;
                return <li key={player.id} className={open ? 'rounded-card bg-surface-raised' : ''}>
                    <button type="button" aria-expanded={readOnly ? undefined : open} onClick={() => readOnly ? onOpenPlayer(player) : setOpenBench(open ? null : player.id)} className={row}>
                        <PlayerBadge number={player.number} color={color} bgColor={bgColor} size={30} bench />
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-content-secondary">{player.name}</span>
                        {hasNote(player.note) && <NotebookPen aria-label="Tem anotação" size={15} className="shrink-0 text-content-muted" />}
                        <ChevronRight size={16} className={'shrink-0 text-content-muted transition-transform ' + (open ? 'rotate-90' : '')} />
                    </button>
                    {open && <div className="z14-entity-fade flex gap-1.5 px-3 pb-3">
                        {onPromote && <button type="button" onClick={() => { setOpenBench(null); onPromote(player); }} className={action}><ArrowUpToLine size={15} />Colocar em campo</button>}
                        {onSwap && <button type="button" onClick={() => { setOpenBench(null); onSwap(player); }} className={action}><ArrowRightLeft size={15} />Substituir titular</button>}
                        <button type="button" aria-label={'Anotar ' + player.name} onClick={() => { setOpenBench(null); onOpenPlayer(player); }} className={action + ' !flex-none px-3'}><NotebookPen size={15} /></button>
                    </div>}
                </li>;
            })}
        </ul>
    </div>;
}
