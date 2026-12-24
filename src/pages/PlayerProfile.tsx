import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown, UserRound } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { loadPlayerClub, loadPlayerExtras, loadPlayerProfile, type PlayerExtras } from '../services/profileService';
import { loadPartidaPreview, type PartidaPreview, type PitchPlayer } from '../services/libraryService';
import { formatDay, normalize } from '../utils/libraryModel';
import {
    isApiPlayerId, parseTeamRef, positionLabel, teamLogoId, teamProfilePath,
    type PlayerMatch, type PlayerProfileData, type PlayerRef, type Side,
} from '../utils/profileModel';
import { playerNoteHtml } from '../utils/playerNotes';
import { Crest, PlayerAvatar } from '../components/library/ui';
import { PitchSvg } from '../components/library/PreviewPanel';
import { ErrorState } from '../components/library/States';
import { BackLink, ResultPill, SearchInput, SelectChip } from '../components/profile/ProfileParts';
import { useAnalysisActions } from '../components/profile/useAnalysisActions';
import { isSingleTeam } from '../utils/singleTeam';
import '../components/library/library.css';
import '../components/profile/profile.css';

/* ───────────── campinhos de cada cena, com ele em destaque ───────────── */

function usePreview(id: string, cache: Map<string, PartidaPreview>) {
    const [state, setState] = useState<{ id: string; status: 'ready' | 'error'; data?: PartidaPreview } | null>(null);
    const hit = cache.get(id);
    useEffect(() => {
        if (cache.has(id)) return;
        let cancelled = false;
        loadPartidaPreview(id)
            .then(data => { cache.set(id, data); if (!cancelled) setState({ id, status: 'ready', data }); })
            .catch(() => { if (!cancelled) setState({ id, status: 'error' }); });
        return () => { cancelled = true; };
    }, [id, cache]);
    if (hit) return { status: 'ready' as const, data: hit };
    if (state && state.id === id) return state;
    return { status: 'loading' as const, data: undefined };
}

function SceneStrip({ match, isHim, cache }: { match: PlayerMatch; isHim: (p: PitchPlayer) => boolean; cache: Map<string, PartidaPreview> }) {
    const preview = usePreview(match.analysis.id, cache);
    if (preview.status === 'loading') return <div className="prof-scenes"><div className="z-skel prof-scene-skel" /><div className="z-skel prof-scene-skel" /></div>;
    if (preview.status === 'error' || !preview.data) return <p className="z-caption prof-none">Não foi possível carregar as cenas desta análise.</p>;
    const data = preview.data;
    const side = match.side;
    const scenes = data.scenes.filter(s => s[side].some(isHim));
    if (scenes.length === 0) return <p className="z-caption prof-none">Ele não aparece em campo nas cenas desta análise.</p>;
    const focus = (p: PitchPlayer, s: Side) => s === side && isHim(p);
    return (
        <div className="prof-scenes">
            {scenes.map(s => (
                <figure key={s.id ?? 'base'} className="prof-scene">
                    <div className="lib-pitchbox"><PitchSvg home={s.home} away={s.away} homeColor={data.homeColor} awayColor={data.awayColor} homeBgColor={data.homeBgColor} awayBgColor={data.awayBgColor} focus={focus} /></div>
                    <figcaption className="z-caption">{s.title}</figcaption>
                </figure>
            ))}
        </div>
    );
}

/* ───────────── linha da tabela ───────────── */

function MatchLine({ match }: { match: PlayerMatch }) {
    const a = match.analysis;
    return (
        <span className="prof-pl-match">
            <span className="z-caption prof-pl-when">{[formatDay(a.created_at), a.competition, a.season].filter(Boolean).join(' · ')}</span>
            <span className="prof-pl-vs">
                <Crest logo={match.teamLogo} name={match.teamName} size={20} />
                {isSingleTeam(a.away_team_name) ? <span className="t">{match.teamName}</span> : <>
                    <span className="x" aria-hidden="true">×</span>
                    <Crest logo={match.opponentLogo} name={match.opponent} size={20} />
                    <span className="t">{match.opponent || 'Adversário'}</span>
                </>}
                {match.score && <b className="sc z-tnum">{match.score.replace(' × ', ' – ')}</b>}
                <ResultPill result={match.result} />
            </span>
        </span>
    );
}

function Row({ match, open, onToggle, isHim, cache, onOpenEditor }: {
    match: PlayerMatch; open: boolean; onToggle: () => void; isHim: (p: PitchPlayer) => boolean;
    cache: Map<string, PartidaPreview>; onOpenEditor: () => void;
}) {
    const id = `prof-row-${match.analysis.id}`;
    return (
        <div className={`prof-pl-row${open ? ' is-open' : ''}`}>
            <button type="button" className="prof-pl-head" onClick={onToggle} aria-expanded={open} aria-controls={id}>
                <MatchLine match={match} />
                <span className="prof-pl-note">
                    {match.noteText
                        ? (open ? null : <span className="txt">{match.noteText}</span>)
                        : <span className="none">Sem anotação nesta partida.</span>}
                </span>
                <ChevronDown className="chev" size={18} aria-hidden="true" />
            </button>
            {open && (
                <div className="prof-pl-body" id={id}>
                    {match.noteText && <div className="lib-text note-content prof-pl-full" dangerouslySetInnerHTML={{ __html: playerNoteHtml(match.noteHtml) }} />}
                    <div className="z-lbl lib-label">Posicionamento do jogador</div>
                    <SceneStrip match={match} isHim={isHim} cache={cache} />
                    <div className="prof-pl-actions">
                        <button type="button" className="z-btn primary" onClick={onOpenEditor}>{match.noteText ? 'Abrir análise' : 'Anotar na análise'}</button>
                    </div>
                </div>
            )}
        </div>
    );
}

/* ───────────── página ───────────── */

export default function PlayerProfile() {
    const { ref } = useParams();
    const [params] = useSearchParams();
    const manualName = params.get('nome') ?? '';
    const manualTeam = params.get('time') ?? '';
    const playerRef = useMemo<PlayerRef>(() => /^\d+$/.test(ref ?? '')
        ? { id: Number(ref) }
        : { name: manualName, team: manualTeam ? parseTeamRef(manualTeam) : undefined }, [ref, manualName, manualTeam]);
    const refKey = `${ref}|${manualName}|${manualTeam}`;

    const [state, setState] = useState<{ key: string; status: 'ready' | 'error' | 'missing'; data?: PlayerProfileData } | null>(null);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let cancelled = false;
        loadPlayerProfile(playerRef)
            .then(data => { if (!cancelled) setState({ key: refKey, status: data ? 'ready' : 'missing', data: data ?? undefined }); })
            .catch(error => { console.error('[Perfil do jogador]', error); if (!cancelled) setState({ key: refKey, status: 'error' }); });
        return () => { cancelled = true; };
    }, [playerRef, refKey, attempt]);
    const status = state && state.key === refKey ? state.status : 'loading';
    const data = status === 'ready' ? state!.data! : null;

    const apiId = data && isApiPlayerId(data.playerId) ? data.playerId : undefined;
    const teamId = teamLogoId(data?.team?.logo);
    const [extras, setExtras] = useState<{ id: number; value: PlayerExtras | null } | null>(null);
    useEffect(() => {
        if (!apiId) return;
        let cancelled = false;
        loadPlayerExtras(apiId, teamId).then(value => { if (!cancelled) setExtras({ id: apiId, value }); });
        return () => { cancelled = true; };
    }, [apiId, teamId]);
    const info = extras && extras.id === apiId ? extras.value : null;

    /* O chip do cabeçalho é sempre o clube dele, mesmo que as anotações sejam de jogos pela seleção. */
    const [clubState, setClubState] = useState<{ key: string; value: { name: string; logo: string } | null } | null>(null);
    useEffect(() => {
        if (!data) return;
        let cancelled = false;
        loadPlayerClub(data.matches).then(value => { if (!cancelled) setClubState({ key: refKey, value }); });
        return () => { cancelled = true; };
    }, [data, refKey]);
    const club = clubState && clubState.key === refKey ? clubState.value : null;

    const analysesById = useMemo(() => new Map((data?.matches ?? []).map(m => [m.analysis.id, m.analysis])), [data]);
    const { openEditor } = useAnalysisActions(analysesById);
    const [cache] = useState(() => new Map<string, PartidaPreview>());
    const himName = normalize(data?.name);
    const isHim = (p: PitchPlayer) => (apiId ? p.id === apiId : normalize(p.name) === himName);

    /* filtros */
    const [onlyNoted, setOnlyNoted] = useState(false);
    const [competition, setCompetition] = useState('');
    const [query, setQuery] = useState('');
    const matches = useMemo(() => data?.matches ?? [], [data]);
    const competitions = useMemo(() => [...new Set(matches.map(m => m.analysis.competition).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [matches]);
    const shown = useMemo(() => {
        const q = normalize(query);
        return matches.filter(m => (!onlyNoted || m.noteText)
            && (!competition || m.analysis.competition === competition)
            && (q.length < 2 || q.split(' ').every(t => normalize(`${m.noteText} ${m.opponent} ${m.analysis.titulo}`).includes(t))));
    }, [matches, onlyNoted, competition, query]);
    const withNote = matches.filter(m => m.noteText).length;
    const [open, setOpen] = useState<Set<string>>(new Set());
    const toggle = (id: string) => setOpen(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

    let body: React.ReactNode;
    if (status === 'loading') body = <div className="prof-loading" aria-busy="true" aria-label="Carregando"><div className="z-skel prof-skel-head" /><div className="z-skel prof-skel-body" /></div>;
    else if (status === 'error') body = <ErrorState onRetry={() => { setState(null); setAttempt(n => n + 1); }} />;
    else if (status === 'missing' || !data) body = (
        <div className="lib-empty-wrap">
            <div className="z-empty" role="status">
                <div className="ic"><UserRound size={24} /></div>
                <h2>Nenhuma análise com este jogador</h2>
                <p>O perfil reúne as análises que você criou em que ele aparece.</p>
                <div className="acts"><Link className="z-btn secondary" to="/biblioteca">Voltar para a Biblioteca</Link></div>
            </div>
        </div>
    );
    else {
        const number = data.number ?? info?.number ?? null;
        const team = club ?? data.team;
        const teamPath = team ? teamProfilePath(team) : null;
        const facts = [info?.age ? `${info.age} anos` : '', info?.nationality ?? '', positionLabel(info?.position)].filter(Boolean);
        body = (
            <>
                <header className="prof-head">
                    <PlayerAvatar playerId={data.playerId} name={data.name} size={96} />
                    <div className="prof-head-txt">
                        <h1 className="z-display">{number != null && <span className="z-num prof-num">{number}</span>}{data.name}</h1>
                        {team && (teamPath
                            ? <Link className="z-chip prof-teamchip" to={teamPath}><Crest logo={team.logo} name={team.name} size={20} />{team.name}</Link>
                            : <span className="z-chip prof-teamchip"><Crest logo={team.logo} name={team.name} size={20} />{team.name}</span>)}
                        {facts.length > 0 && <div className="prof-facts">{facts.map(f => <span key={f}>{f}</span>)}</div>}
                    </div>
                </header>

                <div className="prof-toolbar prof-pl-toolbar">
                    <p className="prof-meta">
                        <b>{matches.length}</b> {matches.length === 1 ? 'partida analisada' : 'partidas analisadas'}
                        <i>·</i><b>{withNote}</b> com anotação
                        {matches[0] && <><i>·</i>última em <b>{formatDay(matches[0].analysis.created_at)}</b></>}
                    </p>
                    <span className="prof-spacer" />
                    <label className="z-opt prof-toggle">
                        <button type="button" role="switch" className="z-switch" aria-checked={onlyNoted} aria-label="Só com anotação" onClick={() => setOnlyNoted(v => !v)} />
                        <span aria-hidden="true">Só com anotação</span>
                    </label>
                    {competitions.length > 1 && <SelectChip label="Competição" value={competition} onChange={setCompetition} options={[{ value: '', label: 'Todas as competições' }, ...competitions.map(c => ({ value: c, label: c }))]} />}
                    <SearchInput value={query} onChange={setQuery} placeholder="Buscar nas anotações" />
                </div>

                {shown.length === 0 ? <p className="z-caption prof-none">Nenhuma partida com esses filtros.</p> : (
                    <div className="prof-pl-table">
                        <div className="prof-pl-colhead z-lbl" aria-hidden="true"><span>Partida</span><span>Anotação</span></div>
                        {shown.map(m => (
                            <Row key={m.analysis.id} match={m} open={open.has(m.analysis.id)} onToggle={() => toggle(m.analysis.id)}
                                isHim={isHim} cache={cache} onOpenEditor={() => openEditor(m.analysis.id)} />
                        ))}
                    </div>
                )}
            </>
        );
    }

    return (
        <AppLayout>
            <div className="lib prof">
                <div className="lib-main">
                    <BackLink />
                    {body}
                </div>
            </div>
        </AppLayout>
    );
}
