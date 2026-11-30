import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { DRAWING_COLORS } from '../../types/FieldDrawing';

export function DrawingColorOptions({ value, onChange }: { value: string; onChange: (color: string) => void }) {
    return <>{DRAWING_COLORS.map(color => <button key={color.value} type="button" aria-label={color.name} title={color.name} aria-pressed={value === color.value}
        onClick={() => onChange(color.value)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/30 ring-offset-2 ring-offset-surface-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary"
        style={{ backgroundColor: color.value, boxShadow: value === color.value ? '0 0 0 2px rgb(var(--c-bg-raised)), 0 0 0 3px rgb(var(--c-accent-text))' : undefined }}
    >{value === color.value && <Check size={16} color={color.value === '#FFFFFF' || color.value === '#FACC15' ? '#111111' : '#FFFFFF'} />}</button>)}</>;
}

export default function DrawingColorMenu({ x, y, label, value, onChange, onClose }: {
    x: number; y: number; label: string; value: string; onChange: (color: string) => void; onClose: () => void;
}) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        ref.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus();
        const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
        const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
        window.addEventListener('resize', onClose);
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('keydown', escape);
            window.removeEventListener('resize', onClose);
        };
    }, [onClose]);
    return createPortal(<div ref={ref} role="toolbar" aria-label={`Cor de ${label}`} onContextMenu={e => e.preventDefault()} className="fixed z-[120] flex gap-2 rounded-xl border border-white/15 bg-surface-raised p-3 shadow-2xl"
        style={{ left: Math.max(8, Math.min(x - 112, window.innerWidth - 232)), top: Math.max(8, y - 70) }}>
        <DrawingColorOptions value={value} onChange={color => { onChange(color); onClose(); }} />
    </div>, document.body);
}
