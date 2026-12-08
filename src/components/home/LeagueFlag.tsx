import { useState } from 'react';
import { Globe2 } from 'lucide-react';
import { getProxiedLogoUrl } from '../../utils/logoUrl';

/**
 * Bandeira do país do campeonato. Ocupa a caixa do escudo (forma-mãe), que recorta os cantos.
 * Usa o código da bandeira da API, inclusive subdivisões como gb-eng.
 */
export default function LeagueFlag({ flag, country }: { flag?: string | null; country: string }) {
    const [sourceIndex, setSourceIndex] = useState(0);
    const code = flag?.match(/\/([a-z]{2}(?:-[a-z]+)?)\.svg(?:\?.*)?$/i)?.[1].toLowerCase();
    const sources = [code ? `https://flagcdn.com/${code}.svg` : undefined, getProxiedLogoUrl(flag)].filter(Boolean);
    const source = sources[sourceIndex];

    if (!source) return <Globe2 size={16} aria-label={country || 'Internacional'} />;
    return <img src={source} alt={country} title={country} loading="lazy" decoding="async"
        className="home-flag"
        onError={() => setSourceIndex(index => index + 1)} />;
}
