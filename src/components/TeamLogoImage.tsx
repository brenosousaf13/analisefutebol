import { useState } from 'react';
import { getProxiedLogoUrl } from '../utils/logoUrl';

interface TeamLogoImageProps {
    logoUrl?: string | null;
    teamName?: string;
    className?: string;
    bareFallback?: boolean;
}

function getInitials(name?: string): string {
    if (!name) return '?';
    const words = name.trim().split(/\s+/);
    if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

export default function TeamLogoImage({ logoUrl, teamName, className = 'w-16 h-16', bareFallback = false }: TeamLogoImageProps) {
    const [failed, setFailed] = useState(false);
    const proxied = getProxiedLogoUrl(logoUrl);

    if (!proxied || failed) {
        return (
            <div className={`${className} ${bareFallback ? '' : 'rounded-full bg-z-fill border border-z-edge'} flex items-center justify-center flex-shrink-0`}>
                <span className="text-caption font-extrabold leading-none text-z-text-2 select-none">
                    {getInitials(teamName)}
                </span>
            </div>
        );
    }

    return (
        <img
            src={proxied}
            alt={teamName}
            loading="lazy"
            decoding="async"
            className={`${className} object-contain`}
            onError={() => setFailed(true)}
        />
    );
}
