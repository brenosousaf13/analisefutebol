import { Trash2, Plus, Maximize2 } from 'lucide-react';
import type { EventType } from './AddEventModal';
import EventGlyph from './EventGlyph';
export interface MatchEvent {
    id: string;
    type: EventType;
    minute: number;
    team: 'home' | 'away' | null;
    player_name?: string;
    secondary_player_name?: string;
    details?: { info: string };
    notes?: string;
    analysis_id?: string;
}

interface MatchTimelineProps {
    events: MatchEvent[];
    onAddClick: () => void;
    onDeleteEvent: (id: string) => void;
    onExpand: () => void;
    readOnly?: boolean;
}

const MatchTimeline: React.FC<MatchTimelineProps> = ({ events, onAddClick, onDeleteEvent, onExpand, readOnly = false }) => {

    const sortedEvents = [...events].sort((a, b) => b.minute - a.minute);

    const labelOf = (type: EventType) => ({
        goal: 'Gol',
        yellow_card: 'Cartão amarelo',
        red_card: 'Cartão vermelho',
        substitution: 'Substituição',
        var: 'VAR',
        start: 'Início de jogo',
        end: 'Fim de jogo',
        interval: 'Intervalo',
        injury: 'Lesão',
    } as Record<string, string>)[type] ?? '';

    return (
        <div className="flex h-full flex-col overflow-hidden rounded-lg border border-z-sep bg-z-fill-subtle">
            {/* Header Top Bar */}
            <div className="flex items-center justify-between border-b border-z-sep px-3 py-2">
                <h3 className="z-lbl m-0">Eventos da partida</h3>
                <div className="flex items-center gap-1">
                    <button type="button" onClick={onExpand} className="z-ibtn sm" title="Expandir eventos" aria-label="Expandir eventos">
                        <Maximize2 size={16} />
                    </button>
                    {!readOnly && (
                        <button type="button" onClick={onAddClick} className="z-ibtn sm" title="Adicionar evento" aria-label="Adicionar evento">
                            <Plus size={16} />
                        </button>
                    )}
                </div>
            </div>

            {/* Timeline Area (Content) */}
            <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {sortedEvents.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-ui text-z-text-3">
                        Nenhum evento registrado.
                    </div>
                ) : (
                    sortedEvents.map((event) => (
                        <div key={event.id} className="group relative flex items-start gap-3 rounded-md p-2.5 transition-colors duration-fast hover:bg-z-fill-hover">
                            {/* Minute */}
                            <div className="z-tnum min-w-[28px] pt-0.5 text-right text-caption font-extrabold text-z-text-2">
                                {event.minute}'
                            </div>

                            {/* Icon */}
                            <div className="pt-0.5 text-z-text-2">
                                <EventGlyph type={event.type} size={14} />
                            </div>

                            {/* Content */}
                            <div className="min-w-0 flex-1 text-caption">
                                <div className="font-bold leading-tight text-z-text">{labelOf(event.type)}</div>

                                {/* Players */}
                                {event.player_name && (
                                    <div className="mt-0.5 font-semibold text-z-text-2">{event.player_name}</div>
                                )}

                                {/* Secondary Info */}
                                {(event.secondary_player_name || event.details?.info) && (
                                    <div className="mt-1 text-z-text-3">
                                        {event.type === 'substitution' && (
                                            <div className="flex flex-wrap items-center gap-1">
                                                <span>Sai: {event.player_name}</span>
                                                <span aria-hidden="true">·</span>
                                                <span>Entra: {event.secondary_player_name}</span>
                                            </div>
                                        )}
                                        {event.type === 'goal' && event.secondary_player_name && (
                                            <span className="block">Assistência: {event.secondary_player_name}</span>
                                        )}
                                        {event.details?.info && (
                                            <span className={event.type === 'substitution' ? 'hidden' : 'block'}>{event.details.info}</span>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Actions (Hover) */}
                            {!readOnly && (
                                <button
                                    type="button"
                                    onClick={() => window.confirm('Excluir evento?') && onDeleteEvent(event.id)}
                                    className="z-ibtn sm danger opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
                                    aria-label="Excluir evento"
                                >
                                    <Trash2 size={14} />
                                </button>
                            )}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default MatchTimeline;
