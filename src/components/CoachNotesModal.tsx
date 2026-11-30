import { lazy, Suspense, useId } from 'react';
import { UserRound } from 'lucide-react';
import { playerNoteHtml } from '../utils/playerNotes';
import { isEmptyHtml } from '../utils/sanitizeHtml';
import { EntityCloseButton, EntityModalFrame, TeamChip } from './analysis/EntityModal';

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
export default function CoachNotesModal({ coachName, teamName, teamLogo, note, readOnly = false, onChange, onClose, onError }: Props) {
    const titleId = useId();
    const name = coachName || 'Não informado';
    return <EntityModalFrame size="compact" zIndex={110} labelId={titleId} onClose={onClose}>
        <header className="relative shrink-0">
            <div className="flex justify-end px-3 pt-3 sm:absolute sm:right-6 sm:top-4 sm:z-10 sm:p-0"><EntityCloseButton label="Fechar anotações do técnico" /></div>
            <div className="flex items-end gap-3 px-5 pt-1 sm:gap-5 sm:px-8 sm:pt-6">
                <div className="flex h-[60px] w-14 shrink-0 items-end justify-center overflow-hidden rounded-t-card bg-surface-base/40 sm:h-[92px] sm:w-[86px]"><UserRound aria-hidden size={54} className="mb-1 text-content-muted" strokeWidth={1.25} /></div>
                <div className="min-w-0 flex-1 pb-3 sm:pb-4 sm:pr-16">
                    <h2 id={titleId} title={name} className="truncate text-lg font-extrabold leading-tight tracking-tight text-content-primary sm:text-[26px]">{name}</h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <TeamChip name={teamName} logo={teamLogo} />
                        <span className="rounded-full border border-line bg-surface-base/60 px-2.5 py-0.5 text-xs font-semibold text-content-secondary">Técnico</span>
                    </div>
                </div>
            </div>
        </header>
        <div className="z14-entity-body mt-3.5">
            <Suspense fallback={<div role="status" className="flex flex-1 items-center justify-center text-sm text-content-secondary">Carregando notas…</div>}>
                <RichTextEditor teamName={name} value={playerNoteHtml(note)} placeholder="Escreva as notas do técnico. Digite / para inserir uma imagem." onChange={html => onChange(isEmptyHtml(html) ? '' : html)} readOnly={readOnly} onError={onError} />
            </Suspense>
        </div>
    </EntityModalFrame>;
}
