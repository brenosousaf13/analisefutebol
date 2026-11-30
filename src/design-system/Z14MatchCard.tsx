import React, { useState } from 'react';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import LeagueFlag from '../components/home/LeagueFlag';
import type { ApiFixture } from '../types/api-football';
import { getProxiedLogoUrl } from '../utils/logoUrl';
import { fixtureTimeLabel, isFixtureFinished, isFixtureLive } from '../utils/fixtureStatus';

function initials(name?: string): string {
    if (!name) return '?';
    const words = name.trim().split(/\s+/);
    if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** Escudo do time com as iniciais como reserva, nas cores do tema. */
const TeamLogo: React.FC<{ name: string; logo?: string | null }> = ({ name, logo }) => {
    const [failed, setFailed] = useState(false);
    const src = getProxiedLogoUrl(logo);
    if (!src || failed) return <span className="z14-team-fallback" aria-hidden="true">{initials(name)}</span>;
    return <img className="z14-team-logo" src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />;
};

/** Logo do campeonato em fundo claro; sem logo, a bandeira do país. */
export const Z14LeagueLogo: React.FC<{ league: ApiFixture['league']; small?: boolean }> = ({ league, small }) => {
    const [failed, setFailed] = useState(false);
    const src = getProxiedLogoUrl(league.logo);
    return (
        <span className={`z14-league-logo${small ? ' sm' : ''}`}>
            {!src || failed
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

/** Cartão de partida do design system v0.2. Mesmo comportamento do FixtureCard. */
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
            aria-label={`Analisar ${f.teams.home.name} contra ${f.teams.away.name}`}
            className={`z14-match${live ? ' is-live' : ''}`}
        >
            <span className="z14-team">
                <TeamLogo name={f.teams.home.name} logo={f.teams.home.logo} />
                <span className="z14-team-name" title={f.teams.home.name}>{f.teams.home.name}</span>
            </span>

            <span className="z14-score">
                {finished || live ? (
                    <span className="z14-score-main">
                        {f.goals?.home ?? '–'}<span className="z14-score-sep">–</span>{f.goals?.away ?? '–'}
                    </span>
                ) : (
                    <span className={`z14-score-main${isClock ? '' : ' text'}`}>{label}</span>
                )}
                {live && <span className="z14-badge z14-badge-lime"><span className="dot" />{elapsed ? `${elapsed}'` : 'Ao vivo'}</span>}
                {finished && <span className="z14-badge">Encerrada</span>}
                {lineupsConfirmed && <span className="z14-badge z14-badge-accent">Escalações confirmadas</span>}
            </span>

            <span className="z14-team">
                <TeamLogo name={f.teams.away.name} logo={f.teams.away.logo} />
                <span className="z14-team-name" title={f.teams.away.name}>{f.teams.away.name}</span>
            </span>

            <span className="z14-match-hint" aria-hidden="true"><ArrowUpRight size={14} strokeWidth={2.25} /></span>

            {creating && (
                <span className="z14-creating" role="status" aria-label="Criando análise">
                    <Loader2 size={20} className="z14-spin" />
                </span>
            )}
        </button>
    );
};

export default Z14MatchCard;