import React, { useState } from 'react';
import { X, Plus, Trash2, BellOff } from 'lucide-react';
import EventGlyph from './EventGlyph';

interface PlayerLite {
    id: number;
    name: string;
    number: number;
}

interface MatchEvent {
    id: string;
    type: 'goal' | 'yellow_card' | 'red_card' | 'substitution' | 'other';
    minute: number;
    playerName?: string;
    description?: string;
    team: 'home' | 'away';
}

interface EventsSidebarProps {
    isOpen: boolean;
    onClose: () => void;
    events: MatchEvent[];
    onAddEvent: (event: Omit<MatchEvent, 'id'>) => void;
    onRemoveEvent: (eventId: string) => void;
    homeTeam: string;
    awayTeam: string;
    // Player lists for dropdown
    homePlayers?: PlayerLite[];

    awayPlayers?: PlayerLite[];
    readOnly?: boolean;
}

const EventCard: React.FC<{ event: MatchEvent; onRemove: () => void; readOnly?: boolean }> = ({ event, onRemove, readOnly }) => (
    <div className="group flex items-start gap-3 rounded-lg border border-z-sep bg-z-fill-subtle p-3">
        <span className="pt-0.5 text-z-text-2"><EventGlyph type={event.type} size={18} /></span>
        <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
                <span className="z-tnum font-extrabold text-z-text">{event.minute}'</span>
                {event.playerName && (
                    <span className="truncate text-ui text-z-text-2">{event.playerName}</span>
                )}
            </div>
            {event.description && (
                <p className="z-caption m-0 mt-1 truncate">{event.description}</p>
            )}
        </div>

        {!readOnly && (
            <button
                type="button"
                onClick={onRemove}
                className="z-ibtn sm danger opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
                aria-label="Excluir evento"
            >
                <Trash2 size={16} />
            </button>
        )}
    </div>
);

const EventsSidebar: React.FC<EventsSidebarProps> = ({
    isOpen,
    onClose,
    events,
    onAddEvent,
    onRemoveEvent,
    homeTeam,
    awayTeam,

    homePlayers = [],
    awayPlayers = [],
    readOnly = false
}) => {
    const [showAddForm, setShowAddForm] = useState(false);
    const [newEvent, setNewEvent] = useState<Omit<MatchEvent, 'id'>>({
        type: 'goal',
        minute: 0,
        playerName: '',
        description: '',
        team: 'home'
    });
    const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');

    // Get current team players
    const currentTeamPlayers = newEvent.team === 'home' ? homePlayers : awayPlayers;

    const handleAdd = () => {
        if (newEvent.minute > 0) {
            // Get player name from selection if available
            const selectedPlayer = currentTeamPlayers.find(p => p.id.toString() === selectedPlayerId);
            const eventToAdd = {
                ...newEvent,
                playerName: selectedPlayer ? `${selectedPlayer.number} - ${selectedPlayer.name}` : newEvent.playerName
            };
            onAddEvent(eventToAdd);
            setNewEvent({ type: 'goal', minute: 0, playerName: '', description: '', team: 'home' });
            setSelectedPlayerId('');
            setShowAddForm(false);
        }
    };

    const handleTeamChange = (team: 'home' | 'away') => {
        setNewEvent({ ...newEvent, team });
        setSelectedPlayerId(''); // Reset player selection when team changes
    };

    const sortedEvents = [...events].sort((a, b) => a.minute - b.minute);

    return (
        <div className={`fixed inset-0 z-modal ${isOpen ? 'visible' : 'invisible'}`}>
            {/* Overlay */}
            <div
                className={`z-scrim !absolute transition-opacity duration-slow ${isOpen ? 'opacity-100' : 'opacity-0'}`}
                onClick={onClose}
            />

            {/* Sidebar Panel */}
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="events-sidebar-title"
                className={`
                absolute top-0 left-0 bottom-0 w-full sm:w-[450px] max-w-full sm:max-w-[calc(100vw-64px)]
                flex flex-col bg-z-pop border-r border-z-edge shadow-z-3 backdrop-blur-xl cursor-default text-z-text
                transform transition-transform duration-slow ease-in-out
                ${isOpen ? 'translate-x-0' : '-translate-x-full'}
            `}>

                {/* Header */}
                <div className="flex shrink-0 items-center justify-between border-b border-z-sep p-4">
                    <h2 id="events-sidebar-title" className="z-title-s">Eventos da partida</h2>
                    <button type="button" onClick={onClose} className="z-ibtn sm" aria-label="Fechar">
                        <X size={16} />
                    </button>
                </div>

                {/* Events List */}
                <div className="min-h-0 flex-1 overflow-y-auto p-4">
                    {events.length === 0 && !showAddForm ? (
                        <div className="z-empty mt-6">
                            <span className="ic"><BellOff size={22} /></span>
                            <b>Sem eventos registrados</b>
                            <p>{readOnly ? 'Esta análise não tem eventos.' : 'Adicione gols, cartões e substituições da partida.'}</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {sortedEvents.map(event => (
                                <EventCard
                                    key={event.id}
                                    event={event}
                                    onRemove={() => onRemoveEvent(event.id)}
                                    readOnly={readOnly}
                                />
                            ))}
                        </div>
                    )}

                    {/* Add Event Form */}
                    {showAddForm && (
                        <div className="mt-4 flex flex-col gap-4 rounded-lg border border-z-sep bg-z-fill-subtle p-4">
                            {/* Event Type */}
                            <label className="z-field">
                                <span>Tipo de evento</span>
                                <select
                                    value={newEvent.type}
                                    onChange={(e) => setNewEvent({ ...newEvent, type: e.target.value as MatchEvent['type'] })}
                                    className="z-input"
                                >
                                    <option value="goal">Gol</option>
                                    <option value="yellow_card">Cartão amarelo</option>
                                    <option value="red_card">Cartão vermelho</option>
                                    <option value="substitution">Substituição</option>
                                    <option value="other">Outro</option>
                                </select>
                            </label>

                            <div className="grid grid-cols-2 gap-3">
                                {/* Minute */}
                                <label className="z-field">
                                    <span>Minuto</span>
                                    <input
                                        type="number"
                                        value={newEvent.minute || ''}
                                        onChange={(e) => setNewEvent({ ...newEvent, minute: parseInt(e.target.value) || 0 })}
                                        className="z-input z-tnum"
                                        placeholder="45"
                                        min="0"
                                        max="120"
                                    />
                                </label>

                                {/* Team Selection */}
                                <div className="z-field">
                                    <span>Time</span>
                                    <div className="z-seg stretch" role="group" aria-label="Time">
                                        <button type="button" aria-pressed={newEvent.team === 'home'} onClick={() => handleTeamChange('home')} className="min-w-0 !px-2">
                                            <span className="truncate">{homeTeam}</span>
                                        </button>
                                        <button type="button" aria-pressed={newEvent.team === 'away'} onClick={() => handleTeamChange('away')} className="min-w-0 !px-2">
                                            <span className="truncate">{awayTeam}</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Player Selection - DROPDOWN */}
                            <label className="z-field">
                                <span>Jogador</span>
                                {currentTeamPlayers.length > 0 ? (
                                    <select
                                        value={selectedPlayerId}
                                        onChange={(e) => setSelectedPlayerId(e.target.value)}
                                        className="z-input"
                                    >
                                        <option value="">Escolha um jogador</option>
                                        {currentTeamPlayers.map(player => (
                                            <option key={player.id} value={player.id}>
                                                {player.number} · {player.name}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        value={newEvent.playerName || ''}
                                        onChange={(e) => setNewEvent({ ...newEvent, playerName: e.target.value })}
                                        className="z-input"
                                        placeholder="Nome do jogador"
                                    />
                                )}
                            </label>

                            {/* Description */}
                            <label className="z-field">
                                <span>Descrição (opcional)</span>
                                <input
                                    type="text"
                                    value={newEvent.description || ''}
                                    onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                                    className="z-input"
                                    placeholder="Ex.: gol de cabeça, falta"
                                />
                            </label>

                            {/* Actions */}
                            <div className="flex gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowAddForm(false);
                                        setSelectedPlayerId('');
                                    }}
                                    className="z-btn ghost flex-1"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    onClick={handleAdd}
                                    disabled={newEvent.minute <= 0}
                                    className="z-btn primary flex-1"
                                >
                                    Adicionar
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Add Button */}
                {!showAddForm && !readOnly && (
                    <div className="shrink-0 border-t border-z-sep p-4">
                        <button type="button" onClick={() => setShowAddForm(true)} className="z-btn primary lg w-full">
                            <Plus size={16} />
                            Adicionar evento
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default EventsSidebar;
export type { MatchEvent, PlayerLite };
