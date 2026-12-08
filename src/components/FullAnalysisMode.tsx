import React, { useState, useMemo, useRef, useCallback, useEffect, type ReactNode } from 'react';
import TacticalField from './TacticalField';
import { type ToolType } from './Toolbar';
import { FullAnalysisToolbar, DrawingColorPill } from './FullAnalysisToolbar';
import TeamRosterPanel from './analysis/TeamRosterPanel';
import PlayerContextMenu, { type PlayerMenuTarget } from './analysis/PlayerContextMenu';
import { TOOL_SHORTCUTS, isDrawingTool, shouldIgnoreShortcut, isTypingOrDialogOpen, isUndoShortcut } from '../utils/toolShortcuts';
import { SoccerBallIcon } from './icons/SoccerBall';
import MobileBottomSheet from './MobileBottomSheet';
import { useIsMobile } from '../hooks/useIsMobile';
import type { Player } from '../types/Player';
import type { Arrow } from '../types/Arrow';
import type { Rectangle } from '../types/Rectangle';
import { DEFAULT_DRAWING_COLORS, type DrawingColors, type DrawingTool, type FieldDrawing, type NewFieldDrawing } from '../types/FieldDrawing';
import { DrawingColorOptions } from './analysis/DrawingColorMenu';
import {
    Hand, MoveRight, Minus, Square, Eraser, Circle, Type, Undo2,
    Download, Share2, Save, Loader2, Palette,
    Pencil, Users, Trash2,
} from 'lucide-react';
import CoachNotesModal from './CoachNotesModal';
import TeamLogoImage from './TeamLogoImage';
import TeamNotesModal from './analysis/TeamNotesModal';
import { nameKey, type PlayerTally } from '../utils/playerTally';
import { teamPlayers } from '../utils/teamLibrary';

interface FullAnalysisModeProps {
    currentAnalysisId?: string;
    onTeamColorsChange?: (team: 'home' | 'away', colors: { background: string; foreground: string }) => void;
    fieldDrawings?: FieldDrawing[];
    onAddFieldDrawing?: (drawing: NewFieldDrawing) => void;
    onUpdateFieldDrawing?: (drawing: FieldDrawing) => void;
    onRemoveFieldDrawing?: (id: string) => void;
    homeTeamName: string;
    awayTeamName: string;
    homeTeamColor: string;
    awayTeamColor: string;
    homeTeamBgColor?: string;
    awayTeamBgColor?: string;
    homeTeamLogo?: string;
    awayTeamLogo?: string;
    /** Vem da escalacao da API-Football; nao e editavel na tela. */
    homeCoachName: string;
    awayCoachName: string;
    homeCoachNote?: string;
    awayCoachNote?: string;
    onCoachNoteChange?: (team: 'home' | 'away', note: string) => void;

    ballPositions: {
        homeDef: { x: number; y: number };
        homeOff: { x: number; y: number };
        awayDef: { x: number; y: number };
        awayOff: { x: number; y: number };
    };
    homePlayersDef: Player[];
    homePlayersOff: Player[];
    homeSubstitutes: Player[];
    homeArrows: Record<string, Arrow[]>;
    homeRectangles: Record<string, Rectangle[]>;

    awayPlayersDef: Player[];
    awayPlayersOff: Player[];
    awaySubstitutes: Player[];
    awayArrows: Record<string, Arrow[]>;
    awayRectangles: Record<string, Rectangle[]>;

    onBallMove: (pos: { x: number, y: number }, team: 'home' | 'away', phase: string) => void;
    onPlayerMove: (id: number, pos: { x: number, y: number }, team: 'home' | 'away', phase: string) => void;
    onBenchPlayerClick: (player: Player, team: 'home' | 'away') => void;
    onPlayerClick: (player: Player) => void;
    onPlayerDoubleClick: (player: Player) => void;

    activeTool: ToolType;
    onToolChange: (tool: ToolType) => void;
    onOpenColorPicker: () => void;
    onOpenAnalysis: () => void;
    onOpenEvents: () => void;
    onSave: () => void;
    onExport: () => void;
    isSaving: boolean;
    isDownloading?: boolean;
    hasUnsavedChanges: boolean;
    onShare: () => void;

    onAddArrow: (arrow: Omit<Arrow, 'id'>, team: 'home' | 'away', phase: string) => void;
    onRemoveArrow: (id: string, team: 'home' | 'away', phase: string) => void;
    onMoveArrow: (id: string, dx: number, dy: number, team: 'home' | 'away', phase: string) => void;
    /** Move so uma ponta da seta (vinculada a um jogador). */
    onShiftArrow?: (id: string, part: 'start' | 'end', dx: number, dy: number, team: 'home' | 'away', phase: string) => void;

    onAddRectangle: (rect: Omit<Rectangle, 'id'>, team: 'home' | 'away', phase: string) => void;
    onRemoveRectangle: (id: string, team: 'home' | 'away', phase: string) => void;
    onMoveRectangle: (id: string, dx: number, dy: number, team: 'home' | 'away', phase: string) => void;

    /** Eventos da partida — alimentam os indicativos de gol e assistencia. */
    events?: Array<{ type?: string; player_name?: string; secondary_player_name?: string }>;

    /** Anotacao unica por time (HTML), aberta pelo escudo. */
    homeNoteHtml?: string;
    awayNoteHtml?: string;
    onNoteChange?: (team: 'home' | 'away', html: string) => void;
    onNoteError?: (message: string) => void;
    notesTeam?: 'home' | 'away' | null;
    onNotesTeamChange?: (team: 'home' | 'away' | null) => void;

    /** Desfaz o ultimo desenho (Ctrl+Z e botao da barra). */
    onUndo?: () => void;
    canUndo?: boolean;

    /** Acoes do menu do botao direito sobre o jogador (so no editor). */
    playerActions?: {
        substitute: (target: Player, replacement: Player) => void;
        sendToBench: (player: Player) => void;
        promote: (player: Player) => void;
        openNotes: (player: Player) => void;
        edit: (player: Player) => void;
    };

    readOnly?: boolean;
    hideSidePanels?: boolean;
    tabsSlot?: ReactNode;
    activeBoardId?: string | null;
    onDeleteBoard?: (boardId: string) => void;
}


// ─── Main component ──────────────────────────────────────────────────────────
export const FullAnalysisMode: React.FC<FullAnalysisModeProps> = ({
    currentAnalysisId, onTeamColorsChange,
    fieldDrawings = [], onAddFieldDrawing, onUpdateFieldDrawing, onRemoveFieldDrawing,
    homeTeamName, awayTeamName,
    homeTeamColor, awayTeamColor,
    homeTeamBgColor = '#090909', awayTeamBgColor = '#090909',
    homeCoachName, awayCoachName, homeCoachNote = '', awayCoachNote = '', onCoachNoteChange,
    homeTeamLogo, awayTeamLogo,
    ballPositions,
    homePlayersDef, homePlayersOff, homeSubstitutes, homeArrows, homeRectangles,
    awayPlayersDef, awayPlayersOff, awaySubstitutes, awayArrows, awayRectangles,
    onBallMove, onPlayerMove, onBenchPlayerClick, onPlayerClick, onPlayerDoubleClick,
    activeTool, onToolChange, onOpenColorPicker,
    onSave, onExport, isSaving, isDownloading = false, hasUnsavedChanges, onShare,
    onAddArrow, onRemoveArrow, onMoveArrow, onShiftArrow,
    onAddRectangle, onRemoveRectangle, onMoveRectangle,
    events,
    homeNoteHtml = '', awayNoteHtml = '', onNoteChange, onNoteError,
    notesTeam, onNotesTeamChange,
    playerActions, onUndo, canUndo = false,
    readOnly = false, hideSidePanels = false, tabsSlot, activeBoardId, onDeleteBoard,
}) => {
    const isMobile = useIsMobile();
    const centerRef = useRef<HTMLDivElement>(null);
    const [fieldBounds, setFieldBounds] = useState<{ left: number; width: number }>();
    const alignControls = useCallback((bounds: { left: number; width: number }) => {
        if (!centerRef.current) return;
        const left = bounds.left - centerRef.current.getBoundingClientRect().left;
        setFieldBounds(prev => prev && Math.abs(prev.left - left) < 0.1 && Math.abs(prev.width - bounds.width) < 0.1
            ? prev : { left, width: bounds.width });
    }, []);
    const [coachNotesTeam, setCoachNotesTeam] = useState<'home' | 'away' | null>(null);
    const coachNotesModal = coachNotesTeam && (
        <CoachNotesModal
            key={coachNotesTeam}
            coachName={coachNotesTeam === 'home' ? homeCoachName : awayCoachName}
            teamName={coachNotesTeam === 'home' ? homeTeamName : awayTeamName}
            note={coachNotesTeam === 'home' ? homeCoachNote : awayCoachNote}
            teamLogo={coachNotesTeam === 'home' ? homeTeamLogo : awayTeamLogo}
            teamBgColor={coachNotesTeam === 'home' ? homeTeamBgColor : awayTeamBgColor}
            readOnly={readOnly || !onCoachNoteChange}
            onChange={note => onCoachNoteChange?.(coachNotesTeam, note)}
            onClose={() => setCoachNotesTeam(null)}
            onError={onNoteError}
        />
    );
    const [localNotesTeam, setLocalNotesTeam] = useState<'home' | 'away' | null>(null);
    const activeNotesTeam = notesTeam === undefined ? localNotesTeam : notesTeam;
    const openTeamNotes = onNotesTeamChange ?? setLocalNotesTeam;
    const teamNotesModal = activeNotesTeam && (
        <TeamNotesModal
            key={activeNotesTeam}
            teamName={activeNotesTeam === 'home' ? homeTeamName : awayTeamName}
            teamColor={activeNotesTeam === 'home' ? homeTeamColor : awayTeamColor}
            teamBgColor={activeNotesTeam === 'home' ? homeTeamBgColor : awayTeamBgColor}
            teamLogo={activeNotesTeam === 'home' ? homeTeamLogo : awayTeamLogo}
            currentAnalysisId={currentAnalysisId}
            players={teamPlayers({ homePlayersDef, homePlayersOff, homeSubstitutes, awayPlayersDef, awayPlayersOff, awaySubstitutes }, activeNotesTeam)}
            onColorsChange={onTeamColorsChange ? colors => onTeamColorsChange(activeNotesTeam, colors) : undefined}
            value={activeNotesTeam === 'home' ? homeNoteHtml : awayNoteHtml}
            onChange={html => onNoteChange?.(activeNotesTeam, html)}
            onClose={() => openTeamNotes(null)}
            readOnly={readOnly || !onNoteChange}
            onError={onNoteError}
        />
    );
    // Mantem a fase inicial e os dados das fases antigas sem o seletor de posse.
    const [possession] = useState<'home' | 'away'>('home');
    // A toolbar do desktop agora e sempre visivel, entao nao ha mais estado de
    // aberta/fechada. No mobile as ferramentas continuam no bottom sheet.
    const [showHomePlayers, setShowHomePlayers] = useState(true);
    const [showAwayPlayers, setShowAwayPlayers] = useState(true);
    // Colunas dos times recolhidas (escudo e números): o campo ganha largura. Lembrado neste aparelho.
    const [rostersCollapsed, setRostersCollapsed] = useState(() => {
        try { return localStorage.getItem('zona14_rosters_collapsed_v1') === '1'; } catch { return false; }
    });
    const toggleRostersCollapsed = useCallback(() => {
        setRostersCollapsed(prev => {
            const next = !prev;
            try { localStorage.setItem('zona14_rosters_collapsed_v1', next ? '1' : '0'); } catch { /* storage indisponível */ }
            return next;
        });
    }, []);
    const [isBenchSheetOpen, setIsBenchSheetOpen] = useState(false);
    const [isToolsSheetOpen, setIsToolsSheetOpen] = useState(false);
    const showLabels = true;
    const [showBall, setShowBall] = useState(true);
    const [drawingColors, setDrawingColors] = useState<DrawingColors>(DEFAULT_DRAWING_COLORS);
    const changeDrawingColor = (tool: DrawingTool, color: string) => setDrawingColors(prev => ({ ...prev, [tool]: color }));
    const selectedDrawingTool = activeTool in drawingColors ? activeTool as DrawingTool : 'arrow';

    // Menu do botao direito sobre um jogador (peca em campo ou linha do elenco).
    const [menu, setMenu] = useState<PlayerMenuTarget | null>(null);
    const closeMenu = useCallback(() => setMenu(null), []);
    const canOpenMenu = !readOnly && !!playerActions;
    const teamOf = (id: number): 'home' | 'away' =>
        [homePlayersDef, homePlayersOff, homeSubstitutes].some(list => list.some(p => p.id === id)) ? 'home' : 'away';
    const openPlayerMenu = (player: Player, location: 'field' | 'bench', x: number, y: number) => {
        const team = teamOf(player.id);
        const lists = team === 'home'
            ? (location === 'field' ? [homePlayersDef, homePlayersOff] : [homeSubstitutes])
            : (location === 'field' ? [awayPlayersDef, awayPlayersOff] : [awaySubstitutes]);
        const stored = lists.flat().find(p => p.id === player.id) ?? player;
        setMenu({ player: stored, team, location, x, y });
    };

    // Atalhos das ferramentas (desktop): V A L R O T E e B para a bola.
    useEffect(() => {
        if (isMobile || readOnly) return;
        const onKey = (event: KeyboardEvent) => {
            if (isUndoShortcut(event)) {
                if (event.defaultPrevented || isTypingOrDialogOpen(event)) return;
                event.preventDefault();
                if (canUndo) onUndo?.();
                return;
            }
            if (shouldIgnoreShortcut(event)) return;
            const key = event.key.toLowerCase();
            if (key === 'b') { event.preventDefault(); setShowBall(v => !v); return; }
            const tool = TOOL_SHORTCUTS[key];
            if (tool) { event.preventDefault(); onToolChange(tool); }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [isMobile, readOnly, onToolChange, canUndo, onUndo]);

    // Gols e assistencias por jogador. Associados por nome porque MatchEvent
    // guarda player_name/secondary_player_name, nao o id do jogador.
    const tallies = useMemo(() => {
        const map = new Map<string, PlayerTally>();
        const bump = (n: string | undefined, field: keyof PlayerTally) => {
            if (!n?.trim()) return;
            const key = nameKey(n);
            const cur = map.get(key) ?? { goals: 0, assists: 0 };
            cur[field] += 1;
            map.set(key, cur);
        };
        for (const e of events ?? []) {
            if (e?.type !== 'goal') continue;
            bump(e.player_name, 'goals');
            bump(e.secondary_player_name, 'assists');
        }
        return map;
    }, [events]);

    const playersToRender = useMemo(() => {
        const list: Player[] = [];
        if (possession === 'home') {
            if (showHomePlayers) list.push(...homePlayersOff.map(p => ({ ...p, color: homeTeamColor, backgroundColor: homeTeamBgColor, borderColor: homeTeamColor })));
            if (showAwayPlayers) list.push(...awayPlayersDef.map(p => ({ ...p, color: awayTeamColor, backgroundColor: awayTeamBgColor, borderColor: awayTeamColor })));
        } else {
            if (showAwayPlayers) list.push(...awayPlayersOff.map(p => ({ ...p, color: awayTeamColor, backgroundColor: awayTeamBgColor, borderColor: awayTeamColor })));
            if (showHomePlayers) list.push(...homePlayersDef.map(p => ({ ...p, color: homeTeamColor, backgroundColor: homeTeamBgColor, borderColor: homeTeamColor })));
        }
        return list;
    }, [possession, showHomePlayers, showAwayPlayers, homePlayersOff, homePlayersDef, awayPlayersOff, awayPlayersDef, homeTeamColor, awayTeamColor, homeTeamBgColor, awayTeamBgColor]);

    const handlePlayerMove = (id: number, pos: { x: number, y: number }) => {
        let team: 'home' | 'away' | null = null;
        let phase: 'defensive' | 'offensive' | null = null;
        if (possession === 'home') {
            if (homePlayersOff.find(p => p.id === id)) { team = 'home'; phase = 'offensive'; }
            else if (awayPlayersDef.find(p => p.id === id)) { team = 'away'; phase = 'defensive'; }
        } else {
            if (awayPlayersOff.find(p => p.id === id)) { team = 'away'; phase = 'offensive'; }
            else if (homePlayersDef.find(p => p.id === id)) { team = 'home'; phase = 'defensive'; }
        }
        if (team && phase) onPlayerMove(id, pos, team, phase);
    };

    const currentDrawTeam = possession === 'home' ? 'home' : 'away';
    const currentPhaseKey = possession === 'home' ? 'full_home' : 'full_away';
    const currentArrows = possession === 'home'
        ? (showHomePlayers ? homeArrows['full_home'] : [])
        : (showAwayPlayers ? awayArrows['full_away'] : []);
    const currentRects = possession === 'home'
        ? (showHomePlayers ? homeRectangles['full_home'] : [])
        : (showAwayPlayers ? awayRectangles['full_away'] : []);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const playerNotes = playersToRender.reduce((acc, p) => (p as any).note ? ({ ...acc, [p.id]: (p as any).note }) : acc, {} as Record<number, string>);

    const tacticalFieldProps = {
        tabsSlot,
        players: playersToRender,
        onPlayerMove: (id: number, pos: { x: number, y: number }) => handlePlayerMove(id, pos),
        onPlayerClick,
        onPlayerDoubleClick,
        mode: (activeTool === 'select' || activeTool === 'eraser' ? 'move' : activeTool === 'arrow' ? 'draw' : activeTool) as 'move' | 'draw' | 'rectangle' | 'line' | 'circle' | 'text',
        drawings: fieldDrawings,
        onAddDrawing: onAddFieldDrawing,
        onUpdateDrawing: onUpdateFieldDrawing,
        onRemoveDrawing: onRemoveFieldDrawing,
        drawingColor: drawingColors[selectedDrawingTool],
        isEraserMode: activeTool === 'eraser',
        arrows: currentArrows || [],
        rectangles: currentRects || [],
        onAddArrow: (a: Omit<Arrow, 'id'>) => onAddArrow(a, currentDrawTeam, currentPhaseKey),
        onRemoveArrow: (id: string) => onRemoveArrow(id, currentDrawTeam, currentPhaseKey),
        onMoveArrow: (id: string, x: number, y: number) => onMoveArrow(id, x, y, currentDrawTeam, currentPhaseKey),
        onShiftArrow: onShiftArrow
            ? (id: string, part: 'start' | 'end', x: number, y: number) => onShiftArrow(id, part, x, y, currentDrawTeam, currentPhaseKey)
            : undefined,
        onAddRectangle: (r: Omit<Rectangle, 'id'>) => onAddRectangle(r, currentDrawTeam, currentPhaseKey),
        onRemoveRectangle: (id: string) => onRemoveRectangle(id, currentDrawTeam, currentPhaseKey),
        onMoveRectangle: (id: string, x: number, y: number) => onMoveRectangle(id, x, y, currentDrawTeam, currentPhaseKey),
        playerColor: currentDrawTeam === 'home' ? homeTeamColor : awayTeamColor,
        rectangleColor: drawingColors.rectangle,
        playerScale: 0.85,
        readOnly,
        playerNotes,
        ballPosition: possession === 'home' ? ballPositions?.homeOff : ballPositions?.awayOff,
        onBallMove: (pos: { x: number, y: number }) => onBallMove?.(pos, possession, 'offensive'),
        ballScale: 0.7,
        showLabels,
        showBall,
    };

    // ── MOBILE LAYOUT ────────────────────────────────────────────────────────
    if (isMobile) {
        const totalBench = homeSubstitutes.length + awaySubstitutes.length;

        // Active tool icon for the FAB
        const fabToolIcon = activeTool === 'arrow' ? <MoveRight className="w-5 h-5" />
            : activeTool === 'line' ? <Minus className="w-5 h-5" />
            : activeTool === 'circle' ? <Circle className="w-5 h-5" />
            : activeTool === 'text' ? <Type className="w-5 h-5" />
            : activeTool === 'rectangle' ? <Square className="w-5 h-5" />
            : activeTool === 'eraser' ? <Eraser className="w-5 h-5" />
            : <Pencil className="w-5 h-5" />;

        return (
            <div className="flex flex-col flex-1 min-h-0 bg-surface-base overflow-hidden">
                {coachNotesModal}
                {teamNotesModal}

                {/* ── Campo + barra de controles ────────────────────────── */}
                <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
                    {/* Field — fills all available space between tabs and controls bar */}
                    <div className="flex-1 min-h-0 relative w-full overflow-hidden">
                        <TacticalField
                            {...tacticalFieldProps}
                            orientation="vertical"
                            playerScale={1.5}
                        />
                    </div>

                    {/* Banco, escudos para anotacoes e ferramentas abaixo do campo. */}
                    <div className="shrink-0 flex items-center gap-2 px-3" style={{ height: 'calc(56px + env(safe-area-inset-bottom, 0px))', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
                        {/* Bench button */}
                        {!hideSidePanels && (
                        <button
                            onClick={() => setIsBenchSheetOpen(true)}
                            className="flex items-center gap-1.5 rounded-2xl px-3 py-2.5 border border-white/10 active:scale-95 transition-transform shrink-0"
                            style={{ background: 'rgba(0,0,0,0.7)', boxShadow: '0 2px 8px rgba(0,0,0,0.5)' }}
                            title="Banco de reservas"
                        >
                            <Users className="w-4 h-4 text-gray-300" />
                            {totalBench > 0 && (
                                <span className="text-xs font-bold text-gray-300">{totalBench}</span>
                            )}
                        </button>
                        )}

                        <div className="flex flex-1 items-center justify-center gap-2">
                            {!hideSidePanels && (['home', 'away'] as const).map(team => (
                                <button key={team} type="button" onClick={() => openTeamNotes(team)} aria-label={`Abrir anotações de ${team === 'home' ? homeTeamName : awayTeamName}`} className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-black/40 active:scale-95">
                                    <TeamLogoImage logoUrl={team === 'home' ? homeTeamLogo : awayTeamLogo} teamName={team === 'home' ? homeTeamName : awayTeamName} className="h-8 w-8" bareFallback />
                                </button>
                            ))}
                        </div>

                        {/* Visibilidade da bola */}
                        <button
                            onClick={() => setShowBall(v => !v)}
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center border active:scale-95 transition-transform shrink-0 ${!showBall ? 'border-brand-primary/50 text-brand-primary' : 'border-white/10 text-gray-300'}`}
                            style={{ background: !showBall ? 'rgba(39,216,136,0.12)' : 'rgba(0,0,0,0.7)', boxShadow: '0 2px 8px rgba(0,0,0,0.5)' }}
                            title={showBall ? 'Ocultar bola' : 'Mostrar bola'}
                        >
                            <SoccerBallIcon off={!showBall} className="w-4 h-4" />
                        </button>

                        {/* Tools button */}
                        {!readOnly && (
                            <button
                                onClick={() => setIsToolsSheetOpen(true)}
                                className={`w-12 h-12 rounded-2xl flex items-center justify-center border border-white/10 active:scale-95 transition-transform relative shrink-0 ${activeTool !== 'select' ? 'text-gray-900' : 'text-white'}`}
                                style={{
                                    background: activeTool !== 'select' ? homeTeamColor : 'rgba(0,0,0,0.7)',
                                    boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
                                }}
                                title="Ferramentas"
                            >
                                {fabToolIcon}
                                {hasUnsavedChanges && !isSaving && (
                                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-orange-500 rounded-full border border-surface-base" />
                                )}
                            </button>
                        )}
                    </div>
                </div>

                {/* ── Bench bottom sheet ─────────────────────────────────── */}
                {isBenchSheetOpen && !hideSidePanels && (
                    <MobileBottomSheet
                        homeTeamName={homeTeamName}
                        awayTeamName={awayTeamName}
                        homeTeamColor={homeTeamColor}
                        awayTeamColor={awayTeamColor}
                        homeSubstitutes={homeSubstitutes}
                        awaySubstitutes={awaySubstitutes}
                        homePlayers={homePlayersDef}
                        awayPlayers={awayPlayersDef}
                        homeCoachName={homeCoachName}
                        awayCoachName={awayCoachName}
                        homeCoachNote={homeCoachNote}
                        awayCoachNote={awayCoachNote}
                        onCoachClick={setCoachNotesTeam}
                        tallies={tallies}
                        activePossession={possession}
                        onBenchPlayerClick={onBenchPlayerClick}
                        onPlayerDoubleClick={onPlayerDoubleClick}
                        onClose={() => setIsBenchSheetOpen(false)}
                        readOnly={readOnly}
                    />
                )}

                {/* ── Tools bottom sheet ─────────────────────────────────── */}
                {isToolsSheetOpen && !readOnly && (
                    <>
                        <div
                            className="fixed inset-0 z-[75] bg-black/40"
                            onClick={() => setIsToolsSheetOpen(false)}
                        />
                        <div
                            className="fixed bottom-0 left-0 right-0 z-[80] flex flex-col rounded-t-2xl border-t border-gray-700/50"
                            style={{ background: 'rgb(var(--c-bg-raised))', boxShadow: '0 -8px 40px rgba(0,0,0,0.35)' }}
                            onClick={e => e.stopPropagation()}
                        >
                            {/* Drag handle */}
                            <div className="flex justify-center pt-3 pb-1 shrink-0">
                                <div className="w-10 h-1 bg-gray-600 rounded-full" />
                            </div>

                            <div className="px-4 pb-4">
                                {/* Tool grid — row 1: drawing tools */}
                                <div className="grid grid-cols-4 gap-2 mb-2">
                                    {[
                                        { tool: 'select' as const, icon: <Hand className="w-5 h-5" />, label: 'Mover' },
                                        { tool: 'arrow' as const, icon: <MoveRight className="w-5 h-5" />, label: 'Seta' },
                                        { tool: 'line' as const, icon: <Minus className="w-5 h-5" />, label: 'Linha' },
                                        { tool: 'rectangle' as const, icon: <Square className="w-5 h-5" />, label: 'Área' },
                                        { tool: 'circle' as const, icon: <Circle className="w-5 h-5" />, label: 'Círculo' },
                                        { tool: 'text' as const, icon: <Type className="w-5 h-5" />, label: 'Texto' },
                                        { tool: 'eraser' as const, icon: <Eraser className="w-5 h-5" />, label: 'Apagar' },
                                    ].map(({ tool, icon, label }) => (
                                        <button
                                            key={tool}
                                            onClick={() => { onToolChange(tool); setIsToolsSheetOpen(false); }}
                                            className={`flex flex-col items-center justify-center h-16 rounded-xl gap-1.5 transition-all active:scale-95 border ${
                                                activeTool === tool
                                                    ? 'bg-brand-primary/15 border-brand-primary/40 text-brand-primary'
                                                    : 'bg-gray-800/70 border-gray-700/40 text-gray-300 hover:text-white'
                                            }`}
                                        >
                                            {icon}
                                            <span className="text-[10px] font-medium">{label}</span>
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        aria-label="Desfazer desenho"
                                        disabled={!canUndo}
                                        onClick={() => { onUndo?.(); setIsToolsSheetOpen(false); }}
                                        className="flex h-16 flex-col items-center justify-center gap-1.5 rounded-xl border border-gray-700/40 bg-gray-800/70 text-gray-300 transition-all hover:text-white active:scale-95 disabled:opacity-40"
                                    >
                                        <Undo2 className="h-5 w-5" />
                                        <span className="text-[10px] font-medium">Desfazer</span>
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Editar cores dos times"
                                        onClick={() => { setIsToolsSheetOpen(false); onOpenColorPicker(); }}
                                        className="flex h-16 flex-col items-center justify-center gap-1.5 rounded-xl border border-gray-700/40 bg-gray-800/70 text-gray-300 transition-all hover:text-white active:scale-95"
                                    >
                                        <Palette className="h-5 w-5" />
                                        <span className="text-[10px] font-medium">Cores</span>
                                    </button>
                                </div>

                                <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/20 p-3">
                                    <span className="text-xs text-gray-400">Cor do desenho</span>
                                    <div className="flex gap-2"><DrawingColorOptions value={drawingColors[selectedDrawingTool]} onChange={color => changeDrawingColor(selectedDrawingTool, color)} /></div>
                                </div>
                                {/* Baixar, compartilhar e salvar */}
                                <div className="flex gap-2">
                                    <button
                                        onClick={onExport}
                                        disabled={isDownloading}
                                        aria-label="Baixar imagem do campinho"
                                        className="flex-1 flex items-center justify-center gap-2 h-11 rounded-xl bg-gray-800/80 border border-gray-700/40 text-gray-300 text-xs font-medium disabled:opacity-50"
                                    >
                                        {isDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                                        Baixar
                                    </button>
                                    <button
                                        onClick={() => { onShare(); setIsToolsSheetOpen(false); }}
                                        className="flex-1 flex items-center justify-center gap-2 h-11 rounded-xl bg-gray-800/80 border border-gray-700/40 text-gray-300 text-sm font-medium active:scale-95 transition-all"
                                    >
                                        <Share2 className="w-4 h-4" />
                                        Compartilhar
                                    </button>
                                    <button
                                        onClick={() => { onSave(); setIsToolsSheetOpen(false); }}
                                        disabled={isSaving}
                                        className={`flex-1 flex items-center justify-center gap-2 h-11 rounded-xl text-sm font-bold active:scale-95 transition-all border ${
                                            hasUnsavedChanges
                                                ? 'bg-brand-primary/20 border-brand-primary/40 text-brand-primary'
                                                : 'bg-gray-800/80 border-gray-700/40 text-gray-300'
                                        }`}
                                    >
                                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                        {isSaving ? 'Salvando…' : 'Salvar'}
                                    </button>
                                </div>

                                {/* Delete scene — only when not on Principal tab */}
                                {activeBoardId && onDeleteBoard && (
                                    <button
                                        onClick={() => {
                                            setIsToolsSheetOpen(false);
                                            if (confirm('Excluir esta cena?')) onDeleteBoard(activeBoardId);
                                        }}
                                        className="w-full flex items-center justify-center gap-2 h-10 rounded-xl bg-red-900/20 border border-red-800/40 text-red-400 text-sm font-medium active:scale-95 transition-all mt-2"
                                        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
                                    >
                                        <Trash2 className="w-4 h-4" />
                                        Excluir Cena
                                    </button>
                                )}
                            </div>
                        </div>
                    </>
                )}
            </div>
        );
    }

    // ── DESKTOP LAYOUT ──────────────────────────────────────────────────────
    // Elenco | campo com abas e ferramentas acima | elenco. A barra acima do campo
    // acompanha a largura do campo: abas a esquerda, ferramentas no centro e as
    // cores do desenho logo a direita das ferramentas.
    const barInset = Math.max(12, fieldBounds?.left ?? 16);
    const menuTeamColor = menu?.team === 'home' ? homeTeamColor : awayTeamColor;
    const menuTeamBg = menu?.team === 'home' ? homeTeamBgColor : awayTeamBgColor;
    const menuCandidates = !menu ? [] : menu.location === 'field'
        ? (menu.team === 'home' ? homeSubstitutes : awaySubstitutes)
        : (menu.team === 'home' ? homePlayersDef : awayPlayersDef);
    const rosterProps = {
        readOnly,
        onBenchPlayerClick,
        onPlayerDoubleClick,
        onPlayerMenu: canOpenMenu ? openPlayerMenu : undefined,
        collapsed: rostersCollapsed,
        onToggleCollapsed: toggleRostersCollapsed,
    };
    return (
        <div className="relative flex h-full flex-1 gap-2 overflow-hidden bg-surface-sunken px-2 pb-2">
            {coachNotesModal}
            {teamNotesModal}

            {!hideSidePanels && (
                <TeamRosterPanel
                    {...rosterProps}
                    team="home"
                    name={homeTeamName}
                    logoUrl={homeTeamLogo}
                    starters={homePlayersDef}
                    bench={homeSubstitutes}
                    color={homeTeamColor}
                    bgColor={homeTeamBgColor}
                    coachName={homeCoachName}
                    coachNote={homeCoachNote}
                    onCoachClick={() => setCoachNotesTeam('home')}
                    onTeamNotesClick={() => openTeamNotes('home')}
                    isVisible={showHomePlayers}
                    onToggleVisibility={() => setShowHomePlayers(v => !v)}
                />
            )}

            <div ref={centerRef} className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col rounded-xl bg-surface-base">
                {(tabsSlot || !readOnly) && (
                    <div
                        className="relative z-[60] flex shrink-0 items-center justify-between gap-3 pb-1 pt-2.5"
                        style={{ paddingLeft: barInset, paddingRight: barInset }}
                    >
                        <div className="min-w-0 flex-1">{tabsSlot}</div>
                        {!readOnly && (
                            <div className="relative shrink-0">
                                <FullAnalysisToolbar
                                    activeTool={activeTool}
                                    onToolChange={onToolChange}
                                    showBall={showBall}
                                    onToggleBall={() => setShowBall(v => !v)}
                                    onUndo={onUndo}
                                    canUndo={canUndo}
                                />
                                {/* Cores da ferramenta ativa: abrem logo abaixo da barra, sobre o campo. */}
                                {isDrawingTool(activeTool, drawingColors) && (
                                    <div className="absolute right-0 top-[calc(100%+6px)]">
                                        <DrawingColorPill tool={activeTool} value={drawingColors[activeTool]} onChange={changeDrawingColor} />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
                <div className={`min-h-0 flex-1 overflow-hidden px-2 ${tabsSlot || !readOnly ? '' : 'pt-2'}`}>
                    <TacticalField
                        {...tacticalFieldProps}
                        tabsSlot={undefined}
                        orientation="horizontal"
                        onFieldBoundsChange={alignControls}
                        selectedPlayerId={menu?.location === 'field' ? menu.player.id : null}
                        onPlayerContextMenu={canOpenMenu ? (player, x, y) => openPlayerMenu(player, 'field', x, y) : undefined}
                    />
                </div>
            </div>

            {!hideSidePanels && (
                <TeamRosterPanel
                    {...rosterProps}
                    team="away"
                    name={awayTeamName}
                    logoUrl={awayTeamLogo}
                    starters={awayPlayersDef}
                    bench={awaySubstitutes}
                    color={awayTeamColor}
                    bgColor={awayTeamBgColor}
                    coachName={awayCoachName}
                    coachNote={awayCoachNote}
                    onCoachClick={() => setCoachNotesTeam('away')}
                    onTeamNotesClick={() => openTeamNotes('away')}
                    isVisible={showAwayPlayers}
                    onToggleVisibility={() => setShowAwayPlayers(v => !v)}
                />
            )}

            {menu && playerActions && (
                <PlayerContextMenu
                    key={`${menu.player.id}-${menu.x}-${menu.y}`}
                    {...menu}
                    teamColor={menuTeamColor}
                    teamBgColor={menuTeamBg}
                    candidates={menuCandidates}
                    onSubstitute={replacement => playerActions.substitute(menu.player, replacement)}
                    onRemove={() => playerActions.sendToBench(menu.player)}
                    onPromote={() => playerActions.promote(menu.player)}
                    onNotes={() => playerActions.openNotes(menu.player)}
                    onEdit={() => playerActions.edit(menu.player)}
                    onClose={closeMenu}
                />
            )}
        </div>
    );
};
