import React from 'react';
import Z14Shell from '../design-system/Z14Shell';
import ProfileSearchBox from '../components/library/ProfileSearchBox';

interface AppLayoutProps {
    children: React.ReactNode;
    /** Ações à direita da busca. */
    actions?: React.ReactNode;
    /** Esconde a barra do topo — telas que trazem o próprio cabeçalho. */
    bare?: boolean;
    /** Mantido por compatibilidade; a nova casca não tem barra lateral recolhível. */
    edgeToggle?: boolean;
}

/**
 * Casca das telas internas no design system Zona 14:
 * coluna de ícones + painel, com a busca de perfis fixa e centralizada no topo.
 * A busca é a mesma em todas as telas (ver ProfileSearchBox): nenhuma tela traz a sua.
 */
const AppLayout: React.FC<AppLayoutProps> = ({ children, actions, bare = false }) => (
    <Z14Shell search={bare ? undefined : <ProfileSearchBox />} actions={bare ? undefined : actions}>
        <div className={bare ? '' : 'z14-page'}>{children}</div>
    </Z14Shell>
);

export default AppLayout;
