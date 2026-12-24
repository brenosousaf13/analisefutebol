import React, { useState, useMemo, useRef, useCallback, useEffect, type ReactNode } from 'react';
import TacticalField from './TacticalField';
import { type ToolType } from './Toolbar';
import { FullAnalysisToolbar, DrawingColorPill } from './FullAnalysisToolbar';
import TeamRosterPanel from './analysis/TeamRosterPanel';
import PlayerContextMenu, { type PlayerMenuTarget } from './analysis/PlayerContextMenu';
import { TOOL_SHORTCUTS, isDrawingTool, shouldIgnoreShortcut, isTypingOrDialogOpen, isUndoShortcut } from '../utils/toolShortcuts';
import MobileToolPalette from './analysis/MobileToolPalette';
import MobilePlayerBar, { type PlayerBarAction } from './analysis/MobilePlayerBar';
import MobileTeamRoster from './analysis/MobileTeamRoster';
import MobileHeaderActions from './analysis/MobileHeaderActions';
import type { PlayerModalView } from './PlayerEditModal';
import { useIsMobile } from '../hooks/useIsMobile';
import type { Player } from '../types/Player';
import type { Arrow } from '../types/Arrow';
import type { Rectangle } from '../types/Rectangle';
import { DEFAULT_DRAWING_COLORS, type DrawingColors, type DrawingTool, type FieldDrawing, type NewFieldDrawing } from '../types/FieldDrawing';
import CoachNotesModal from './CoachNotesModal';
import TeamNotesModal from './analysis/TeamNotesModal';
import { teamPlayers } from '../utils/teamLibrary';
import { isSingleTeam } from '../utils/singleTeam';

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
        /** Celular: abre a folha do jogador direto em Notas, Biblioteca ou na lista de substituição. */
        open?: (player: Player, view: PlayerModalView) => void;
    };
    /** Celular: Compartilhar/Baixar/Salvar ficam no topo da página (o pai os põe no Header). */
    mobileActionsInHeader?: boolean;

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
    activeTool, onToolChange,
    onSave, onExport, isSaving, isDownloading = false, hasUnsavedChanges, onShare,
    onAddArrow, onRemoveArrow, onMoveArrow, onShiftArrow,
    onAddRectangle, onRemoveRectangle, onMoveRectangle,
    homeNoteHtml = '', awayNoteHtml = '', onNoteChange, onNoteError,
    notesTeam, onNotesTeamChange,
    playerActions, onUndo, canUndo = false,
    readOnly = false, hideSidePanels = false, tabsSlot, mobileActionsInHeader = false,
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
    // Análise de um time só: o lado visitante não tem nome e nada do adversário aparece.
    const singleTeam = isSingleTeam(awayTeamName);
    const [showHomePlayers, setShowHomePlayers] = useState(true);
    const [showAwayPlayers, setShowAwayPlayers] = useState(true);
    const openPlayerSheet = (player: Player, view: PlayerModalView) => {
        if (playerActions?.open) playerActions.open(player, view);
        else if (playerActions) playerActions.openNotes(player);
        else onPlayerDoubleClick(player);
    };
    const mobileSheetExtras = (team: 'home' | 'away') => ({
        teamSwitch: singleTeam ? undefined : {
            active: team,
            onChange: (next: 'home' | 'away') => openTeamNotes(next),
            home: { name: homeTeamName, logo: homeTeamLogo },
            away: { name: awayTeamName, logo: awayTeamLogo },
        },
        visibility: team === 'home'
            ? { visible: showHomePlayers, onToggle: () => setShowHomePlayers(v => !v) }
            : { visible: showAwayPlayers, onToggle: () => setShowAwayPlayers(v => !v) },
        rosterSlot: (
            <MobileTeamRoster
                starters={team === 'home' ? homePlayersDef : awayPlayersDef}
                bench={team === 'home' ? homeSubstitutes : awaySubstitutes}
                color={team === 'home' ? homeTeamColor : awayTeamColor}
                bgColor={team === 'home' ? homeTeamBgColor : awayTeamBgColor}
                coachName={team === 'home' ? homeCoachName : awayCoachName}
                coachNote={team === 'home' ? homeCoachNote : awayCoachNote}
                onCoach={() => setCoachNotesTeam(team)}
                onOpenPlayer={player => openPlayerSheet(player, 'notes')}
                onPromote={!readOnly && playerActions ? playerActions.promote : undefined}
                onSwap={!readOnly && playerActions ? player => openPlayerSheet(player, 'swap') : undefined}
                readOnly={readOnly}
            />
        ),
    });
    const teamNotesModal = activeNotesTeam && (
        <TeamNotesModal
            key={isMobile ? 'mobile' : activeNotesTeam}
            {...(isMobile ? mobileSheetExtras(activeNotesTeam) : {})}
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
    // Colunas dos times recolhidas (escudo e números): o campo ganha largura.
    // Sempre começam abertas; o botão no pé de cada coluna recolhe.
    const [rostersCollapsed, setRostersCollapsed] = useState(false);
    const toggleRostersCollapsed = useCallback(() => setRostersCollapsed(prev => !prev), []);
    // Celular: cores abertas dentro da paleta e jogador tocado (barra do jogador).
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [selectedFieldId, setSelectedFieldId] = useState<number | null>(null);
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

    // Celular: os avisos (Z14Toaster) sobem para cima da paleta.
    useEffect(() => {
        if (!isMobile || readOnly) return;
        const root = document.documentElement;
        root.style.setProperty('--z-toast-bottom', 'calc(84px + env(safe-area-inset-bottom, 0px))');
        return () => { root.style.removeProperty('--z-toast-bottom'); };
    }, [isMobile, readOnly]);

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
        // Em leitura não há arrasto: um clique já abre a anotação.
        onPlayerClick: readOnly ? onPlayerDoubleClick : onPlayerClick,
        onPlayerDoubleClick: readOnly ? undefined : onPlayerDoubleClick,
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
    // Proposta A v2 (relatório "relatorio-partida-celular"): abas de cena em pílulas, campo vertical na
    // largura toda e só a paleta embaixo. As cores abrem dentro da paleta; tocar numa peça (Mover)
    // troca a paleta pela barra do jogador. Times, elenco e notas ficam na folha aberta pelo escudo.
    if (isMobile) {
        const fieldLists = (team: 'home' | 'away') => team === 'home' ? [homePlayersDef, homePlayersOff] : [awayPlayersDef, awayPlayersOff];
        const selectedTeam = selectedFieldId != null ? teamOf(selectedFieldId) : null;
        const selectedPlayer = selectedTeam && activeTool === 'select' && !readOnly && playerActions
            ? fieldLists(selectedTeam).flat().find(p => p.id === selectedFieldId) ?? null
            : null;
        const selectedVisible = selectedPlayer && playersToRender.some(p => p.id === selectedPlayer.id);
        const changeTool = (tool: ToolType) => { setSelectedFieldId(null); onToolChange(tool); };
        const onBarAction = (action: PlayerBarAction) => {
            if (!selectedPlayer || !playerActions) return;
            if (action === 'bench') { setSelectedFieldId(null); playerActions.sendToBench(selectedPlayer); }
            else if (action === 'edit') playerActions.edit(selectedPlayer);
            else openPlayerSheet(selectedPlayer, action === 'swap' ? 'swap' : action === 'library' ? 'library' : 'notes');
        };
        const inlineActions = !readOnly && !mobileActionsInHeader && (
            <MobileHeaderActions onShare={onShare} onDownload={onExport} isDownloading={isDownloading} onSave={onSave} isSaving={isSaving} hasUnsavedChanges={hasUnsavedChanges} />
        );

        return (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {coachNotesModal}
                {teamNotesModal}

                {(tabsSlot || inlineActions) && (
                    <div className="flex shrink-0 items-center gap-2 px-2 pb-2 pt-1">
                        <div className="min-w-0 flex-1">{tabsSlot}</div>
                        {inlineActions}
                    </div>
                )}

                {/* Campo: a folha do time/jogador sobe até a borda de cima dele (data-sheet-anchor). */}
                <div
                    data-sheet-anchor=""
                    className="relative min-h-0 w-full flex-1 overflow-hidden px-2"
                    onPointerDownCapture={event => {
                        setPaletteOpen(false);
                        if (!(event.target as Element).closest('[data-field-player]')) setSelectedFieldId(null);
                    }}
                >
                    <TacticalField
                        {...tacticalFieldProps}
                        tabsSlot={undefined}
                        orientation="vertical"
                        playerScale={1.5}
                        selectedPlayerId={selectedVisible ? selectedPlayer.id : null}
                        onPlayerTap={!readOnly && playerActions ? player => setSelectedFieldId(player.id) : undefined}
                    />
                </div>

                {!readOnly && (
                    <div className="relative z-layer-pop flex shrink-0 justify-center px-2 pt-2" style={{ paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))' }}>
                        <div className={selectedVisible ? 'invisible' : ''}>
                            <MobileToolPalette
                                activeTool={activeTool}
                                onToolChange={changeTool}
                                colors={drawingColors}
                                onColorChange={changeDrawingColor}
                                open={paletteOpen}
                                onOpenChange={setPaletteOpen}
                                showBall={showBall}
                                onToggleBall={() => setShowBall(v => !v)}
                                onUndo={onUndo}
                                canUndo={canUndo}
                            />
                        </div>
                        {selectedVisible && selectedTeam && (
                            <div className="absolute inset-x-0 bottom-0 flex justify-center px-2" style={{ paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))' }}>
                                <MobilePlayerBar
                                    key={selectedPlayer.id}
                                    player={selectedPlayer}
                                    teamName={selectedTeam === 'home' ? homeTeamName : awayTeamName}
                                    color={selectedTeam === 'home' ? homeTeamColor : awayTeamColor}
                                    bgColor={selectedTeam === 'home' ? homeTeamBgColor : awayTeamBgColor}
                                    hasBench={(selectedTeam === 'home' ? homeSubstitutes : awaySubstitutes).length > 0}
                                    onAction={onBarAction}
                                    onClose={() => setSelectedFieldId(null)}
                                />
                            </div>
                        )}
                    </div>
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
        <div className="relative flex h-full flex-1 gap-3 overflow-hidden px-3 pb-3">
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

            <div ref={centerRef} className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col">
                {(tabsSlot || !readOnly) && (
                    <div
                        className="relative z-layer-pop flex shrink-0 items-center justify-between gap-3 pb-2 pt-1"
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
                                    <div className="absolute right-0 top-[calc(100%+8px)]">
                                        <DrawingColorPill tool={activeTool} value={drawingColors[activeTool]} onChange={changeDrawingColor} />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
                <div className={`min-h-0 flex-1 overflow-hidden px-2 pb-4 ${tabsSlot || !readOnly ? '' : 'pt-2'}`}>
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

            {!hideSidePanels && !singleTeam && (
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
