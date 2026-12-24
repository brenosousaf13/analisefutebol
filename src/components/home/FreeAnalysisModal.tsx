import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, X } from 'lucide-react';
import TeamPicker from './TeamPicker';
import { ShieldIcon, VersusShieldsIcon } from './ShieldIcons';
import { createAnalysisFromTeam, createAnalysisFromTeams } from '../../services/customMatchService';
import { apiFootballService } from '../../services/apiFootballService';
import { TRACKED_LEAGUES } from '../../data/trackedLeagues';
import { dialogKeyDown, useDialogFocus } from '../../utils/dialogFocus';
import { isIsoDate } from '../../utils/agendaDates';
import { seasonFormatForLeague, seasonOptions, suggestedSeason, type SeasonFormat } from '../../utils/seasons';
import type { TeamOption } from '../../types/teamOption';

const OTHER = '__other';

type Kind = 'team' | 'match';
type View = 'choose' | Kind;

interface Props {
    onClose: () => void;
    /** Hoje (AAAA-MM-DD): data sugerida e base das temporadas. */
    today: string;
}

/** Formato das temporadas de uma competição escolhida; "both" quando o formato não é conhecido. */
function formatFor(leagueKey: string): SeasonFormat | 'both' | null {
    if (leagueKey === '') return null;
    if (leagueKey === OTHER) return 'both';
    return seasonFormatForLeague(Number(leagueKey));
}

/** Campeonato que a API informa para o time escolhido (o mesmo que será gravado na análise). */
function TeamCompetitionNote({ teamId }: { teamId: number }) {
    const [found, setFound] = useState<{ label: string | null } | null>(null);
    React.useEffect(() => {
        let cancelled = false;
        apiFootballService.getTeamCompetition(teamId)
            .catch(() => null)
            .then(result => { if (!cancelled) setFound({ label: result ? `${result.name} · ${result.season}` : null }); });
        return () => { cancelled = true; };
    }, [teamId]);
    return (
        <small className="z-hint" role="status">
            {!found ? 'Buscando o campeonato do time…'
                : found.label ? <>Campeonato: <b>{found.label}</b></>
                    : 'Não encontramos o campeonato deste time. A análise será criada sem ele.'}
        </small>
    );
}

/**
 * Análise livre, aberta pelo "+" da Home. Passo 1: um time ou um confronto. Passo 2: no confronto,
 * os dados obrigatórios (times, campeonato e temporada) para a Biblioteca ficar organizada; com um
 * time só basta escolher o time, e o campeonato vem da API.
 * Desktop: z-modal médio (700) no centro. Até 640 px o z-modal vira folha que sobe de baixo.
 */
const FreeAnalysisModal: React.FC<Props> = ({ onClose, today }) => {
    const navigate = useNavigate();
    const dialogRef = useRef<HTMLDivElement>(null);
    const [view, setView] = useState<View>('choose');
    const [kind, setKind] = useState<Kind>('team');
    const [creating, setCreating] = useState(false);

    const [team, setTeam] = useState<TeamOption | null>(null);
    const [home, setHome] = useState<TeamOption | null>(null);
    const [away, setAway] = useState<TeamOption | null>(null);
    const [leagueKey, setLeagueKey] = useState('');
    const [otherName, setOtherName] = useState('');
    const [season, setSeason] = useState('');
    const [seasonPicked, setSeasonPicked] = useState(false);
    const [date, setDate] = useState(today);
    const [time, setTime] = useState('');

    useDialogFocus(dialogRef);
    React.useEffect(() => {
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = previous; };
    }, []);

    const close = () => { if (!creating) onClose(); };

    const groups = useMemo(() => {
        const byGroup = new Map<string, typeof TRACKED_LEAGUES[number][]>();
        for (const league of TRACKED_LEAGUES) {
            const list = byGroup.get(league.group);
            if (list) list.push(league); else byGroup.set(league.group, [league]);
        }
        return [...byGroup.entries()];
    }, []);

    // A data que define a temporada: a da partida no confronto, hoje na análise de um time.
    const seasonDate = view === 'match' && isIsoDate(date) ? date : today;
    const format = formatFor(leagueKey);
    const options = useMemo(() => (format ? seasonOptions(format, today, seasonDate) : []), [format, today, seasonDate]);

    const pickLeague = (key: string) => {
        setLeagueKey(key);
        const nextFormat = formatFor(key);
        if (!nextFormat) { setSeason(''); return; }
        const nextOptions = seasonOptions(nextFormat, today, seasonDate);
        // Quem já escolheu uma temporada que continua valendo para o novo campeonato a mantém.
        if (!(seasonPicked && nextOptions.includes(season))) {
            setSeason(suggestedSeason(nextFormat, seasonDate));
            setSeasonPicked(false);
        }
    };

    const pickDate = (value: string) => {
        setDate(value);
        if (!seasonPicked && format && isIsoDate(value)) setSeason(suggestedSeason(format, value));
    };

    const league = TRACKED_LEAGUES.find(item => String(item.id) === leagueKey);
    const competitionName = leagueKey === OTHER ? otherName.trim() : (league?.name ?? '');
    const detailsReady = competitionName.length > 0 && season.length > 0;
    const ready = view === 'team'
        ? !!team
        : view === 'match' && !!home && !!away && home.id !== away.id && detailsReady && isIsoDate(date);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!ready || creating) return;
        setCreating(true);
        try {
            const result = view === 'team' && team
                ? await createAnalysisFromTeam({ team, date: today })
                : home && away
                    ? await createAnalysisFromTeams({ home, away, competition: competitionName, season, date, time: time || undefined })
                    : null;
            if (!result) throw new Error('dados incompletos');
            if (result.missingSquads.length > 0) {
                toast(`Elenco de ${result.missingSquads.join(' e ')} indisponível na API: adicione os jogadores à mão.`, { duration: 6000 });
            }
            navigate(`/analysis-complete/saved/${result.analysisId}`);
        } catch {
            toast.error('Não deu para criar a análise. Tente de novo.');
            setCreating(false);
        }
    };

    const details = (
        <div className="home-form-grid">
            <div className="z-field">
                <label htmlFor="free-league">Campeonato</label>
                <select id="free-league" value={leagueKey} onChange={e => pickLeague(e.target.value)} disabled={creating} className="z-input" required>
                    <option value="">Escolha o campeonato</option>
                    {groups.map(([group, leagues]) => (
                        <optgroup key={group} label={group}>
                            {leagues.map(item => <option key={item.id} value={String(item.id)}>{item.name}</option>)}
                        </optgroup>
                    ))}
                    <option value={OTHER}>Outra competição…</option>
                </select>
                {leagueKey === OTHER && (
                    <input
                        type="text"
                        value={otherName}
                        onChange={e => setOtherName(e.target.value)}
                        placeholder="Nome da competição"
                        aria-label="Nome da competição"
                        maxLength={80}
                        disabled={creating}
                        className="z-input"
                    />
                )}
            </div>
            <div className="z-field">
                <label htmlFor="free-season">Temporada</label>
                <select
                    id="free-season"
                    value={season}
                    onChange={e => { setSeason(e.target.value); setSeasonPicked(true); }}
                    disabled={creating || !format}
                    className="z-input"
                    required
                >
                    {!format && <option value="">Escolha o campeonato antes</option>}
                    {format && options.map(option => <option key={option} value={option}>{option}</option>)}
                </select>
            </div>
            <small className="z-hint home-form-wide">Campeonato e temporada organizam a análise na Biblioteca.</small>
        </div>
    );

    return (
        <div className="z-modal-layer home-free-layer">
            <div className="z-scrim" onClick={close} aria-hidden="true" />
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="free-analysis-title"
                tabIndex={-1}
                className="z-modal md home-free-modal"
                onKeyDown={e => dialogKeyDown(e, dialogRef, close)}
            >
                <div className="mh">
                    {view !== 'choose' && (
                        <button type="button" className="z-ibtn sm" onClick={() => setView('choose')} disabled={creating} aria-label="Voltar">
                            <ArrowLeft size={18} />
                        </button>
                    )}
                    <div className="home-free-title">
                        <h2 id="free-analysis-title">
                            {view === 'choose' && 'Nova análise livre'}
                            {view === 'team' && 'Análise de um time'}
                            {view === 'match' && 'Confronto'}
                        </h2>
                        <small>
                            {view === 'choose' && 'O que você quer analisar?'}
                            {view === 'team' && 'Escolha o time que você quer estudar'}
                            {view === 'match' && 'Os dois times, o campeonato, a temporada e a data'}
                        </small>
                    </div>
                    <button type="button" onClick={close} disabled={creating} aria-label="Fechar" className="z-ibtn sm close"><X size={18} /></button>
                </div>

                {view === 'choose' ? (
                    <>
                        <div className="mb">
                            <div role="radiogroup" aria-label="Tipo de análise" className="home-options">
                                <button type="button" role="radio" aria-checked={kind === 'team'} data-initial-focus="" className={`z-card home-option${kind === 'team' ? ' on' : ''}`} onClick={() => setKind('team')}>
                                    <span className="home-option-icon"><ShieldIcon size={40} /></span>
                                    <span className="home-option-text">
                                        <b>Um time</b>
                                        <span>Estude o modelo de jogo de um time, com o elenco completo.</span>
                                    </span>
                                    <span className={`z-radio${kind === 'team' ? ' on' : ''}`} aria-hidden="true" />
                                </button>
                                <button type="button" role="radio" aria-checked={kind === 'match'} className={`z-card home-option${kind === 'match' ? ' on' : ''}`} onClick={() => setKind('match')}>
                                    <span className="home-option-icon"><VersusShieldsIcon size={24} /></span>
                                    <span className="home-option-text">
                                        <b>Confronto</b>
                                        <span>Monte a partida que quiser com dois times da base.</span>
                                    </span>
                                    <span className={`z-radio${kind === 'match' ? ' on' : ''}`} aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                        <div className="mf">
                            <button type="button" className="z-btn ghost" onClick={close}>Cancelar</button>
                            <button type="button" className="z-btn primary" onClick={() => setView(kind)}>Continuar</button>
                        </div>
                    </>
                ) : (
                    <form onSubmit={submit} className="home-free-form">
                        <div className="mb home-free-body">
                            {view === 'team' ? (
                                <>
                                    <TeamPicker label="Time" value={team} onChange={setTeam} disabled={creating} autoFocus />
                                    {team && <TeamCompetitionNote key={team.id} teamId={team.id} />}
                                </>
                            ) : (
                                <div className="home-form-grid">
                                    <TeamPicker label="Time da casa" value={home} onChange={setHome} excludeId={away?.id} disabled={creating} autoFocus />
                                    <TeamPicker label="Time visitante" value={away} onChange={setAway} excludeId={home?.id} disabled={creating} />
                                </div>
                            )}
                            {view === 'match' && details}
                            {view === 'match' && (
                                <div className="home-form-grid">
                                    <div className="z-field">
                                        <label htmlFor="free-date">Data</label>
                                        <input id="free-date" type="date" value={date} onChange={e => pickDate(e.target.value)} required disabled={creating} className="z-input" />
                                    </div>
                                    <div className="z-field">
                                        <label htmlFor="free-time">Horário (opcional)</label>
                                        <input id="free-time" type="time" value={time} onChange={e => setTime(e.target.value)} disabled={creating} className="z-input" />
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="mf">
                            <button type="button" className="z-btn ghost" onClick={close} disabled={creating}>Cancelar</button>
                            <button type="submit" className="z-btn primary" disabled={!ready || creating}>
                                {creating && <span className="spin" aria-hidden="true" />}
                                {creating ? 'Criando…' : 'Criar análise'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default FreeAnalysisModal;
