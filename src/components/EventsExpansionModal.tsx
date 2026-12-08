import React from 'react';
import { X, Trash2, Edit2, Plus } from 'lucide-react';
import type { MatchEvent } from './MatchTimeline';
import EventGlyph from './EventGlyph';

interface EventsExpansionModalProps {
    isOpen: boolean;
    onClose: () => void;
    events: MatchEvent[];
    onAddEvent: () => void;
    onEditEvent: (event: MatchEvent) => void;
    onDeleteEvent: (id: string) => void;
}

const EventsExpansionModal: React.FC<EventsExpansionModalProps> = ({
    isOpen, onClose, events, onAddEvent, onEditEvent, onDeleteEvent
}) => {
    if (!isOpen) return null;

    const sortedEvents = [...events].sort((a, b) => b.minute - a.minute);

    const getLabel = (type: string) => {
        switch (type) {
            case 'goal': return 'Gol';
            case 'yellow_card': return 'Cartão amarelo';
            case 'red_card': return 'Cartão vermelho';
            case 'substitution': return 'Substituição';
            case 'var': return 'VAR';
            case 'start': return 'Início de jogo';
            case 'end': return 'Fim de jogo';
            case 'interval': return 'Intervalo';
            case 'injury': return 'Lesão';
            default: return 'Evento';
        }
    };

    return (
        <div className="z-modal-layer" role="presentation">
            <div className="z-scrim" onClick={onClose} />
            <div className="z-modal md h-[80vh] max-h-[600px]" role="dialog" aria-modal="true" aria-labelledby="events-title">

                {/* Header */}
                <div className="mh">
                    <h2 id="events-title">Eventos da partida</h2>
                    <button type="button" onClick={onClose} className="z-ibtn sm close" aria-label="Fechar">
                        <X size={16} />
                    </button>
                </div>

                {/* Content */}
                <div className="mb flex flex-col gap-2">
                    {sortedEvents.length === 0 ? (
                        <div className="z-empty my-auto">
                            <b>Nenhum evento registrado</b>
                            <p>Adicione gols, cartões e substituições para montar a linha do tempo.</p>
                        </div>
                    ) : (
                        sortedEvents.map((event) => (
                            <div key={event.id} className="group relative flex gap-4 rounded-lg border border-z-sep bg-z-fill-subtle p-4 transition-colors duration-fast hover:bg-z-fill-hover">

                                {/* Minute */}
                                <div className="flex min-w-[52px] flex-col items-center justify-center gap-1.5 border-r border-z-sep pr-4 text-z-text-2">
                                    <div className="z-tnum text-title-s font-extrabold text-z-text">{event.minute}'</div>
                                    <EventGlyph type={event.type} size={18} />
                                </div>

                                {/* Info */}
                                <div className="flex min-w-0 flex-1 flex-col justify-center">
                                    <div className="flex items-center gap-2 text-body font-extrabold text-z-text">
                                        {getLabel(event.type)}
                                        {event.team && (
                                            <span className="z-badge neutral">{event.team === 'home' ? 'Casa' : 'Visitante'}</span>
                                        )}
                                    </div>

                                    {event.player_name && (
                                        <div className="mt-0.5 font-semibold text-z-text-2">{event.player_name}</div>
                                    )}

                                    {(event.secondary_player_name || event.details?.info) && (
                                        <div className="z-caption mt-1">
                                            {event.type === 'substitution' && (
                                                <div className="flex flex-col">
                                                    <span>Sai: {event.player_name}</span>
                                                    <span>Entra: {event.secondary_player_name}</span>
                                                </div>
                                            )}
                                            {event.type === 'goal' && event.secondary_player_name && (
                                                <span className="block">Assistência: {event.secondary_player_name}</span>
                                            )}
                                            {event.details?.info && event.type !== 'substitution' && (
                                                <span className="block">Obs.: {event.details.info}</span>
                                            )}
                                        </div>
                                    )}

                                    {event.notes && (
                                        <div className="z-caption mt-2 border-t border-z-sep pt-1">Nota: {event.notes}</div>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="flex flex-col justify-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                                    <button type="button" onClick={() => onEditEvent(event)} className="z-ibtn sm" title="Editar evento" aria-label="Editar evento">
                                        <Edit2 size={16} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => window.confirm('Excluir este evento?') && onDeleteEvent(event.id)}
                                        className="z-ibtn sm danger"
                                        title="Excluir evento"
                                        aria-label="Excluir evento"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Footer */}
                <div className="mf !justify-between items-center">
                    <span className="z-caption z-tnum">{events.length} {events.length === 1 ? 'evento' : 'eventos'}</span>
                    <button type="button" onClick={onAddEvent} className="z-btn primary">
                        <Plus size={16} />
                        Adicionar evento
                    </button>
                </div>

            </div>
        </div>
    );
};

export default EventsExpansionModal;
