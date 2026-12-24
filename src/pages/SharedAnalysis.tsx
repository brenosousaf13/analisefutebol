import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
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
import { isSingleTeam } from '../utils/singleTeam';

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

    const openPlayerNote = (player: Player) => {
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
            <div className="flex min-h-screen items-center justify-center" role="status" aria-label="Carregando a análise">
                <span className="z-spin" />
            </div>
        );
    }

    if (error || !data || !activeData) {
        return (
            <div className="flex min-h-screen items-center justify-center p-4">
                <div className="z-empty">
                    <span className="ic"><AlertCircle size={22} /></span>
                    <b>Não deu para abrir esta análise</b>
                    <p>{error || 'O link pode ter sido desativado. Peça um novo link a quem compartilhou.'}</p>
                    <div className="acts">
                        <Link to="/" className="z-btn secondary">Ir para o início</Link>
                    </div>
                </div>
            </div>
        );
    }

    // Mode Check
    const isFullMode = data.tipo === 'analise_completa';
    const singleTeam = isSingleTeam(data.awayTeam);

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
        <div className="flex flex-col text-z-text" style={{ height: '100dvh', overflow: 'hidden' }}>
            {/* Header */}
            <header className="relative z-layer-sticky shrink-0 border-b border-z-sep px-2 py-2 lg:px-4 lg:py-3">
                {/* Nomes e placar no centro (como na tela de análise); campeonato, data e horário abaixo. */}
                <div className="mx-auto flex max-w-7xl flex-col items-center gap-0.5">
                    {singleTeam ? (
                        <div className="flex max-w-full items-center gap-2">
                            <TeamLogoImage logoUrl={data.homeTeamLogo} teamName={data.homeTeam} className="h-5 w-5 shrink-0 lg:h-6 lg:w-6" />
                            <span className="truncate text-ui font-bold text-z-text lg:text-body">{data.homeTeam}</span>
                        </div>
                    ) : <div className="grid w-full max-w-3xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 lg:gap-3">
                        <div className="flex min-w-0 items-center justify-end gap-1.5 lg:gap-2">
                            <span className="truncate text-ui font-bold text-z-text lg:text-body">{data.homeTeam}</span>
                            <TeamLogoImage logoUrl={data.homeTeamLogo} teamName={data.homeTeam} className="h-5 w-5 shrink-0 lg:h-6 lg:w-6" />
                        </div>
                        <span className="z-tnum shrink-0 rounded-md bg-z-fill px-2 py-0.5 text-ui font-extrabold text-z-text lg:px-3 lg:py-1 lg:text-title-s">
                            {computedHomeScore} – {computedAwayScore}
                        </span>
                        <div className="flex min-w-0 items-center justify-start gap-1.5 lg:gap-2">
                            <TeamLogoImage logoUrl={data.awayTeamLogo} teamName={data.awayTeam} className="h-5 w-5 shrink-0 lg:h-6 lg:w-6" />
                            <span className="truncate text-ui font-bold text-z-text lg:text-body">{data.awayTeam}</span>
                        </div>
                    </div>}
                    <div className="z-caption flex flex-wrap items-center justify-center gap-x-2">
                        {data.competition && (
                            <>
                                <span>{data.competition}</span>
                                <span aria-hidden="true">·</span>
                            </>
                        )}
                        <span>{formatMatchDate(data.matchDate)}</span>
                        {data.matchTime && (
                            <>
                                <span aria-hidden="true">·</span>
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
                            onPlayerDoubleClick={openPlayerNote}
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
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                {/* Team Toggle */}
                                <div className="z-seg" role="group" aria-label="Time">
                                    <button type="button" aria-pressed={viewTeam === 'home'} onClick={() => setViewTeam('home')}>
                                        {data.homeTeam}
                                    </button>
                                    <button type="button" aria-pressed={viewTeam === 'away'} onClick={() => setViewTeam('away')}>
                                        {data.awayTeam}
                                    </button>
                                </div>

                                {/* Phase Toggle */}
                                <div className="z-seg" role="group" aria-label="Fase">
                                    <button type="button" aria-pressed={activePhase === 'defensive'} onClick={() => setActivePhase('defensive')}>
                                        Sem posse
                                    </button>
                                    <button type="button" aria-pressed={activePhase === 'offensive'} onClick={() => setActivePhase('offensive')}>
                                        Com posse
                                    </button>
                                </div>
                            </div>

                            {/* Field Wrapper */}
                            <div className="z-panel relative flex flex-1 flex-col items-center justify-center gap-2 overflow-hidden !p-4">
                                {/* Coach */}
                                <div className="self-start">
                                    <CoachNameDisplay
                                        coachName={viewTeam === 'home' ? (data.homeCoach || '') : (data.awayCoach || '')}
                                        onSave={() => { }}
                                        readOnly={true}
                                    />
                                </div>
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
                            </div>
                        </div>

                        {/* Right Panel: Notes & Events */}
                        <div className="flex flex-col gap-6 lg:h-full lg:overflow-hidden">

                            {/* Notes Section - scrollable */}
                            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                                <div className="z-panel">
                                    <h3 className="z-lbl m-0 mb-2 flex items-center gap-2">
                                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: teamColor }} />
                                        Organização · {activePhase === 'defensive' ? 'Sem posse' : 'Com posse'}
                                    </h3>
                                    <p className="m-0 whitespace-pre-wrap text-body text-z-text-2">
                                        {activePhase === 'defensive' ? defensiveNotes : offensiveNotes || "Sem anotações para esta fase."}
                                    </p>
                                </div>

                                {/* Timeline Section */}
                                {data.events && data.events.length > 0 && (
                                    <div className="flex h-[400px] flex-col">
                                        <div className="min-h-0 flex-1">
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
                                <p className="z-caption m-0 pt-4 text-center">Análise feita no Zona 14</p>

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
