import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, Library, HelpCircle, Sun, Moon, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useAppTheme } from './AppTheme';
import Z14Logo from './Z14Logo';
import AccountMenu, { AvatarImage, type AccountIdentity } from '../components/account/AccountMenu';

interface RailItem {
    label: string;
    path: string;
    icon: LucideIcon;
}

const RAIL: RailItem[] = [
    { label: 'Início', path: '/', icon: Home },
    { label: 'Biblioteca', path: '/biblioteca', icon: Library },
];

const MOBILE_QUERY = '(max-width: 1023px)';

interface Props {
    /** Busca fixa e centralizada no topo do painel. */
    search?: React.ReactNode;
    /** Ações à direita da busca. */
    actions?: React.ReactNode;
    /** Abre o tutorial da tela. Sem ele, o botão de ajuda fica desativado. */
    onHelp?: () => void;
    children: React.ReactNode;
}

/**
 * Casca do design system v0.2: coluna de ícones + painel com margem.
 *
 * Menu da conta (Guia, Minha conta, Sair): no desktop é um balão que abre na foto
 * do perfil; no celular é uma gaveta que sai da esquerda ao tocar na logo.
 */
const Z14Shell: React.FC<Props> = ({ search, actions, onHelp, children }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, signOut } = useAuth();
    const { theme, toggleTheme } = useAppTheme();
    const [popoverOpen, setPopoverOpen] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const accountRef = useRef<HTMLDivElement>(null);
    const drawerCloseRef = useRef<HTMLButtonElement>(null);
    const drawerTriggerRef = useRef<HTMLButtonElement>(null);

    // Balão do desktop: fecha ao clicar fora e com Esc.
    useEffect(() => {
        if (!popoverOpen) return;
        const onPointerDown = (e: MouseEvent) => {
            if (accountRef.current?.contains(e.target as Node)) return;
            setPopoverOpen(false);
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setPopoverOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [popoverOpen]);

    // Gaveta do celular: Esc fecha, a página de trás não rola, o foco entra e volta.
    useEffect(() => {
        if (!drawerOpen) return;
        const trigger = drawerTriggerRef.current;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        drawerCloseRef.current?.focus();

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setDrawerOpen(false);
        };
        // Se a janela crescer até o layout de desktop, a gaveta some: não deixa a página travada.
        const media = window.matchMedia(MOBILE_QUERY);
        const onMedia = () => { if (!media.matches) setDrawerOpen(false); };
        document.addEventListener('keydown', onKeyDown);
        media.addEventListener('change', onMedia);
        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener('keydown', onKeyDown);
            media.removeEventListener('change', onMedia);
            trigger?.focus({ preventScroll: true });
        };
    }, [drawerOpen]);

    const isActive = (path: string) =>
        location.pathname === path || (path !== '/' && location.pathname.startsWith(path));

    const identity: AccountIdentity = {
        name: (user?.user_metadata?.full_name as string | undefined) || 'Analista',
        email: user?.email || '',
        avatarUrl: (user?.user_metadata?.avatar_url as string | undefined) || undefined,
    };

    const closeMenus = () => {
        setPopoverOpen(false);
        setDrawerOpen(false);
    };

    const handleSignOut = async () => {
        closeMenus();
        await signOut();
        navigate('/login');
    };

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
                            onClick={() => setPopoverOpen(v => !v)}
                            aria-label={`Conta de ${identity.name}`}
                            aria-haspopup="menu"
                            aria-expanded={popoverOpen}
                        >
                            <AvatarImage name={identity.name} avatarUrl={identity.avatarUrl} />
                        </button>
                        {popoverOpen && (
                            <div className="z14-popover">
                                <AccountMenu identity={identity} variant="popover" onNavigate={closeMenus} onSignOut={handleSignOut} />
                            </div>
                        )}
                    </div>
                </nav>

                <div className="z14-panel">
                    <main className="z14-main">
                        <div className="z14-mobile-head">
                            <button
                                ref={drawerTriggerRef}
                                type="button"
                                className="z14-logo z14-logo-host"
                                onClick={() => setDrawerOpen(true)}
                                aria-label="Abrir o menu"
                                aria-haspopup="dialog"
                                aria-expanded={drawerOpen}
                                aria-controls="z14-drawer"
                            >
                                <Z14Logo />
                            </button>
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
            </nav>

            {/* Gaveta do celular. Fica no DOM para a saída animar; fechada, `inert` tira do foco e do leitor de tela. */}
            <div className={`z14-drawer-root${drawerOpen ? ' is-open' : ''}`}>
                <div className="z14-scrim" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
                <aside
                    id="z14-drawer"
                    className="z14-drawer"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Menu"
                    inert={!drawerOpen}
                >
                    <div className="z14-drawer-top">
                        <Link to="/" className="z14-logo z14-logo-host" aria-label="Zona 14, início" onClick={closeMenus}><Z14Logo /></Link>
                        <button ref={drawerCloseRef} type="button" className="z14-drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Fechar o menu">
                            <X size={20} />
                        </button>
                    </div>
                    <AccountMenu identity={identity} variant="drawer" onNavigate={closeMenus} onSignOut={handleSignOut} />
                </aside>
            </div>
        </div>
    );
};

export default Z14Shell;
