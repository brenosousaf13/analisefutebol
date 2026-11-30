import { useEffect, useState } from 'react';
import { ChevronDown, ExternalLink, Loader2 } from 'lucide-react';
import type { Player } from '../../types/Player';
import type { TeamIdentity } from '../../utils/teamLibrary';
import type { PlayerLibraryEntry } from '../../utils/playerLibrary';
import { getPlayerMatchLibrary } from '../../services/playerLibraryService';
import { playerNoteHtml } from '../../utils/playerNotes';
import { formatShortDate } from '../../utils/formatDate';
import TeamLogoImage from '../TeamLogoImage';
import { isEmptyHtml } from '../../utils/sanitizeHtml';

const SECTION = 'px-1 pb-2 pt-1 text-[10.5px] font-bold uppercase tracking-[0.07em] text-content-muted';

export default function PlayerLibrary({ player, team, currentAnalysisId, currentNote }: { player: Player; team?: TeamIdentity; currentAnalysisId?: string; currentNote: string }) {
    const [entries, setEntries] = useState<PlayerLibraryEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    const [open, setOpen] = useState<string | null>(null);
    useEffect(() => {
        let cancelled = false;
        getPlayerMatchLibrary(player, team).then(items => { if (!cancelled) setEntries(items); }).catch(() => { if (!cancelled) setError('Não foi possível carregar as partidas deste jogador.'); }).finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
        // Metadata edits should not reload the library while reading it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [player.id, team?.name, team?.logo, retry]);
    if (loading) return <div className="flex items-center justify-center gap-2 py-16 text-sm text-content-secondary"><Loader2 size={18} className="animate-spin" />Carregando partidas…</div>;
    if (error) return <div className="p-8 text-center text-sm text-content-secondary"><p role="alert">{error}</p><button type="button" className="mt-4 rounded-control border border-line-strong px-4 py-2 hover:bg-surface-hover" onClick={() => { setError(''); setLoading(true); setRetry(value => value + 1); }}>Tentar novamente</button></div>;
    // Só entram partidas em que o jogador tem anotação (a partida atual conta a nota que está sendo escrita).
    const written = (entry: PlayerLibraryEntry) => entry.id === currentAnalysisId ? !isEmptyHtml(currentNote) : entry.notes.some(item => !isEmptyHtml(playerNoteHtml(item.note)));
    const annotated = entries.filter(written);
    if (!annotated.length) return <p className="p-8 text-center text-sm text-content-secondary">Este jogador ainda não tem anotações em nenhuma partida.</p>;
    const card = (entry: PlayerLibraryEntry) => <article key={entry.id} className="overflow-hidden rounded-card border border-line bg-surface-raised">
        <button type="button" aria-expanded={open === entry.id} aria-controls={'player-library-' + entry.id} onClick={() => setOpen(value => value === entry.id ? null : entry.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3.5 text-left transition-colors hover:bg-surface-overlay sm:flex-nowrap sm:px-5">
            <span className="flex shrink-0 items-center gap-2">{team?.name && <><TeamLogoImage logoUrl={team.logo} teamName={team.name} className="h-6 w-6" bareFallback /><span className="text-xs text-content-muted">vs</span></>}{!team?.name && <span className="text-xs text-content-muted">vs</span>}<TeamLogoImage logoUrl={entry.opponentLogo} teamName={entry.opponent} className="h-6 w-6" bareFallback /></span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-content-primary">{entry.opponent}</span>
            <span className="max-w-[170px] truncate rounded-full border border-line bg-surface-overlay px-2.5 py-1 text-[11px] text-content-secondary">{entry.competition || 'Sem competição'}</span>
            <time className="whitespace-nowrap text-xs tabular-nums text-content-muted">{formatShortDate(entry.match_date || entry.created_at)}</time>
            <ChevronDown size={16} className={'shrink-0 text-content-muted transition-transform ' + (open === entry.id ? 'rotate-180' : '')} />
        </button>
        {open === entry.id && <div id={'player-library-' + entry.id} className="space-y-4 border-t border-line px-5 py-5 sm:px-6">
            {(entry.id === currentAnalysisId ? [{ scene: 'Partida atual', note: currentNote }] : entry.notes.filter(item => !isEmptyHtml(playerNoteHtml(item.note)))).map((note, i) => <div key={i} className="note-content text-sm leading-7 text-content-secondary" dangerouslySetInnerHTML={{ __html: playerNoteHtml(note.note) }} />)}
            <a href={'/analysis-complete/saved/' + entry.id} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-control border border-line-strong bg-surface-overlay px-3.5 text-xs font-semibold text-content-primary transition-colors hover:bg-surface-hover">Abrir análise completa<ExternalLink size={14} /></a>
        </div>}
    </article>;
    const current = annotated.filter(entry => entry.id === currentAnalysisId);
    const previous = annotated.filter(entry => entry.id !== currentAnalysisId);
    return <div className="mx-auto w-full max-w-3xl space-y-6 px-5 py-6 sm:px-8 sm:py-8">
        {current.length > 0 && <section aria-label="Partida atual"><h3 className={SECTION}>Partida atual</h3><div className="space-y-2">{current.map(card)}</div></section>}
        {previous.length > 0 && <section aria-label="Anteriores"><h3 className={SECTION}>Anteriores</h3><div className="space-y-2">{previous.map(card)}</div></section>}
    </div>;
}
