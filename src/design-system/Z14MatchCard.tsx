import React, { useState } from 'react';
import LeagueFlag from '../components/home/LeagueFlag';
import TeamBadge from '../components/home/TeamBadge';
import type { ApiFixture } from '../types/api-football';
import { getProxiedLogoUrl } from '../utils/logoUrl';
import { fixtureTimeLabel, isFixtureFinished, isFixtureLive } from '../utils/fixtureStatus';

/** Logo do campeonato no escudo de 30 px (forma-mãe); sem logo, a bandeira do país. */
export const Z14LeagueLogo: React.FC<{ league: ApiFixture['league']; size?: number }> = ({ league, size = 30 }) => {
    const [failed, setFailed] = useState(false);
    const src = getProxiedLogoUrl(league.logo);
    const flag = !src || failed;
    return (
        <span className={`cr fallback home-league-logo${flag ? ' is-flag' : ''}`} style={{ width: size, height: size }}>
            {flag
                ? <LeagueFlag flag={league.flag} country={league.country} />
                : <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />}
        </span>
    );
};

interface Props {
    fixture: ApiFixture;
    lineupsConfirmed: boolean;
    creating: boolean;
    disabled: boolean;
    onSelect: (fixture: ApiFixture) => void;
}

/**
 * Cartão de partida do design system (z-match): mandante, placar e visitante.
 * Antes do jogo, a hora no lugar do placar. Selos: ao vivo (lima), encerrado, escalações confirmadas.
 */
const Z14MatchCard: React.FC<Props> = ({ fixture: f, lineupsConfirmed, creating, disabled, onSelect }) => {
    const finished = isFixtureFinished(f);
    const live = isFixtureLive(f);
    const label = fixtureTimeLabel(f);
    const isClock = /^\d/.test(label);
    const elapsed = f.fixture.status.elapsed;

    return (
        <button
            type="button"
            onClick={() => onSelect(f)}
            disabled={disabled}
            aria-label={`Analisar ${f.teams.home.name} × ${f.teams.away.name}`}
            aria-busy={creating || undefined}
            className="z-match"
        >
            <span className="tm">
                <TeamBadge name={f.teams.home.name} logo={f.teams.home.logo} size={36} />
                <span title={f.teams.home.name}>{f.teams.home.name}</span>
            </span>

            <span className="sc">
                {finished || live ? (
                    <b>{f.goals?.home ?? '–'}<i>–</i>{f.goals?.away ?? '–'}</b>
                ) : (
                    <b className={isClock ? 'time' : 'home-score-text'}>{label}</b>
                )}
                {live && <span className="z-badge live">{elapsed ? `Ao vivo · ${elapsed}'` : 'Ao vivo'}</span>}
                {finished && <span className="z-badge neutral">Encerrado</span>}
                {lineupsConfirmed && <span className="z-badge accent">Escalações confirmadas</span>}
            </span>

            <span className="tm">
                <TeamBadge name={f.teams.away.name} logo={f.teams.away.logo} size={36} />
                <span title={f.teams.away.name}>{f.teams.away.name}</span>
            </span>

            {creating && (
                <span className="home-creating" role="status" aria-label="Criando análise">
                    <span className="z-spin" />
                </span>
            )}
        </button>
    );
};

export default Z14MatchCard;
