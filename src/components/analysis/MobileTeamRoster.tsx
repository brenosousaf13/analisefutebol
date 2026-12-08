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
    const row = 'z-row !min-h-[48px] !gap-3 active:bg-z-fill-hover';
    const section = 'z-lbl px-2.5 pb-1.5 pt-4';
    const action = 'z-btn secondary sm flex-1 !h-10';

    return <div className="px-2 pb-4 pt-2">
        <button type="button" onClick={onCoach} className={row}>
            <CoachBadge size={30} name={coachName} />
            <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold text-z-text">{coachName || 'Técnico não informado'}</span>
                <span className="z-caption block">Técnico{hasNote(coachNote) ? ' · com anotação' : ''}</span>
            </span>
            <NotebookPen size={16} className="shrink-0 text-z-text-3" />
        </button>

        <div className={section}>Em campo · {starters.length}</div>
        <ul>
            {starters.map(player => <li key={player.id}>
                <button type="button" onClick={() => onOpenPlayer(player)} className={row}>
                    <PlayerBadge number={player.number} color={color} bgColor={bgColor} size={30} />
                    <span className="nm text-[15px]">{player.name}</span>
                    {hasNote(player.note) && <span role="img" aria-label="Tem anotação" className="dot" />}
                    <ChevronRight size={16} className="shrink-0 text-z-text-3" />
                </button>
            </li>)}
        </ul>

        <div className={section}>Banco · {bench.length}</div>
        {bench.length === 0 && <p className="z-caption px-2.5 py-2">Nenhum reserva.</p>}
        <ul>
            {bench.map(player => {
                const open = openBench === player.id;
                return <li key={player.id} className={open ? 'rounded-lg bg-z-fill' : ''}>
                    <button type="button" aria-expanded={readOnly ? undefined : open} onClick={() => readOnly ? onOpenPlayer(player) : setOpenBench(open ? null : player.id)} className={row}>
                        <PlayerBadge number={player.number} color={color} bgColor={bgColor} size={30} bench />
                        <span className="nm text-[15px] text-z-text-2">{player.name}</span>
                        {hasNote(player.note) && <span role="img" aria-label="Tem anotação" className="dot" />}
                        <ChevronRight size={16} className={'shrink-0 text-z-text-3 transition-transform ' + (open ? 'rotate-90' : '')} />
                    </button>
                    {open && <div className="z14-entity-fade flex gap-1.5 px-2.5 pb-2.5">
                        {onPromote && <button type="button" onClick={() => { setOpenBench(null); onPromote(player); }} className={action}><ArrowUpToLine size={15} />Colocar em campo</button>}
                        {onSwap && <button type="button" onClick={() => { setOpenBench(null); onSwap(player); }} className={action}><ArrowRightLeft size={15} />Substituir titular</button>}
                        <button type="button" aria-label={'Anotar ' + player.name} onClick={() => { setOpenBench(null); onOpenPlayer(player); }} className={action + ' !flex-none !w-10 !px-0'}><NotebookPen size={15} /></button>
                    </div>}
                </li>;
            })}
        </ul>
    </div>;
}
