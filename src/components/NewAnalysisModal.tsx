import { X, Upload, PlusCircle, ArrowLeft, Maximize, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { analysisService } from '../services/analysisService';
import { useState } from 'react';
import MatchBuilder from './MatchBuilder';
import { apiFootballService } from '../services/apiFootballService';
import type { ApiSquadPlayer } from '../types/api-football';

interface NewAnalysisModalProps {
    isOpen: boolean;
    onClose: () => void;
}

interface OptionCard {
    type: 'partida_api' | 'analise_completa' | 'importar';
    icon: React.ReactNode;
    title: string;
    description: string;
    available: boolean;
    fullWidth?: boolean;
}

export default function NewAnalysisModal({ isOpen, onClose }: NewAnalysisModalProps) {
    const navigate = useNavigate();
    const [isCreating, setIsCreating] = useState(false);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const [view, setView] = useState<'selection' | 'custom_form' | 'match_builder'>('selection');

    // Custom Form State
    const [customHome, setCustomHome] = useState('');
    const [customAway, setCustomAway] = useState('');
    const [customDate, setCustomDate] = useState(new Date().toISOString().split('T')[0]);
    const [customTime, setCustomTime] = useState('16:00');

    if (!isOpen) return null;

    const options: OptionCard[] = [
        {
            type: 'partida_api',
            icon: <Settings size={22} />,
            title: 'Montar partida',
            description: 'Selecione a liga e os times para analisar',
            available: true
        },
        {
            type: 'analise_completa',
            icon: <Maximize size={22} />,
            title: 'Análise completa',
            description: 'Tela cheia com escalações e reservas',
            available: true
        },
        {
            type: 'importar',
            icon: <Upload size={22} />,
            title: 'Importar análise',
            description: 'Importe de arquivo ou link compartilhado',
            available: false,
            fullWidth: true
        }
    ];

    const handleSelect = async (type: OptionCard['type']) => {
        if (type === 'partida_api') {
            setView('match_builder');
            return;
        }

        if (type === 'importar') {
            return;
        }

        if (type === 'analise_completa') {
            setView('custom_form');
        }
    };

    const handleMatchBuilderCreate = async (data: any) => {
        setIsCreating(true);
        try {
            const { homeTeam, awayTeam, matchDate, matchTime } = data;

            // Prepare Initial Data Structure
            const initialData: any = {
                matchId: null, // Custom match builder does not have a real fixture ID
                matchDate: matchDate,
                matchTime: matchTime,
                titulo: `${homeTeam.team.name} vs ${awayTeam.team.name}`,
                homeTeam: homeTeam.team.name,
                awayTeam: awayTeam.team.name,
                homeTeamLogo: homeTeam.team.logo,
                awayTeamLogo: awayTeam.team.logo,
                homeScore: 0,
                awayScore: 0
            };

            // Fetch Squads
            try {
                console.log(`[UI] Fetching squads for Home: ${homeTeam.team.id}, Away: ${awayTeam.team.id}`);
                const homeSquad = await apiFootballService.getSquad(homeTeam.team.id);
                console.log(`[UI] Home Squad fetched: ${homeSquad.length} players`);

                const awaySquad = await apiFootballService.getSquad(awayTeam.team.id);
                console.log(`[UI] Away Squad fetched: ${awaySquad.length} players`);

                if (homeSquad.length > 0) {
                    const mapped = mapSquadToApp(homeSquad, true);
                    initialData.homePlayersDef = mapped.starters;
                    initialData.homePlayersOff = mapped.starters.map(p => ({ ...p }));
                    initialData.homeSubstitutes = mapped.subs;
                    console.log('[UI] Home players mapped successfully');
                } else {
                    alert(`Atenção: Elenco do time mandante (${homeTeam.team.name}) não encontrado. Serão usados jogadores genéricos.`);
                }

                if (awaySquad.length > 0) {
                    const mapped = mapSquadToApp(awaySquad, false);
                    initialData.awayPlayersDef = mapped.starters;
                    initialData.awayPlayersOff = mapped.starters.map(p => ({ ...p }));
                    initialData.awaySubstitutes = mapped.subs;
                    console.log('[UI] Away players mapped successfully');
                } else {
                    alert(`Atenção: Elenco do time visitante (${awayTeam.team.name}) não encontrado. Serão usados jogadores genéricos.`);
                }

            } catch (err) {
                console.error('[UI] Error fetching squads:', err);
                alert('Erro ao buscar elencos. Jogadores genéricos serão utilizados.');
            }

            // Always create as 'analise_completa'
            const analysisId = await analysisService.createBlankAnalysis('analise_completa', initialData);
            navigate(`/analysis-complete/saved/${analysisId}`);
            onClose();

        } catch (error) {
            console.error('Error creating analysis:', error);
            alert('Erro ao criar análise.');
        } finally {
            setIsCreating(false);
        }
    };

    // Helper to map API Squad to Players — all go to bench, field starts empty
    const mapSquadToApp = (squad: ApiSquadPlayer[], isHome: boolean) => {
        const baseId = isHome ? 1000 : 2000;

        const starters: any[] = [];

        const subs = squad.map((item, index) => ({
            id: item.id || (baseId + 100 + index),
            name: item.name,
            number: item.number || 0,
            position: { x: 0, y: 0 },
            photo: item.photo
        }));

        return { starters, subs };
    };

    const handleCreateCustom = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setIsCreating(true);

            // Always Full Mode now
            const typeToCreate = 'analise_completa';

            const analysisId = await analysisService.createBlankAnalysis(typeToCreate, {
                homeTeam: customHome,
                awayTeam: customAway,
                titulo: `${customHome} vs ${customAway}`,
                matchDate: customDate,
                matchTime: customTime
            });

            navigate(`/analysis-complete/saved/${analysisId}`);

            onClose();
        } catch (error) {
            console.error('Error creating blank analysis:', error);
        } finally {
            setIsCreating(false);
        }
    };

    const handleBack = () => {
        setView('selection');
    };

    const optionButton = (option: OptionCard) => (
        <button
            key={option.type}
            type="button"
            onClick={() => handleSelect(option.type)}
            disabled={!option.available || isCreating}
            className={`z-card items-center !p-6 text-center ${option.fullWidth ? 'w-full' : ''} disabled:pointer-events-none disabled:opacity-45`}
        >
            <span className="mb-3 grid h-[52px] w-[52px] place-items-center rounded-shape bg-z-glass-strong text-z-text-2 shadow-z-1">
                {option.icon}
            </span>
            <span className="block text-body font-extrabold text-z-text">{option.title}</span>
            <span className="z-caption mt-1 block">{option.description}</span>
            {!option.available && <span className="z-badge neutral mt-3">Em breve</span>}
        </button>
    );

    return (
        <div className="z-modal-layer" role="presentation">
            <div className="z-scrim" onClick={onClose} />
            <div className="z-modal lg max-h-[90vh] min-h-[600px] !max-w-5xl" role="dialog" aria-modal="true" aria-labelledby="new-analysis-title">
                {/* Header */}
                <div className="mh border-b border-z-sep">
                    {(view === 'custom_form' || view === 'match_builder') && (
                        <button type="button" onClick={handleBack} className="z-ibtn sm" aria-label="Voltar">
                            <ArrowLeft size={16} />
                        </button>
                    )}
                    <h2 id="new-analysis-title">
                        {view === 'selection' ? 'Criar análise' :
                            view === 'match_builder' ? 'Montar partida' : 'Configurar partida'}
                    </h2>
                    <button type="button" onClick={onClose} className="z-ibtn sm close" aria-label="Fechar">
                        <X size={16} />
                    </button>
                </div>

                {/* Content */}
                <div className="mb !pt-5">
                    {view === 'selection' ? (
                        <>
                            <p className="m-0 mb-5">Escolha como começar.</p>

                            {/* Top row - 2 columns */}
                            <div className="mb-4 grid grid-cols-2 gap-4">
                                {options.filter(o => !o.fullWidth).map(optionButton)}
                            </div>

                            {/* Bottom row - full width */}
                            {options.filter(o => o.fullWidth).map(optionButton)}
                        </>
                    ) : view === 'match_builder' ? (
                        <div className="h-full min-h-[400px]">
                            <MatchBuilder
                                onCreate={handleMatchBuilderCreate}
                                onCancel={handleBack}
                                isCreating={isCreating}
                            />
                        </div>
                    ) : (
                        <form onSubmit={handleCreateCustom} className="flex flex-col gap-4">
                            <div className="grid grid-cols-2 gap-4">
                                <label className="z-field">
                                    <span>Mandante</span>
                                    <input
                                        type="text"
                                        value={customHome}
                                        onChange={(e) => setCustomHome(e.target.value)}
                                        placeholder="Ex.: Brasil"
                                        className="z-input"
                                        required
                                    />
                                </label>
                                <label className="z-field">
                                    <span>Visitante</span>
                                    <input
                                        type="text"
                                        value={customAway}
                                        onChange={(e) => setCustomAway(e.target.value)}
                                        placeholder="Ex.: Argentina"
                                        className="z-input"
                                        required
                                    />
                                </label>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <label className="z-field">
                                    <span>Data da partida</span>
                                    <input
                                        type="date"
                                        value={customDate}
                                        onChange={(e) => setCustomDate(e.target.value)}
                                        className="z-input"
                                        required
                                    />
                                </label>
                                <label className="z-field">
                                    <span>Horário</span>
                                    <input
                                        type="time"
                                        value={customTime}
                                        onChange={(e) => setCustomTime(e.target.value)}
                                        className="z-input"
                                        required
                                    />
                                </label>
                            </div>

                            <button type="submit" disabled={isCreating} className="z-btn primary lg w-full mt-4">
                                {isCreating ? (
                                    <><span className="spin" />Criando análise…</>
                                ) : (
                                    <><PlusCircle size={16} />Começar análise</>
                                )}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
