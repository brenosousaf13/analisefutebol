import { lazy, Suspense, useId } from 'react';
import { UserRound } from 'lucide-react';
import { playerNoteHtml } from '../utils/playerNotes';
import { isEmptyHtml } from '../utils/sanitizeHtml';
import { EntityCloseButton, EntityModalFrame, TeamChip } from './analysis/EntityModal';
import { teamHeadGradient } from './analysis/entityModalStyle';

const RichTextEditor = lazy(() => import('./analysis/RichTextEditor'));

interface Props {
    coachName: string;
    teamName: string;
    teamLogo?: string;
    teamBgColor?: string;
    /** Anotação guardada. Texto simples de análises antigas é convertido ao abrir. */
    note: string;
    readOnly?: boolean;
    /** Chamado a cada alteração, como nos modais do time e do jogador. O "Salvar análise" é quem grava. */
    onChange: (note: string) => void;
    onClose: () => void;
    onError?: (message: string) => void;
}

/** Modal do técnico: o mesmo desenho do modal do jogador, sem número, sem ações e sem Biblioteca. */
export default function CoachNotesModal({ coachName, teamName, teamLogo, teamBgColor, note, readOnly = false, onChange, onClose, onError }: Props) {
    const titleId = useId();
    const name = coachName || 'Não informado';
    return <EntityModalFrame size="compact" labelId={titleId} onClose={onClose}>
        <header className="relative shrink-0" style={{ background: teamHeadGradient(teamBgColor) }}>
            <div className="flex justify-end px-3 pt-3 sm:absolute sm:right-5 sm:top-5 sm:z-10 sm:p-0"><EntityCloseButton label="Fechar anotações do técnico" /></div>
            <div className="flex items-end gap-3 px-5 pt-1 sm:gap-5 sm:px-8 sm:pt-6">
                <div className="flex h-[60px] w-14 shrink-0 items-end justify-center overflow-hidden rounded-t-lg bg-z-fill sm:h-[92px] sm:w-[86px]"><UserRound aria-hidden size={54} className="mb-1 text-z-text-3" strokeWidth={1.25} /></div>
                <div className="min-w-0 flex-1 pb-3 sm:pb-4 sm:pr-16">
                    <h2 id={titleId} title={name} className="truncate text-title-s font-extrabold text-z-text sm:text-title">{name}</h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <TeamChip name={teamName} logo={teamLogo} />
                        <span className="z-badge neutral">Técnico</span>
                    </div>
                </div>
            </div>
        </header>
        <div className="z14-entity-body mt-3.5">
            <Suspense fallback={<div role="status" className="z-caption flex flex-1 items-center justify-center">Carregando notas…</div>}>
                <RichTextEditor teamName={name} value={playerNoteHtml(note)} placeholder="Escreva as notas do técnico. Digite / para inserir uma imagem." onChange={html => onChange(isEmptyHtml(html) ? '' : html)} readOnly={readOnly} onError={onError} />
            </Suspense>
        </div>
    </EntityModalFrame>;
}
