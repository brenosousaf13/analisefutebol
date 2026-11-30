import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ExternalLink, Loader2, LibraryBig } from 'lucide-react';
import { analysisService, type AnalysisData } from '../../services/analysisService';
import { getTeamMatchLibrary } from '../../services/teamLibraryService';
import { teamPlayers, type TeamMatchEntry } from '../../utils/teamLibrary';
import { sanitizeNoteHtml, isEmptyHtml } from '../../utils/sanitizeHtml';
import { formatShortDate } from '../../utils/formatDate';
import { markdownToNoteHtml } from '../../utils/noteMarkup';
import type { Player } from '../../types/Player';
import TeamLogoImage from '../TeamLogoImage';

const SECTION = 'px-1 pb-2 pt-1 text-[10.5px] font-bold uppercase tracking-[0.07em] text-content-muted';

export default function TeamLibrary({ teamName, teamLogo, currentAnalysisId, currentNote, currentPlayers, onPlayerNote }: {
    teamName: string; teamLogo?: string; currentAnalysisId?: string; currentNote: string; currentPlayers: Player[]; onPlayerNote: (player: Player) => void;
}) {
    const [items, setItems] = useState<TeamMatchEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    const [openId, setOpenId] = useState<string | null>(null);
    const [loaded, setLoaded] = useState<Record<string, AnalysisData>>({});
    const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
    const [pending, setPending] = useState<string | null>(null);
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => {
        let cancelled = false;
        getTeamMatchLibrary({ name: teamName, logo: teamLogo }).then(data => { if (!cancelled) setItems(data); }).catch(() => { if (!cancelled) setError('Não foi possível carregar a biblioteca desta equipe.'); }).finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [teamName, teamLogo, retry]);
    const open = async (item: TeamMatchEntry) => {
        setOpenId(previous => previous === item.id ? null : item.id);
        if (loaded[item.id] || item.id === currentAnalysisId || pending === item.id) return;
        setPending(item.id);
        setItemErrors(previous => ({ ...previous, [item.id]: '' }));
        try {
            const data = await analysisService.getAnalysis(item.id);
            if (!data) throw new Error('Análise não encontrada.');
            if (alive.current) setLoaded(previous => ({ ...previous, [item.id]: data }));
        } catch { if (alive.current) setItemErrors(previous => ({ ...previous, [item.id]: 'Não foi possível carregar estas anotações.' })); }
        finally { if (alive.current) setPending(previous => previous === item.id ? null : previous); }
    };
    if (loading) return <div className="flex flex-1 items-center justify-center gap-2 py-16 text-sm text-content-muted"><Loader2 size={18} className="animate-spin" />Carregando partidas…</div>;
    if (error) return <div className="p-8 text-center text-sm text-content-secondary"><p>{error}</p><button type="button" onClick={() => { setLoading(true); setError(''); setRetry(value => value + 1); }} className="mt-4 rounded-control border border-line-strong px-4 py-2 hover:bg-surface-hover">Tentar novamente</button></div>;
    if (!items.length) return <div className="flex flex-col items-center justify-center gap-3 py-16 text-content-muted"><LibraryBig size={30} strokeWidth={1.5} /><p className="text-sm">Nenhuma partida desta equipe na sua biblioteca.</p></div>;

    const card = (item: TeamMatchEntry) => {
        const isCurrent = item.id === currentAnalysisId;
        const data = loaded[item.id];
        const html = isCurrent ? currentNote : data?.[item.side === 'home' ? 'homeNoteHtml' : 'awayNoteHtml'];
        const legacy = data ? [data[item.side === 'home' ? 'homeDefensiveNotes' : 'awayDefensiveNotes'], data[item.side === 'home' ? 'homeOffensiveNotes' : 'awayOffensiveNotes']].filter(Boolean).join('\n\n') || data[item.side === 'home' ? 'notasCasa' : 'notasVisitante'] : '';
        const players = isCurrent ? currentPlayers : data ? teamPlayers(data, item.side) : [];
        return <article key={item.id} className="overflow-hidden rounded-card border border-line bg-surface-raised">
            <button type="button" aria-expanded={openId === item.id} aria-controls={'team-library-' + item.id} onClick={() => { void open(item); }} className="flex w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3.5 text-left transition-colors hover:bg-surface-overlay sm:flex-nowrap sm:px-5">
                <span className="flex shrink-0 items-center gap-2"><TeamLogoImage logoUrl={teamLogo} teamName={teamName} className="h-6 w-6" bareFallback /><span className="text-xs text-content-muted">vs</span><TeamLogoImage logoUrl={item.opponentLogo} teamName={item.opponent} className="h-6 w-6" bareFallback /></span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-content-primary">{item.opponent}</span>
                <span className="max-w-[170px] truncate rounded-full border border-line bg-surface-overlay px-2.5 py-1 text-[11px] text-content-secondary">{item.competition || 'Sem competição'}</span>
                <time className="whitespace-nowrap text-xs tabular-nums text-content-muted" dateTime={item.match_date || item.created_at}>{formatShortDate(item.match_date || item.created_at)}</time>
                <ChevronDown size={16} className={'shrink-0 text-content-muted transition-transform ' + (openId === item.id ? 'rotate-180' : '')} />
            </button>
            {openId === item.id && <div id={'team-library-' + item.id} className="border-t border-line px-5 py-5 sm:px-6">
                {pending === item.id ? <p className="flex items-center gap-2 text-sm text-content-muted"><Loader2 size={16} className="animate-spin" />Carregando anotações…</p> : itemErrors[item.id] ? <p role="alert" className="text-sm text-red-400">{itemErrors[item.id]} <button type="button" onClick={() => { void open(item); setOpenId(item.id); }} className="underline">Tentar novamente</button></p> : <>
                    {!isEmptyHtml(html) ? <div className="note-content text-sm leading-7 text-content-secondary" dangerouslySetInnerHTML={{ __html: sanitizeNoteHtml(html) }} onClick={e => {
                        const link = (e.target as Element).closest('a[data-player-id]');
                        if (!link) return;
                        e.preventDefault();
                        const player = players.find(p => p.id === Number(link.getAttribute('data-player-id')));
                        if (player) onPlayerNote(player);
                    }} /> : legacy?.trim() ? <div className="note-content text-sm leading-7 text-content-secondary" dangerouslySetInnerHTML={{ __html: sanitizeNoteHtml(legacy.trim().startsWith('<') ? legacy : markdownToNoteHtml(legacy)) }} /> : <p className="text-sm text-content-muted">Nenhuma anotação coletiva nesta partida.</p>}
                </>}
                <a href={'/analysis-complete/saved/' + item.id} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex h-9 items-center gap-2 rounded-control border border-line-strong bg-surface-overlay px-3.5 text-xs font-semibold text-content-primary transition-colors hover:bg-surface-hover">Abrir análise completa<ExternalLink size={14} /></a>
            </div>}
        </article>;
    };
    const current = items.filter(item => item.id === currentAnalysisId);
    const previous = items.filter(item => item.id !== currentAnalysisId);
    return <div className="mx-auto w-full max-w-3xl space-y-6 px-5 py-6 sm:px-8 sm:py-8">
        {current.length > 0 && <section aria-label="Partida atual"><h3 className={SECTION}>Partida atual</h3><div className="space-y-2">{current.map(card)}</div></section>}
        {previous.length > 0 && <section aria-label="Anteriores"><h3 className={SECTION}>Anteriores</h3><div className="space-y-2">{previous.map(card)}</div></section>}
    </div>;
}
