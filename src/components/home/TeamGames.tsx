import React, { useMemo, useState } from 'react';
import { ChevronRight, Loader2, Plus, Search } from 'lucide-react';
import TeamBadge from './TeamBadge';
import { ShieldIcon } from './ShieldIcons';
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
            className="z14-game"
            disabled={disabled}
            onClick={() => onSelect(f)}
            aria-label={`Analisar ${f.teams.home.name} contra ${f.teams.away.name}`}
        >
            <span className={`z14-game-status${live ? ' is-live' : ''}`}>
                {live ? `● ${f.fixture.status.elapsed ? `${f.fixture.status.elapsed}'` : 'Ao vivo'}` : finished ? 'Encerrado' : label}
            </span>
            <span className="z14-game-teams">
                <span className="z14-game-team is-home">
                    <span className="z14-game-name">{f.teams.home.name}</span>
                    <TeamBadge name={f.teams.home.name} logo={f.teams.home.logo} size={22} />
                </span>
                <span className="z14-game-score">{hasScore ? `${f.goals?.home ?? '–'} – ${f.goals?.away ?? '–'}` : '×'}</span>
                <span className="z14-game-team">
                    <TeamBadge name={f.teams.away.name} logo={f.teams.away.logo} size={22} />
                    <span className="z14-game-name">{f.teams.away.name}</span>
                </span>
            </span>
            <span className="z14-game-comp">{leagueDisplayName(f.league)}</span>
            <span className="z14-game-go" aria-hidden="true">
                {creating ? <Loader2 size={16} className="z14-spin" /> : <ChevronRight size={16} />}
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
            <div className="z14-empty">
                <div className="z14-empty-icon"><Search size={18} /></div>
                <h3>Nenhum time encontrado para “{query.trim()}”</h3>
                <p>Confira o nome ou crie uma análise livre com os times da base.</p>
                <div className="actions">
                    <button type="button" className="z14-btn z14-btn-primary" onClick={onCreateFree}>
                        <Plus size={16} strokeWidth={2.5} />
                        Criar análise livre
                    </button>
                </div>
            </div>
        );
    }

    if (searchError) {
        return (
            <div role="alert" className="z14-inline-alert"><span>Não foi possível buscar os times. Tente de novo.</span></div>
        );
    }

    return (
        <section aria-label="Resultado da busca por time" className="z14-teamgames">
            <h2 className="z14-section-title">Times encontrados</h2>
            {searching && teams.length === 0 ? (
                <div role="status" aria-label="Buscando times" className="z14-skeleton z14-skeleton-line" />
            ) : (
                <div className="z14-teamchips" role="group" aria-label="Times encontrados">
                    {teams.slice(0, 8).map(team => (
                        <button
                            key={team.id}
                            type="button"
                            className="z14-teamchip"
                            aria-pressed={team.id === selected?.id}
                            onClick={() => setPickedId(team.id)}
                        >
                            <ShieldIcon size={16} />
                            <span>{team.name}</span>
                            <small>{team.national ? 'Seleção' : countryLabel(team.country)}</small>
                        </button>
                    ))}
                </div>
            )}

            {selected && (
                <>
                    <h2 className="z14-section-title">Jogos do {selected.name}</h2>
                    {gamesLoading && (
                        <div role="status" aria-label="Carregando jogos" className="z14-game-list">
                            {Array.from({ length: 4 }, (_, i) => <div key={i} className="z14-skeleton z14-skeleton-row" />)}
                        </div>
                    )}
                    {!gamesLoading && history.error !== null && (
                        <div role="alert" className="z14-inline-alert">
                            <span>
                                Não foi possível carregar os jogos anteriores do {selected.name}.
                                {history.error instanceof FootballApiError && <> {history.error.message}</>}
                            </span>
                            <button type="button" onClick={() => setAttempt(n => n + 1)}>Tentar novamente</button>
                        </div>
                    )}
                    {!gamesLoading && days.length === 0 && (
                        <div className="z14-empty">
                            <h3>Nenhum jogo recente do {selected.name}</h3>
                            <p>Nas competições acompanhadas não há jogos recentes deste time.</p>
                            <div className="actions">
                                <button type="button" className="z14-btn z14-btn-primary" onClick={onCreateFree}>
                                    <Plus size={16} strokeWidth={2.5} />
                                    Criar análise livre
                                </button>
                            </div>
                        </div>
                    )}
                    {days.map(group => (
                        <div key={group.day} className="z14-day-group">
                            <h3 className="z14-day-heading">{formatDayHeading(group.day, today)}</h3>
                            <div className="z14-game-list">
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
