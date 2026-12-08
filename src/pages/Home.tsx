import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, CalendarDays, ChevronDown, Plus, Search, Trophy, X } from 'lucide-react';
import Z14Shell from '../design-system/Z14Shell';
import Z14MatchCard, { Z14LeagueLogo } from '../design-system/Z14MatchCard';
import DayStrip from '../components/home/DayStrip';
import FreeAnalysisModal from '../components/home/FreeAnalysisModal';
import HomeTour, { type TourStep } from '../components/home/HomeTour';
import TeamGames from '../components/home/TeamGames';
import ProfileSearchBox from '../components/library/ProfileSearchBox';
import { useDayFixtures } from '../hooks/useDayFixtures';
import { useFixtureLineups } from '../hooks/useFixtureLineups';
import { useHiddenLeagues } from '../hooks/useHiddenLeagues';
import { MIN_TEAM_SEARCH_CHARS } from '../hooks/useTeamSearch';
import { apiFootballService } from '../services/apiFootballService';
import { createAnalysisFromFixture } from '../services/fixtureAnalysisService';
import { FootballApiError, FootballPlanError } from '../services/footballRequestQueue';
import type { ApiFixture } from '../types/api-football';
import {
    AGENDA_DATE_NAVIGATION_ENABLED, AGENDA_DAYS_BACK, TEAM_GAMES_SEARCH_ENABLED, agendaBounds, clampDate, formatDayTitle, todayInBrasilia,
} from '../utils/agendaDates';
import { groupFixturesByLeague, matchesSearch } from '../utils/leagueDisplay';
import { filterHiddenLeagues } from '../utils/leaguePrefs';
import { isFixtureFinished, isFixtureLive, isFixtureSettled, isFixtureStartingSoon } from '../utils/fixtureStatus';
import { normalizeTeamText } from '../utils/teamSearch';

/** O tutorial aparece uma vez por aparelho. */
const TOUR_KEY = 'zona14_home_tour_v1';
/** Campeonatos recolhidos pelo usuário (ids), lembrados neste aparelho. */
const COLLAPSED_KEY = 'zona14_home_collapsed_leagues_v1';

type StatusFilter = 'todos' | 'aovivo' | 'proximos' | 'encerrados';

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: 'todos', label: 'Todos' },
    { value: 'aovivo', label: 'Ao vivo' },
    { value: 'proximos', label: 'Próximos' },
    { value: 'encerrados', label: 'Encerrados' },
];

const STATUS_EMPTY: Record<Exclude<StatusFilter, 'todos'>, string> = {
    aovivo: 'Nenhum jogo ao vivo agora',
    proximos: 'Nenhum jogo por começar',
    encerrados: 'Nenhum jogo encerrado ainda',
};

function matchesStatus(fixture: ApiFixture, status: StatusFilter): boolean {
    if (status === 'todos') return true;
    if (status === 'aovivo') return isFixtureLive(fixture);
    if (status === 'encerrados') return isFixtureFinished(fixture);
    return !isFixtureLive(fixture) && !isFixtureSettled(fixture);
}

function readTourSeen(): boolean {
    try { return localStorage.getItem(TOUR_KEY) === '1'; } catch { return false; }
}

function readCollapsed(): Set<number> {
    try {
        const saved = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]') as unknown;
        return new Set(Array.isArray(saved) ? saved.filter((id): id is number => typeof id === 'number') : []);
    } catch { return new Set(); }
}

const SEARCH_PLACEHOLDER = TEAM_GAMES_SEARCH_ENABLED ? 'Buscar um time para ver os jogos dele' : 'Busque uma partida';

const Home: React.FC = () => {
    const navigate = useNavigate();

    // Hoje no calendário de Brasília; confere de novo ao voltar para a aba, para virar à meia-noite.
    const [today, setToday] = useState(() => todayInBrasilia());
    useEffect(() => {
        const sync = () => setToday(todayInBrasilia());
        const interval = window.setInterval(sync, 60000);
        document.addEventListener('visibilitychange', sync);
        window.addEventListener('focus', sync);
        return () => {
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', sync);
            window.removeEventListener('focus', sync);
        };
    }, []);

    // null = acompanhando "hoje". Assim a tela vira o dia sozinha se ficar aberta de madrugada.
    const [picked, setPicked] = useState<string | null>(null);
    const bounds = useMemo(() => agendaBounds(today), [today]);
    // Sem navegação de datas (plano gratuito da API), a tela mostra sempre hoje.
    const date = AGENDA_DATE_NAVIGATION_ENABLED && picked !== null
        ? clampDate(picked, bounds.calendarMin, bounds.max)
        : today;

    const [query, setQuery] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);
    const [freeOpen, setFreeOpen] = useState(false);
    const [status, setStatus] = useState<StatusFilter>('todos');
    const [collapsed, setCollapsed] = useState<Set<number>>(readCollapsed);
    const [creatingFixtureId, setCreatingFixtureId] = useState<number | null>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const { fixtures: dayFixtures, loading, error } = useDayFixtures(date, 'tracked', { follow: date === today, refreshKey });

    // Ligas que o usuário escondeu em Minha conta > Ligas. O serviço guarda o dia inteiro,
    // então o filtro é só de tela e não custa consulta.
    const [hiddenLeagues] = useHiddenLeagues();
    const fixtures = useMemo(() => filterHiddenLeagues(dayFixtures, hiddenLeagues), [dayFixtures, hiddenLeagues]);
    const hiddenByPreference = dayFixtures.length > 0 && fixtures.length === 0;

    // Escalações confirmadas: só jogos que começam em até 1h e só cards visíveis (ver useFixtureLineups).
    const gridRef = useRef<HTMLDivElement>(null);
    const { statuses, now } = useFixtureLineups(fixtures, gridRef);
    const confirmedIds = useMemo(() => {
        const ids = new Set<number>();
        for (const [id, lineupStatus] of statuses) if (lineupStatus === 'confirmed') ids.add(id);
        return ids;
    }, [statuses]);

    const groups = useMemo(() => groupFixturesByLeague(fixtures), [fixtures]);
    const isVisible = (f: ApiFixture) => matchesSearch(f, query) && matchesStatus(f, status);
    const matchCount = fixtures.filter(isVisible).length;
    const filtering = query.trim().length > 0;
    const searchMode = TEAM_GAMES_SEARCH_ENABLED && normalizeTeamText(query).length >= MIN_TEAM_SEARCH_CHARS;
    const changeDate = (next: string) => setPicked(next === today ? null : next);
    const firstFixtureId = groups[0]?.fixtures[0]?.fixture.id;

    const retry = () => {
        apiFootballService.forgetPlanWindow();
        setRefreshKey(value => value + 1);
    };

    const openFree = useCallback(() => setFreeOpen(true), []);

    const toggleLeague = (leagueId: number) => {
        setCollapsed(previous => {
            const next = new Set(previous);
            if (next.has(leagueId)) next.delete(leagueId); else next.add(leagueId);
            try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next])); } catch { /* storage indisponível */ }
            return next;
        });
    };

    // Com um filtro de texto, os campeonatos recolhidos abrem para mostrar o que casou.
    const isCollapsed = (leagueId: number) => !filtering && collapsed.has(leagueId);

    const handleSelect = async (fixture: ApiFixture) => {
        if (creatingFixtureId !== null) return;

        setCreatingFixtureId(fixture.fixture.id);
        try {
            const { analysisId, usedRealLineups } = await createAnalysisFromFixture(fixture);

            if (!usedRealLineups) {
                toast('Escalação ainda não saiu: a análise abre com o time padrão.', { duration: 5000 });
            }
            navigate(`/analysis-complete/saved/${analysisId}`);
        } catch {
            toast.error('Não deu para criar a análise deste jogo. Tente de novo.');
            setCreatingFixtureId(null);
        }
    };

    // Tutorial do primeiro acesso (um jogo e a análise livre). O botão de ajuda o abre de novo.
    const [tourPending, setTourPending] = useState(() => !readTourSeen());
    const [tourSteps, setTourSteps] = useState<TourStep[] | null>(null);
    const startTour = useCallback(() => {
        const mobile = window.matchMedia('(max-width: 1023px)').matches;
        const steps: TourStep[] = [];
        if (document.querySelector('[data-tour="fixture"]')) {
            steps.push({ target: 'fixture', title: 'Comece por um jogo', text: 'Escolha um jogo e o campo já vem com os 22 titulares.' });
        }
        steps.push({
            target: 'free-analysis',
            title: 'Ou crie do zero',
            text: mobile ? 'Use o + para analisar um time ou montar um confronto.' : 'Use Análise livre para estudar um time ou montar o confronto que quiser.',
        });
        setTourSteps(steps);
    }, []);
    const finishTour = useCallback(() => {
        try { localStorage.setItem(TOUR_KEY, '1'); } catch { /* storage indisponível */ }
        setTourPending(false);
        setTourSteps(null);
    }, []);
    useEffect(() => {
        if (!tourPending || loading || tourSteps) return;
        const timer = window.setTimeout(startTour, 500);
        return () => window.clearTimeout(timer);
    }, [tourPending, loading, tourSteps, startTour]);

    const focusSearch = () => searchRef.current?.focus();

    const goToResults = () => {
        gridRef.current?.querySelector('section:not([hidden])')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    };

    const search = (
        <div className="z-input z-search home-team-search">
            <Search size={17} />
            <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !searchMode) goToResults(); if (e.key === 'Escape') setQuery(''); }}
                placeholder={SEARCH_PLACEHOLDER}
                aria-label={SEARCH_PLACEHOLDER}
                autoComplete="off"
                spellCheck={false}
            />
            {query && (
                <button type="button" className="z-search-clear" onClick={() => { setQuery(''); searchRef.current?.focus(); }} aria-label="Limpar busca">
                    <X size={15} />
                </button>
            )}
        </div>
    );

    // "+ Análise livre" no topo, ao lado da busca (no celular, só o "+").
    const freeButton = (
        <button type="button" className="z-btn primary home-free" onClick={openFree} aria-label="Análise livre" data-tour="free-analysis">
            <Plus size={16} strokeWidth={2.4} />
            <span className="home-free-label">Análise livre</span>
        </button>
    );
    const planLimited = error instanceof FootballPlanError;

    return (
        <Z14Shell search={<ProfileSearchBox />} actions={freeButton} onHelp={startTour}>
            <div className="z14-page home">
                {searchMode ? (
                    <>
                        <div className="home-filters">{search}</div>
                        <TeamGames query={query} today={today} creatingFixtureId={creatingFixtureId} onSelect={handleSelect} onCreateFree={openFree} />
                    </>
                ) : (
                    <>
                        <h1 className="z-display home-title">{formatDayTitle(date, today)}</h1>

                        {AGENDA_DATE_NAVIGATION_ENABLED && (
                            <DayStrip value={date} today={today} days={AGENDA_DAYS_BACK} calendarMin={bounds.calendarMin} onChange={changeDate} />
                        )}

                        {error !== null && fixtures.length > 0 && (
                            <div role="alert" className="z-alert warning home-alert">
                                <AlertTriangle size={16} />
                                <div>
                                    <b>Não deu para atualizar a agenda</b>
                                    <span>Mostrando a última lista salva.</span>
                                    <div className="act"><button type="button" className="z-btn secondary sm" onClick={retry}>Tentar de novo</button></div>
                                </div>
                            </div>
                        )}

                        {!loading && fixtures.length > 0 && (
                            <div className="home-filters">
                                <div className="home-chips" role="group" aria-label="Situação dos jogos">
                                    {STATUS_FILTERS.map(item => (
                                        <button
                                            key={item.value}
                                            type="button"
                                            className="z-chip"
                                            aria-pressed={status === item.value}
                                            onClick={() => setStatus(item.value)}
                                        >
                                            {item.value === 'aovivo' && <i className="live" aria-hidden="true" />}
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {loading && (
                            <div role="status" aria-label="Carregando partidas" className="home-groups">
                                {[0, 1].map(block => (
                                    <div key={block} className="z-glass home-league">
                                        <div className="home-skel-head">
                                            <div className="z-skel home-skel-logo" />
                                            <div className="z-skel home-skel-name" />
                                        </div>
                                        <ul className="home-grid">
                                            {[0, 1, 2].map(i => <li key={i} className="z-skel home-skel-card" />)}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        )}

                        {!loading && error !== null && fixtures.length === 0 && (
                            <div role="alert" className="z-empty home-empty">
                                <span className="ic"><Trophy size={22} /></span>
                                <b>{error instanceof FootballApiError ? error.message : 'Não deu para carregar as partidas'}</b>
                                <p>{planLimited ? 'Datas fora desse intervalo só ficam disponíveis em um plano pago da API-Football.' : 'Confira a conexão e tente de novo.'}</p>
                                {planLimited && date !== today
                                    ? <button type="button" className="z-btn primary" onClick={() => changeDate(today)}>Voltar para hoje</button>
                                    : <button type="button" className="z-btn primary" onClick={retry}>Tentar de novo</button>}
                            </div>
                        )}

                        {!loading && error === null && fixtures.length === 0 && (
                            <div className="z-empty home-empty">
                                <span className="ic"><CalendarDays size={22} /></span>
                                {hiddenByPreference ? (
                                    <>
                                        <b>Os jogos de hoje estão nas ligas ocultas</b>
                                        <p>Mostre essas competições de novo em Minha conta.</p>
                                        <Link to="/conta?aba=ligas" className="z-btn primary">Escolher ligas</Link>
                                    </>
                                ) : (
                                    <>
                                        <b>{date === today ? 'Nenhum jogo hoje' : 'Nenhum jogo neste dia'}</b>
                                        <p>As competições que você acompanha não têm partidas {date === today ? 'hoje' : 'neste dia'}.</p>
                                        <button type="button" className="z-btn primary" onClick={openFree}>
                                            <Plus size={16} strokeWidth={2.4} />
                                            Criar análise livre
                                        </button>
                                    </>
                                )}
                            </div>
                        )}

                        {!loading && fixtures.length > 0 && matchCount === 0 && (
                            <div className="z-empty home-empty">
                                <span className="ic"><Search size={22} /></span>
                                {filtering ? (
                                    <>
                                        <b>Nenhuma equipe encontrada</b>
                                        <p>Nenhum jogo {date === today ? 'de hoje' : 'deste dia'} tem uma equipe com “{query.trim()}”.</p>
                                        <button type="button" className="z-btn primary" onClick={() => { setQuery(''); focusSearch(); }}>Limpar busca</button>
                                    </>
                                ) : (
                                    <>
                                        <b>{status === 'todos' ? 'Nenhum jogo para mostrar' : STATUS_EMPTY[status]}</b>
                                        <p>Troque o filtro para ver os outros jogos do dia.</p>
                                        {status !== 'todos' && <button type="button" className="z-btn primary" onClick={() => setStatus('todos')}>Ver todos os jogos</button>}
                                    </>
                                )}
                            </div>
                        )}

                        {!loading && fixtures.length > 0 && (
                            <div ref={gridRef} className="home-groups">
                                {groups.map(group => {
                                    const visibleCount = group.fixtures.filter(isVisible).length;
                                    const headingId = `league-${group.leagueId}`;
                                    const gridId = `league-grid-${group.leagueId}`;
                                    const closed = isCollapsed(group.leagueId);
                                    return (
                                        <section key={group.leagueId} aria-labelledby={headingId} className="z-glass home-league" hidden={visibleCount === 0}>
                                            <h2 className="home-league-heading">
                                                <button
                                                    type="button"
                                                    className="z-league home-league-head"
                                                    aria-expanded={!closed}
                                                    aria-controls={gridId}
                                                    onClick={() => toggleLeague(group.leagueId)}
                                                >
                                                    <Z14LeagueLogo key={group.league.logo} league={group.league} />
                                                    <b id={headingId}>{group.name}</b>
                                                    {group.subtitle && <span>{group.subtitle}</span>}
                                                    <ChevronDown size={18} className={`chev${closed ? ' is-closed' : ''}`} aria-hidden="true" />
                                                </button>
                                            </h2>
                                            <ul id={gridId} className="home-grid" hidden={closed}>
                                                {group.fixtures.map(f => (
                                                    <li
                                                        key={f.fixture.id}
                                                        data-fixture-id={f.fixture.id}
                                                        data-tour={f.fixture.id === firstFixtureId ? 'fixture' : undefined}
                                                        hidden={!isVisible(f)}
                                                    >
                                                        <Z14MatchCard
                                                            fixture={f}
                                                            lineupsConfirmed={confirmedIds.has(f.fixture.id) && isFixtureStartingSoon(f, now)}
                                                            creating={creatingFixtureId === f.fixture.id}
                                                            disabled={creatingFixtureId !== null}
                                                            onSelect={handleSelect}
                                                        />
                                                    </li>
                                                ))}
                                            </ul>
                                        </section>
                                    );
                                })}
                            </div>
                        )}

                        {!loading && fixtures.length > 0 && (
                            <div className="z-empty home-endcard">
                                <span className="ic"><Plus size={22} /></span>
                                <b>Não achou o jogo?</b>
                                <p>Crie uma análise livre com qualquer time da base.</p>
                                <button type="button" className="z-btn secondary" onClick={openFree}>Criar análise livre</button>
                            </div>
                        )}
                    </>
                )}
            </div>

            {freeOpen && <FreeAnalysisModal onClose={() => setFreeOpen(false)} today={today} />}
            {tourSteps && !freeOpen && <HomeTour steps={tourSteps} onFinish={finishTour} />}
        </Z14Shell>
    );
};

export default Home;
