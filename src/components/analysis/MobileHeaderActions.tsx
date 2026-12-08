import { useEffect, useRef, useState } from 'react';
import { Download, Link2, Save, Share2 } from 'lucide-react';

/**
 * Ações do topo da tela da partida no celular: Compartilhar (com "Baixar imagem" dentro) e Salvar.
 * O salvamento continua manual (decisão do Lucas); a bolinha avisa que há alteração não salva.
 */
export default function MobileHeaderActions({ onShare, onDownload, isDownloading, onSave, isSaving, hasUnsavedChanges }: {
    onShare: () => void;
    onDownload: () => void;
    isDownloading?: boolean;
    onSave: () => void;
    isSaving?: boolean;
    hasUnsavedChanges?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const wrapRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const outside = (event: PointerEvent) => { if (!wrapRef.current?.contains(event.target as Node)) setOpen(false); };
        const key = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('pointerdown', outside, true);
        document.addEventListener('keydown', key);
        return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key); };
    }, [open]);

    return <div className="flex items-center gap-1.5">
        <div ref={wrapRef} className="relative">
            <button type="button" aria-label="Compartilhar" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(v => !v)} className="z-ibtn sm z-hit">
                <Share2 size={18} />
            </button>
            {open && <div role="menu" aria-label="Compartilhar" className="z-menu absolute right-0 top-[calc(100%+6px)]">
                <button type="button" role="menuitem" onClick={() => { setOpen(false); onShare(); }} className="it"><Link2 size={16} />Compartilhar link</button>
                <button type="button" role="menuitem" disabled={isDownloading} onClick={() => { setOpen(false); onDownload(); }} className="it">
                    {isDownloading ? <span className="z-spin sm" aria-hidden /> : <Download size={16} />}Baixar imagem
                </button>
            </div>}
        </div>
        <button type="button" onClick={onSave} disabled={isSaving} title={hasUnsavedChanges ? 'Há alterações não salvas' : 'Salvar análise'} className="z-btn primary sm z-hit relative">
            {isSaving ? <span className="spin" aria-hidden /> : <Save size={16} />}
            {isSaving ? 'Salvando…' : 'Salvar'}
            {hasUnsavedChanges && !isSaving && <span aria-hidden className="z14-unsaved-dot" />}
        </button>
    </div>;
}
