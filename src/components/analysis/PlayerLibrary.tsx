import { useEffect, useState } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import type { Player } from '../../types/Player';
import type { TeamIdentity } from '../../utils/teamLibrary';
import type { PlayerLibraryEntry } from '../../utils/playerLibrary';
import { getPlayerMatchLibrary } from '../../services/playerLibraryService';
import { playerNoteHtml } from '../../utils/playerNotes';
import { formatShortDate } from '../../utils/formatDate';
import TeamLogoImage from '../TeamLogoImage';
import { isEmptyHtml } from '../../utils/sanitizeHtml';

const SECTION = 'z-lbl px-1 pb-2 pt-1';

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
    if (loading) return <div className="flex items-center justify-center gap-2 py-16 text-sm text-z-text-2"><span className="z-spin sm" aria-hidden />Carregando partidas…</div>;
    if (error) return <div className="p-8 text-center text-sm text-z-text-2"><p role="alert">{error}</p><button type="button" className="mt-4 z-btn secondary sm" onClick={() => { setError(''); setLoading(true); setRetry(value => value + 1); }}>Tentar novamente</button></div>;
    // Só entram partidas em que o jogador tem anotação (a partida atual conta a nota que está sendo escrita).
    const written = (entry: PlayerLibraryEntry) => entry.id === currentAnalysisId ? !isEmptyHtml(currentNote) : entry.notes.some(item => !isEmptyHtml(playerNoteHtml(item.note)));
    const annotated = entries.filter(written);
    if (!annotated.length) return <p className="p-8 text-center text-sm text-z-text-2">Este jogador ainda não tem anotações em nenhuma partida.</p>;
    const card = (entry: PlayerLibraryEntry) => <article key={entry.id} className="z-glass overflow-hidden !rounded-lg">
        <button type="button" aria-expanded={open === entry.id} aria-controls={'player-library-' + entry.id} onClick={() => setOpen(value => value === entry.id ? null : entry.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3.5 text-left transition-colors duration-fast hover:bg-z-fill-hover sm:flex-nowrap sm:px-5">
            <span className="flex shrink-0 items-center gap-2">{team?.name && <><TeamLogoImage logoUrl={team.logo} teamName={team.name} className="h-6 w-6" bareFallback /><span className="z-caption">vs</span></>}{!team?.name && <span className="z-caption">vs</span>}<TeamLogoImage logoUrl={entry.opponentLogo} teamName={entry.opponent} className="h-6 w-6" bareFallback /></span>
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-z-text">{entry.opponent}</span>
            <span className="z-badge neutral max-w-[170px] truncate">{entry.competition || 'Sem competição'}</span>
            <time className="z-tnum whitespace-nowrap text-xs text-z-text-3">{formatShortDate(entry.match_date || entry.created_at)}</time>
            <ChevronDown size={16} className={'shrink-0 text-z-text-3 transition-transform duration-base ' + (open === entry.id ? 'rotate-180' : '')} />
        </button>
        {open === entry.id && <div id={'player-library-' + entry.id} className="space-y-4 border-t border-z-sep px-5 py-5 sm:px-6">
            {(entry.id === currentAnalysisId ? [{ scene: 'Partida atual', note: currentNote }] : entry.notes.filter(item => !isEmptyHtml(playerNoteHtml(item.note)))).map((note, i) => <div key={i} className="note-content text-sm leading-7 text-z-text-2" dangerouslySetInnerHTML={{ __html: playerNoteHtml(note.note) }} />)}
            <a href={'/analysis-complete/saved/' + entry.id} target="_blank" rel="noopener noreferrer" className="z-btn secondary sm">Abrir análise completa<ExternalLink size={14} /></a>
        </div>}
    </article>;
    const current = annotated.filter(entry => entry.id === currentAnalysisId);
    const previous = annotated.filter(entry => entry.id !== currentAnalysisId);
    return <div className="mx-auto w-full max-w-3xl space-y-6 px-5 py-6 sm:px-8 sm:py-8">
        {current.length > 0 && <section aria-label="Partida atual"><h3 className={SECTION}>Partida atual</h3><div className="space-y-2">{current.map(card)}</div></section>}
        {previous.length > 0 && <section aria-label="Anteriores"><h3 className={SECTION}>Anteriores</h3><div className="space-y-2">{previous.map(card)}</div></section>}
    </div>;
}
