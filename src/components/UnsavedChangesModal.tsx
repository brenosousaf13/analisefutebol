import { useRef } from 'react';
import { Save } from 'lucide-react';
import { dialogKeyDown, useDialogFocus } from '../utils/dialogFocus';

interface Props {
    /** Salva e sai da análise. */
    onSave: () => void;
    /** Fecha o aviso e continua na análise. */
    onStay: () => void;
    /** Sai sem salvar. */
    onDiscard: () => void;
    isSaving?: boolean;
}

/** Aviso ao sair da análise com alterações não salvas: salvar, voltar para a análise ou descartar. */
export default function UnsavedChangesModal({ onSave, onStay, onDiscard, isSaving = false }: Props) {
    const ref = useRef<HTMLDivElement>(null);
    useDialogFocus(ref);
    const stay = () => { if (!isSaving) onStay(); };

    return (
        <div className="z-modal-layer" role="presentation">
            <div className="z-scrim" onClick={stay} aria-hidden="true" />
            <div
                ref={ref} tabIndex={-1} className="z-modal sm" role="alertdialog" aria-modal="true"
                aria-labelledby="unsaved-title" aria-describedby="unsaved-text"
                onKeyDown={e => dialogKeyDown(e, ref, stay)}
            >
                <div className="mh"><h2 id="unsaved-title">Salvar antes de sair?</h2></div>
                <div className="mb"><p id="unsaved-text" className="m-0">Esta análise tem alterações que ainda não foram salvas. Se você descartar, elas serão perdidas.</p></div>
                <div className="mf">
                    <button type="button" className="z-btn danger-soft mr-auto" onClick={onDiscard} disabled={isSaving}>Descartar</button>
                    <button type="button" className="z-btn ghost" onClick={stay} disabled={isSaving} aria-label="Voltar para a análise">Voltar</button>
                    <button type="button" className="z-btn primary" onClick={onSave} disabled={isSaving} data-initial-focus>
                        {isSaving ? <span className="spin" aria-hidden="true" /> : <Save size={16} />}
                        {isSaving ? 'Salvando…' : 'Salvar'}
                    </button>
                </div>
            </div>
        </div>
    );
}
