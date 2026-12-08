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
    <div role="img" aria-label={label} title={label} className="mb-1 mt-3 grid h-5 place-items-center text-content-muted">
        {children}
    </div>
);

const SectionLabel = ({ children }: { children: string }) => (
    <div className="px-1.5 pb-1 pt-3 text-[10.5px] font-bold uppercase tracking-[0.07em] text-content-muted">
        {children}
    </div>
);

/** Bolinha que indica que há anotação. */
const NoteDot = () => <span role="img" aria-label="Tem anotação" className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-primary" />;

/**
 * Coluna de um time no desktop: escudo e nome, quem está em campo, técnico e banco.
 * A anotação de cada jogador aparece como ícone na linha; gols e cartões não são mostrados aqui.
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
                        className="relative grid h-7 w-9 cursor-pointer select-none place-items-center rounded-md transition-colors hover:bg-surface-overlay"
                    >
                        <PlayerBadge number={player.number} color={color} bgColor={bgColor} bench={location === 'bench'} size={22} />
                        {hasNote && <span role="img" aria-label="Tem anotação" className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-brand-primary" />}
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
                    className="group flex h-7 cursor-pointer select-none items-center gap-2 rounded-md px-1.5 transition-colors hover:bg-surface-overlay"
                >
                    <PlayerBadge number={player.number} color={color} bgColor={bgColor} bench={location === 'bench'} size={20} />
                    <span className={`min-w-0 flex-1 truncate text-[13px] ${location === 'bench' ? 'text-content-secondary' : 'text-content-primary'}`}>{player.name}</span>
                    {hasNote && <NoteDot />}
                    {onPlayerMenu && (
                        <button
                            type="button"
                            aria-label={`Ações de ${player.name}`}
                            onClick={e => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); openMenu(r.left, r.bottom + 4); }}
                            onDoubleClick={e => e.stopPropagation()}
                            className="-mr-1 grid h-6 w-6 shrink-0 place-items-center rounded-md text-content-muted opacity-0 transition-opacity hover:bg-surface-hover hover:text-content-primary focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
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
            className={`flex h-full shrink-0 flex-col overflow-hidden rounded-xl bg-surface-base transition-[width] duration-200 motion-reduce:transition-none ${collapsed ? 'w-[52px]' : 'w-[clamp(184px,13vw,232px)]'}`}
        >
            {collapsed ? (
                <div className="flex flex-col items-center gap-1 px-1 pb-1 pt-3">
                    {onToggleCollapsed && (
                        <button
                            type="button"
                            onClick={onToggleCollapsed}
                            aria-label={toggleLabel}
                            title={toggleLabel}
                            className="grid h-7 w-7 place-items-center rounded-control text-content-muted transition-colors hover:bg-surface-overlay hover:text-content-primary"
                        >
                            <OpenIcon className="h-4 w-4" />
                        </button>
                    )}
                    <button type="button" onClick={onTeamNotesClick} aria-label={`Abrir anotações de ${name}`} title={`Anotações de ${name}`} className="shrink-0 rounded-md transition-opacity hover:opacity-80">
                        <TeamLogoImage logoUrl={logoUrl} teamName={name} className="h-6 w-6 shrink-0" bareFallback />
                    </button>
                </div>
            ) : (
                <div className="flex items-center gap-2 px-3 pb-1 pt-3">
                    <button type="button" onClick={onTeamNotesClick} aria-label={`Abrir anotações de ${name}`} title={`Anotações de ${name}`} className="shrink-0 rounded-md transition-opacity hover:opacity-80">
                        <TeamLogoImage logoUrl={logoUrl} teamName={name} className="h-6 w-6 shrink-0" bareFallback />
                    </button>
                    <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-content-primary"><button type="button" onClick={onTeamNotesClick} title={`Anotações de ${name}`} className="max-w-full truncate rounded-sm text-left transition-opacity hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary">{name}</button></h3>
                    <button
                        type="button"
                        onClick={onToggleVisibility}
                        aria-label={isVisible ? `Ocultar ${name} no campo` : `Mostrar ${name} no campo`}
                        title={isVisible ? 'Ocultar time no campo' : 'Mostrar time no campo'}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-control text-content-muted transition-colors hover:bg-surface-overlay hover:text-content-primary"
                    >
                        {isVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </button>
                    {onToggleCollapsed && (
                        <button
                            type="button"
                            onClick={onToggleCollapsed}
                            aria-label={toggleLabel}
                            title={toggleLabel}
                            className="-ml-1 grid h-7 w-7 shrink-0 place-items-center rounded-control text-content-muted transition-colors hover:bg-surface-overlay hover:text-content-primary"
                        >
                            <CloseIcon className="h-4 w-4" />
                        </button>
                    )}
                </div>
            )}

            <div className={`min-h-0 flex-1 overflow-y-auto pb-2 ${collapsed ? 'px-0.5' : 'px-1.5'}`} style={{ scrollbarWidth: 'thin' }}>
                {collapsed
                    ? <CollapsedSection label="Em campo"><CenterCircleIcon className="h-4 w-4" /></CollapsedSection>
                    : <SectionLabel>Em campo</SectionLabel>}
                {starters.length === 0
                    ? (!collapsed && <p className="px-1.5 py-1 text-xs italic text-content-muted">Nenhum jogador em campo.</p>)
                    : <ul className="flex flex-col gap-px">{sortRoster(starters).map(p => row(p, 'field'))}</ul>}
                {collapsed ? (
                    <button
                        type="button"
                        onClick={onCoachClick}
                        title={`Anotações do técnico${coachName ? `: ${coachName}` : ''}`}
                        aria-label="Anotações do técnico"
                        className="relative mx-auto mt-0.5 grid h-7 w-9 place-items-center rounded-md transition-colors hover:bg-surface-overlay"
                    >
                        <CoachBadge size={22} />
                        {coachNote?.trim() && <span role="img" aria-label="Tem anotação" className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-brand-primary" />}
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={onCoachClick}
                        title="Anotações do técnico"
                        className="mt-0.5 flex h-7 w-full items-center gap-2 rounded-md px-1.5 text-left text-[12.5px] text-content-secondary transition-colors hover:bg-surface-overlay"
                    >
                        <CoachBadge size={20} />
                        <span className="min-w-0 flex-1 truncate">{coachName || 'Não informado'}</span>
                        {coachNote?.trim() && <NoteDot />}
                    </button>
                )}

                {(() => {
                    const benchLabel = starters.length === 0 && bench.length > 0 ? 'Elenco' : 'Banco';
                    return collapsed
                        ? <CollapsedSection label={benchLabel}><BenchIcon className="h-4 w-4" /></CollapsedSection>
                        : <SectionLabel>{benchLabel}</SectionLabel>;
                })()}
                {bench.length === 0
                    ? (!collapsed && <p className="px-1.5 py-1 text-xs italic text-content-muted">Banco vazio.</p>)
                    : <ul className="flex flex-col gap-px">{sortRoster(bench).map(p => row(p, 'bench'))}</ul>}
            </div>
        </aside>
    );
};

export default TeamRosterPanel;