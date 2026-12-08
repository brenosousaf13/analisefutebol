import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import TacticalField from '../components/TacticalField';
import { analysisService, type AnalysisData } from '../services/analysisService';
import { CoachNameDisplay } from '../components/CoachNameDisplay';
import MatchTimeline from '../components/MatchTimeline';
import { FullAnalysisMode } from '../components/FullAnalysisMode';
import AnalysisSidebar from '../components/AnalysisSidebar';
import EventsSidebar from '../components/EventsSidebar';
import { AnalysisTabs } from '../components/AnalysisTabs';
import PlayerNoteDialog from '../components/analysis/PlayerNoteDialog';
import type { Player } from '../types/Player';
import { splitLegacyPossession } from '../utils/legacyScenes';
import { readAnalysisMetadata, readCoachNotes } from '../utils/analysisMetadata';
import { useIsMobile } from '../hooks/useIsMobile';
import TeamLogoImage from '../components/TeamLogoImage';

/** "2026-10-21" vira "21/10/2026"; qualquer outro formato passa como veio. */
function formatMatchDate(date?: string): string {
    if (!date) return 'Data não definida';
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : date;
}

export default function SharedAnalysis() {
    const { token } = useParams<{ token: string }>();
    const isMobile = useIsMobile();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [data, setData] = useState<AnalysisData | null>(null);
    const [viewTeam, setViewTeam] = useState<'home' | 'away'>('home');
    const [activePhase, setActivePhase] = useState<'defensive' | 'offensive'>('defensive');
    const [isAnalysisSidebarOpen, setIsAnalysisSidebarOpen] = useState(false);
    const [isEventsSidebarOpen, setIsEventsSidebarOpen] = useState(false);
    const [viewingPlayerNote, setViewingPlayerNote] = useState<Player | null>(null);
    const [activeBoardId, setActiveBoardId] = useState<string | null>(null);

    const handlePlayerDoubleClick = (player: Player) => {
        if (player && player.note) {
            setViewingPlayerNote(player);
        }
    };

    // Load data
    useEffect(() => {
        if (!token) return;
        setLoading(true);
        analysisService.getSharedAnalysis(token)
            .then(analysis => {
                if (analysis) {
                    // Epoca do switcher: a posse do visitante vira uma aba (so em memoria).
                    setData(splitLegacyPossession(analysis));
                } else {
                    setError("Análise não encontrada ou link inválido.");
                }
            })
            .catch(err => {
                console.error(err);
                setError("Erro ao carregar a análise.");
            })
            .finally(() => setLoading(false));
    }, [token]);

    // Current Board Logic
    const currentBoard = useMemo(() => {
        if (!data) return null;
        if (activeBoardId && data.boards) {
            return data.boards.find(b => b.id === activeBoardId) || null;
        }
        return null; // Default board (root items)
    }, [data, activeBoardId]);

    const activeData = useMemo(() => {
        if (!data) return null;
        if (currentBoard) {
            return {
                fieldDrawings: currentBoard.fieldDrawings,
                homePlayersDef: currentBoard.homePlayersDef,
                homePlayersOff: currentBoard.homePlayersOff,
                awayPlayersDef: currentBoard.awayPlayersDef,
                awayPlayersOff: currentBoard.awayPlayersOff,
                homeSubstitutes: currentBoard.homeSubstitutes,
                awaySubstitutes: currentBoard.awaySubstitutes,
                homeArrowsDef: currentBoard.homeArrowsDef,
                homeArrowsOff: currentBoard.homeArrowsOff,
                awayArrowsDef: currentBoard.awayArrowsDef,
                awayArrowsOff: currentBoard.awayArrowsOff,
                homeRectanglesDef: currentBoard.homeRectanglesDef,
                homeRectanglesOff: currentBoard.homeRectanglesOff,
                awayRectanglesDef: currentBoard.awayRectanglesDef,
                awayRectanglesOff: currentBoard.awayRectanglesOff,
                // Ball positions (fallback to root if not in board)
                homeBallDef: currentBoard.homeBallDef || data.homeBallDef,
                homeBallOff: currentBoard.homeBallOff || data.homeBallOff,
                awayBallDef: currentBoard.awayBallDef || data.awayBallDef,
                awayBallOff: currentBoard.awayBallOff || data.awayBallOff
            };
        }
        // Default (Root) Data
        return {
            fieldDrawings: data.fieldDrawings,
            homePlayersDef: data.homePlayersDef,
            homePlayersOff: data.homePlayersOff,
            awayPlayersDef: data.awayPlayersDef,
            awayPlayersOff: data.awayPlayersOff,
            homeSubstitutes: data.homeSubstitutes,
            awaySubstitutes: data.awaySubstitutes,
            homeArrowsDef: data.homeArrowsDef,
            homeArrowsOff: data.homeArrowsOff,
            awayArrowsDef: data.awayArrowsDef,
            awayArrowsOff: data.awayArrowsOff,
            homeRectanglesDef: data.homeRectanglesDef,
            homeRectanglesOff: data.homeRectanglesOff,
            awayRectanglesDef: data.awayRectanglesDef,
            awayRectanglesOff: data.awayRectanglesOff,
            homeBallDef: data.homeBallDef,
            homeBallOff: data.homeBallOff,
            awayBallDef: data.awayBallDef,
            awayBallOff: data.awayBallOff
        };
    }, [data, currentBoard]);


    if (loading) {
        return (
            <div className="min-h-screen bg-panel-dark flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
            </div>
        );
    }

    if (error || !data || !activeData) {
        return (
            <div className="min-h-screen bg-panel-dark flex items-center justify-center p-4">
                <div className="text-center max-w-md">
                    <h1 className="text-2xl font-bold text-white mb-2">Ops! Algo deu errado.</h1>
                    <p className="text-gray-400 mb-6">{error || "Não foi possível carregar esta análise."}</p>
                    <Link to="/" className="text-emerald-500 hover:text-emerald-400 font-medium">
                        Ir para a página inicial
                    </Link>
                </div>
            </div>
        );
    }

    // Mode Check
    const isFullMode = data.tipo === 'analise_completa';

    // Simple Mode Data Prep
    const currentTeamPlayers = viewTeam === 'home'
        ? (activePhase === 'defensive' ? activeData.homePlayersDef : activeData.homePlayersOff)
        : (activePhase === 'defensive' ? activeData.awayPlayersDef : activeData.awayPlayersOff);

    // Fix: Ensure we correctly map simple mode arrows/rects
    const currentArrows = viewTeam === 'home'
        ? (activePhase === 'defensive' ? activeData.homeArrowsDef : activeData.homeArrowsOff)
        : (activePhase === 'defensive' ? activeData.awayArrowsDef : activeData.awayArrowsOff);

    const currentRectangles = viewTeam === 'home'
        ? (activePhase === 'defensive' ? activeData.homeRectanglesDef : activeData.homeRectanglesOff) // Assume simple mode stores flat arrays or mapped properly
        : (activePhase === 'defensive' ? activeData.awayRectanglesDef : activeData.awayRectanglesOff);

    // Notes for Simple Mode
    const teamColor = viewTeam === 'home' ? data.homeTeamColor : data.awayTeamColor;
    const defensiveNotes = viewTeam === 'home' ? data.homeDefensiveNotes : data.awayDefensiveNotes;
    const offensiveNotes = viewTeam === 'home' ? data.homeOffensiveNotes : data.awayOffensiveNotes;


    // Compute score from goal events (stored homeScore/awayScore are not auto-updated)
    const computedHomeScore = (data.events || []).filter(e => e.type === 'goal' && e.team === 'home').length;
    const computedAwayScore = (data.events || []).filter(e => e.type === 'goal' && e.team === 'away').length;
    const coachNotes = readCoachNotes(readAnalysisMetadata(data.events));

    return (
        <div className="bg-surface-sunken text-white flex flex-col" style={{ height: '100dvh', overflow: 'hidden' }}>
            {/* Header */}
            <header className="bg-surface-sunken px-2 py-2 lg:px-4 lg:py-3 shrink-0 z-40 relative">
                {/* Nomes e placar no centro (como na tela de análise); campeonato, data e horário abaixo. */}
                <div className="mx-auto flex max-w-7xl flex-col items-center gap-0.5">
                    <div className="grid w-full max-w-3xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 lg:gap-3">
                        <div className="flex min-w-0 items-center justify-end gap-1.5 lg:gap-2">
                            <span className="truncate text-xs font-bold text-content-primary lg:text-[15px]">{data.homeTeam}</span>
                            <TeamLogoImage logoUrl={data.homeTeamLogo} teamName={data.homeTeam} className="h-5 w-5 shrink-0 lg:h-6 lg:w-6" />
                        </div>
                        <span className="shrink-0 rounded-md bg-surface-hover px-2 py-0.5 text-[11px] font-bold tabular-nums tracking-wide text-content-primary lg:px-3 lg:py-1 lg:text-base">
                            {computedHomeScore} : {computedAwayScore}
                        </span>
                        <div className="flex min-w-0 items-center justify-start gap-1.5 lg:gap-2">
                            <TeamLogoImage logoUrl={data.awayTeamLogo} teamName={data.awayTeam} className="h-5 w-5 shrink-0 lg:h-6 lg:w-6" />
                            <span className="truncate text-xs font-bold text-content-primary lg:text-[15px]">{data.awayTeam}</span>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-x-2 text-[11px] text-content-muted lg:text-xs">
                        {data.competition && (
                            <>
                                <span>{data.competition}</span>
                                <span className="h-1 w-1 rounded-full bg-content-muted/60" />
                            </>
                        )}
                        <span>{formatMatchDate(data.matchDate)}</span>
                        {data.matchTime && (
                            <>
                                <span className="h-1 w-1 rounded-full bg-content-muted/60" />
                                <span>{data.matchTime}</span>
                            </>
                        )}
                    </div>
                </div>
            </header>



            {/* Main Content */}
            <main className="flex-1 overflow-hidden flex flex-col">
                {isFullMode ? (
                    <div className="flex-1 overflow-hidden flex flex-col relative">
                        <FullAnalysisMode
                            fieldDrawings={activeData.fieldDrawings}
                            homeTeamName={data.homeTeam}
                            awayTeamName={data.awayTeam}
                            homeTeamColor={data.homeTeamColor || '#EF4444'}
                            awayTeamColor={data.awayTeamColor || '#3B82F6'}
                            homeTeamBgColor={data.homeTeamBgColor || '#090909'}
                            awayTeamBgColor={data.awayTeamBgColor || '#090909'}
                            homeTeamLogo={data.homeTeamLogo}
                            awayTeamLogo={data.awayTeamLogo}

                            homePlayersDef={activeData.homePlayersDef}
                            homePlayersOff={activeData.homePlayersOff}
                            homeSubstitutes={activeData.homeSubstitutes || []}
                            homeArrows={{ 'full_home': activeData.homeArrowsDef || [] }}
                            homeRectangles={{ 'full_home': activeData.homeRectanglesDef || [] }}

                            awayPlayersDef={activeData.awayPlayersDef}
                            awayPlayersOff={activeData.awayPlayersOff}
                            awaySubstitutes={activeData.awaySubstitutes || []}
                            awayArrows={{ 'full_away': activeData.awayArrowsDef || [] }}
                            awayRectangles={{ 'full_away': activeData.awayRectanglesDef || [] }}

                            homeCoachName={data.homeCoach || ''}
                            awayCoachName={data.awayCoach || ''}
                            homeCoachNote={coachNotes.home}
                            awayCoachNote={coachNotes.away}
                            homeNoteHtml={data.homeNoteHtml || ''}
                            awayNoteHtml={data.awayNoteHtml || ''}

                            ballPositions={{
                                homeDef: activeData.homeBallDef || { x: 50, y: 50 },
                                homeOff: activeData.homeBallOff || { x: 50, y: 50 },
                                awayDef: activeData.awayBallDef || { x: 50, y: 50 },
                                awayOff: activeData.awayBallOff || { x: 50, y: 50 }
                            }}
                            onBallMove={() => { }}
                            onShare={() => { }}

                            onPlayerMove={() => { }}
                            onPlayerClick={() => { }}
                            onPlayerDoubleClick={handlePlayerDoubleClick}
                            onBenchPlayerClick={() => { }}

                            activeTool="select"
                            onToolChange={() => { }}

                            onAddArrow={() => { }}
                            onRemoveArrow={() => { }}
                            onMoveArrow={() => { }}
                            onAddRectangle={() => { }}
                            onRemoveRectangle={() => { }}
                            onMoveRectangle={() => { }}

                            onOpenColorPicker={() => { }}
                            onOpenAnalysis={() => setIsAnalysisSidebarOpen(true)}
                            onOpenEvents={() => setIsEventsSidebarOpen(true)}
                            onSave={() => { }}
                            onExport={() => { }}
                            isSaving={false}
                            hasUnsavedChanges={false}
                            readOnly={true}
                            hideSidePanels={isMobile}
                            tabsSlot={
                                (data.boards?.length || 0) > 0 ? (
                                    <AnalysisTabs
                                        boards={data.boards || []}
                                        activeBoardId={activeBoardId}
                                        onSwitchBoard={setActiveBoardId}
                                        onAddBoard={() => { }} // Read only
                                        onUpdateBoardTitle={() => { }} // Read only
                                        onDeleteBoard={() => { }} // Read only
                                        readOnly={true}
                                    />
                                ) : undefined
                            }
                        />

                        <AnalysisSidebar
                            isOpen={isAnalysisSidebarOpen}
                            onClose={() => setIsAnalysisSidebarOpen(false)}
                            homeTeamName={data.homeTeam}
                            awayTeamName={data.awayTeam}
                            homeDefensiveNotes={data.homeDefensiveNotes}
                            homeOffensiveNotes={data.homeOffensiveNotes}
                            onHomeDefensiveNotesChange={() => { }}
                            onHomeOffensiveNotesChange={() => { }}
                            awayDefensiveNotes={data.awayDefensiveNotes}
                            awayOffensiveNotes={data.awayOffensiveNotes}
                            onAwayDefensiveNotesChange={() => { }}
                            onAwayOffensiveNotesChange={() => { }}
                            autoSaveStatus="idle"
                            readOnly={true}
                            tags={data.tags || []} // Pass loaded tags
                            onTagsChange={() => { }} // Read-only, do nothing
                        />
                        <EventsSidebar
                            isOpen={isEventsSidebarOpen}
                            onClose={() => setIsEventsSidebarOpen(false)}
                            events={(data.events || [])
                                .filter(e => ['goal', 'yellow_card', 'red_card', 'substitution', 'other'].includes(e.type))
                                .map(e => ({
                                    id: e.id,
                                    type: e.type as any,
                                    minute: e.minute,
                                    playerName: e.player_name,
                                    team: (e.team || 'home') as 'home' | 'away'
                                }))}
                            onAddEvent={() => { }}
                            onRemoveEvent={() => { }}
                            homeTeam={data.homeTeam}
                            awayTeam={data.awayTeam}
                            homePlayers={(data.homePlayersDef || []).map(p => ({ id: p.id, name: p.name, number: p.number }))}
                            awayPlayers={(data.awayPlayersDef || []).map(p => ({ id: p.id, name: p.name, number: p.number }))}
                            readOnly={true}
                        />
                    </div>
                ) : (
                    <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                    <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6 lg:h-[calc(100vh-140px)]">

                        {/* Left Panel: Field */}
                        <div className="lg:col-span-2 flex flex-col gap-4 h-full">
                            {/* Controls */}
                            <div className="flex items-center justify-between bg-card-bg p-2 rounded-lg border border-gray-700">
                                {/* Team Toggle */}
                                <div className="flex rounded-md bg-gray-800 p-1">
                                    <button
                                        onClick={() => setViewTeam('home')}
                                        className={`px-4 py-1.5 text-sm font-medium rounded transition-all ${viewTeam === 'home' ? 'bg-gray-600 text-white shadow' : 'text-gray-400 hover:text-white'
                                            }`}
                                    >
                                        {data.homeTeam}
                                    </button>
                                    <button
                                        onClick={() => setViewTeam('away')}
                                        className={`px-4 py-1.5 text-sm font-medium rounded transition-all ${viewTeam === 'away' ? 'bg-gray-600 text-white shadow' : 'text-gray-400 hover:text-white'
                                            }`}
                                    >
                                        {data.awayTeam}
                                    </button>
                                </div>

                                {/* Phase Toggle */}
                                <div className="flex rounded-md bg-gray-800 p-1">
                                    <button
                                        onClick={() => setActivePhase('defensive')}
                                        className={`px-4 py-1.5 text-sm font-medium rounded transition-all ${activePhase === 'defensive' ? 'bg-emerald-600 text-white shadow' : 'text-gray-400 hover:text-white'
                                            }`}
                                    >
                                        Sem Posse
                                    </button>
                                    <button
                                        onClick={() => setActivePhase('offensive')}
                                        className={`px-4 py-1.5 text-sm font-medium rounded transition-all ${activePhase === 'offensive' ? 'bg-blue-600 text-white shadow' : 'text-gray-400 hover:text-white'
                                            }`}
                                    >
                                        Com Posse
                                    </button>
                                </div>
                            </div>

                            {/* Field Wrapper */}
                            <div className="flex-1 bg-card-bg rounded-xl border border-gray-700 shadow-xl p-4 flex items-center justify-center overflow-hidden relative">
                                <div className="w-full max-w-[600px] aspect-[68/105]">
                                    <TacticalField
                                        players={currentTeamPlayers}
                                        onPlayerMove={() => { }} // Read-only
                                        arrows={currentArrows || []}
                                        rectangles={(currentRectangles || []).map(r => ({ ...r, startX: r.startX, startY: r.startY, endX: r.endX, endY: r.endY }))}
                                        readOnly={true}
                                        playerColor={teamColor}
                                        // Pass mock methods to satisfy required props
                                        onAddArrow={() => { }}
                                        onRemoveArrow={() => { }}
                                        onMoveArrow={() => { }}
                                        onAddRectangle={() => { }}
                                        onRemoveRectangle={() => { }}
                                        onMoveRectangle={() => { }}
                                    />
                                </div>

                                {/* Coach Display Overlay */}
                                <div className="absolute top-4 left-4">
                                    <CoachNameDisplay
                                        coachName={viewTeam === 'home' ? (data.homeCoach || '') : (data.awayCoach || '')}
                                        onSave={() => { }}
                                        readOnly={true}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Right Panel: Notes & Events */}
                        <div className="flex flex-col gap-6 lg:h-full lg:overflow-hidden">

                            {/* Notes Section - scrollable */}
                            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                                <div className="bg-card-bg rounded-xl border border-gray-700 p-5 shadow-lg">
                                    <h3 className="text-white text-sm font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: teamColor }} />
                                        Organização - {activePhase === 'defensive' ? 'Sem Posse' : 'Com Posse'}
                                    </h3>
                                    <div className="space-y-4">
                                        <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">
                                            {activePhase === 'defensive' ? defensiveNotes : offensiveNotes || "Sem anotações para esta fase."}
                                        </p>
                                    </div>
                                </div>

                                {/* Timeline Section */}
                                {data.events && data.events.length > 0 && (
                                    <div className="bg-card-bg rounded-xl border border-gray-700 shadow-lg flex flex-col max-h-[400px]">
                                        <div className="p-4 border-b border-gray-700 bg-gray-800/50 rounded-t-xl">
                                            <h3 className="text-white font-bold text-sm uppercase tracking-wide">Linha do Tempo</h3>
                                        </div>
                                        <div className="overflow-y-auto p-2">
                                            <MatchTimeline
                                                events={data.events}
                                                onAddClick={() => { }}
                                                onDeleteEvent={() => { }}
                                                onExpand={() => { }} // Could implement expand modal if needed
                                                readOnly={true}
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Footer Badge */}
                                <div className="text-center pt-4 opacity-50">
                                    <p className="text-xs text-gray-500 font-mono">
                                        Powered by <span className="text-emerald-500 font-bold">Analise.Futebol</span>
                                    </p>
                                </div>

                            </div>
                        </div>
                    </div>
                    </div>
                )}
            </main>

            {/* Note Viewer Modal */}
            {viewingPlayerNote && <PlayerNoteDialog player={viewingPlayerNote} onClose={() => setViewingPlayerNote(null)} />}
        </div>
    );
}
