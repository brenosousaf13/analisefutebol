import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FolderOpen, LogOut, User, Menu, X, PlusCircle, Play, Home, ArrowLeft } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import ThemeToggle from './ThemeToggle';
import TeamLogoImage from './TeamLogoImage';
import Z14Logo from '../design-system/Z14Logo';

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
        { icon: PlusCircle, label: 'Nova Análise', path: '/nova-analise' },
        { icon: FolderOpen, label: 'Biblioteca', path: '/biblioteca' },
    ];

    const userName = user?.user_metadata?.full_name || 'Analista';
    const userEmail = user?.email || '';

    // Dynamic Menu Items


    const isAnalysisPage = location.pathname.includes('/analysis') || location.pathname.includes('/analise');

    const hasScore = matchInfo?.homeScore != null && matchInfo?.awayScore != null;

    return (
        <header className="fixed top-0 left-0 right-0 h-10 lg:h-16 bg-surface-sunken px-2 lg:px-4 flex items-center justify-between shrink-0 z-50">
            {/* Left: Hamburger Menu */}
            {!hideNavigationControls && <div className="flex items-center shrink-0">
                <button
                    onClick={() => setIsMenuOpen(true)}
                    className="p-1.5 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white transition-colors"
                >
                    <Menu className="w-5 h-5" />
                </button>
            </div>}

            {/* Voltar: sai da análise e volta para a tela anterior */}
            {onClose && (
                <button type="button" aria-label="Voltar" title="Voltar" onClick={onClose} className="flex shrink-0 items-center gap-1.5 rounded-lg p-1.5 text-sm font-medium text-gray-400 transition-colors hover:bg-white/10 hover:text-white lg:pr-3">
                    <ArrowLeft className="h-5 w-5" />
                    <span className="hidden lg:inline">Voltar</span>
                </button>
            )}

            {/* Centro: time, placar, time. As duas metades têm a mesma largura (grade 1fr/auto/1fr), então o
                placar fica no centro exato da tela. */}
            {matchInfo ? (
                <div className={`absolute top-1/2 -translate-y-1/2 lg:left-1/2 lg:max-w-[calc(100%-600px)] lg:-translate-x-1/2 2xl:max-w-[calc(100%-560px)] ${mobileActions ? 'left-11' : 'left-1/2 max-w-[calc(100%-96px)] -translate-x-1/2'}`}>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 lg:h-11 lg:gap-3 lg:px-4">
                        <div className="flex min-w-0 items-center justify-end gap-2 lg:gap-3">
                            <button
                                type="button"
                                className="flex min-w-0 shrink-0 items-center gap-1.5 transition-opacity hover:opacity-80 lg:gap-2"
                                onClick={() => onHeaderTeamClick?.('home')}
                                title={`Anotações de ${matchInfo.homeTeam}`}
                            >
                                <span className={`max-w-[72px] truncate text-xs font-bold lg:inline lg:max-w-[200px] lg:text-[15px] ${mobileActions ? 'hidden' : ''} ${activeTeam === 'away' ? 'text-content-muted' : 'text-content-primary'}`}>
                                    {matchInfo.homeTeam}
                                </span>
                                <TeamLogoImage logoUrl={matchInfo.homeTeamLogo} teamName={matchInfo.homeTeam} className={`shrink-0 lg:h-6 lg:w-6 ${mobileActions ? 'h-6 w-6' : 'h-5 w-5'}`} />
                            </button>
                        </div>

                        {hasScore ? (
                            <span className="shrink-0 rounded-md bg-surface-hover px-2 py-0.5 text-[11px] font-bold tabular-nums tracking-wide text-content-primary lg:px-3 lg:py-1 lg:text-base">
                                {matchInfo.homeScore} : {matchInfo.awayScore}
                            </span>
                        ) : (
                            <span className="shrink-0 text-[10px] font-bold text-content-muted lg:text-sm">VS</span>
                        )}

                        <div className="flex min-w-0 items-center justify-start gap-2 lg:gap-3">
                            <button
                                type="button"
                                className="flex min-w-0 shrink-0 items-center gap-1.5 transition-opacity hover:opacity-80 lg:gap-2"
                                onClick={() => onHeaderTeamClick?.('away')}
                                title={`Anotações de ${matchInfo.awayTeam}`}
                            >
                                <TeamLogoImage logoUrl={matchInfo.awayTeamLogo} teamName={matchInfo.awayTeam} className={`shrink-0 lg:h-6 lg:w-6 ${mobileActions ? 'h-6 w-6' : 'h-5 w-5'}`} />
                                <span className={`max-w-[72px] truncate text-xs font-bold lg:inline lg:max-w-[200px] lg:text-[15px] ${mobileActions ? 'hidden' : ''} ${activeTeam === 'home' ? 'text-content-muted' : 'text-content-primary'}`}>
                                    {matchInfo.awayTeam}
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                    <Z14Logo label="Zona 14" className="!h-5 lg:!h-6" />
                </div>
            )}

            {/* Right: Team Switcher (desktop) & Theme Toggle (desktop) */}
            <div className="relative ml-auto flex items-center justify-end shrink-0 gap-2 lg:gap-4">
                {matchInfo && activeTeam && onTeamChange && (
                    <div className="hidden lg:flex bg-gray-800 rounded-lg p-1 items-center">
                        <button
                            onClick={() => onTeamChange('home')}
                            className={`px-4 py-1.5 rounded text-xs font-bold transition-all ${activeTeam === 'home' ? 'bg-accent-green text-nav-dark' : 'text-gray-400 hover:text-white'}`}
                        >
                            CASA
                        </button>
                        <button
                            onClick={() => onTeamChange('away')}
                            className={`px-4 py-1.5 rounded text-xs font-bold transition-all ${activeTeam === 'away' ? 'bg-accent-green text-nav-dark' : 'text-gray-400 hover:text-white'}`}
                        >
                            VISIT
                        </button>
                    </div>
                )}

                {/* Highlights button — desktop only, only when video available */}
                {videoUrl && onHighlightClick && (
                    <button
                        onClick={onHighlightClick}
                        className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border border-gray-700 bg-gray-800/80 text-gray-300 hover:text-white hover:border-gray-600 hover:bg-gray-700"
                    >
                        <Play className="w-3 h-3 fill-current" />
                        Highlights
                    </button>
                )}

                {/* Theme Toggle — desktop only on analysis pages */}
                {isAnalysisPage && !hideNavigationControls && <div className="hidden lg:block"><ThemeToggle /></div>}

                {/* Acoes da analise: no fim do lado direito */}
                {actions && <div className="hidden items-center gap-1 lg:flex">{actions}</div>}
                {mobileActions && <div className="flex items-center lg:hidden">{mobileActions}</div>}
            </div>

            {/* Sidebar Overlay - Rendered outside the header flow conceptually via fixed positioning */}
            {createPortal(
                <div className={`fixed inset-0 z-[100] ${isMenuOpen ? 'visible' : 'invisible'}`}>
                    {/* Backdrop */}
                    <div
                        className={`
                        absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ease-in-out
                        ${isMenuOpen ? 'opacity-100' : 'opacity-0'}
                    `}
                        onClick={() => setIsMenuOpen(false)}
                    />

                    {/* Sidebar Drawer */}
                    <div className={`
                    absolute top-0 left-0 bottom-0 w-[280px] sm:w-72 
                    bg-surface-base border-r border-gray-700 shadow-2xl 
                    flex flex-col 
                    transform transition-transform duration-300 ease-in-out
                    ${isMenuOpen ? 'translate-x-0' : '-translate-x-full'}
                `}>
                        <div className="p-4 border-b border-gray-700 flex items-center justify-between shrink-0">
                            <h2 className="text-white font-bold text-lg">Menu</h2>
                            <button
                                onClick={() => setIsMenuOpen(false)}
                                className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <nav className="flex-1 p-4 flex flex-col gap-2 overflow-y-auto">
                            {menuItems.map((item) => {
                                const isActive = activePath === item.path || (item.path !== '/' && activePath.startsWith(item.path));
                                return (
                                    <Link
                                        key={item.label}
                                        to={item.path}
                                        onClick={() => setIsMenuOpen(false)}
                                        className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors font-medium ${isActive
                                            ? 'bg-accent-green text-white shadow-lg shadow-green-900/20'
                                            : 'text-gray-400 hover:text-white hover:bg-gray-800'
                                            }`}
                                    >
                                        <item.icon size={20} />
                                        <span>{item.label}</span>
                                    </Link>
                                );
                            })}
                        </nav>

                        <div className="p-4 border-t border-gray-700 bg-gray-800/50 shrink-0">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center text-white border border-gray-600 shrink-0">
                                        <User size={20} />
                                    </div>
                                    <div className="overflow-hidden">
                                        <p className="text-white text-sm font-bold truncate max-w-[120px]">{userName}</p>
                                        <p className="text-xs text-gray-400 truncate max-w-[120px]">{userEmail}</p>
                                    </div>
                                </div>
                                <button
                                    onClick={handleSignOut}
                                    className="p-2 text-gray-400 hover:text-red-400 transition-colors bg-gray-800 hover:bg-gray-700 rounded-lg"
                                    title="Sair"
                                >
                                    <LogOut size={18} />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </header>
    );
};

export default Header;
