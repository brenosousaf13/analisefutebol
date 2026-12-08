import { useEffect, useRef, useState } from 'react';
import { Crest, PlayerAvatar } from './ui';
import type { ProfileHit } from './profileIndex';
import { loadPlayerClub, loadTeamCountry } from '../../services/profileService';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** País do time / clube do jogador já descobertos nesta sessão (a API só é consultada uma vez por item). */
const resolved = new Map<string, string>();

/**
 * Texto de apoio de cada resultado: o país (time) ou o clube (jogador). Só consulta os resultados
 * à vista, depois de uma pausa na digitação; as respostas ficam guardadas no aparelho pelo serviço.
 */
function useHitPlaces(hits: ProfileHit[]): Record<string, string> {
    const [, setVersion] = useState(0);
    useEffect(() => {
        const pending = hits.filter(h => !resolved.has(h.to));
        if (pending.length === 0) return;
        let cancelled = false;
        const timer = window.setTimeout(async () => {
            for (const hit of pending) {
                if (cancelled) return;
                let place = '';
                if (hit.kind === 'time') {
                    place = hit.teamId ? await loadTeamCountry(hit.teamId) : '';
                } else {
                    const club = await loadPlayerClub((hit.teams ?? []).map(t => ({ teamName: t.name, teamLogo: t.logo ?? '' }))).catch(() => null);
                    place = club?.name ?? hit.team ?? '';
                }
                resolved.set(hit.to, place);
                if (!cancelled) setVersion(v => v + 1);
            }
        }, 250);
        return () => { cancelled = true; window.clearTimeout(timer); };
    }, [hits]);
    return Object.fromEntries(hits.map(h => [h.to, resolved.get(h.to) ?? (h.kind === 'jogador' ? h.team ?? '' : '')]));
}

/** Janela de resultados da busca de perfis, ancorada ao campo do topo. */
export default function ProfileSearchResults({ hits, active, onPick, onHover }: {
    hits: ProfileHit[];
    active: number;
    onPick: (hit: ProfileHit) => void;
    onHover: (index: number) => void;
}) {
    const listRef = useRef<HTMLDivElement>(null);
    const places = useHitPlaces(hits);
    useEffect(() => {
        listRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
    }, [active]);

    if (hits.length === 0) {
        return <div className="z-menu lib-psearch"><p className="z-caption lib-pop-empty">Nenhum time ou jogador com esse nome na Biblioteca.</p></div>;
    }
    const groups = [
        { label: 'Times', items: hits.filter(h => h.kind === 'time') },
        { label: 'Jogadores', items: hits.filter(h => h.kind === 'jogador') },
    ];
    return (
        <div className="z-menu lib-psearch" ref={listRef} role="listbox" aria-label="Perfis encontrados">
            {groups.filter(g => g.items.length > 0).map(g => (
                <div key={g.label}>
                    <div className="z-lbl">{g.label}</div>
                    {g.items.map(h => {
                        const index = hits.indexOf(h);
                        const meta = [places[h.to], plural(h.count, 'análise', 'análises')].filter(Boolean).join(' · ');
                        return (
                            <button
                                key={h.to} type="button" role="option" aria-selected={index === active} data-active={index === active}
                                className={`it lib-psearch-item${index === active ? ' is-active' : ''}`}
                                onMouseDown={e => e.preventDefault()}
                                onMouseEnter={() => onHover(index)}
                                onClick={() => onPick(h)}
                            >
                                {h.kind === 'time' ? <Crest logo={h.logo} name={h.name} size={22} /> : <PlayerAvatar playerId={h.playerId ?? 0} name={h.name} size={24} />}
                                <b>{h.name}</b>
                                <span className="sub lib-psearch-meta">{meta}</span>
                            </button>
                        );
                    })}
                </div>
            ))}
        </div>
    );
}
