import { useState } from 'react';
import { UserRound } from 'lucide-react';
import type { Player } from '../types/Player';
import { getProxiedLogoUrl } from '../utils/logoUrl';

/** Foto do jogador. "hero" é a do topo do modal (encostada na base); "row" é o círculo das listas. */
export default function PlayerPhoto({ player, variant = 'hero' }: { player: Player; variant?: 'hero' | 'row' }) {
    const [failed, setFailed] = useState(false);
    const source = getProxiedLogoUrl(player.photo || (!player.isManual && player.id > 0 ? 'https://media.api-sports.io/football/players/' + player.id + '.png' : undefined));
    const image = source && !failed;
    if (variant === 'row') {
        return <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-surface-overlay">
            {image ? <img src={source} alt="" className="h-full w-full object-cover object-top" onError={() => setFailed(true)} /> : <UserRound aria-hidden size={18} className="text-content-muted" />}
        </span>;
    }
    return <div className="flex h-[60px] w-14 shrink-0 items-end justify-center overflow-hidden rounded-t-card bg-surface-base/40 sm:h-[92px] sm:w-[86px]">
        {image ? <img src={source} alt={player.name} className="h-full w-full object-contain object-bottom" onError={() => setFailed(true)} /> : <UserRound aria-label="Foto indisponível" size={54} className="mb-1 text-content-muted" strokeWidth={1.25} />}
    </div>;
}
