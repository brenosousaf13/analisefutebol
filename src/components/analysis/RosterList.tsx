import React from 'react';
import { Footprints } from 'lucide-react';
import PlayerBadge, { CoachBadge } from './PlayerBadge';
import type { Player } from '../../types/Player';
import { sortRoster } from '../../utils/rosterOrder';
import { nameKey, type PlayerTally } from '../../utils/playerTally';

interface Props {
    title: string;
    players: Player[];
    teamColor: string;
    /** Fundo do marcador em campo — a bolinha da lista usa o mesmo. */
    teamBgColor?: string;
    tallies: Map<string, PlayerTally>;
    /** Duplo clique abre a janela de anotacoes do jogador. */
    onPlayerDoubleClick?: (player: Player) => void;
    /** Clique simples — usado no banco para promover o reserva a titular. */
    onPlayerClick?: (player: Player) => void;
    emptyLabel?: string;
    coach?: { name: string; note?: string; onClick: () => void };
}

/**
 * Lista de jogadores de uma secao ("EM CAMPO" ou "SUPLENTES").
 *
 * Os indicativos de gol, assistencia e anotacao aparecem AQUI e so aqui — o
 * marcador dentro do campo nao mostra nenhum indicador.
 */
const RosterList: React.FC<Props> = ({
    title, players, teamColor, teamBgColor, tallies, onPlayerDoubleClick, onPlayerClick,
    emptyLabel = 'Ninguém nesta lista.',
    coach,
}) => {
    const ordered = sortRoster(players);

    return (
        // shrink-0: sem isso, como filho de um flex column a lista encolhe
        // abaixo da propria altura e o conteudo transborda por cima da de baixo.
        <div className="shrink-0">
            <h4 className="z-lbl mb-1 px-2.5">
                {title}
            </h4>

            {ordered.length === 0 && !coach ? (
                <p className="z-caption px-2.5">{emptyLabel}</p>
            ) : (
                <ul className="flex flex-col">
                    {ordered.map(player => {
                        const tally = tallies.get(nameKey(player.name));
                        const goals = tally?.goals ?? 0;
                        const assists = tally?.assists ?? 0;
                        const hasNote = !!player.note?.trim();

                        return (
                            <li key={player.id}>
                                <div
                                    onClick={() => onPlayerClick?.(player)}
                                    onDoubleClick={() => onPlayerDoubleClick?.(player)}
                                    title="Duplo clique para abrir as anotações"
                                    className="z-row hoverable cursor-pointer select-none"
                                >
                                    {/* Mesmas cores do marcador em campo. */}
                                    <PlayerBadge number={player.number} color={teamColor} bgColor={teamBgColor} />
                                    <span className="nm">{player.name}</span>

                                    <span className="flex shrink-0 items-center gap-1">
                                        {goals > 0 && (
                                            <span
                                                title={`${goals} gol${goals > 1 ? 's' : ''}`}
                                                className="z-caption inline-flex items-center gap-0.5"
                                            >
                                                <span aria-hidden>⚽</span>
                                                {goals > 1 && <span className="tabular-nums">{goals}</span>}
                                            </span>
                                        )}
                                        {assists > 0 && (
                                            <span
                                                title={`${assists} assistência${assists > 1 ? 's' : ''}`}
                                                className="z-caption inline-flex items-center gap-0.5"
                                            >
                                                <Footprints size={12} />
                                                {assists > 1 && <span className="tabular-nums">{assists}</span>}
                                            </span>
                                        )}
                                        {hasNote && <span role="img" title="Tem anotação" aria-label="Tem anotação" className="dot" />}
                                    </span>
                                </div>
                            </li>
                        );
                    })}
                    {coach && (
                        <li data-coach-row="">
                            <button
                                type="button"
                                onClick={coach.onClick}
                                title="Anotações do técnico"
                                className="z-row"
                            >
                                <CoachBadge name={coach.name} />
                                <span className="nm">{coach.name || 'Não informado'}</span>
                                {coach.note?.trim() && <span role="img" aria-label="Tem anotação" className="dot" />}
                            </button>
                        </li>
                    )}
                </ul>
            )}
        </div>
    );
};

export default RosterList;
