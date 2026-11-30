import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X } from 'lucide-react';
import { dialogKeyDown, useDialogFocus } from '../../utils/dialogFocus';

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
    return createPortal(<div className="fixed inset-0 z-[160] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onKeyDown={e => { e.stopPropagation(); dialogKeyDown(e, ref, () => { if (!busy) onClose(); }); }}>
        <form ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className="w-full max-w-md rounded-2xl border border-white/10 bg-surface-raised p-5 shadow-2xl outline-none" onSubmit={async e => {
            e.preventDefault();
            if (!title.trim()) { setError('Informe um título para a imagem.'); return; }
            setBusy(true); setError('');
            try { await onInsert(title.trim()); }
            catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível enviar a imagem.'); setBusy(false); }
        }}>
            <div className="mb-4 flex items-center justify-between"><h3 id={id} className="font-semibold">Inserir imagem</h3><button type="button" aria-label="Cancelar imagem" disabled={busy} onClick={onClose} className="rounded p-1 text-content-secondary"><X size={20} /></button></div>
            <img ref={previewRef} alt="Prévia da imagem" className="mb-4 max-h-48 w-full rounded-lg bg-black/20 object-contain" />
            <label htmlFor={`${id}-title`} className="mb-2 block text-sm text-content-secondary">Título da imagem <span className="text-brand-primary">*</span></label>
            <input data-initial-focus id={`${id}-title`} required maxLength={160} value={title} onChange={e => setTitle(e.target.value)} disabled={busy} placeholder="Ex.: Organização defensiva no primeiro tempo" className="w-full rounded-lg border border-white/15 bg-surface-sunken px-3 py-2.5 text-sm outline-none focus:border-brand-primary" />
            <p className="mt-2 text-xs text-content-muted">O título será exibido abaixo da imagem.</p>
            {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
            <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-content-secondary">Cancelar</button><button type="submit" disabled={busy} className="flex items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-surface-base disabled:opacity-50">{busy && <Loader2 size={16} className="animate-spin" />}{busy ? 'Enviando…' : 'Inserir imagem'}</button></div>
        </form>
    </div>, document.body);
}
