import React, { useState } from 'react';
import { getProxiedLogoUrl } from '../../utils/logoUrl';

function initials(name?: string): string {
    if (!name) return '?';
    const words = name.trim().split(/\s+/);
    if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** Escudo do time nas cores do tema; sem imagem, as iniciais. */
const TeamBadge: React.FC<{ name: string; logo?: string | null; size?: number }> = ({ name, logo, size = 24 }) => {
    const [failed, setFailed] = useState(false);
    const src = getProxiedLogoUrl(logo);
    const style = { width: size, height: size };
    if (!src || failed) return <span className="z14-tbadge is-fallback" style={style} aria-hidden="true">{initials(name)}</span>;
    return <img className="z14-tbadge" style={style} src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />;
};

export default TeamBadge;
