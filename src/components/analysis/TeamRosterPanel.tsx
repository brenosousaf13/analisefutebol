import React from 'react';
import { Eye, EyeOff, MoreHorizontal, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';
import type { Player } from '../../types/Player';
import { sortRoster } from '../../utils/rosterOrder';
import TeamLogoImage from '../TeamLogoImage';
import PlayerBadge, { CoachBadge } from './PlayerBadge';

interface Props {
    team: 'home' | 'away';
    name: string;
    logoUrl?: string;
    starters: Player[];
    bench: Player[];
    color: string;
    bgColor?: string;
    coachName?: string;
    coachNote?: string;
    onCoachClick: () => void;
    onTeamNotesClick: () => void;
    isVisible: boolean;
    onToggleVisibility: () => void;
    readOnly?: boolean;
    /** Clique simples no banco: coloca o reserva em campo (comportamento de antes). */
    onBenchPlayerClick: (player: Player, team: 'home' | 'away') => void;
    onPlayerDoubleClick: (player: Player) => void;
    /** Abre o menu de ações (botão direito, toque longo ou botão "..."). */
    onPlayerMenu?: (player: Player, location: 'field' | 'bench', x: number, y: number) => void;
    /** Coluna recolhida: só o escudo e o número dos jogadores, para o campo ganhar largura. */
    collapsed?: boolean;
    onToggleCollapsed?: () => void;
}

/** Círculo central (em campo): o círculo cortado ao meio pela linha do meio-campo, que passa dos limites dele. */
const CenterCircleIcon = ({ className }: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
        <circle cx="12" cy="12" r="6" />
        <path d="M12 2v20" />
    </svg>
);

/** Banco de reservas: encosto, assento e pés. O lucide não tem um. */
const BenchIcon = ({ className }: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
        <rect x="4" y="4" width="16" height="7" rx="1.5" />
        <path d="M3 15h18" />
        <path d="M6 15v5M18 15v5" />
    </svg>
);

/** Ícone no lugar do título da seção quando a coluna está recolhida. */
const CollapsedSection = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div role="img" aria-label={label} title={label} className="mb-1 mt-3 grid h-5 place-items-center text-z-text-3">
        {children}
    </div>
);

const SectionLabel = ({ children, first = false }: { children: string; first?: boolean }) => (
    <div className={`z-lbl px-2.5 pb-1 ${first ? 'pt-1' : 'pt-3'}`}>{children}</div>
);

/** Bolinha lima: há anotação. */
const NoteDot = () => <span role="img" aria-label="Tem anotação" className="dot" />;

/**
 * Coluna de um time no desktop (painel de vidro de 224 px): escudo e nome no centro, olho e notas
 * nos cantos, e as listas Em campo, Técnico e Banco. Gols e cartões não são mostrados aqui.
 */
const TeamRosterPanel: React.FC<Props> = ({
    team, name, logoUrl, starters, bench, color, bgColor = '#090909',
    coachName, coachNote, onCoachClick, onTeamNotesClick, isVisible, onToggleVisibility,
    readOnly = false, onBenchPlayerClick, onPlayerDoubleClick, onPlayerMenu,
    collapsed = false, onToggleCollapsed,
}) => {
    // A coluna da esquerda recolhe para a esquerda; a da direita, para a direita.
    const CloseIcon = team === 'home' ? PanelLeftClose : PanelRightClose;
    const OpenIcon = team === 'home' ? PanelLeftOpen : PanelRightOpen;
    const toggleLabel = collapsed ? 'Expandir coluna do time' : 'Recolher coluna do time';
    const visibilityLabel = isVisible ? `Ocultar ${name} no campo` : `Mostrar ${name} no campo`;

    const row = (player: Player, location: 'field' | 'bench') => {
        const hasNote = !!player.note?.trim();
        const openMenu = (x: number, y: number) => onPlayerMenu?.(player, location, x, y);
        const rowTitle = onPlayerMenu
            ? `${location === 'bench' ? 'Clique para colocar em campo. ' : ''}Botão direito: substituir, ${location === 'field' ? 'retirar' : 'colocar em campo'}, anotar, editar`
            : 'Duplo clique para abrir as anotações';
        if (collapsed) {
            return (
                <li key={player.id} className="flex justify-center">
                    <div
                        onClick={location === 'bench' && !readOnly ? () => onBenchPlayerClick(player, team) : undefined}
                        onDoubleClick={() => onPlayerDoubleClick(player)}
                        onContextMenu={onPlayerMenu ? e => { e.preventDefault(); openMenu(e.clientX, e.clientY); } : undefined}
                        title={`${player.name} — ${rowTitle}`}
                        className="relative grid h-8 w-10 cursor-pointer select-none place-items-center rounded-md transition-colors hover:bg-z-fill-hover"
                    >
                        <PlayerBadge number={player.number} color={color} bgColor={bgColor} bench={location === 'bench'} />
                        {hasNote && <span role="img" aria-label="Tem anotação" className="z14-roster-dot" />}
                    </div>
                </li>
            );
        }
        return (
            <li key={player.id}>
                <div
                    onClick={location === 'bench' && !readOnly ? () => onBenchPlayerClick(player, team) : undefined}
                    onDoubleClick={() => onPlayerDoubleClick(player)}
                    onContextMenu={onPlayerMenu ? e => { e.preventDefault(); openMenu(e.clientX, e.clientY); } : undefined}
                    title={rowTitle}
                    className="z-row hoverable group cursor-pointer select-none"
                >
                    <PlayerBadge number={player.number} color={color} bgColor={bgColor} bench={location === 'bench'} />
                    <span className={`nm ${location === 'bench' ? 'text-z-text-2' : ''}`}>{player.name}</span>
                    {hasNote && <NoteDot />}
                    {onPlayerMenu && (
                        <button
                            type="button"
                            aria-label={`Ações de ${player.name}`}
                            onClick={e => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); openMenu(r.left, r.bottom + 4); }}
                            onDoubleClick={e => e.stopPropagation()}
                            className="z-ibtn -mr-1.5 !h-6 !w-6 !rounded-sm opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                        >
                            <MoreHorizontal className="h-4 w-4" />
                        </button>
                    )}
                </div>
            </li>
        );
    };

    return (
        <aside
            data-team-roster={team}
            data-collapsed={collapsed ? 'true' : undefined}
            className={`z-glass flex h-full shrink-0 flex-col overflow-hidden transition-[width] duration-base motion-reduce:transition-none ${collapsed ? 'w-[60px]' : 'w-[224px]'}`}
        >
            {collapsed ? (
                <div className="flex flex-col items-center gap-2 px-1 pb-1 pt-3">
                    <button type="button" onClick={onTeamNotesClick} aria-label={`Abrir anotações de ${name}`} title={`Anotações de ${name}`} className="shrink-0 rounded-md transition-opacity hover:opacity-80">
                        <TeamLogoImage logoUrl={logoUrl} teamName={name} className="h-8 w-8 shrink-0" bareFallback />
                    </button>
                    <button type="button" onClick={onToggleVisibility} aria-label={visibilityLabel} title={visibilityLabel} aria-pressed={!isVisible} className="z-ibtn sm aria-pressed:!bg-z-fill aria-pressed:!text-z-text-3">
                        {isVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </button>
                </div>
            ) : (
                <div className="relative flex flex-col items-center gap-2 px-3 pb-3 pt-3.5">
                    <button
                        type="button"
                        onClick={onToggleVisibility}
                        aria-label={visibilityLabel}
                        title={isVisible ? 'Ocultar time no campo' : 'Mostrar time no campo'}
                        aria-pressed={!isVisible}
                        className="z-ibtn sm absolute left-2.5 top-2.5 aria-pressed:!bg-z-fill aria-pressed:!text-z-text-3"
                    >
                        {isVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </button>
                    {onToggleCollapsed && (
                        <button type="button" onClick={onToggleCollapsed} aria-label={toggleLabel} title={toggleLabel} className="z-ibtn sm absolute right-2.5 top-2.5">
                            <CloseIcon className="h-4 w-4" />
                        </button>
                    )}
                    <button type="button" onClick={onTeamNotesClick} aria-label={`Abrir anotações de ${name}`} title={`Anotações de ${name}`} className="shrink-0 rounded-md transition-opacity hover:opacity-80">
                        <TeamLogoImage logoUrl={logoUrl} teamName={name} className="h-12 w-12 shrink-0" bareFallback />
                    </button>
                    <h3 className="w-full min-w-0 truncate px-6 text-center text-[15.5px] font-extrabold leading-tight tracking-[-0.01em] text-z-text">{name}</h3>
                </div>
            )}

            <div className={`min-h-0 flex-1 overflow-y-auto pb-2 ${collapsed ? 'px-1' : 'px-2.5'}`} style={{ scrollbarWidth: 'thin' }}>
                {collapsed
                    ? <CollapsedSection label="Em campo"><CenterCircleIcon className="h-4 w-4 rotate-90" /></CollapsedSection>
                    : <SectionLabel first>Em campo</SectionLabel>}
                {starters.length === 0
                    ? (!collapsed && <p className="z-caption px-2.5 py-1">Nenhum jogador em campo.</p>)
                    : <ul className="flex flex-col">{sortRoster(starters).map(p => row(p, 'field'))}</ul>}

                {collapsed ? (
                    <>
                        <CollapsedSection label="Técnico"><span className="text-[10px] font-extrabold">T</span></CollapsedSection>
                        <button
                            type="button"
                            onClick={onCoachClick}
                            title={`Anotações do técnico${coachName ? `: ${coachName}` : ''}`}
                            aria-label="Anotações do técnico"
                            className="relative mx-auto grid h-8 w-10 place-items-center rounded-md transition-colors hover:bg-z-fill-hover"
                        >
                            <CoachBadge name={coachName} />
                            {coachNote?.trim() && <span role="img" aria-label="Tem anotação" className="z14-roster-dot" />}
                        </button>
                    </>
                ) : (
                    <>
                        <SectionLabel>Técnico</SectionLabel>
                        <button type="button" onClick={onCoachClick} title="Anotações do técnico" className="z-row">
                            <CoachBadge name={coachName} />
                            <span className={`nm ${coachName ? '' : 'text-z-text-3'}`}>{coachName || 'Não informado'}</span>
                            {coachNote?.trim() && <NoteDot />}
                        </button>
                    </>
                )}

                {(() => {
                    const benchLabel = starters.length === 0 && bench.length > 0 ? 'Elenco' : 'Banco';
                    return collapsed
                        ? <CollapsedSection label={benchLabel}><BenchIcon className="h-4 w-4" /></CollapsedSection>
                        : <SectionLabel>{benchLabel}</SectionLabel>;
                })()}
                {bench.length === 0
                    ? (!collapsed && <p className="z-caption px-2.5 py-1">Banco vazio.</p>)
                    : <ul className="flex flex-col">{sortRoster(bench).map(p => row(p, 'bench'))}</ul>}
            </div>

            {/* Expandir a coluna recolhida. Para recolher, o botão fica no topo da coluna aberta. */}
            {onToggleCollapsed && collapsed && (
                <div className="flex shrink-0 justify-center border-t border-z-sep p-1.5">
                    <button type="button" onClick={onToggleCollapsed} aria-label={toggleLabel} title={toggleLabel} className="z-ibtn sm">
                        <OpenIcon className="h-4 w-4" />
                    </button>
                </div>
            )}
        </aside>
    );
};

export default TeamRosterPanel;
