import { useEffect, useRef, useState } from 'react';
import { Download, Link2, Loader2, Save, Share2 } from 'lucide-react';

const MENU_ITEM = 'flex w-full items-center gap-2.5 rounded-control px-3 py-2.5 text-left text-sm font-medium text-content-primary transition-colors active:bg-surface-hover disabled:opacity-50';

/**
 * Ações do topo da tela da partida no celular: Compartilhar (com "Baixar imagem" dentro) e Salvar.
 * O salvamento continua manual (decisão do Lucas); a bolinha laranja avisa que há alteração.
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
            <button type="button" aria-label="Compartilhar" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(v => !v)} className="grid h-9 min-h-0 w-9 min-w-0 place-items-center rounded-control text-content-secondary transition-colors active:bg-surface-hover">
                <Share2 size={18} />
            </button>
            {open && <div role="menu" aria-label="Compartilhar" className="z14-entity-fade absolute right-0 top-[calc(100%+6px)] z-[120] w-56 rounded-card border border-line-strong bg-surface-raised p-1 shadow-pop">
                <button type="button" role="menuitem" onClick={() => { setOpen(false); onShare(); }} className={MENU_ITEM}><Link2 size={16} className="text-content-muted" />Compartilhar link</button>
                <button type="button" role="menuitem" disabled={isDownloading} onClick={() => { setOpen(false); onDownload(); }} className={MENU_ITEM}>
                    {isDownloading ? <Loader2 size={16} className="animate-spin text-content-muted" /> : <Download size={16} className="text-content-muted" />}Baixar imagem
                </button>
            </div>}
        </div>
        <button type="button" onClick={onSave} disabled={isSaving} title={hasUnsavedChanges ? 'Há alterações não salvas' : 'Salvar análise'} className="relative inline-flex h-9 min-h-0 items-center gap-1.5 rounded-control bg-brand-primary px-3 text-sm font-semibold text-nav-dark transition-opacity active:scale-[.98] disabled:opacity-60">
            {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {isSaving ? 'Salvando' : 'Salvar'}
            {hasUnsavedChanges && !isSaving && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface-sunken bg-orange-500" />}
        </button>
    </div>;
}
