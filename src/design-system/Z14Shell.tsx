import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, LayoutGrid, Library, HelpCircle, Sun, Moon, LogOut } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useAppTheme } from './AppTheme';
import Z14Logo from './Z14Logo';

interface RailItem {
    label: string;
    path: string;
    icon: LucideIcon;
}

const RAIL: RailItem[] = [
    { label: 'Início', path: '/', icon: Home },
    { label: 'Campinho', path: '/campinho', icon: LayoutGrid },
    { label: 'Biblioteca', path: '/biblioteca', icon: Library },
];

interface Props {
    /** Busca fixa e centralizada no topo do painel. */
    search?: React.ReactNode;
    /** Ações à direita da busca. */
    actions?: React.ReactNode;
    /** Abre o tutorial da tela. Sem ele, o botão de ajuda fica desativado. */
    onHelp?: () => void;
    children: React.ReactNode;
}

function initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return 'Z';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/**
 * Casca do design system v0.2: coluna de ícones + painel com margem.
 * Em teste somente na home; as demais telas continuam no AppLayout.
 */
const Z14Shell: React.FC<Props> = ({ search, actions, onHelp, children }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, signOut } = useAuth();
    const { theme, setTheme, toggleTheme } = useAppTheme();
    const [accountOpen, setAccountOpen] = useState<'rail' | 'mobile' | null>(null);
    const accountRef = useRef<HTMLDivElement>(null);
    const mobileAccountRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!accountOpen) return;
        const onPointerDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (accountRef.current?.contains(target) || mobileAccountRef.current?.contains(target)) return;
            setAccountOpen(null);
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setAccountOpen(null);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [accountOpen]);

    const isActive = (path: string) =>
        location.pathname === path || (path !== '/' && location.pathname.startsWith(path));

    const userName = (user?.user_metadata?.full_name as string | undefined) || 'Analista';
    const userEmail = user?.email || '';
    const avatarUrl = user?.user_metadata?.avatar_url as string | undefined;

    const handleSignOut = async () => {
        await signOut();
        navigate('/login');
    };

    const avatar = avatarUrl ? <img src={avatarUrl} alt="" /> : initials(userName);

    const accountPopover = (placement?: 'below') => (
        <div className={`z14-popover${placement ? ' ' + placement : ''}`} role="menu">
            <div className="z14-popover-head">
                <b>{userName}</b>
                {userEmail && <span>{userEmail}</span>}
            </div>
            <button type="button" role="menuitem" className="z14-menu-item" onClick={handleSignOut}>
                <LogOut size={16} />
                Sair
            </button>
        </div>
    );

    const themeSwitch = (
        <div className="z14-theme-switch" role="group" aria-label="Tema">
            <button type="button" className={theme === 'light' ? 'is-active' : undefined} onClick={() => setTheme('light')} aria-label="Tema claro" aria-pressed={theme === 'light'}>
                <Sun size={15} />
            </button>
            <button type="button" className={theme === 'dark' ? 'is-active' : undefined} onClick={() => setTheme('dark')} aria-label="Tema escuro" aria-pressed={theme === 'dark'}>
                <Moon size={15} />
            </button>
        </div>
    );

    return (
        <div className="z14">
            <div className="z14-shell">
                <nav className="z14-rail" aria-label="Navegação principal">
                    <Link to="/" className="z14-logo z14-logo-host" aria-label="Zona 14, início"><Z14Logo /></Link>
                    {RAIL.map(item => {
                        const Icon = item.icon;
                        const active = isActive(item.path);
                        return (
                            <Link
                                key={item.path}
                                to={item.path}
                                aria-label={item.label}
                                aria-current={active ? 'page' : undefined}
                                className={`z14-rail-btn${active ? ' is-active' : ''}`}
                            >
                                <Icon size={18} strokeWidth={1.75} />
                                <span className="z14-tip">{item.label}</span>
                            </Link>
                        );
                    })}
                    <div className="z14-rail-spacer" />
                    <button type="button" className="z14-rail-btn" disabled={!onHelp} onClick={onHelp} aria-label={onHelp ? 'Ver o tutorial' : 'Ajuda, em breve'}>
                        <HelpCircle size={18} strokeWidth={1.75} />
                        <span className="z14-tip">{onHelp ? 'Ver o tutorial' : 'Ajuda · em breve'}</span>
                    </button>
                    <button type="button" className="z14-rail-btn" onClick={toggleTheme} aria-label={theme === 'light' ? 'Usar tema escuro' : 'Usar tema claro'}>
                        {theme === 'light' ? <Moon size={18} strokeWidth={1.75} /> : <Sun size={18} strokeWidth={1.75} />}
                        <span className="z14-tip">{theme === 'light' ? 'Tema escuro' : 'Tema claro'}</span>
                    </button>
                    <div className="z14-account" ref={accountRef}>
                        <button
                            type="button"
                            className="z14-avatar"
                            onClick={() => setAccountOpen(v => (v === 'rail' ? null : 'rail'))}
                            aria-label={`Conta de ${userName}`}
                            aria-expanded={accountOpen === 'rail'}
                        >
                            {avatar}
                        </button>
                        {accountOpen === 'rail' && accountPopover()}
                    </div>
                </nav>

                <div className="z14-panel">
                    <main className="z14-main">
                        <div className="z14-mobile-head">
                            <Link to="/" className="z14-logo z14-logo-host" aria-label="Zona 14, início"><Z14Logo /></Link>
                            <div className="z14-mobile-tools">
                                {themeSwitch}
                                <div className="z14-account" ref={mobileAccountRef}>
                                    <button
                                        type="button"
                                        className="z14-avatar"
                                        onClick={() => setAccountOpen(v => (v === 'mobile' ? null : 'mobile'))}
                                        aria-label={`Conta de ${userName}`}
                                        aria-expanded={accountOpen === 'mobile'}
                                    >
                                        {avatar}
                                    </button>
                                    {accountOpen === 'mobile' && accountPopover('below')}
                                </div>
                            </div>
                        </div>
                        {(search || actions) && (
                            <header className="z14-topbar">
                                <div className="z14-topbar-start" />
                                <div>{search}</div>
                                <div className="z14-topbar-end">{actions}</div>
                            </header>
                        )}
                        {children}
                    </main>
                </div>
            </div>

            <nav className="z14-mobile-nav" aria-label="Navegação">
                <Link to="/" className={isActive('/') ? 'is-active' : undefined}><Home size={20} strokeWidth={1.75} />Início</Link>
                <Link to="/biblioteca" className={isActive('/biblioteca') ? 'is-active' : undefined}><Library size={20} strokeWidth={1.75} />Biblioteca</Link>
                <Link to="/campinho" className={isActive('/campinho') ? 'is-active' : undefined}><LayoutGrid size={20} strokeWidth={1.75} />Campinho</Link>
            </nav>
        </div>
    );
};

export default Z14Shell;