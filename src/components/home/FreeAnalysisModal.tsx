import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Loader2, X } from 'lucide-react';
import TeamPicker from './TeamPicker';
import { ShieldIcon, VersusShieldsIcon } from './ShieldIcons';
import { createAnalysisFromTeam, createAnalysisFromTeams } from '../../services/customMatchService';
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

/**
 * Análise livre, aberta pelo "+" da Home. Passo 1: um time ou um confronto. Passo 2: os dados
 * obrigatórios (time(s), campeonato e temporada) para a Biblioteca ficar organizada.
 * Desktop: janela no centro. Celular: folha que sobe de baixo.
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
        ? !!team && detailsReady
        : view === 'match' && !!home && !!away && home.id !== away.id && detailsReady && isIsoDate(date);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!ready || creating) return;
        setCreating(true);
        try {
            const result = view === 'team' && team
                ? await createAnalysisFromTeam({ team, competition: competitionName, season, date: today })
                : home && away
                    ? await createAnalysisFromTeams({ home, away, competition: competitionName, season, date, time: time || undefined })
                    : null;
            if (!result) throw new Error('dados incompletos');
            if (result.missingSquads.length > 0) {
                toast(`Elenco de ${result.missingSquads.join(' e ')} indisponível na API — os jogadores precisarão ser adicionados à mão.`, { icon: '⚠️', duration: 6000 });
            }
            navigate(`/analysis-complete/saved/${result.analysisId}`);
        } catch {
            toast.error('Não foi possível criar a análise.');
            setCreating(false);
        }
    };

    const details = (
        <>
            <div className="z14-form-row">
                <label htmlFor="free-league" className="z14-label">Campeonato<span className="z14-req" aria-hidden="true"> *</span></label>
                <select id="free-league" value={leagueKey} onChange={e => pickLeague(e.target.value)} disabled={creating} className="z14-field" required>
                    <option value="">Selecione o campeonato</option>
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
                        className="z14-field z14-field-stack"
                    />
                )}
            </div>
            <div className="z14-form-row">
                <label htmlFor="free-season" className="z14-label">Temporada<span className="z14-req" aria-hidden="true"> *</span></label>
                <select
                    id="free-season"
                    value={season}
                    onChange={e => { setSeason(e.target.value); setSeasonPicked(true); }}
                    disabled={creating || !format}
                    className="z14-field"
                    required
                >
                    {!format && <option value="">Escolha o campeonato primeiro</option>}
                    {format && options.map(option => <option key={option} value={option}>{option}</option>)}
                </select>
                <p className="z14-hint">Campeonato e temporada organizam a análise na Biblioteca.</p>
            </div>
        </>
    );

    return (
        <div className="z14-dialog-backdrop">
            <div className="z14-dialog-scrim" onClick={close} aria-hidden="true" />
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="free-analysis-title"
                tabIndex={-1}
                className="z14-dialog"
                onKeyDown={e => dialogKeyDown(e, dialogRef, close)}
            >
                <div className="z14-dialog-head">
                    {view !== 'choose' && (
                        <button type="button" className="z14-dialog-back" onClick={() => setView('choose')} disabled={creating}>
                            <ArrowLeft size={14} /> Voltar
                        </button>
                    )}
                    <div className="z14-dialog-title-row">
                        <div>
                            <h2 id="free-analysis-title" className="z14-dialog-title">
                                {view === 'choose' && 'Nova análise livre'}
                                {view === 'team' && <><span className="z14-title-icon"><ShieldIcon size={22} /></span>Análise de um time</>}
                                {view === 'match' && <><span className="z14-title-icon"><VersusShieldsIcon size={20} /></span>Confronto</>}
                            </h2>
                            {view === 'choose' && <p className="z14-dialog-sub">O que você quer analisar?</p>}
                        </div>
                        <button type="button" onClick={close} disabled={creating} aria-label="Fechar" className="z14-dialog-close"><X size={18} /></button>
                    </div>
                </div>

                {view === 'choose' ? (
                    <>
                        <div className="z14-dialog-body">
                            <div role="radiogroup" aria-label="Tipo de análise" className="z14-options">
                                <button type="button" role="radio" aria-checked={kind === 'team'} data-initial-focus="" className={`z14-option${kind === 'team' ? ' is-selected' : ''}`} onClick={() => setKind('team')}>
                                    <span className="z14-option-icon"><ShieldIcon size={40} /></span>
                                    <span className="z14-option-text">
                                        <span className="z14-option-title">Um time</span>
                                        <span className="z14-option-desc">Estude o modelo de jogo de um time, com o elenco completo.</span>
                                    </span>
                                </button>
                                <button type="button" role="radio" aria-checked={kind === 'match'} className={`z14-option${kind === 'match' ? ' is-selected' : ''}`} onClick={() => setKind('match')}>
                                    <span className="z14-option-icon"><VersusShieldsIcon size={30} /></span>
                                    <span className="z14-option-text">
                                        <span className="z14-option-title">Confronto</span>
                                        <span className="z14-option-desc">Monte a partida que quiser com dois times da base.</span>
                                    </span>
                                </button>
                            </div>
                        </div>
                        <div className="z14-dialog-foot">
                            <button type="button" className="z14-btn z14-btn-secondary" onClick={close}>Cancelar</button>
                            <button type="button" className="z14-btn z14-btn-primary" onClick={() => setView(kind)}>Continuar</button>
                        </div>
                    </>
                ) : (
                    <form onSubmit={submit} className="z14-dialog-form">
                        <div className="z14-dialog-body">
                            {view === 'team' ? (
                                <div className="z14-form-row">
                                    <TeamPicker label="Time" value={team} onChange={setTeam} disabled={creating} autoFocus />
                                </div>
                            ) : (
                                <div className="z14-form-grid">
                                    <TeamPicker label="Time da casa" value={home} onChange={setHome} excludeId={away?.id} disabled={creating} autoFocus />
                                    <TeamPicker label="Time visitante" value={away} onChange={setAway} excludeId={home?.id} disabled={creating} />
                                </div>
                            )}
                            {details}
                            {view === 'match' && (
                                <div className="z14-form-grid">
                                    <div className="z14-form-row">
                                        <label htmlFor="free-date" className="z14-label">Data<span className="z14-req" aria-hidden="true"> *</span></label>
                                        <input id="free-date" type="date" value={date} onChange={e => pickDate(e.target.value)} required disabled={creating} className="z14-field" />
                                    </div>
                                    <div className="z14-form-row">
                                        <label htmlFor="free-time" className="z14-label">Horário <span className="z14-optional">(opcional)</span></label>
                                        <input id="free-time" type="time" value={time} onChange={e => setTime(e.target.value)} disabled={creating} className="z14-field" />
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="z14-dialog-foot">
                            <button type="button" className="z14-btn z14-btn-secondary" onClick={close} disabled={creating}>Cancelar</button>
                            <button type="submit" className="z14-btn z14-btn-primary" disabled={!ready || creating}>
                                {creating && <Loader2 size={15} className="z14-spin" />}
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
