import { useState } from 'react';
import TeamSelection from './TeamSelection';
import type { ApiTeam } from '../types/api-football';
import { Calendar, Clock, PlusCircle } from 'lucide-react';

interface MatchBuilderProps {
    onCreate: (data: any) => void;
    onCancel: () => void;
    isCreating: boolean;
}

export default function MatchBuilder({ onCreate, onCancel, isCreating }: MatchBuilderProps) {
    const [homeTeam, setHomeTeam] = useState<ApiTeam | null>(null);
    const [awayTeam, setAwayTeam] = useState<ApiTeam | null>(null);
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [time, setTime] = useState('16:00');

    const handleCreate = () => {
        if (!homeTeam || !awayTeam) return;

        onCreate({
            homeTeam,
            awayTeam,
            matchDate: date,
            matchTime: time
        });
    };

    const isValid = homeTeam && awayTeam && date && time;

    return (
        <div className="flex flex-col h-full">
            <div className="flex-1 overflow-y-auto p-1">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <TeamSelection
                        label="Mandante"
                        onSelect={setHomeTeam}
                    />
                    <TeamSelection
                        label="Visitante"
                        onSelect={setAwayTeam}
                    />
                </div>

                <div className="mb-6 rounded-lg border border-z-sep bg-z-fill-subtle p-4">
                    <h3 className="z-lbl m-0 mb-4">Dados da partida</h3>
                    <div className="grid grid-cols-2 gap-4">
                        <label className="z-field">
                            <span>Data</span>
                            <span className="z-input">
                                <Calendar size={16} />
                                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                            </span>
                        </label>
                        <label className="z-field">
                            <span>Horário</span>
                            <span className="z-input">
                                <Clock size={16} />
                                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                            </span>
                        </label>
                    </div>
                </div>
            </div>

            <div className="mt-auto flex shrink-0 gap-2 border-t border-z-sep pt-4">
                <button type="button" onClick={onCancel} className="z-btn secondary lg flex-1">
                    Cancelar
                </button>
                <button
                    type="button"
                    onClick={handleCreate}
                    disabled={!isValid || isCreating}
                    className="z-btn primary lg flex-[2]"
                >
                    {isCreating ? (
                        <><span className="spin" />Criando análise…</>
                    ) : (
                        <><PlusCircle size={16} />Criar partida</>
                    )}
                </button>
            </div>
        </div>
    );
}
