import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, LogOut, UserCog } from 'lucide-react';

export interface AccountIdentity {
    name: string;
    email: string;
    avatarUrl?: string;
}

function initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return 'Z';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** Foto do perfil, ou as iniciais quando não há foto. */
export const AvatarImage: React.FC<{ name: string; avatarUrl?: string }> = ({ name, avatarUrl }) =>
    avatarUrl ? <img src={avatarUrl} alt="" /> : <>{initials(name)}</>;

interface Props {
    identity: AccountIdentity;
    /** Chamado ao escolher um item de navegação (fecha o balão ou a gaveta). */
    onNavigate: () => void;
    onSignOut: () => void;
    /** `popover`: balão do desktop. `drawer`: gaveta do celular, com o "Sair" no pé. */
    variant: 'popover' | 'drawer';
}

/** Itens do menu da conta — os mesmos no balão do desktop e na gaveta do celular. */
const AccountMenu: React.FC<Props> = ({ identity, onNavigate, onSignOut, variant }) => (
    <div className={`z-menu z14-account-menu is-${variant}`} role="menu" aria-label="Conta">
        <div className="hd" role="presentation">
            {variant === 'drawer' && (
                <span className="z-avatar"><AvatarImage name={identity.name} avatarUrl={identity.avatarUrl} /></span>
            )}
            <div style={{ minWidth: 0 }}>
                <b>{identity.name}</b>
                {identity.email && <small>{identity.email}</small>}
            </div>
        </div>
        <hr />
        <Link to="/guia" role="menuitem" className="it" onClick={onNavigate}>
            <BookOpen size={16} />
            Guia do Zona 14
        </Link>
        <Link to="/conta" role="menuitem" className="it" onClick={onNavigate}>
            <UserCog size={16} />
            Minha conta
        </Link>
        <hr className="z14-menu-signout" />
        <button type="button" role="menuitem" className="it" onClick={onSignOut}>
            <LogOut size={16} />
            Sair
        </button>
    </div>
);

export default AccountMenu;
