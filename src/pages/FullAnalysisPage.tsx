import { useState, useEffect, useRef, useCallback } from 'react';
import { Download, Save, Share2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { useLocation, useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import AnalysisLayout from '../layouts/AnalysisLayout';
import { analysisService, type AnalysisBoard } from '../services/analysisService';
import type { Player } from '../types/Player';
import type { Arrow } from '../types/Arrow';
import type { Rectangle } from '../types/Rectangle';
import type { FieldDrawing, NewFieldDrawing } from '../types/FieldDrawing';
import { type MatchEvent } from '../components/MatchTimeline';

import NotesModal from '../components/NotesModal';
import PlayerEditModal, { type PlayerModalView } from '../components/PlayerEditModal';
import MobileHeaderActions from '../components/analysis/MobileHeaderActions';
import ShareModal from '../components/ShareModal';
import UnsavedChangesModal from '../components/UnsavedChangesModal';
import { FullAnalysisMode } from '../components/FullAnalysisMode';
import { type ToolType } from '../components/Toolbar';
import AddEventModal from '../components/AddEventModal';
import EventsExpansionModal from '../components/EventsExpansionModal';
import AnalysisSidebar from '../components/AnalysisSidebar';
import EventsSidebar from '../components/EventsSidebar';
import ColorPickerModal from '../components/ColorPickerModal';
import { AnalysisTabs } from '../components/AnalysisTabs';
import IconButton from '../components/analysis/IconButton';
import { downloadFieldImage, fieldFileName } from '../utils/captureField';
import { shiftSegment } from '../utils/playerLinks';
import { apiFootballService } from '../services/apiFootballService';
import { readAnalysisMetadata, readCoachNotes, eventsWithMetadata, type CoachNotes } from '../utils/analysisMetadata';
import { collectHiddenPhases, hiddenPhasesFor, possessionSplitMetadata, splitLegacyPossession, type HiddenPhases } from '../utils/legacyScenes';
import { loadAnalysisCoaches } from '../services/analysisCoaches';
import { normalizeAnalysisPlayers, normalizePlayerGroups } from '../utils/uniquePlayers.ts';
import { isSingleTeam } from '../utils/singleTeam';
import { leagueDisplayName } from '../utils/leagueDisplay';
import { useLeaveGuard } from '../hooks/useLeaveGuard';
import { updatePlayerDetails, updatePlayerGroupDetails } from '../utils/playerNotes';

function FullAnalysisPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const { id: routeAnalysisId } = useParams();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const locationState = location.state as any;

    const [currentAnalysisId, setCurrentAnalysisId] = useState<string | undefined>(
        routeAnalysisId === 'new' ? undefined : routeAnalysisId
    );

    // Match Info State
    const [matchInfo, setMatchInfo] = useState({
        matchId: locationState?.matchId,
        homeTeam: locationState?.homeTeam?.name || 'Casa',
        awayTeam: locationState?.awayTeam?.name || 'Visitante',
        homeTeamLogo: locationState?.homeTeam?.logo,
        awayTeamLogo: locationState?.awayTeam?.logo,
        competition: locationState?.competition?.name,
        date: locationState?.date || locationState?.matchDate,
        time: locationState?.time || locationState?.matchTime,
    });

    // Loading state removed as unused in UI
    const [saveStatus, setSaveStatus] = useState<'idle' | 'loading' | 'success'>('idle');
    const [loading, setLoading] = useState(false);
    const [loadedAnalysisId, setLoadedAnalysisId] = useState<string>();
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    // Anotacao unica por time (HTML). Migration 20260801.
    const [homeNoteHtml, setHomeNoteHtml] = useState('');
    const [awayNoteHtml, setAwayNoteHtml] = useState('');
    const [notesTeam, setNotesTeam] = useState<'home' | 'away' | null>(null);

    // --- Boards State ---
    const [boards, setBoards] = useState<AnalysisBoard[]>([]);
    const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
    const [fieldDrawings, setFieldDrawings] = useState<FieldDrawing[]>([]);

    // Data State (Single Source of Truth for CURRENT Board)
    const [homePlayersDef, setHomePlayersDef] = useState<Player[]>([]);
    const [homePlayersOff, setHomePlayersOff] = useState<Player[]>([]);
    const [awayPlayersDef, setAwayPlayersDef] = useState<Player[]>([]);
    const [awayPlayersOff, setAwayPlayersOff] = useState<Player[]>([]);

    const [homeBallDef, setHomeBallDef] = useState<{ x: number, y: number }>({ x: 50, y: 50 });
    const [homeBallOff, setHomeBallOff] = useState<{ x: number, y: number }>({ x: 50, y: 50 });
    const [awayBallDef, setAwayBallDef] = useState<{ x: number, y: number }>({ x: 50, y: 50 });
    const [awayBallOff, setAwayBallOff] = useState<{ x: number, y: number }>({ x: 50, y: 50 });

    const [homeSubstitutes, setHomeSubstitutes] = useState<Player[]>([]);
    const [awaySubstitutes, setAwaySubstitutes] = useState<Player[]>([]);

    const [homeScore, setHomeScore] = useState<number>(0);
    const [awayScore, setAwayScore] = useState<number>(0);

    const [notasCasa, setNotasCasa] = useState('');
    const [notasCasaUpdatedAt, setNotasCasaUpdatedAt] = useState<string | undefined>(undefined);
    const [notasVisitante, setNotasVisitante] = useState('');
    const [notasVisitanteUpdatedAt, setNotasVisitanteUpdatedAt] = useState<string | undefined>(undefined);

    const [homeDefensiveNotes, setHomeDefensiveNotes] = useState('');
    const [homeOffensiveNotes, setHomeOffensiveNotes] = useState('');
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const [homeBenchNotes] = useState('');
    const [awayDefensiveNotes, setAwayDefensiveNotes] = useState('');
    const [awayOffensiveNotes, setAwayOffensiveNotes] = useState('');
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const [awayBenchNotes] = useState('');

    const [homeCoach, setHomeCoach] = useState('');
    const [awayCoach, setAwayCoach] = useState('');
    const [coachNotes, setCoachNotes] = useState<CoachNotes>({ home: '', away: '' });
    const [analysisMetadata, setAnalysisMetadata] = useState<Record<string, unknown>>({});

    const [events, setEvents] = useState<MatchEvent[]>([]);
    // Vídeo de destaque das análises da Copa (events._meta). O botão saiu da tela
    // (11/2026), mas o link continua sendo lido e regravado para não se perder.
    const [videoUrl, setVideoUrl] = useState<string | null>(null);

    // Arrows & Rectangles (Independent Logic)
    const [homeArrows, setHomeArrows] = useState<Record<string, Arrow[]>>({ 'full_home': [] });
    const [awayArrows, setAwayArrows] = useState<Record<string, Arrow[]>>({ 'full_away': [] });
    const [homeRectangles, setHomeRectangles] = useState<Record<string, Rectangle[]>>({ 'full_home': [] });
    const [awayRectangles, setAwayRectangles] = useState<Record<string, Rectangle[]>>({ 'full_away': [] });

    // UI States
    const [activeTool, setActiveTool] = useState<ToolType>('select');
    const [homeTeamColor, setHomeTeamColor] = useState('#EF4444');
    const [awayTeamColor, setAwayTeamColor] = useState('#3B82F6');
    const [homeTeamBgColor, setHomeTeamBgColor] = useState('#090909');
    const [awayTeamBgColor, setAwayTeamBgColor] = useState('#090909');
    const [shareToken, setShareToken] = useState<string | undefined>(undefined);
    const [tags, setTags] = useState<string[]>([]); // Added state for tags

    // Modals
    const [isColorPickerOpen, setIsColorPickerOpen] = useState(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [isAnalysisSidebarOpen, setIsAnalysisSidebarOpen] = useState(false);
    const [isEventsSidebarOpen, setIsEventsSidebarOpen] = useState(false);
    const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
    const [isAddEventModalOpen, setIsAddEventModalOpen] = useState(false);
    const [isEventsExpansionModalOpen, setIsEventsExpansionModalOpen] = useState(false);
    const [eventToEdit, setEventToEdit] = useState<MatchEvent | null>(null);
    const [autoSaveStatus, setAutoSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
    const [analysisSidebarTab, setAnalysisSidebarTab] = useState<'home' | 'away'>('home');

    const draftKey = `zona14_draft_${routeAnalysisId || 'new'}`;
    const [draftRecovery, setDraftRecovery] = useState<{ savedAt: string } | null>(null);

    // Global Player Notes State (Synced across all boards)
    const [allPlayerNotes, setAllPlayerNotes] = useState<Record<number, string>>({});

    // Player Interaction State
    const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);
    const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
    // "Editar" do menu abre a janela do jogador já com nome e número em edição.
    const [editingPlayerFields, setEditingPlayerFields] = useState(false);
    // Celular: a barra do jogador abre a folha direto em Notas, Biblioteca ou na substituição.
    const [editingPlayerView, setEditingPlayerView] = useState<PlayerModalView>('notes');
    const openPlayerModal = (player: Player, editFields = false, view: PlayerModalView = 'notes') => {
        setEditingPlayerFields(editFields);
        setEditingPlayerView(view);
        setEditingPlayer(player);
    };

    // Initial Load - Ref to avoid cyclic dependencies in useEffect
    const boardsRef = useRef<AnalysisBoard[]>([]);
    // Setas e retangulos "ofensivos" do editor antigo: nao aparecem aqui, mas o
    // salvamento apaga e regrava tudo, entao voltam como vieram (legacyScenes.ts).
    const hiddenPhasesRef = useRef<Record<string, HiddenPhases>>({});

    // Campeonato e placar reais do jogo, como na tela de ver partida.
    // `getFixturesByIds` cacheia por 6h e e a mesma chamada da Home.
    const fixtureId = matchInfo.matchId;

    useEffect(() => {
        if (!fixtureId) return;
        let cancelled = false;

        apiFootballService.getFixturesByIds([fixtureId])
            .then(map => {
                const f = map.get(fixtureId);
                if (cancelled || !f) return;
                if (f.league?.name) {
                    // O nome salvo vale mais: é o que a Biblioteca mostra, e o salvamento o regrava.
                    setMatchInfo(prev => ({ ...prev, competition: prev.competition || leagueDisplayName(f.league) }));
                }
                if (f.goals?.home != null) setHomeScore(f.goals.home);
                if (f.goals?.away != null) setAwayScore(f.goals.away);
            })
            .catch(() => { /* fica o campeonato e o placar do banco */ });

        return () => { cancelled = true; };
    }, [fixtureId]);

    // Initial Load
    useEffect(() => {
        if (routeAnalysisId && routeAnalysisId !== 'new') {
            setLoading(true);
            analysisService.getAnalysis(routeAnalysisId).then(loaded => {
                if (loaded) {
                    // Epoca do switcher: a posse do visitante vira uma aba (so em memoria).
                    const data = splitLegacyPossession(loaded);
                    hiddenPhasesRef.current = collectHiddenPhases(loaded);
                    setLoadedAnalysisId(routeAnalysisId);
                    setCurrentAnalysisId(data.id);
                    setMatchInfo(prev => ({
                        ...prev,
                        matchId: data.matchId,
                        homeTeam: data.homeTeam,
                        awayTeam: data.awayTeam,
                        homeTeamLogo: data.homeTeamLogo,
                        awayTeamLogo: data.awayTeamLogo,
                        competition: data.competition,
                        date: data.matchDate,
                        time: data.matchTime
                    }));

                    setHomeTeamColor(data.homeTeamColor || '#EF4444');
                    setAwayTeamColor(data.awayTeamColor || '#3B82F6');
                    setHomeTeamBgColor(data.homeTeamBgColor || '#090909');
                    setAwayTeamBgColor(data.awayTeamBgColor || '#090909');

                    const notesMap: Record<number, string> = {};
                    const loadedBoards = data.boards || [];

                    const collectNotes = (players?: Player[]) => {
                        if (!players) return;
                        players.forEach(p => {
                            if (p.note) notesMap[p.id] = p.note;
                        });
                    };

                    // Collect from Default Board
                    collectNotes(data.homePlayersDef);
                    collectNotes(data.homePlayersOff);
                    collectNotes(data.awayPlayersDef);
                    collectNotes(data.awayPlayersOff);
                    if (data.homeSubstitutes) collectNotes(data.homeSubstitutes);
                    if (data.awaySubstitutes) collectNotes(data.awaySubstitutes);

                    // Collect from Additional Boards
                    loadedBoards.forEach(b => {
                        collectNotes(b.homePlayersDef);
                        collectNotes(b.homePlayersOff);
                        collectNotes(b.awayPlayersDef);
                        collectNotes(b.awayPlayersOff);
                        collectNotes(b.homeSubstitutes);
                        collectNotes(b.awaySubstitutes);
                    });

                    setAllPlayerNotes(notesMap);

                    // Hydrate players with global notes (ensure consistency on load)
                    const hydrate = (list: Player[]) => list.map(p => ({ ...p, note: notesMap[p.id] !== undefined ? notesMap[p.id] : p.note }));

                    setHomePlayersDef(hydrate(data.homePlayersDef));
                    setHomePlayersOff(hydrate(data.homePlayersOff));
                    setAwayPlayersDef(hydrate(data.awayPlayersDef));
                    setAwayPlayersOff(hydrate(data.awayPlayersOff));
                    setHomeSubstitutes(hydrate(data.homeSubstitutes || []));
                    setAwaySubstitutes(hydrate(data.awaySubstitutes || []));

                    setHomeBallDef(data.homeBallDef || { x: 50, y: 50 });
                    setHomeBallOff(data.homeBallOff || { x: 50, y: 50 });
                    setAwayBallDef(data.awayBallDef || { x: 50, y: 50 });
                    setAwayBallOff(data.awayBallOff || { x: 50, y: 50 });

                    setHomeScore(data.homeScore || 0);
                    setAwayScore(data.awayScore || 0);
                    setNotasCasa(data.notasCasa || '');
                    setNotasCasaUpdatedAt(data.notasCasaUpdatedAt);
                    setNotasVisitante(data.notasVisitante || '');
                    setNotasVisitanteUpdatedAt(data.notasVisitanteUpdatedAt);

                    setHomeDefensiveNotes(data.homeDefensiveNotes || '');
                    setHomeOffensiveNotes(data.homeOffensiveNotes || '');
                    setAwayDefensiveNotes(data.awayDefensiveNotes || '');
                    setAwayOffensiveNotes(data.awayOffensiveNotes || '');

                    setHomeNoteHtml(data.homeNoteHtml || '');
                    setAwayNoteHtml(data.awayNoteHtml || '');

                    setHomeCoach(data.homeCoach || '');
                    setAwayCoach(data.awayCoach || '');

                    if (data.shareToken) setShareToken(data.shareToken);

                    const rawEvents = data.events || [];
                    const meta = readAnalysisMetadata(rawEvents);
                    setAnalysisMetadata(meta);
                    setCoachNotes(readCoachNotes(meta));
                    if (typeof meta.videoUrl === 'string') setVideoUrl(meta.videoUrl);
                    setEvents(rawEvents.filter((e: any) => e.type !== '_meta') as MatchEvent[]);

                    setHomeTeamColor(data.homeTeamColor || '#EF4444');
                    setAwayTeamColor(data.awayTeamColor || '#3B82F6');

                    const hArrowsDef = data.homeArrowsDef || [];
                    const aArrowsDef = data.awayArrowsDef || [];
                    const hRectsDef = data.homeRectanglesDef || [];
                    const aRectsDef = data.awayRectanglesDef || [];

                    setHomeArrows({ 'full_home': hArrowsDef });
                    setAwayArrows({ 'full_away': aArrowsDef });
                    setHomeRectangles({ 'full_home': hRectsDef });
                    setAwayRectangles({ 'full_away': aRectsDef });
                    setFieldDrawings(data.fieldDrawings || []);

                    setTags(data.tags || []);

                    // Load Boards
                    if (data.boards) {
                        setBoards(data.boards);
                        boardsRef.current = data.boards;
                    }

                    setHasUnsavedChanges(false);

                    const draftRaw = localStorage.getItem(`zona14_draft_${routeAnalysisId}`);
                    if (draftRaw) {
                        try {
                            setDraftRecovery({ savedAt: JSON.parse(draftRaw).savedAt });
                        } catch {
                            localStorage.removeItem(`zona14_draft_${routeAnalysisId}`);
                        }
                    }
                }
            }).catch(() => {
                toast.error('Não foi possível carregar a análise inteira. Tente abrir novamente.');
                navigate('/biblioteca', { replace: true });
            }).finally(() => setLoading(false));
        }
    }, [routeAnalysisId, navigate]);

    useEffect(() => {
        if (loading || (routeAnalysisId && routeAnalysisId !== 'new' && loadedAnalysisId !== routeAnalysisId)) return;
        let cancelled = false;
        void loadAnalysisCoaches({
            fixtureId: matchInfo.matchId,
            date: matchInfo.date,
            home: { name: matchInfo.homeTeam, logo: matchInfo.homeTeamLogo },
            away: { name: matchInfo.awayTeam, logo: matchInfo.awayTeamLogo },
        }).then(coaches => {
            if (cancelled) return;
            if (coaches.home) setHomeCoach(coaches.home);
            if (coaches.away) setAwayCoach(coaches.away);
        });
        return () => { cancelled = true; };
    }, [loading, loadedAnalysisId, routeAnalysisId, matchInfo.matchId, matchInfo.date, matchInfo.homeTeam, matchInfo.awayTeam, matchInfo.homeTeamLogo, matchInfo.awayTeamLogo]);

    // --- Board Management ---

    // Helper to capture current state into a Board object
    const captureCurrentStateAsBoard = (id: string, title?: string, order?: number): AnalysisBoard => {
        // Find existing board to preserve title/order if not provided
        const existing = boards.find(b => b.id === id);

        return {
            id,
            title: title || existing?.title || 'Sem Título',
            order: order !== undefined ? order : existing?.order || 0,
            fieldDrawings,
            homePlayersDef,
            homePlayersOff,
            awayPlayersDef,
            awayPlayersOff,
            homeSubstitutes,
            awaySubstitutes,
            homeArrowsDef: homeArrows['full_home'] || [], // Simplified: using 'full_home' key
            awayArrowsDef: awayArrows['full_away'] || [],
            homeRectanglesDef: homeRectangles['full_home'] || [],
            awayRectanglesDef: awayRectangles['full_away'] || [],
            ...hiddenPhasesFor(hiddenPhasesRef.current, id),
            homeBallDef,
            homeBallOff,
            awayBallDef,
            awayBallOff
        };
    };

    const saveCurrentBoardState = () => {
        if (activeBoardId === null) {
            // Default board is not stored in 'boards' state, it lives in the component state
            // and is pushed to 'boards' only when switching AWAY from it? 
            // NO. The 'boards' array only contains ADDITIONAL boards. 
            // The default board is the root state.
            // So we don't need to do anything here for the default board, 
            // as the component state IS the default board state.
            return;
        }

        // If we are on a custom board, update it in the boards array
        setBoards(prev => prev.map(b =>
            b.id === activeBoardId ? captureCurrentStateAsBoard(activeBoardId) : b
        ));
    };

    const handleSwitchBoard = (newBoardId: string | null) => {
        if (activeBoardId === newBoardId) return;

        // 1. Save current state
        if (activeBoardId !== null) {
            // We are leaving a custom board, save it to the array
            const currentBoard = boards.find(b => b.id === activeBoardId);
            if (currentBoard) {
                const updatedBoard = captureCurrentStateAsBoard(activeBoardId);
                setBoards(prev => prev.map(b => b.id === activeBoardId ? updatedBoard : b));
            }
        } else {
            // We are leaving the Default board. 
            // We need to persist the "Root State" somehow?
            // Actually, the component state variables (homePlayersDef, etc.) *ARE* the visual representation.
            // When we switch to a board, we overwrite these variables.
            // So we MUST save the Default Board state if we want to return to it.
            // BUT: The architecture implies 'boards' are separate entities.
            // The "Default" board is just a conceptual view of the root items.
            // To support switching back and forth, I need to store the "Default" board state in a ref or a special board entry?
            // Or better: The `AnalysisData` defines root items. 
            // When I switch To a board, I overwrite the UI.
            // When I switch Back to Null, I need to restore the UI from... where?
            // I need to store the "Default" board in a Ref or State when I leave it.
            defaultBoardRef.current = {
                fieldDrawings,
                homePlayersDef, homePlayersOff, awayPlayersDef, awayPlayersOff,
                homeSubstitutes, awaySubstitutes,
                homeArrowsDef: homeArrows['full_home'], homeArrowsOff: [],
                awayArrowsDef: awayArrows['full_away'], awayArrowsOff: [],
                homeRectanglesDef: homeRectangles['full_home'], homeRectanglesOff: [],
                awayRectanglesDef: awayRectangles['full_away'], awayRectanglesOff: [],
                homeBallDef, homeBallOff, awayBallDef, awayBallOff
            };
        }

        // 2. Load new state
        if (newBoardId === null) {
            // Restore Default Board
            const def = defaultBoardRef.current;
            if (def) {
                // Determine source for hydration: defaultBoardRef has the structure but maybe old notes?
                // Actually, if we just came from another board, defaultBoardRef is stale regarding GLOBAL notes if we adjusted them elsewhere.
                // We must hydrate ONLY the 'note' field from allPlayerNotes.

                const hydrate = (list: Player[]) => list.map(p => ({ ...p, note: allPlayerNotes[p.id] !== undefined ? allPlayerNotes[p.id] : p.note }));

                setHomePlayersDef(hydrate(def.homePlayersDef));
                setHomePlayersOff(hydrate(def.homePlayersOff));
                setAwayPlayersDef(hydrate(def.awayPlayersDef));
                setAwayPlayersOff(hydrate(def.awayPlayersOff));
                setHomeSubstitutes(hydrate(def.homeSubstitutes));
                setAwaySubstitutes(hydrate(def.awaySubstitutes));

                setHomeArrows({ 'full_home': def.homeArrowsDef });
                setAwayArrows({ 'full_away': def.awayArrowsDef });
                setHomeRectangles({ 'full_home': def.homeRectanglesDef });
                setAwayRectangles({ 'full_away': def.awayRectanglesDef });
                setFieldDrawings(def.fieldDrawings || []);

                setHomeBallDef(def.homeBallDef || { x: 50, y: 50 });
                setHomeBallOff(def.homeBallOff || { x: 50, y: 50 });
                setAwayBallDef(def.awayBallDef || { x: 50, y: 50 });
                setAwayBallOff(def.awayBallOff || { x: 50, y: 50 });
            }
        } else {
            const board = boards.find(b => b.id === newBoardId);
            if (board) {
                const hydrate = (list: Player[]) => list.map(p => ({ ...p, note: allPlayerNotes[p.id] !== undefined ? allPlayerNotes[p.id] : p.note }));

                setHomePlayersDef(hydrate(board.homePlayersDef));
                setHomePlayersOff(hydrate(board.homePlayersOff));
                setAwayPlayersDef(hydrate(board.awayPlayersDef));
                setAwayPlayersOff(hydrate(board.awayPlayersOff));
                setHomeSubstitutes(hydrate(board.homeSubstitutes));
                setAwaySubstitutes(hydrate(board.awaySubstitutes));

                setHomeArrows({ 'full_home': board.homeArrowsDef });
                setAwayArrows({ 'full_away': board.awayArrowsDef });
                setHomeRectangles({ 'full_home': board.homeRectanglesDef });
                setAwayRectangles({ 'full_away': board.awayRectanglesDef });
                setFieldDrawings(board.fieldDrawings || []);

                setHomeBallDef(board.homeBallDef || { x: 50, y: 50 });
                setHomeBallOff(board.homeBallOff || { x: 50, y: 50 });
                setAwayBallDef(board.awayBallDef || { x: 50, y: 50 });
                setAwayBallOff(board.awayBallOff || { x: 50, y: 50 });
            }
        }

        // Só trocar de cena não é uma alteração: o que foi mexido antes já marcou a análise como não salva.
        setActiveBoardId(newBoardId);
    };

    // Store default board state temporarily when switching tabs
    const defaultBoardRef = useRef<{
        fieldDrawings?: FieldDrawing[];
        homePlayersDef: Player[]; homePlayersOff: Player[];
        awayPlayersDef: Player[]; awayPlayersOff: Player[];
        homeSubstitutes: Player[]; awaySubstitutes: Player[];
        homeArrowsDef: Arrow[]; homeArrowsOff: Arrow[];
        awayArrowsDef: Arrow[]; awayArrowsOff: Arrow[];
        homeRectanglesDef: Rectangle[]; homeRectanglesOff: Rectangle[];
        awayRectanglesDef: Rectangle[]; awayRectanglesOff: Rectangle[];
        homeBallDef?: { x: number, y: number };
        homeBallOff?: { x: number, y: number };
        awayBallDef?: { x: number, y: number };
        awayBallOff?: { x: number, y: number };
    } | null>(null);

    // Initialize defaultBoardRef with initial state if needed
    useEffect(() => {
        if (!defaultBoardRef.current && homePlayersDef.length > 0) {
            // Basic init for safety, though handleSwitchBoard logic covers it usually
            // If we start and immediately switch, this might be needed.
            // Ideally we capture it on the fly.
        }
    }, [homePlayersDef]);

    // Draft check for new analyses (no DB load happens)
    useEffect(() => {
        if (!routeAnalysisId || routeAnalysisId === 'new') {
            const raw = localStorage.getItem(draftKey);
            if (raw) {
                try {
                    setDraftRecovery({ savedAt: JSON.parse(raw).savedAt });
                } catch {
                    localStorage.removeItem(draftKey);
                }
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // A mesma captura serve ao rascunho automatico e ao fechamento imediato.
    const persistDraft = useCallback(() => {
        try {
            localStorage.setItem(draftKey, JSON.stringify({
                savedAt: new Date().toISOString(),
                activeBoardId,
                defaultBoardSnapshot: defaultBoardRef.current,
                fieldDrawings,
                homePlayersDef, homePlayersOff, awayPlayersDef, awayPlayersOff,
                homeSubstitutes, awaySubstitutes,
                homeBallDef, homeBallOff, awayBallDef, awayBallOff,
                homeArrows, awayArrows,
                homeRectangles, awayRectangles,
                boards,
                homeScore, awayScore,
                homeCoach, awayCoach, coachNotes, analysisMetadata,
                homeTeamColor, awayTeamColor, homeTeamBgColor, awayTeamBgColor,
                notasCasa, notasVisitante,
                homeDefensiveNotes, homeOffensiveNotes, awayDefensiveNotes, awayOffensiveNotes,
                homeNoteHtml, awayNoteHtml,
                events,
                allPlayerNotes,
                tags,
            }));
        } catch {
            // localStorage unavailable (private mode, quota exceeded)
        }
    }, [draftKey,
        homePlayersDef, homePlayersOff, awayPlayersDef, awayPlayersOff,
        homeSubstitutes, awaySubstitutes,
        homeBallDef, homeBallOff, awayBallDef, awayBallOff,
        homeArrows, awayArrows,
        homeRectangles, awayRectangles,
        boards, activeBoardId, fieldDrawings,
        homeScore, awayScore,
        homeCoach, awayCoach, coachNotes, analysisMetadata,
        homeTeamColor, awayTeamColor, homeTeamBgColor, awayTeamBgColor,
        notasCasa, notasVisitante,
        homeDefensiveNotes, homeOffensiveNotes, awayDefensiveNotes, awayOffensiveNotes,
        homeNoteHtml, awayNoteHtml,
        events, allPlayerNotes, tags]);

    useEffect(() => {
        if (!hasUnsavedChanges) return;
        const timer = setTimeout(persistDraft, 1000);
        return () => clearTimeout(timer);
    }, [hasUnsavedChanges, persistDraft]);

    // Sair com alterações não salvas: pergunta se quer salvar, voltar ou descartar.
    const [leavePromptOpen, setLeavePromptOpen] = useState(false);
    const { rearm: rearmLeaveGuard, leave: leaveAnalysis } = useLeaveGuard(hasUnsavedChanges, () => setLeavePromptOpen(true));
    const handleCloseAnalysis = () => {
        if (hasUnsavedChanges) setLeavePromptOpen(true);
        else leaveAnalysis();
    };
    const handleStay = () => {
        setLeavePromptOpen(false);
        rearmLeaveGuard();
    };
    const handleDiscardAndLeave = () => {
        setHasUnsavedChanges(false); // cancela o rascunho automático pendente
        localStorage.removeItem(draftKey);
        leaveAnalysis();
    };
    const handleSaveAndLeave = async () => {
        if (await handleSave(true)) leaveAnalysis();
        else handleStay();
    };

    const handleAddBoard = () => {
        // Save current first
        saveCurrentBoardState();
        if (activeBoardId === null) {
            defaultBoardRef.current = {
                fieldDrawings,
                homePlayersDef, homePlayersOff, awayPlayersDef, awayPlayersOff,
                homeSubstitutes, awaySubstitutes,
                homeArrowsDef: homeArrows['full_home'], homeArrowsOff: [],
                awayArrowsDef: awayArrows['full_away'], awayArrowsOff: [],
                homeRectanglesDef: homeRectangles['full_home'], homeRectanglesOff: [],
                awayRectanglesDef: awayRectangles['full_away'], awayRectanglesOff: [],
                homeBallDef, homeBallOff, awayBallDef, awayBallOff
            };
        }

        const newBoard: AnalysisBoard = {
            fieldDrawings: [],
            id: uuidv4(),
            title: `Cena ${boards.length + 1}`,
            order: boards.length + 1,
            // Initialize with Clean State or Copy? User said "Tabs", like Browser. 
            // Browser tabs start blank (New Tab) or duplicate.
            // Let's Clean State but keep players? No, players are part of the scene.
            // But we need the SQUADS. 
            // In this app, "players" in state are positioned players.
            // Let's copy the SQUADS from the default/current board but reset positions?
            // Or simpler: Deep copy current board as starting point. This is often more useful in analysis.
            // "Duplicate Tab".
            // Let's start with a duplicate of the current view for continuity.
            homePlayersDef: [...homePlayersDef],
            homePlayersOff: [...homePlayersOff],
            awayPlayersDef: [...awayPlayersDef],
            awayPlayersOff: [...awayPlayersOff],
            homeSubstitutes: [...homeSubstitutes],
            awaySubstitutes: [...awaySubstitutes],
            homeArrowsDef: [], // Clear drawings
            homeArrowsOff: [],
            awayArrowsDef: [],
            awayArrowsOff: [],
            homeRectanglesDef: [],
            homeRectanglesOff: [],
            awayRectanglesDef: [],
            awayRectanglesOff: [],
            homeBallDef: { ...homeBallDef },
            homeBallOff: { ...homeBallOff },
            awayBallDef: { ...awayBallDef },
            awayBallOff: { ...awayBallOff }
        };

        setBoards(prev => [...prev, newBoard]);

        // Switch to new board
        // Logic similar to switch:
        setActiveBoardId(newBoard.id);

        // Load into UI (It's a copy of current minus drawings, so we just clear drawings)
        setHomeArrows({ 'full_home': [] });
        setAwayArrows({ 'full_away': [] });
        setHomeRectangles({ 'full_home': [] });
        setAwayRectangles({ 'full_away': [] });
        setFieldDrawings([]);
        setHasUnsavedChanges(true);
        toast.success('Nova cena criada');
    };

    const handleUpdateBoardTitle = (id: string, title: string) => {
        setBoards(prev => prev.map(b => b.id === id ? { ...b, title } : b));
        setHasUnsavedChanges(true);
    };

    const handleDeleteBoard = (id: string) => {
        if (activeBoardId === id) {
            handleSwitchBoard(null); // Switch to default before deleting
        }
        setBoards(prev => prev.filter(b => b.id !== id));
        setHasUnsavedChanges(true);
    };

    const handleRestoreDraft = () => {
        clearUndo();
        const raw = localStorage.getItem(draftKey);
        if (!raw) return;
        try {
            const d = normalizeAnalysisPlayers(JSON.parse(raw));
            setHomePlayersDef(d.homePlayersDef || []);
            setHomePlayersOff(d.homePlayersOff || []);
            setAwayPlayersDef(d.awayPlayersDef || []);
            setAwayPlayersOff(d.awayPlayersOff || []);
            setHomeSubstitutes(d.homeSubstitutes || []);
            setAwaySubstitutes(d.awaySubstitutes || []);
            setHomeBallDef(d.homeBallDef || { x: 50, y: 50 });
            setHomeBallOff(d.homeBallOff || { x: 50, y: 50 });
            setAwayBallDef(d.awayBallDef || { x: 50, y: 50 });
            setAwayBallOff(d.awayBallOff || { x: 50, y: 50 });
            setHomeArrows(d.homeArrows || { 'full_home': [] });
            setAwayArrows(d.awayArrows || { 'full_away': [] });
            setHomeRectangles(d.homeRectangles || { 'full_home': [] });
            setAwayRectangles(d.awayRectangles || { 'full_away': [] });
            setFieldDrawings(d.fieldDrawings || []);
            setBoards(d.boards || []);
            if (d.defaultBoardSnapshot) defaultBoardRef.current = normalizePlayerGroups(d.defaultBoardSnapshot);
            setActiveBoardId(d.activeBoardId ?? null);
            setHomeScore(d.homeScore || 0);
            setAwayScore(d.awayScore || 0);
            setHomeTeamColor(d.homeTeamColor || '#EF4444');
            setAwayTeamColor(d.awayTeamColor || '#3B82F6');
            setHomeTeamBgColor(d.homeTeamBgColor || '#090909');
            setAwayTeamBgColor(d.awayTeamBgColor || '#090909');
            setNotasCasa(d.notasCasa || '');
            setNotasVisitante(d.notasVisitante || '');
            setHomeDefensiveNotes(d.homeDefensiveNotes || '');
            setHomeOffensiveNotes(d.homeOffensiveNotes || '');
            setAwayDefensiveNotes(d.awayDefensiveNotes || '');
            setAwayOffensiveNotes(d.awayOffensiveNotes || '');
            setHomeNoteHtml(d.homeNoteHtml || '');
            setAwayNoteHtml(d.awayNoteHtml || '');
            setEvents(d.events || []);
            if (d.coachNotes) setCoachNotes(readCoachNotes({ coachNotes: d.coachNotes }));
            if (d.analysisMetadata && typeof d.analysisMetadata === 'object') setAnalysisMetadata(d.analysisMetadata);
            if (d.allPlayerNotes) setAllPlayerNotes(d.allPlayerNotes);
            if (d.tags) setTags(d.tags);
            setHasUnsavedChanges(true);
            setDraftRecovery(null);
            toast.success('Rascunho restaurado');
        } catch {
            toast.error('Erro ao restaurar rascunho');
            localStorage.removeItem(draftKey);
            setDraftRecovery(null);
        }
    };

    const handleDiscardDraft = () => {
        localStorage.removeItem(draftKey);
        setDraftRecovery(null);
    };


    // Handlers
    const handlePlayerMove = (id: number, pos: { x: number, y: number }, team: 'home' | 'away', phase: string) => {
        const updateFn = team === 'home'
            ? (phase === 'defensive' ? setHomePlayersDef : setHomePlayersOff)
            : (phase === 'defensive' ? setAwayPlayersDef : setAwayPlayersOff);

        updateFn(prev => prev.map(p => p.id === id ? { ...p, position: pos } : p));
        setHasUnsavedChanges(true);
    };

    const handleBallMove = (pos: { x: number, y: number }, team: 'home' | 'away', phase: string) => {
        const updateFn = team === 'home'
            ? (phase === 'defensive' ? setHomeBallDef : setHomeBallOff)
            : (phase === 'defensive' ? setAwayBallDef : setAwayBallOff);
        updateFn(pos);
        setHasUnsavedChanges(true);
    };

    const handleBenchPlayerClick = (benchPlayer: Player) => {


        const isHomeBench = homeSubstitutes.find(p => p.id === benchPlayer.id);
        const isAwayBench = awaySubstitutes.find(p => p.id === benchPlayer.id);



        if (selectedPlayerId) {
            if (isHomeBench) {
                const starter = homePlayersDef.find(p => p.id === selectedPlayerId) || homePlayersOff.find(p => p.id === selectedPlayerId);


                if (starter) {
                    setHomeSubstitutes(prev => [...prev.filter(p => p.id !== benchPlayer.id), { ...starter, isStarter: false, position: { x: 50, y: 50 } }]);
                    const updateField = (prev: Player[]) => prev.map(p =>
                        p.id === starter.id ? { ...benchPlayer, position: p.position, isStarter: true } : p
                    );
                    setHomePlayersDef(updateField);
                    setHomePlayersOff(updateField);
                    setSelectedPlayerId(null);
                    toast.success('Substituição realizada');
                    setHasUnsavedChanges(true);
                } else {

                }
            } else if (isAwayBench) {
                const starter = awayPlayersDef.find(p => p.id === selectedPlayerId) || awayPlayersOff.find(p => p.id === selectedPlayerId);


                if (starter) {
                    setAwaySubstitutes(prev => [...prev.filter(p => p.id !== benchPlayer.id), { ...starter, isStarter: false, position: { x: 50, y: 50 } }]);
                    const updateField = (prev: Player[]) => prev.map(p =>
                        p.id === starter.id ? { ...benchPlayer, position: p.position, isStarter: true } : p
                    );
                    setAwayPlayersDef(updateField);
                    setAwayPlayersOff(updateField);
                    setSelectedPlayerId(null);
                    toast.success('Substituição realizada');
                    setHasUnsavedChanges(true);
                } else {

                }
            }
        } else {
            if (isHomeBench) {
                setHomeSubstitutes(prev => prev.filter(p => p.id !== benchPlayer.id));
                setHomePlayersDef(prev => [...prev, { ...benchPlayer, isStarter: true, position: { x: 50, y: 50 } }]);
                setHomePlayersOff(prev => [...prev, { ...benchPlayer, isStarter: true, position: { x: 50, y: 50 } }]);
                toast.success('Adicionado ao campo');
            } else if (isAwayBench) {
                setAwaySubstitutes(prev => prev.filter(p => p.id !== benchPlayer.id));
                setAwayPlayersDef(prev => [...prev, { ...benchPlayer, isStarter: true, position: { x: 50, y: 50 } }]);
                setAwayPlayersOff(prev => [...prev, { ...benchPlayer, isStarter: true, position: { x: 50, y: 50 } }]);
                toast.success('Adicionado ao campo');
            }
            setHasUnsavedChanges(true);
        }
    };

    const handleNoteSave = async (team: 'home' | 'away', content: string) => {
        setAutoSaveStatus('saving');
        if (team === 'home') { setNotasCasa(content); setNotasCasaUpdatedAt(new Date().toISOString()); }
        else { setNotasVisitante(content); setNotasVisitanteUpdatedAt(new Date().toISOString()); }
        setAutoSaveStatus('saved');
    };

    const handleSave = async (leaving = false): Promise<boolean> => {
        setSaveStatus('loading');
        try {
            // Must capture current board state before saving
            let finalBoards = [...boards];
            let finalDefaultBoard = defaultBoardRef.current;

            if (activeBoardId !== null) {
                // Update active board in list
                const currentBoard = captureCurrentStateAsBoard(activeBoardId);
                finalBoards = finalBoards.map(b => b.id === activeBoardId ? currentBoard : b);

                // For Default Board data, we use the ref (if we previously switched away from it)
                // OR we have to trust that if we never switched away, the state variables ARE the default board.
                // Wait, if activeBoardId !== null, then the state variables are NOT the default board.
                // So we use defaultBoardRef.current.
                if (!finalDefaultBoard) {
                    // Should not happen if we switched cleanly? 
                    // Logic gap: If we load directly into a custom board (not implemented yet, defaulting to null),
                    // defaultBoardRef might be empty. 
                    // But we init with activeBoardId = null.
                }
            } else {
                // Active Board IS Default. 
                // So state variables ARE the default board.
                // WE DO NOT need to look at defaultBoardRef.
                // We just construct the payload from state.
            }

            // Construct Payload
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const data: any = {
                id: currentAnalysisId,
                matchId: matchInfo.matchId,
                homeTeam: matchInfo.homeTeam,
                awayTeam: matchInfo.awayTeam,
                homeTeamLogo: matchInfo.homeTeamLogo,
                awayTeamLogo: matchInfo.awayTeamLogo,
                // Análises antigas de partidas nasceram sem o campeonato: ele entra quando a API o informa.
                competition: matchInfo.competition || undefined,
                home_score: homeScore,
                away_score: awayScore,

                // Detailed Notes
                notasCasa: notasCasa,
                notasVisitante,
                notasVisitanteUpdatedAt,
                homeDefensiveNotes,
                homeOffensiveNotes,
                homeBenchNotes,
                awayDefensiveNotes,
                awayOffensiveNotes,
                awayBenchNotes,
                homeNoteHtml,
                awayNoteHtml,
                homeTeamColor,
                awayTeamColor,
                homeTeamBgColor,
                awayTeamBgColor,
                homeTeamNotes: '',
                homeOffNotes: '',
                awayTeamNotes: '',
                awayOffNotes: '',
                homeCoach,
                awayCoach,
                tipo: 'analise_completa',

                // Default Board Items (Either current state OR from Ref)
                fieldDrawings: activeBoardId === null ? fieldDrawings : finalDefaultBoard?.fieldDrawings || [],
                homePlayersDef: activeBoardId === null ? homePlayersDef : finalDefaultBoard?.homePlayersDef || [],
                homePlayersOff: activeBoardId === null ? homePlayersOff : finalDefaultBoard?.homePlayersOff || [],
                awayPlayersDef: activeBoardId === null ? awayPlayersDef : finalDefaultBoard?.awayPlayersDef || [],
                awayPlayersOff: activeBoardId === null ? awayPlayersOff : finalDefaultBoard?.awayPlayersOff || [],
                homeSubstitutes: activeBoardId === null ? homeSubstitutes : finalDefaultBoard?.homeSubstitutes || [],
                awaySubstitutes: activeBoardId === null ? awaySubstitutes : finalDefaultBoard?.awaySubstitutes || [],

                homeBallDef: activeBoardId === null ? homeBallDef : finalDefaultBoard?.homeBallDef,
                homeBallOff: activeBoardId === null ? homeBallOff : finalDefaultBoard?.homeBallOff,
                awayBallDef: activeBoardId === null ? awayBallDef : finalDefaultBoard?.awayBallDef,
                awayBallOff: activeBoardId === null ? awayBallOff : finalDefaultBoard?.awayBallOff,

                homeArrowsDef: activeBoardId === null ? homeArrows['full_home'] : finalDefaultBoard?.homeArrowsDef || [],
                awayArrowsDef: activeBoardId === null ? awayArrows['full_away'] : finalDefaultBoard?.awayArrowsDef || [],
                homeRectanglesDef: activeBoardId === null ? homeRectangles['full_home'] : finalDefaultBoard?.homeRectanglesDef || [],
                awayRectanglesDef: activeBoardId === null ? awayRectangles['full_away'] : finalDefaultBoard?.awayRectanglesDef || [],
                ...hiddenPhasesFor(hiddenPhasesRef.current, null),

                // possessionSplit: analise salva sem switcher nao e convertida de novo.
                events: eventsWithMetadata(events, { ...analysisMetadata, ...possessionSplitMetadata, ...(videoUrl ? { videoUrl } : {}), coachNotes }),
                tags: tags || [],

                // NEW: Boards
                // Inject Global Notes into ALL boards states and Default Board state before saving
                boards: finalBoards.map(b => ({
                    ...b,
                    homePlayersDef: b.homePlayersDef.map(p => ({ ...p, note: allPlayerNotes[p.id] !== undefined ? allPlayerNotes[p.id] : p.note })),
                    homePlayersOff: b.homePlayersOff.map(p => ({ ...p, note: allPlayerNotes[p.id] !== undefined ? allPlayerNotes[p.id] : p.note })),
                    awayPlayersDef: b.awayPlayersDef.map(p => ({ ...p, note: allPlayerNotes[p.id] !== undefined ? allPlayerNotes[p.id] : p.note })),
                    awayPlayersOff: b.awayPlayersOff.map(p => ({ ...p, note: allPlayerNotes[p.id] !== undefined ? allPlayerNotes[p.id] : p.note })),
                    homeSubstitutes: b.homeSubstitutes.map(p => ({ ...p, note: allPlayerNotes[p.id] !== undefined ? allPlayerNotes[p.id] : p.note })),
                    awaySubstitutes: b.awaySubstitutes.map(p => ({ ...p, note: allPlayerNotes[p.id] !== undefined ? allPlayerNotes[p.id] : p.note })),
                }))
            };

            // Inject Global Notes into Default Board items (which are top level params)
            const hydrate = (list: Player[]) => list.map(p => ({ ...p, note: allPlayerNotes[p.id] !== undefined ? allPlayerNotes[p.id] : p.note }));
            data.homePlayersDef = hydrate(data.homePlayersDef);
            data.homePlayersOff = hydrate(data.homePlayersOff);
            data.awayPlayersDef = hydrate(data.awayPlayersDef);
            data.awayPlayersOff = hydrate(data.awayPlayersOff);
            data.homeSubstitutes = hydrate(data.homeSubstitutes);
            data.awaySubstitutes = hydrate(data.awaySubstitutes);

            const savedId = await analysisService.saveAnalysis(data);
            setCurrentAnalysisId(savedId);
            setBoards(finalBoards); // Update state with synchronized boards
            setSaveStatus('success');
            setHasUnsavedChanges(false);
            localStorage.removeItem(draftKey);

            if (!leaving && (!routeAnalysisId || routeAnalysisId === 'new')) {
                navigate(`/analysis-complete/saved/${savedId}`, { replace: true });
            }
            toast.success('Análise Completa salva!');
            return true;
        } catch (e) {
            console.error(e);
            toast.error('Erro ao salvar');
            setSaveStatus('idle');
            return false;
        } finally {
            setTimeout(() => setSaveStatus('idle'), 2000);
        }
    };

    // Desfazer desenho (Ctrl+Z e botao da barra). Cada entrada guarda o inverso do que foi
    // feito: criar -> apagar; apagar -> recriar. Apagar varios desenhos de uma vez (borracha)
    // vira um unico passo. Mover desenhos nao entra, e a pilha zera ao trocar de cena.
    const undoStack = useRef<Array<() => void>>([]);
    const undoGroup = useRef<Array<() => void> | null>(null);
    const [undoCount, setUndoCount] = useState(0);
    const pushUndo = (inverse: () => void) => {
        if (!undoGroup.current) {
            const group: Array<() => void> = [];
            undoGroup.current = group;
            queueMicrotask(() => {
                undoGroup.current = null;
                undoStack.current.push(() => [...group].reverse().forEach(fn => fn()));
                if (undoStack.current.length > 100) undoStack.current.shift();
                setUndoCount(undoStack.current.length);
            });
        }
        undoGroup.current.push(inverse);
    };
    const clearUndo = () => { undoStack.current = []; setUndoCount(0); };
    const handleUndo = () => {
        const undo = undoStack.current.pop();
        setUndoCount(undoStack.current.length);
        if (!undo) return;
        undo();
        setHasUnsavedChanges(true);
    };
    useEffect(() => { clearUndo(); }, [activeBoardId, loadedAnalysisId]);

    const addArrowRaw = (arrow: Arrow, team: 'home' | 'away', phase: string) => {
        if (team === 'home') setHomeArrows(prev => ({ ...prev, [phase]: [...(prev[phase] || []), arrow] }));
        else setAwayArrows(prev => ({ ...prev, [phase]: [...(prev[phase] || []), arrow] }));
    };
    const removeArrowRaw = (id: string, team: 'home' | 'away', phase: string) => {
        if (team === 'home') setHomeArrows(prev => ({ ...prev, [phase]: (prev[phase] || []).filter(a => a.id !== id) }));
        else setAwayArrows(prev => ({ ...prev, [phase]: (prev[phase] || []).filter(a => a.id !== id) }));
    };
    const addRectangleRaw = (rect: Rectangle, team: 'home' | 'away', phase: string) => {
        if (team === 'home') setHomeRectangles(prev => ({ ...prev, [phase]: [...(prev[phase] || []), rect] }));
        else setAwayRectangles(prev => ({ ...prev, [phase]: [...(prev[phase] || []), rect] }));
    };
    const removeRectangleRaw = (id: string, team: 'home' | 'away', phase: string) => {
        if (team === 'home') setHomeRectangles(prev => ({ ...prev, [phase]: (prev[phase] || []).filter(r => r.id !== id) }));
        else setAwayRectangles(prev => ({ ...prev, [phase]: (prev[phase] || []).filter(r => r.id !== id) }));
    };

    // Drawing Handlers
    const handleAddArrow = (arrow: Omit<Arrow, 'id'>, team: 'home' | 'away', phase: string) => {
        const newArrow = { ...arrow, id: uuidv4() };
        addArrowRaw(newArrow, team, phase);
        pushUndo(() => removeArrowRaw(newArrow.id, team, phase));
        setHasUnsavedChanges(true);
    };
    const handleRemoveArrow = (id: string, team: 'home' | 'away', phase: string) => {
        const removed = (team === 'home' ? homeArrows : awayArrows)[phase]?.find(a => a.id === id);
        removeArrowRaw(id, team, phase);
        if (removed) pushUndo(() => addArrowRaw(removed, team, phase));
        setHasUnsavedChanges(true);
    };
    const handleMoveArrow = (id: string, dx: number, dy: number, team: 'home' | 'away', phase: string) => {
        const update = (list: Arrow[]) => list.map(a => a.id === id ? { ...a, startX: a.startX + dx, startY: a.startY + dy, endX: a.endX + dx, endY: a.endY + dy } : a);
        if (team === 'home') setHomeArrows(prev => ({ ...prev, [phase]: update(prev[phase]) }));
        else setAwayArrows(prev => ({ ...prev, [phase]: update(prev[phase]) }));
        setHasUnsavedChanges(true);
    };
    // Seta vinculada a dois jogadores: arrastar um deles move so a ponta dele.
    const handleShiftArrow = (id: string, part: 'start' | 'end', dx: number, dy: number, team: 'home' | 'away', phase: string) => {
        const update = (list: Arrow[]) => list.map(a => a.id === id ? shiftSegment(a, part, dx, dy) : a);
        if (team === 'home') setHomeArrows(prev => ({ ...prev, [phase]: update(prev[phase]) }));
        else setAwayArrows(prev => ({ ...prev, [phase]: update(prev[phase]) }));
        setHasUnsavedChanges(true);
    };
    const handleAddRectangle = (rect: Omit<Rectangle, 'id'>, team: 'home' | 'away', phase: string) => {
        const newRect = { ...rect, id: uuidv4() };
        addRectangleRaw(newRect, team, phase);
        pushUndo(() => removeRectangleRaw(newRect.id, team, phase));
        setHasUnsavedChanges(true);
    };
    const handleRemoveRectangle = (id: string, team: 'home' | 'away', phase: string) => {
        const removed = (team === 'home' ? homeRectangles : awayRectangles)[phase]?.find(r => r.id === id);
        removeRectangleRaw(id, team, phase);
        if (removed) pushUndo(() => addRectangleRaw(removed, team, phase));
        setHasUnsavedChanges(true);
    };
    const handleAddFieldDrawing = (drawing: NewFieldDrawing) => {
        const created = { ...drawing, id: uuidv4() } as FieldDrawing;
        setFieldDrawings(prev => [...prev, created]);
        pushUndo(() => setFieldDrawings(prev => prev.filter(d => d.id !== created.id)));
        setHasUnsavedChanges(true);
    };
    const handleRemoveFieldDrawing = (id: string) => {
        const removed = fieldDrawings.find(d => d.id === id);
        setFieldDrawings(prev => prev.filter(d => d.id !== id));
        if (removed) pushUndo(() => setFieldDrawings(prev => prev.some(d => d.id === removed.id) ? prev : [...prev, removed]));
        setHasUnsavedChanges(true);
    };
    const handleMoveRectangle = (id: string, dx: number, dy: number, team: 'home' | 'away', phase: string) => {
        const update = (list: Rectangle[]) => list.map(r => r.id === id ? { ...r, startX: r.startX + dx, startY: r.startY + dy, endX: r.endX + dx, endY: r.endY + dy } : r);
        if (team === 'home') setHomeRectangles(prev => ({ ...prev, [phase]: update(prev[phase]) }));
        else setAwayRectangles(prev => ({ ...prev, [phase]: update(prev[phase]) }));
        setHasUnsavedChanges(true);
    };

    const handlePromoteToStarter = (player: Player) => {
        const isHome = homeSubstitutes.some(p => p.id === player.id);
        const isAway = awaySubstitutes.some(p => p.id === player.id);

        if (isHome) {
            setHomeSubstitutes(prev => prev.filter(p => p.id !== player.id));
            setHomePlayersDef(prev => [...prev, { ...player, isStarter: true, position: { x: 50, y: 50 } }]);
            setHomePlayersOff(prev => [...prev, { ...player, isStarter: true, position: { x: 50, y: 50 } }]);
        } else if (isAway) {
            setAwaySubstitutes(prev => prev.filter(p => p.id !== player.id));
            setAwayPlayersDef(prev => [...prev, { ...player, isStarter: true, position: { x: 50, y: 50 } }]);
            setAwayPlayersOff(prev => [...prev, { ...player, isStarter: true, position: { x: 50, y: 50 } }]);
        }
        setEditingPlayer(null);
        setHasUnsavedChanges(true);
        toast.success('Promovido para titular');
    };

    /** Troca um titular por um reserva (ou um reserva por um titular), na mesma posição. */
    const handleSubstitute = (target: Player, replacement: Player) => {
        const isHomeStarter = homePlayersDef.some(p => p.id === target.id) || homePlayersOff.some(p => p.id === target.id);
        const isAwayStarter = awayPlayersDef.some(p => p.id === target.id) || awayPlayersOff.some(p => p.id === target.id);
        const isHomeBench = homeSubstitutes.some(p => p.id === target.id);
        const isAwayBench = awaySubstitutes.some(p => p.id === target.id);
        const starter = isHomeStarter || isAwayStarter ? target : replacement;
        const benchPlayer = isHomeStarter || isAwayStarter ? replacement : target;
        const updateField = (prev: Player[]) => prev.map(p =>
            p.id === starter.id ? { ...benchPlayer, position: p.position, isStarter: true } : p
        );

        if (isHomeStarter || isHomeBench) {
            setHomeSubstitutes(prev => [...prev.filter(p => p.id !== benchPlayer.id), { ...starter, isStarter: false, position: { x: 50, y: 50 } }]);
            setHomePlayersDef(updateField); setHomePlayersOff(updateField);
        } else if (isAwayStarter || isAwayBench) {
            setAwaySubstitutes(prev => [...prev.filter(p => p.id !== benchPlayer.id), { ...starter, isStarter: false, position: { x: 50, y: 50 } }]);
            setAwayPlayersDef(updateField); setAwayPlayersOff(updateField);
        } else return;

        setEditingPlayer(null);
        setHasUnsavedChanges(true);
        toast.success(`Entra ${benchPlayer.name}, sai ${starter.name}`);
    };

    /** Tira o jogador do campo e manda para o banco, com "Desfazer" no aviso. */
    const handleSendToBench = (player: Player) => {
        const isHome = homePlayersDef.some(p => p.id === player.id) || homePlayersOff.some(p => p.id === player.id);
        const isAway = !isHome && (awayPlayersDef.some(p => p.id === player.id) || awayPlayersOff.some(p => p.id === player.id));
        if (!isHome && !isAway) return;
        const def = (isHome ? homePlayersDef : awayPlayersDef).find(p => p.id === player.id);
        const off = (isHome ? homePlayersOff : awayPlayersOff).find(p => p.id === player.id);
        const [setDef, setOff, setBench] = isHome
            ? [setHomePlayersDef, setHomePlayersOff, setHomeSubstitutes]
            : [setAwayPlayersDef, setAwayPlayersOff, setAwaySubstitutes];

        setDef(prev => prev.filter(p => p.id !== player.id));
        setOff(prev => prev.filter(p => p.id !== player.id));
        setBench(prev => [...prev, { ...player, isStarter: false, position: { x: 50, y: 50 } }]);
        setEditingPlayer(null);
        setHasUnsavedChanges(true);

        const undo = () => {
            setBench(prev => prev.filter(p => p.id !== player.id));
            if (def) setDef(prev => prev.some(p => p.id === player.id) ? prev : [...prev, def]);
            if (off) setOff(prev => prev.some(p => p.id === player.id) ? prev : [...prev, off]);
            setHasUnsavedChanges(true);
        };
        toast(t => (
            <span className="flex items-center gap-3">
                <span className="min-w-0 flex-1">{player.name} foi para o banco</span>
                <button type="button" onClick={() => { undo(); toast.dismiss(t.id); }} className="z-btn ghost accent sm">
                    Desfazer
                </button>
            </span>
        ), { duration: 6000 });
    };

    const handleAddEvent = (newEvent: Omit<MatchEvent, 'id'>) => {
        const event: MatchEvent = {
            ...newEvent,
            id: uuidv4()
        };
        setEvents(prev => [...prev, event]);
        setHasUnsavedChanges(true);
        toast.success('Evento adicionado');
        setIsAddEventModalOpen(false);
    };

    const handleRemoveEvent = (id: string) => {
        setEvents(prev => prev.filter(e => e.id !== id));
        setHasUnsavedChanges(true);
        toast.success('Evento removido');
    };

    const handleDownloadField = async () => {
        setIsDownloading(true);
        try {
            await downloadFieldImage(null, fieldFileName(matchInfo.homeTeam, matchInfo.awayTeam));
        } catch {
            toast.error('Não foi possível gerar a imagem do campinho.');
        } finally {
            setIsDownloading(false);
        }
    };

    const handleSaveEvent = (eventData: Omit<MatchEvent, 'id'>) => {
        if (eventToEdit) {
            setEvents(prev => prev.map(e => e.id === eventToEdit.id ? { ...eventData, id: e.id } : e));
            setHasUnsavedChanges(true);
            toast.success('Evento atualizado');
            setEventToEdit(null);
        } else {
            handleAddEvent(eventData);
        }
        setIsAddEventModalOpen(false);
    };

    const handleUpdatePlayerDetails = (player: Player) => {
        setAllPlayerNotes(previous => ({ ...previous, [player.id]: player.note || '' }));
        const update = (list: Player[]) => updatePlayerDetails(list, player);
        setHomePlayersDef(update); setHomePlayersOff(update); setAwayPlayersDef(update); setAwayPlayersOff(update);
        setHomeSubstitutes(update); setAwaySubstitutes(update);
        setBoards(previous => previous.map(board => updatePlayerGroupDetails(board, player)));
        if (defaultBoardRef.current) defaultBoardRef.current = updatePlayerGroupDetails(defaultBoardRef.current, player);
        setEditingPlayer(player);
        setHasUnsavedChanges(true);
    };

    return (
        <>
        <AnalysisLayout
            matchInfo={{ ...matchInfo, homeScore, awayScore }}
            onHeaderTeamClick={setNotesTeam}
            mobileActions={
                <MobileHeaderActions
                    onShare={() => setIsShareModalOpen(true)}
                    onDownload={handleDownloadField}
                    isDownloading={isDownloading}
                    onSave={() => void handleSave()}
                    isSaving={saveStatus === 'loading'}
                    hasUnsavedChanges={hasUnsavedChanges}
                />
            }
            actions={
                <>
                    <IconButton icon={<Download className="h-[18px] w-[18px]" />} label="Baixar imagem do campinho" onClick={handleDownloadField} isLoading={isDownloading} />
                    <IconButton icon={<Share2 className="h-[18px] w-[18px]" />} label="Compartilhar análise" onClick={() => setIsShareModalOpen(true)} />
                    <button
                        type="button"
                        onClick={() => void handleSave()}
                        disabled={saveStatus === 'loading'}
                        title={hasUnsavedChanges ? 'Há alterações não salvas' : 'Salvar análise'}
                        className="z-btn primary relative ml-1.5"
                    >
                        {saveStatus === 'loading' ? <span className="spin" aria-hidden /> : <Save className="h-4 w-4" />}
                        {saveStatus === 'loading' ? 'Salvando…' : 'Salvar'}
                        {hasUnsavedChanges && saveStatus !== 'loading' && <span className="z14-unsaved-dot" aria-hidden />}
                    </button>
                </>
            }
            hideNavigationControls
            onClose={handleCloseAnalysis}
        >


            {!loading && draftRecovery && (
                <div className="z-alert warning mx-2 mb-2 w-auto shrink-0 items-center !py-2.5 lg:mx-4" role="status">
                    <span className="min-w-0 flex-1 text-[13.5px] font-semibold !text-z-text">
                        Rascunho não salvo ({new Date(draftRecovery.savedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })})
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                        <button type="button" onClick={handleDiscardDraft} className="z-btn ghost sm">Descartar</button>
                        <button type="button" onClick={handleRestoreDraft} className="z-btn primary sm">Restaurar</button>
                    </div>
                </div>
            )}

            {loading ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-3" role="status">
                    <span className="z-spin" aria-hidden />
                    <p className="z-caption">Carregando análise…</p>
                </div>
            ) : (
                <FullAnalysisMode
                    currentAnalysisId={currentAnalysisId}
                    onTeamColorsChange={(team, colors) => {
                        if (team === 'home') { setHomeTeamBgColor(colors.background); setHomeTeamColor(colors.foreground); }
                        else { setAwayTeamBgColor(colors.background); setAwayTeamColor(colors.foreground); }
                        setHasUnsavedChanges(true);
                    }}
                    fieldDrawings={fieldDrawings}
                    onAddFieldDrawing={handleAddFieldDrawing}
                    onUpdateFieldDrawing={drawing => { setFieldDrawings(prev => prev.map(d => d.id === drawing.id ? drawing : d)); setHasUnsavedChanges(true); }}
                    onRemoveFieldDrawing={handleRemoveFieldDrawing}
                    onUndo={handleUndo}
                    canUndo={undoCount > 0}
                    notesTeam={notesTeam}
                    onNotesTeamChange={setNotesTeam}
                    homeTeamName={matchInfo.homeTeam}
                    awayTeamName={matchInfo.awayTeam}
                    homeTeamColor={homeTeamColor}
                    awayTeamColor={awayTeamColor}
                    homeTeamBgColor={homeTeamBgColor}
                    awayTeamBgColor={awayTeamBgColor}
                    homeTeamLogo={matchInfo.homeTeamLogo}
                    awayTeamLogo={matchInfo.awayTeamLogo}

                    homePlayersDef={homePlayersDef}
                    homePlayersOff={homePlayersOff}
                    homeSubstitutes={homeSubstitutes}
                    homeArrows={homeArrows}
                    homeRectangles={homeRectangles}

                    awayPlayersDef={awayPlayersDef}
                    awayPlayersOff={awayPlayersOff}
                    awaySubstitutes={awaySubstitutes}
                    awayArrows={awayArrows}

                    awayRectangles={awayRectangles}

                    homeCoachName={homeCoach}
                    awayCoachName={awayCoach}
                    homeCoachNote={coachNotes.home}
                    awayCoachNote={coachNotes.away}
                    onCoachNoteChange={(team, note) => {
                        setCoachNotes(prev => ({ ...prev, [team]: note }));
                        setHasUnsavedChanges(true);
                    }}

                    ballPositions={{
                        homeDef: homeBallDef,
                        homeOff: homeBallOff,
                        awayDef: awayBallDef,
                        awayOff: awayBallOff
                    }}
                    onBallMove={handleBallMove}

                    onPlayerMove={handlePlayerMove}
                    onPlayerClick={(p) => { setSelectedPlayerId(p.id); }}
                    onPlayerDoubleClick={(p) => openPlayerModal(p)}
                    onBenchPlayerClick={handleBenchPlayerClick}
                    playerActions={{
                        substitute: handleSubstitute,
                        sendToBench: handleSendToBench,
                        promote: handlePromoteToStarter,
                        openNotes: player => openPlayerModal(player),
                        edit: player => openPlayerModal(player, true),
                        open: (player, view) => openPlayerModal(player, false, view),
                    }}
                    mobileActionsInHeader

                    activeTool={activeTool}
                    onToolChange={setActiveTool}

                    onAddArrow={handleAddArrow}
                    onRemoveArrow={handleRemoveArrow}
                    onMoveArrow={handleMoveArrow}
                    onShiftArrow={handleShiftArrow}
                    onAddRectangle={handleAddRectangle}
                    onRemoveRectangle={handleRemoveRectangle}
                    onMoveRectangle={handleMoveRectangle}

                    events={events}
                    homeNoteHtml={homeNoteHtml}
                    awayNoteHtml={awayNoteHtml}
                    onNoteChange={(team, html) => {
                        if (team === 'home') setHomeNoteHtml(html);
                        else setAwayNoteHtml(html);
                        setHasUnsavedChanges(true);
                    }}
                    onNoteError={(msg) => toast.error(msg)}
                    onOpenColorPicker={() => setIsColorPickerOpen(true)}
                    onOpenAnalysis={() => setIsAnalysisSidebarOpen(true)}
                    onOpenEvents={() => setIsEventsSidebarOpen(true)}
                    onSave={() => void handleSave()}
                    onExport={handleDownloadField}
                    isDownloading={isDownloading}
                    isSaving={saveStatus === 'loading'}
                    hasUnsavedChanges={hasUnsavedChanges}
                    onShare={() => setIsShareModalOpen(true)}
                    activeBoardId={activeBoardId}
                    onDeleteBoard={handleDeleteBoard}
                    tabsSlot={
                        <AnalysisTabs
                            boards={boards}
                            activeBoardId={activeBoardId}
                            onSwitchBoard={handleSwitchBoard}
                            onAddBoard={handleAddBoard}
                            onUpdateBoardTitle={handleUpdateBoardTitle}
                            onDeleteBoard={handleDeleteBoard}
                        />
                    }
                />
            )}

            {/* Real Coach Names hidden or custom implementation? */}
            <div className="hidden" />

            <ColorPickerModal
                isOpen={isColorPickerOpen}
                onClose={() => setIsColorPickerOpen(false)}
                homeTeamName={matchInfo.homeTeam}
                awayTeamName={matchInfo.awayTeam}
                homeTeamColor={homeTeamColor}
                awayTeamColor={awayTeamColor}
                homeTeamBgColor={homeTeamBgColor}
                awayTeamBgColor={awayTeamBgColor}
                onHomeColorChange={(c) => { setHomeTeamColor(c); setHasUnsavedChanges(true); }}
                onAwayColorChange={(c) => { setAwayTeamColor(c); setHasUnsavedChanges(true); }}
                onHomeBgColorChange={(c) => { setHomeTeamBgColor(c); setHasUnsavedChanges(true); }}
                onAwayBgColorChange={(c) => { setAwayTeamBgColor(c); setHasUnsavedChanges(true); }}
            />
            <AnalysisSidebar
                isOpen={isAnalysisSidebarOpen}
                onClose={() => setIsAnalysisSidebarOpen(false)}
                homeTeamName={matchInfo.homeTeam}
                awayTeamName={matchInfo.awayTeam}
                homeDefensiveNotes={homeDefensiveNotes}
                homeOffensiveNotes={homeOffensiveNotes}
                onHomeDefensiveNotesChange={(v) => { setHomeDefensiveNotes(v); setHasUnsavedChanges(true); }}
                onHomeOffensiveNotesChange={(v) => { setHomeOffensiveNotes(v); setHasUnsavedChanges(true); }}
                awayDefensiveNotes={awayDefensiveNotes}
                awayOffensiveNotes={awayOffensiveNotes}
                onAwayDefensiveNotesChange={(v) => { setAwayDefensiveNotes(v); setHasUnsavedChanges(true); }}
                onAwayOffensiveNotesChange={(v) => { setAwayOffensiveNotes(v); setHasUnsavedChanges(true); }}
                autoSaveStatus="idle"
                tags={tags || []}
                onTagsChange={(newTags) => {
                    setTags(newTags);
                    setHasUnsavedChanges(true);
                }}
                activeTab={analysisSidebarTab}
                onTabChange={setAnalysisSidebarTab}
            />
            <EventsSidebar
                isOpen={isEventsSidebarOpen}
                onClose={() => setIsEventsSidebarOpen(false)}
                events={events
                    .filter(e => ['goal', 'yellow_card', 'red_card', 'substitution', 'other'].includes(e.type))
                    .map(e => ({
                        id: e.id,
                        type: e.type as any, // Cast to any to avoid strict union mismatch if 'other' is not in MatchTimeline types
                        minute: e.minute,
                        playerName: e.player_name,
                        team: 'home' as const // Simplified: in full mode we might not know team easily unless tracked; defaulting to home for now or need better logic.
                    }))}
                onAddEvent={(newEvent) => handleAddEvent({ ...newEvent, player_name: newEvent.playerName, type: newEvent.type as any })}
                onRemoveEvent={handleRemoveEvent}
                homeTeam={matchInfo.homeTeam}
                awayTeam={matchInfo.awayTeam}
                homePlayers={homePlayersDef.map(p => ({ id: p.id, name: p.name, number: p.number }))}
                awayPlayers={awayPlayersDef.map(p => ({ id: p.id, name: p.name, number: p.number }))}
            />
            <AddEventModal
                isOpen={isAddEventModalOpen}
                onClose={() => { setIsAddEventModalOpen(false); setEventToEdit(null); }}
                onSave={handleSaveEvent}
                homeTeamName={matchInfo.homeTeam}
                awayTeamName={matchInfo.awayTeam}
                homePlayers={homePlayersDef}
                awayPlayers={awayPlayersDef}
                homeSubstitutes={homeSubstitutes}
                awaySubstitutes={awaySubstitutes}
                initialData={eventToEdit}
            />
            <EventsExpansionModal
                isOpen={isEventsExpansionModalOpen}
                onClose={() => setIsEventsExpansionModalOpen(false)}
                events={events}
                onAddEvent={() => setIsAddEventModalOpen(true)}
                onEditEvent={(e) => { setEventToEdit(e); setIsAddEventModalOpen(true); }}
                onDeleteEvent={handleRemoveEvent}
            />
            <PlayerEditModal
                currentAnalysisId={currentAnalysisId}
                team={(() => {
                    const home = [homePlayersDef, homePlayersOff, homeSubstitutes].flat().some(player => player.id === editingPlayer?.id);
                    return { name: home ? matchInfo.homeTeam : matchInfo.awayTeam, logo: home ? matchInfo.homeTeamLogo : matchInfo.awayTeamLogo };
                })()}
                teamBgColor={[homePlayersDef, homePlayersOff, homeSubstitutes].flat().some(player => player.id === editingPlayer?.id) ? homeTeamBgColor : awayTeamBgColor}
                onChange={handleUpdatePlayerDetails}
                onError={message => toast.error(message)}
                player={editingPlayer}
                isOpen={!!editingPlayer}
                startEditing={editingPlayerFields}
                initialView={editingPlayerView}
                stacked={!!notesTeam}
                onClose={() => setEditingPlayer(null)}
                onSave={(p) => {
                    handleUpdatePlayerDetails(p);
                    setEditingPlayer(null);
                    setHasUnsavedChanges(true);
                }}
                benchPlayers={(() => {
                    if (!editingPlayer) return homeSubstitutes;
                    // Check if player is on field
                    const isHomeField = homePlayersDef.some(p => p.id === editingPlayer.id) || homePlayersOff.some(p => p.id === editingPlayer.id);
                    const isAwayField = awayPlayersDef.some(p => p.id === editingPlayer.id) || awayPlayersOff.some(p => p.id === editingPlayer.id);

                    if (isHomeField) return homeSubstitutes;
                    if (isAwayField) return awaySubstitutes;

                    // If not on field, check if on bench
                    const isHomeBench = homeSubstitutes.some(p => p.id === editingPlayer.id);
                    if (isHomeBench) return homePlayersDef; // Return starters for swapping
                    return awayPlayersDef; // Return starters for swapping
                })()}
                substituteListTitle={(() => {
                    if (!editingPlayer) return 'Substituir por um Reserva';
                    const isHomeBench = homeSubstitutes.some(p => p.id === editingPlayer.id);
                    const isAwayBench = awaySubstitutes.some(p => p.id === editingPlayer.id);
                    if (isHomeBench || isAwayBench) return 'Substituir por um Titular';
                    return 'Substituir por um Reserva';
                })()}
                onPromoteToStarter={(() => {
                    if (!editingPlayer) return undefined;
                    const isBench = homeSubstitutes.some(p => p.id === editingPlayer.id) || awaySubstitutes.some(p => p.id === editingPlayer.id);
                    return isBench ? handlePromoteToStarter : undefined;
                })()}
                onSendToBench={(() => {
                    if (!editingPlayer) return undefined;
                    const isField = homePlayersDef.some(p => p.id === editingPlayer.id) || homePlayersOff.some(p => p.id === editingPlayer.id) ||
                        awayPlayersDef.some(p => p.id === editingPlayer.id) || awayPlayersOff.some(p => p.id === editingPlayer.id);
                    return isField ? handleSendToBench : undefined;
                })()}
                onSubstitute={(target, replacement) => { if (target) handleSubstitute(target, replacement); }}
            />
            <NotesModal
                isOpen={isNotesModalOpen}
                onClose={() => setIsNotesModalOpen(false)}
                homeTeamName={matchInfo.homeTeam}
                awayTeamName={matchInfo.awayTeam}
                homeNotes={notasCasa}
                awayNotes={notasVisitante}
                homeUpdatedAt={notasCasaUpdatedAt}
                awayUpdatedAt={notasVisitanteUpdatedAt}
                onSave={handleNoteSave}
                saveStatus={autoSaveStatus}
            />

            {currentAnalysisId && (
                <ShareModal
                    isOpen={isShareModalOpen}
                    onClose={() => setIsShareModalOpen(false)}
                    analysisId={currentAnalysisId}
                    existingShareToken={shareToken}
                    analysisTitle={isSingleTeam(matchInfo.awayTeam) ? matchInfo.homeTeam : matchInfo.homeTeam + ' vs ' + matchInfo.awayTeam}
                />
            )}

            {leavePromptOpen && (
                <UnsavedChangesModal
                    onSave={() => void handleSaveAndLeave()}
                    onStay={handleStay}
                    onDiscard={handleDiscardAndLeave}
                    isSaving={saveStatus === 'loading'}
                />
            )}
        </AnalysisLayout>

        </>
    );
}

export default FullAnalysisPage;
