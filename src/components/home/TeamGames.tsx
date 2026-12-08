import React, { useMemo, useState } from 'react';
import { AlertTriangle, CalendarDays, ChevronRight, Plus, Search } from 'lucide-react';
import TeamBadge from './TeamBadge';
import { useDayFixtures } from '../../hooks/useDayFixtures';
import { useTeamGames } from '../../hooks/useTeamGames';
import { useTeamSearch } from '../../hooks/useTeamSearch';
import { FootballApiError } from '../../services/footballRequestQueue';
import type { ApiFixture } from '../../types/api-football';
import { formatDayHeading } from '../../utils/agendaDates';
import { fixtureTimeLabel, isFixtureFinished, isFixtureLive } from '../../utils/fixtureStatus';
import { countryLabel, leagueDisplayName } from '../../utils/leagueDisplay';
import { groupGamesByDay, mergeTeamGames } from '../../utils/teamGames';

interface Props {
    query: string;
    today: string;
    creatingFixtureId: number | null;
    onSelect: (fixture: ApiFixture) => void;
    onCreateFree: () => void;
}

const Row: React.FC<{ fixture: ApiFixture; creating: boolean; disabled: boolean; onSelect: (f: ApiFixture) => void }> = ({ fixture: f, creating, disabled, onSelect }) => {
    const live = isFixtureLive(f);
    const finished = isFixtureFinished(f);
    const label = fixtureTimeLabel(f);
    const hasScore = live || finished;
    return (
        <button
            type="button"
            className="home-game"
            disabled={disabled}
            onClick={() => onSelect(f)}
            aria-label={`Analisar ${f.teams.home.name} × ${f.teams.away.name}`}
        >
            <span className="home-game-status">
                {live
                    ? <span className="z-badge live">{f.fixture.status.elapsed ? `Ao vivo · ${f.fixture.status.elapsed}'` : 'Ao vivo'}</span>
                    : finished ? <span className="z-badge neutral">Encerrado</span> : <span className="z-tnum">{label}</span>}
            </span>
            <span className="home-game-teams">
                <span className="home-game-team is-home">
                    <span className="home-game-name">{f.teams.home.name}</span>
                    <TeamBadge name={f.teams.home.name} logo={f.teams.home.logo} size={24} />
                </span>
                <b className="home-game-score z-tnum">{hasScore ? <>{f.goals?.home ?? '–'}<i>–</i>{f.goals?.away ?? '–'}</> : <i>×</i>}</b>
                <span className="home-game-team">
                    <TeamBadge name={f.teams.away.name} logo={f.teams.away.logo} size={24} />
                    <span className="home-game-name">{f.teams.away.name}</span>
                </span>
            </span>
            <span className="z-caption home-game-comp">{leagueDisplayName(f.league)}</span>
            <span className="home-game-go" aria-hidden="true">
                {creating ? <span className="z-spin sm" /> : <ChevronRight size={16} />}
            </span>
        </button>
    );
};

/**
 * Resultado da busca por time: os times encontrados no topo (cada um com o país, porque
 * "atletico" é mais de um clube) e, embaixo, os jogos do time escolhido, agrupados por dia.
 * ⚠️ Só aparece com TEAM_GAMES_SEARCH_ENABLED ligado (a consulta de jogos passados exige plano pago).
 */
const TeamGames: React.FC<Props> = ({ query, today, creatingFixtureId, onSelect, onCreateFree }) => {
    const { tooShort, loading: searching, teams, error: searchError } = useTeamSearch(query);
    const [pickedId, setPickedId] = useState<number | null>(null);
    const [attempt, setAttempt] = useState(0);
    const selected = teams.find(team => team.id === pickedId) ?? teams[0] ?? null;

    const history = useTeamGames(selected?.id ?? null, attempt);
    const todayList = useDayFixtures(today, 'tracked');

    const days = useMemo(() => {
        if (!selected) return [];
        return groupGamesByDay(mergeTeamGames(selected.id, todayList.fixtures, history.games));
    }, [selected, todayList.fixtures, history.games]);

    const gamesLoading = history.loading;

    if (tooShort) return null;

    if (!searching && !searchError && teams.length === 0) {
        return (
            <div className="z-empty home-empty">
                <span className="ic"><Search size={22} /></span>
                <b>Nenhum time encontrado</b>
                <p>Nenhum time da base tem “{query.trim()}” no nome. Confira a grafia.</p>
                <button type="button" className="z-btn primary" onClick={onCreateFree}>
                    <Plus size={16} strokeWidth={2.4} />
                    Criar análise livre
                </button>
            </div>
        );
    }

    if (searchError) {
        return (
            <div role="alert" className="z-alert danger home-alert">
                <AlertTriangle size={16} />
                <div><b>Não deu para buscar os times</b><span>Confira a conexão e tente de novo.</span></div>
            </div>
        );
    }

    return (
        <section aria-label="Resultado da busca por time" className="home-teamgames">
            <h2 className="z-lbl home-section-title">Times encontrados</h2>
            {searching && teams.length === 0 ? (
                <div role="status" aria-label="Buscando times" className="home-chips">
                    {[0, 1, 2].map(i => <span key={i} className="z-skel home-skel-chip" />)}
                </div>
            ) : (
                <div className="home-chips" role="group" aria-label="Times encontrados">
                    {teams.slice(0, 8).map(team => (
                        <button
                            key={team.id}
                            type="button"
                            className="z-chip"
                            aria-pressed={team.id === selected?.id}
                            onClick={() => setPickedId(team.id)}
                        >
                            <TeamBadge name={team.name} logo={team.logo} size={20} />
                            {team.name}
                            <small>{team.national ? 'Seleção' : countryLabel(team.country)}</small>
                        </button>
                    ))}
                </div>
            )}

            {selected && (
                <>
                    <h2 className="z-title-s home-games-title">Jogos do {selected.name}</h2>
                    {gamesLoading && (
                        <div role="status" aria-label="Carregando jogos" className="z-glass home-game-list">
                            {Array.from({ length: 4 }, (_, i) => <div key={i} className="z-skel home-skel-row" />)}
                        </div>
                    )}
                    {!gamesLoading && history.error !== null && (
                        <div role="alert" className="z-alert warning home-alert">
                            <AlertTriangle size={16} />
                            <div>
                                <b>Não deu para carregar os jogos anteriores do {selected.name}</b>
                                {history.error instanceof FootballApiError && <span>{history.error.message}</span>}
                                <div className="act"><button type="button" className="z-btn secondary sm" onClick={() => setAttempt(n => n + 1)}>Tentar de novo</button></div>
                            </div>
                        </div>
                    )}
                    {!gamesLoading && days.length === 0 && (
                        <div className="z-empty home-empty">
                            <span className="ic"><CalendarDays size={22} /></span>
                            <b>Nenhum jogo recente</b>
                            <p>O {selected.name} não jogou nas competições que você acompanha.</p>
                            <button type="button" className="z-btn primary" onClick={onCreateFree}>
                                <Plus size={16} strokeWidth={2.4} />
                                Criar análise livre
                            </button>
                        </div>
                    )}
                    {days.map(group => (
                        <div key={group.day} className="home-day-group">
                            <h3 className="z-lbl home-day-heading">{formatDayHeading(group.day, today)}</h3>
                            <div className="z-glass home-game-list">
                                {group.games.map(game => (
                                    <Row
                                        key={game.fixture.id}
                                        fixture={game}
                                        creating={creatingFixtureId === game.fixture.id}
                                        disabled={creatingFixtureId !== null}
                                        onSelect={onSelect}
                                    />
                                ))}
                            </div>
                        </div>
                    ))}
                </>
            )}
        </section>
    );
};

export default TeamGames;
