import { useEffect, useRef } from 'react';
import { Crest, PlayerAvatar } from './ui';
import type { ProfileHit } from './profileIndex';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Janela de resultados da busca de perfis, ancorada ao campo do topo. */
export default function ProfileSearchResults({ hits, active, onPick, onHover }: {
    hits: ProfileHit[];
    active: number;
    onPick: (hit: ProfileHit) => void;
    onHover: (index: number) => void;
}) {
    const listRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        listRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
    }, [active]);

    if (hits.length === 0) {
        return <div className="lib-psearch"><p className="lib-pop-empty">Nenhum time ou jogador com esse nome na Biblioteca.</p></div>;
    }
    const groups = [
        { label: 'Times', items: hits.filter(h => h.kind === 'time') },
        { label: 'Jogadores', items: hits.filter(h => h.kind === 'jogador') },
    ];
    return (
        <div className="lib-psearch" ref={listRef} role="listbox" aria-label="Perfis encontrados">
            {groups.filter(g => g.items.length > 0).map(g => (
                <div key={g.label}>
                    <div className="lib-pop-title">{g.label}</div>
                    {g.items.map(h => {
                        const index = hits.indexOf(h);
                        return (
                            <button
                                key={h.to} type="button" role="option" aria-selected={index === active} data-active={index === active}
                                className="lib-psearch-item"
                                onMouseDown={e => e.preventDefault()}
                                onMouseEnter={() => onHover(index)}
                                onClick={() => onPick(h)}
                            >
                                {h.kind === 'time' ? <Crest logo={h.logo} name={h.name} size={22} /> : <PlayerAvatar playerId={h.playerId ?? 0} name={h.name} />}
                                <b>{h.name}</b>
                                <span className="meta">{h.kind === 'time' ? plural(h.count, 'análise', 'análises') : `${h.team} · ${plural(h.count, 'anotação', 'anotações')}`}</span>
                            </button>
                        );
                    })}
                </div>
            ))}
        </div>
    );
}
