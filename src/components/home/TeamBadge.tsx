import React, { useState } from 'react';
import { getProxiedLogoUrl } from '../../utils/logoUrl';

/** Iniciais do time para o escudo reserva (uma função só para a Home). */
function initials(name?: string): string {
    if (!name) return '?';
    const words = name.trim().split(/\s+/);
    if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/**
 * Escudo do time (design system: forma-mãe de 30%). Com imagem, o escudo da API inteiro;
 * sem imagem, as iniciais em --fill com borda. Tamanhos do sistema: 20, 30, 36, 48, 60.
 */
const TeamBadge: React.FC<{ name: string; logo?: string | null; size?: number }> = ({ name, logo, size = 20 }) => {
    const [failed, setFailed] = useState(false);
    const src = getProxiedLogoUrl(logo);
    const style = { width: size, height: size };
    if (!src || failed) {
        return <span className="cr fallback" style={{ ...style, fontSize: Math.max(7, Math.round(size * 0.3)) }} aria-hidden="true">{initials(name)}</span>;
    }
    return <span className="cr img" style={style}><img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} /></span>;
};

export default TeamBadge;
