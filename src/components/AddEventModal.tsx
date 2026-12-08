import React, { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';

export type EventType = 'goal' | 'yellow_card' | 'red_card' | 'substitution' | 'interval' | 'start' | 'end' | 'var' | 'injury';

interface PlayerLite {
    id: number;
    name: string;
    number: number;
}

interface AddEventModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (event: any) => void;
    homeTeamName: string;
    awayTeamName: string;
    homePlayers: PlayerLite[];
    awayPlayers: PlayerLite[];
    homeSubstitutes: PlayerLite[];
    awaySubstitutes: PlayerLite[];
    initialData?: any; // For editing
}

const EVENT_TYPES: { type: EventType; label: string }[] = [
    { type: 'goal', label: 'Gol' },
    { type: 'yellow_card', label: 'Cartão amarelo' },
    { type: 'red_card', label: 'Cartão vermelho' },
    { type: 'substitution', label: 'Substituição' },
    { type: 'interval', label: 'Intervalo / fim do tempo' },
    { type: 'start', label: 'Início de jogo' },
    { type: 'end', label: 'Fim de jogo' },
    { type: 'var', label: 'VAR' },
    { type: 'injury', label: 'Lesão' },
];

const AddEventModal: React.FC<AddEventModalProps> = ({
    isOpen, onClose, onSave,
    // homeTeamName, awayTeamName, // Unused
    homePlayers, awayPlayers,
    homeSubstitutes, awaySubstitutes,
    initialData
}) => {
    // Initial State
    const [eventType, setEventType] = useState<EventType>('goal');
    const [minute, setMinute] = useState<string>('');
    const [team, setTeam] = useState<'home' | 'away'>('home');
    const [playerId, setPlayerId] = useState<string>('');
    const [secondaryPlayerId, setSecondaryPlayerId] = useState<string>(''); // Assist or Player IN
    const [details, setDetails] = useState<string>('');
    const [notes, setNotes] = useState<string>('');

    // Reset or Fill when opening
    useEffect(() => {
        if (isOpen) {
            if (initialData) {
                setEventType(initialData.type || 'goal');
                setMinute(initialData.minute?.toString() || '');
                setTeam(initialData.team || 'home');
                setPlayerId(initialData.player_id?.toString() || '');
                setSecondaryPlayerId(initialData.secondary_player_id?.toString() || '');
                setDetails(initialData.details?.info || '');
                setNotes(initialData.notes || '');
            } else {
                // Reset for new event
                setEventType('goal');
                setMinute('');
                setTeam('home');
                setPlayerId('');
                setSecondaryPlayerId('');
                setDetails('');
                setNotes('');
            }
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const currentTeamPlayers = team === 'home' ? homePlayers : awayPlayers;
    const currentTeamSubs = team === 'home' ? homeSubstitutes : awaySubstitutes;
    const allTeamPlayers = [...currentTeamPlayers, ...currentTeamSubs];

    const handleSubmit = () => {
        if (!minute && !['start', 'end', 'interval'].includes(eventType)) {
            alert('Informe o minuto do evento.');
            return;
        }

        const eventData = {
            type: eventType,
            minute: parseInt(minute) || 0,
            team: ['start', 'end', 'interval'].includes(eventType) ? null : team,
            player_id: playerId ? parseInt(playerId) : null,
            player_name: playerId ? allTeamPlayers.find(p => p.id === parseInt(playerId))?.name : null,
            secondary_player_id: secondaryPlayerId ? parseInt(secondaryPlayerId) : null,
            secondary_player_name: secondaryPlayerId ? allTeamPlayers.find(p => p.id === parseInt(secondaryPlayerId))?.name : null,
            details: { info: details },
            notes
        };

        onSave(eventData);
        onClose();
    };

    const needsTeam = !['start', 'end', 'interval'].includes(eventType);

    return (
        <div className="z-modal-layer" role="presentation">
            <div className="z-scrim" onClick={onClose} />
            <div className="z-modal sm !max-w-lg" role="dialog" aria-modal="true" aria-labelledby="add-event-title">

                {/* Header */}
                <div className="mh">
                    <h2 id="add-event-title">{initialData ? 'Editar evento' : 'Adicionar evento'}</h2>
                    <button type="button" onClick={onClose} className="z-ibtn sm close" aria-label="Fechar">
                        <X size={16} />
                    </button>
                </div>

                {/* Body */}
                <div className="mb flex flex-col gap-4">

                    {/* Event Type */}
                    <label className="z-field">
                        <span>Tipo de evento</span>
                        <select value={eventType} onChange={(e) => setEventType(e.target.value as EventType)} className="z-input">
                            {EVENT_TYPES.map(t => (
                                <option key={t.type} value={t.type}>{t.label}</option>
                            ))}
                        </select>
                    </label>

                    <div className="grid grid-cols-2 gap-4">
                        {/* Minute */}
                        <label className="z-field">
                            <span>Minuto</span>
                            <input
                                type="number"
                                value={minute}
                                onChange={(e) => setMinute(e.target.value)}
                                placeholder="Ex.: 45"
                                className="z-input z-tnum"
                            />
                        </label>

                        {/* Team Selection (if applicable) */}
                        {needsTeam && (
                            <div className="z-field">
                                <span>Time</span>
                                <div className="z-seg stretch" role="group" aria-label="Time">
                                    <button type="button" aria-pressed={team === 'home'} onClick={() => setTeam('home')}>Casa</button>
                                    <button type="button" aria-pressed={team === 'away'} onClick={() => setTeam('away')}>Visitante</button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Player Selection */}
                    {['goal', 'yellow_card', 'red_card', 'substitution', 'injury'].includes(eventType) && (
                        <label className="z-field">
                            <span>{eventType === 'substitution' ? 'Jogador que sai' : 'Jogador'}</span>
                            <select value={playerId} onChange={(e) => setPlayerId(e.target.value)} className="z-input">
                                <option value="">Escolha um jogador</option>
                                {allTeamPlayers.map(p => (
                                    <option key={p.id} value={p.id}>{p.number} · {p.name}</option>
                                ))}
                            </select>
                        </label>
                    )}

                    {/* Secondary Player (Assist or Sub IN) */}
                    {(eventType === 'goal' || eventType === 'substitution') && (
                        <label className="z-field">
                            <span>{eventType === 'substitution' ? 'Jogador que entra' : 'Assistência (opcional)'}</span>
                            <select value={secondaryPlayerId} onChange={(e) => setSecondaryPlayerId(e.target.value)} className="z-input">
                                <option value="">{eventType === 'substitution' ? 'Escolha um jogador' : 'Sem assistência'}</option>
                                {(eventType === 'substitution' ? currentTeamSubs : allTeamPlayers).map(p => (
                                    <option key={p.id} value={p.id}>{p.number} · {p.name}</option>
                                ))}
                            </select>
                        </label>
                    )}

                    {/* Specific Details Selects */}
                    {eventType === 'goal' && (
                        <label className="z-field">
                            <span>Tipo de gol</span>
                            <select value={details} onChange={(e) => setDetails(e.target.value)} className="z-input">
                                <option value="Normal">Normal</option>
                                <option value="Pênalti">Pênalti</option>
                                <option value="Falta">Falta</option>
                                <option value="Cabeça">Cabeça</option>
                                <option value="Contra">Gol contra</option>
                            </select>
                        </label>
                    )}

                    {eventType === 'yellow_card' && (
                        <label className="z-field">
                            <span>Motivo</span>
                            <select value={details} onChange={(e) => setDetails(e.target.value)} className="z-input">
                                <option value="Falta">Falta</option>
                                <option value="Reclamação">Reclamação</option>
                                <option value="Anti-jogo">Antijogo</option>
                                <option value="Mão na bola">Mão na bola</option>
                                <option value="Outro">Outro</option>
                            </select>
                        </label>
                    )}

                    {/* Notes */}
                    <label className="z-field">
                        <span>Observação (opcional)</span>
                        <input
                            type="text"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="z-input"
                            placeholder="Detalhes do lance"
                        />
                    </label>

                </div>

                {/* Footer */}
                <div className="mf">
                    <button type="button" onClick={onClose} className="z-btn ghost">Cancelar</button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={(!minute && needsTeam)}
                        className="z-btn primary"
                    >
                        <Save size={16} />
                        Salvar evento
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AddEventModal;
