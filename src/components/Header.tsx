import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FolderOpen, LogOut, User, Menu, X, PlusCircle, Play, Home, ArrowLeft } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import ThemeToggle from './ThemeToggle';
import TeamLogoImage from './TeamLogoImage';
import Z14Logo from '../design-system/Z14Logo';
import { isSingleTeam } from '../utils/singleTeam';

interface MatchInfo {
    homeTeam: string;
    awayTeam: string;
    homeTeamLogo?: string;
    awayTeamLogo?: string;
    competition?: string;
    date?: string;
    time?: string;
    homeScore?: number | null;
    awayScore?: number | null;
}

interface HeaderProps {
    matchInfo?: MatchInfo;
    activeTeam?: 'home' | 'away';
    onTeamChange?: (team: 'home' | 'away') => void;
    onHeaderTeamClick?: (team: 'home' | 'away') => void;
    videoUrl?: string | null;
    onHighlightClick?: () => void;
    /** Acoes da analise (baixar, compartilhar, salvar) no canto direito. */
    actions?: React.ReactNode;
    /** Ações no celular (abaixo de lg). Com elas o placar vai para a esquerda e só os escudos aparecem. */
    mobileActions?: React.ReactNode;
    hideNavigationControls?: boolean;
    onClose?: () => void;
}

const Header: React.FC<HeaderProps> = ({ matchInfo, activeTeam, onTeamChange, onHeaderTeamClick, videoUrl, onHighlightClick, actions, mobileActions, hideNavigationControls = false, onClose }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, signOut } = useAuth();
    const [activePath, setActivePath] = useState(location.pathname);
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    useEffect(() => {
        setActivePath(location.pathname);
    }, [location]);

    const handleSignOut = async () => {
        await signOut();
        setIsMenuOpen(false);
        navigate('/login');
    };

    const menuItems = [
        { icon: Home, label: 'Home', path: '/' },
        { icon: PlusCircle, label: 'Nova análise', path: '/nova-analise' },
        { icon: FolderOpen, label: 'Biblioteca', path: '/biblioteca' },
    ];

    const userName = user?.user_metadata?.full_name || 'Analista';
    const userEmail = user?.email || '';

    const isAnalysisPage = location.pathname.includes('/analysis') || location.pathname.includes('/analise');

    const hasScore = matchInfo?.homeScore != null && matchInfo?.awayScore != null;

    return (
        <header className="fixed inset-x-0 top-0 z-layer-top flex h-10 shrink-0 items-center justify-between px-2 font-ui text-z-text lg:h-16 lg:px-4">
            {/* Esquerda: menu */}
            {!hideNavigationControls && (
                <button type="button" aria-label="Abrir menu" onClick={() => setIsMenuOpen(true)} className="z-ibtn sm shrink-0">
                    <Menu className="h-5 w-5" />
                </button>
            )}

            {/* Voltar: sai da análise e volta para a tela anterior */}
            {onClose && (
                <button type="button" aria-label="Voltar" title="Voltar" onClick={onClose} className="z-btn ghost sm shrink-0 !px-1.5 lg:!px-3">
                    <ArrowLeft className="h-5 w-5" />
                    <span className="hidden lg:inline">Voltar</span>
                </button>
            )}

            {/* Centro: time, placar, time (no desktop numa cápsula de vidro). As duas metades têm a mesma
                largura (grade 1fr/auto/1fr), então o placar fica no centro exato da tela. */}
            {matchInfo && isSingleTeam(matchInfo.awayTeam) ? (
                // Análise de um time só: escudo e nome, sem placar nem adversário.
                <div className={`absolute top-1/2 -translate-y-1/2 lg:left-1/2 lg:max-w-[calc(100%-600px)] lg:-translate-x-1/2 ${mobileActions ? 'left-11 max-w-[calc(100%-200px)]' : 'left-1/2 max-w-[calc(100%-96px)] -translate-x-1/2'}`}>
                    <div className="z14-match-capsule flex items-center lg:h-11">
                        <button
                            type="button"
                            className="flex min-w-0 items-center gap-2 rounded-sm transition-opacity hover:opacity-80"
                            onClick={() => onHeaderTeamClick?.('home')}
                            title={`Anotações de ${matchInfo.homeTeam}`}
                        >
                            <TeamLogoImage logoUrl={matchInfo.homeTeamLogo} teamName={matchInfo.homeTeam} className="h-6 w-6 shrink-0" />
                            <span className="truncate text-[13px] font-extrabold text-z-text lg:text-[15px]">{matchInfo.homeTeam}</span>
                        </button>
                    </div>
                </div>
            ) : matchInfo ? (
                <div className={`absolute top-1/2 -translate-y-1/2 lg:left-1/2 lg:max-w-[calc(100%-600px)] lg:-translate-x-1/2 2xl:max-w-[calc(100%-560px)] ${mobileActions ? 'left-11' : 'left-1/2 max-w-[calc(100%-96px)] -translate-x-1/2'}`}>
                    <div className="z14-match-capsule grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 lg:h-11 lg:gap-3 lg:px-4">
                        <div className="flex min-w-0 items-center justify-end gap-2 lg:gap-3">
                            <button
                                type="button"
                                className="flex min-w-0 shrink-0 items-center gap-1.5 rounded-sm transition-opacity hover:opacity-80 lg:gap-2"
                                onClick={() => onHeaderTeamClick?.('home')}
                                title={`Anotações de ${matchInfo.homeTeam}`}
                            >
                                <span className={`max-w-[72px] truncate text-xs font-extrabold lg:inline lg:max-w-[200px] lg:text-[15px] ${mobileActions ? 'hidden' : ''} ${activeTeam === 'away' ? 'text-z-text-3' : 'text-z-text'}`}>
                                    {matchInfo.homeTeam}
                                </span>
                                <TeamLogoImage logoUrl={matchInfo.homeTeamLogo} teamName={matchInfo.homeTeam} className={`shrink-0 lg:h-6 lg:w-6 ${mobileActions ? 'h-6 w-6' : 'h-5 w-5'}`} />
                            </button>
                        </div>

                        {hasScore ? (
                            <span className="z-tnum shrink-0 whitespace-nowrap text-[13px] font-extrabold text-z-text lg:text-lg">
                                {matchInfo.homeScore} – {matchInfo.awayScore}
                            </span>
                        ) : (
                            <span className="shrink-0 text-xs font-bold text-z-text-3 lg:text-sm">×</span>
                        )}

                        <div className="flex min-w-0 items-center justify-start gap-2 lg:gap-3">
                            <button
                                type="button"
                                className="flex min-w-0 shrink-0 items-center gap-1.5 rounded-sm transition-opacity hover:opacity-80 lg:gap-2"
                                onClick={() => onHeaderTeamClick?.('away')}
                                title={`Anotações de ${matchInfo.awayTeam}`}
                            >
                                <TeamLogoImage logoUrl={matchInfo.awayTeamLogo} teamName={matchInfo.awayTeam} className={`shrink-0 lg:h-6 lg:w-6 ${mobileActions ? 'h-6 w-6' : 'h-5 w-5'}`} />
                                <span className={`max-w-[72px] truncate text-xs font-extrabold lg:inline lg:max-w-[200px] lg:text-[15px] ${mobileActions ? 'hidden' : ''} ${activeTeam === 'home' ? 'text-z-text-3' : 'text-z-text'}`}>
                                    {matchInfo.awayTeam}
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                    <Z14Logo label="Zona 14" size={32} />
                </div>
            )}

            {/* Direita: troca de time, Highlights, tema e as ações da análise */}
            <div className="relative ml-auto flex shrink-0 items-center justify-end gap-2 lg:gap-3">
                {matchInfo && activeTeam && onTeamChange && (
                    <div className="z-seg hidden lg:inline-flex" role="group" aria-label="Time">
                        <button type="button" aria-pressed={activeTeam === 'home'} onClick={() => onTeamChange('home')}>Casa</button>
                        <button type="button" aria-pressed={activeTeam === 'away'} onClick={() => onTeamChange('away')}>Visitante</button>
                    </div>
                )}

                {/* Highlights: só no desktop e quando há vídeo */}
                {videoUrl && onHighlightClick && (
                    <button type="button" onClick={onHighlightClick} className="z-btn secondary sm hidden lg:inline-flex">
                        <Play className="h-3 w-3 fill-current" />
                        Highlights
                    </button>
                )}

                {/* Tema: só no desktop, nas telas de análise */}
                {isAnalysisPage && !hideNavigationControls && <div className="hidden lg:block"><ThemeToggle /></div>}

                {/* Ações da análise: no fim do lado direito */}
                {actions && <div className="hidden items-center gap-1 lg:flex">{actions}</div>}
                {mobileActions && <div className="flex items-center lg:hidden">{mobileActions}</div>}
            </div>

            {/* Menu lateral (gaveta de vidro), fora do fluxo do topo */}
            {createPortal(
                <div className={`fixed inset-0 z-layer-modal font-ui text-z-text transition-[visibility] duration-slow ${isMenuOpen ? 'visible' : 'invisible'}`}>
                    <div
                        className={`z-scrim transition-opacity duration-slow ${isMenuOpen ? 'opacity-100' : 'opacity-0'}`}
                        onClick={() => setIsMenuOpen(false)}
                    />
                    <div className={`z14-nav-drawer z-pop ${isMenuOpen ? 'is-open' : ''}`}>
                        <div className="flex h-12 shrink-0 items-center justify-between pl-1">
                            <Z14Logo label="Zona 14" size={32} />
                            <button type="button" aria-label="Fechar menu" onClick={() => setIsMenuOpen(false)} className="z-ibtn sm">
                                <X size={18} />
                            </button>
                        </div>

                        <nav className="z14-nav-drawer-list z-menu">
                            {menuItems.map((item) => {
                                const isActive = activePath === item.path || (item.path !== '/' && activePath.startsWith(item.path));
                                return (
                                    <Link
                                        key={item.label}
                                        to={item.path}
                                        onClick={() => setIsMenuOpen(false)}
                                        aria-current={isActive ? 'page' : undefined}
                                        className={`it ${isActive ? 'is-active' : ''}`}
                                    >
                                        <item.icon size={16} />
                                        <span>{item.label}</span>
                                    </Link>
                                );
                            })}
                        </nav>

                        <div className="flex shrink-0 items-center gap-3 border-t border-z-sep pt-3">
                            <span className="z-avatar h-9 w-9"><User size={18} /></span>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-[13.5px] font-extrabold">{userName}</p>
                                <p className="truncate text-xs font-semibold text-z-text-3">{userEmail}</p>
                            </div>
                            <button type="button" onClick={handleSignOut} className="z-ibtn sm danger" aria-label="Sair" title="Sair">
                                <LogOut size={18} />
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </header>
    );
};

export default Header;
