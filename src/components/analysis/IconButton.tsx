import React from 'react';

interface Props {
    icon: React.ReactNode;
    /** Texto do balaozinho em hover. Tambem vira o rotulo acessivel. */
    label: string;
    onClick: () => void;
    onContextMenu?: (event: React.MouseEvent<HTMLButtonElement>) => void;
    isActive?: boolean;
    isLoading?: boolean;
    badge?: boolean;
    /** 'up' para botoes na barra inferior, 'down' para os do topo. */
    tooltipSide?: 'up' | 'down';
}

/**
 * Botão só-ícone (z-ibtn) com a dica do design system (z-tip) em hover.
 *
 * A dica é CSS puro em vez de `title`, porque a nativa demora ~1s para aparecer e não segue o tema.
 */
const IconButton: React.FC<Props> = ({
    icon, label, onClick, onContextMenu, isActive = false, isLoading = false, badge = false, tooltipSide = 'down',
}) => (
    <span className={`z14-tip-host${tooltipSide === 'up' ? ' up' : ''}`}>
        <button
            type="button"
            onClick={onClick}
            onContextMenu={onContextMenu}
            disabled={isLoading}
            aria-label={label}
            aria-pressed={isActive}
            className={`z-ibtn relative${isActive ? ' on' : ''}`}
        >
            {isLoading ? <span className="z-spin sm" aria-hidden /> : icon}
            {badge && !isLoading && <span className="z14-ibtn-badge" aria-hidden />}
        </button>
        <span role="tooltip" className="z-tip">{label}</span>
    </span>
);

export default IconButton;
