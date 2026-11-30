import { lazy, Suspense, useId, useState } from 'react';
import type { Player } from '../../types/Player';
import { MARKER_FALLBACK } from './entityModalStyle';
import TeamLogoImage from '../TeamLogoImage';
import PillTabs from '../ui/PillTabs';
import ColorSelector from '../ui/ColorSelector';
import PlayerNoteDialog from './PlayerNoteDialog';
import TeamLibrary from './TeamLibrary';
import { EntityCloseButton, EntityModalFrame } from './EntityModal';

// The document engine is only loaded when the team modal is opened.
const RichTextEditor = lazy(() => import('./RichTextEditor'));

interface Props {
    teamName: string;
    teamColor: string;
    teamBgColor: string;
    teamLogo?: string;
    players: Player[];
    currentAnalysisId?: string;
    value: string;
    onChange: (html: string) => void;
    onColorsChange?: (colors: { background: string; foreground: string }) => void;
    onClose: () => void;
    readOnly?: boolean;
    onError?: (message: string) => void;
}

/** Peça em campo: quadrado de cantos arredondados (30%), fundo na cor principal, número e borda na outra cor. */
function Marker({ number, size, background, foreground, label }: { number: number | string; size: number; background: string; foreground: string; label?: string }) {
    return <div role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className="grid shrink-0 place-items-center font-bold tabular-nums leading-none" style={{
        width: size, height: size, borderRadius: Math.round(size * 0.3), backgroundColor: background, color: foreground,
        border: Math.max(2, Math.round(size * 0.045)) + 'px solid ' + foreground, fontSize: Math.round(size * 0.36),
    }}>{number}</div>;
}

export default function TeamNotesModal({ teamName, teamColor, teamBgColor, teamLogo, players, currentAnalysisId, value, onChange, onColorsChange, onClose, readOnly = false, onError }: Props) {
    const titleId = useId();
    const tabsId = useId();
    const [tab, setTab] = useState('notes');
    const [libraryVisited, setLibraryVisited] = useState(false);
    const [playerNote, setPlayerNote] = useState<Player | null>(null);
    const background = teamBgColor || MARKER_FALLBACK.background;
    const foreground = teamColor || MARKER_FALLBACK.foreground;
    const panel = (name: string) => ({ role: 'tabpanel' as const, id: tabsId + '-panel-' + name, 'aria-labelledby': tabsId + '-tab-' + name });

    return <EntityModalFrame size="team" zIndex={110} labelId={titleId} onClose={onClose}>
        <header className="relative flex shrink-0 items-center gap-4 px-5 py-5 sm:gap-5 sm:px-8 sm:py-6">
            <TeamLogoImage logoUrl={teamLogo} teamName={teamName} className="h-12 w-12 sm:h-[60px] sm:w-[60px]" bareFallback />
            <h2 id={titleId} title={teamName} className="min-w-0 flex-1 truncate text-xl font-extrabold leading-tight tracking-tight text-content-primary sm:text-[28px]">{teamName}</h2>
            <EntityCloseButton label="Fechar anotações do time" />
        </header>
        <div className="z14-entity-body">
        <div className="shrink-0 px-5 pb-3.5 pt-3.5 sm:px-8"><PillTabs stretch id={tabsId} value={tab} onChange={next => { setTab(next); if (next === 'library') setLibraryVisited(true); }} tabs={[
            { value: 'notes', label: 'Notas' }, { value: 'library', label: 'Biblioteca', disabled: readOnly }, { value: 'edit', label: 'Editar', disabled: readOnly || !onColorsChange },
        ]} /></div>
        <div {...panel('notes')} className={tab === 'notes' ? 'z14-entity-fade flex min-h-0 flex-1 flex-col' : 'hidden'}>
            <Suspense fallback={<div role="status" className="flex flex-1 items-center justify-center text-sm text-content-secondary">Carregando notas…</div>}>
                <RichTextEditor teamName={teamName} value={value} onChange={onChange} players={players} placeholder="Escreva as notas do time. Digite / para inserir uma imagem ou um jogador." onPlayerNote={id => setPlayerNote(players.find(p => p.id === id) ?? { id, name: 'Jogador indisponível', number: 0, position: { x: 0, y: 0 }, note: 'Este jogador não está mais no elenco desta análise.' })} readOnly={readOnly} onError={onError} />
            </Suspense>
        </div>
        <div {...panel('library')} className={tab === 'library' ? 'z14-entity-fade min-h-0 flex-1 overflow-y-auto' : 'hidden'}>
            {libraryVisited && !readOnly && <TeamLibrary teamName={teamName} teamLogo={teamLogo} currentAnalysisId={currentAnalysisId} currentNote={value} currentPlayers={players} onPlayerNote={setPlayerNote} />}
        </div>
        <div {...panel('edit')} className={tab === 'edit' ? 'z14-entity-fade min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8' : 'hidden'}>
            <div className="mx-auto grid w-full max-w-4xl gap-8 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:gap-10">
                <div className="min-w-0 space-y-8">
                    <ColorSelector label="Cor principal" value={teamBgColor} disabled={readOnly} onChange={next => onColorsChange?.({ background: next, foreground: teamColor })} />
                    <ColorSelector label="Borda + número" value={teamColor} disabled={readOnly} onChange={next => onColorsChange?.({ background: teamBgColor, foreground: next })} />
                </div>
                <aside className="flex flex-col items-center gap-5 self-start rounded-card border border-line bg-surface-overlay p-5">
                    <span className="rounded-full border border-line bg-surface-base/60 px-2.5 py-1 text-xs font-medium text-content-secondary">Prévia</span>
                    <Marker number={14} size={96} background={background} foreground={foreground} label="Amostra do marcador da equipe, número 14" />
                </aside>
            </div>
        </div>
        </div>
        {playerNote && <PlayerNoteDialog stacked player={playerNote} team={{ name: teamName, logo: teamLogo }} teamBgColor={teamBgColor} onClose={() => setPlayerNote(null)} />}
    </EntityModalFrame>;
}
