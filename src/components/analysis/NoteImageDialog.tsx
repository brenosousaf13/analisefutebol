import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { dialogKeyDown, useDialogFocus } from '../../utils/dialogFocus';

/** Janela do "/img": prévia, título obrigatório e envio. Abre por cima do modal da anotação (mesma camada, depois no DOM). */
export default function NoteImageDialog({ file, onClose, onInsert }: { file: File; onClose: () => void; onInsert: (title: string) => Promise<void> }) {
    const [title, setTitle] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const previewRef = useRef<HTMLImageElement>(null);
    const ref = useRef<HTMLFormElement>(null);
    const id = useId();
    useDialogFocus(ref);
    useEffect(() => {
        const url = URL.createObjectURL(file);
        if (previewRef.current) previewRef.current.src = url;
        return () => URL.revokeObjectURL(url);
    }, [file]);
    return createPortal(<div className="z-modal-layer" onKeyDown={e => { e.stopPropagation(); dialogKeyDown(e, ref, () => { if (!busy) onClose(); }); }}>
        <div className="z-scrim" aria-hidden onClick={() => { if (!busy) onClose(); }} />
        <form ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className="z-modal sm outline-none" onSubmit={async e => {
            e.preventDefault();
            if (!title.trim()) { setError('Informe um título para a imagem.'); return; }
            setBusy(true); setError('');
            try { await onInsert(title.trim()); }
            catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível enviar a imagem.'); setBusy(false); }
        }}>
            <div className="mh">
                <h3 id={id}>Inserir imagem</h3>
                <button type="button" aria-label="Cancelar imagem" disabled={busy} onClick={onClose} className="z-ibtn sm"><X size={18} /></button>
            </div>
            <div className="mb">
                <img ref={previewRef} alt="Prévia da imagem" className="mb-4 max-h-48 w-full rounded-md bg-z-fill object-contain" />
                <label htmlFor={`${id}-title`} className="z-field">Título da imagem <span className="text-z-lime-text">*</span></label>
                <input data-initial-focus id={`${id}-title`} required maxLength={160} value={title} onChange={e => setTitle(e.target.value)} disabled={busy} placeholder="Ex.: Organização defensiva no primeiro tempo" className="z-input mt-1.5" aria-invalid={error ? true : undefined} />
                <p className="z-caption mt-2">O título será exibido abaixo da imagem.</p>
                {error && <p role="alert" className="z-error mt-2">{error}</p>}
            </div>
            <div className="mf">
                <button type="button" disabled={busy} onClick={onClose} className="z-btn secondary">Cancelar</button>
                <button type="submit" disabled={busy} className="z-btn primary">{busy && <span className="spin" aria-hidden />}{busy ? 'Enviando…' : 'Inserir imagem'}</button>
            </div>
        </form>
    </div>, document.body);
}
