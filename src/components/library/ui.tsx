import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { initials } from './helpers';
import { Check } from 'lucide-react';
import { getProxiedLogoUrl } from '../../utils/logoUrl';
import { dialogKeyDown, useDialogFocus } from '../../utils/dialogFocus';


/* ───────────── menu suspenso (vira folha de baixo no celular) ───────────── */

interface PopoverProps {
    trigger: (state: { open: boolean; toggle: () => void }) => ReactNode;
    children: (close: () => void) => ReactNode;
    align?: 'start' | 'end';
    label: string;
    className?: string;
    /** Abre para cima (usado nos botoes presos ao rodape da previa). */
    up?: boolean;
}

export function Popover({ trigger, children, align = 'start', label, className, up }: PopoverProps) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            setOpen(false);
            ref.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus();
        };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
    }, [open]);

    return (
        <div className={className ? `lib-popwrap ${className}` : 'lib-popwrap'} ref={ref}>
            {trigger({ open, toggle: () => setOpen(o => !o) })}
            {open && (
                <>
                    <div className="lib-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
                    <div className={`lib-pop${align === 'end' ? ' is-end' : ''}${up ? ' is-up' : ''}`} role="dialog" aria-label={label}>
                        {children(() => setOpen(false))}
                    </div>
                </>
            )}
        </div>
    );
}

/* ───────────── pequenas pecas visuais ───────────── */

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
    return (
        <span className="lib-check" onClick={e => e.stopPropagation()}>
            <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} aria-label={label} />
            <span className="box"><Check size={13} strokeWidth={3} /></span>
        </span>
    );
}

export function Crest({ logo, name, size = 40 }: { logo?: string | null; name?: string; size?: number }) {
    const [failed, setFailed] = useState(false);
    const src = getProxiedLogoUrl(logo);
    if (!src || failed) {
        return <span className="lib-crest-fallback" style={{ width: size, height: size, fontSize: Math.max(10, size * 0.3) }} aria-hidden="true">{initials(name)}</span>;
    }
    return <img className="lib-crest" src={src} alt="" width={size} height={size} style={{ width: size, height: size }} loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

/** Linhas de um campo, so como decoracao da capa. */
export function PitchLines() {
    return (
        <svg className="lines" viewBox="0 0 105 68" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <g fill="none" stroke="var(--z-border-strong)" strokeWidth=".6">
                <rect x="3" y="3" width="99" height="62" />
                <line x1="52.5" y1="3" x2="52.5" y2="65" />
                <circle cx="52.5" cy="34" r="9" />
                <rect x="3" y="14" width="15" height="40" /><rect x="87" y="14" width="15" height="40" />
                <rect x="3" y="25" width="5" height="18" /><rect x="97" y="25" width="5" height="18" />
            </g>
        </svg>
    );
}

/* ───────────── janelas ───────────── */

export function Modal({ title, description, onClose, children, labelledBy = 'lib-modal-title' }: {
    title: string; description?: string; onClose: () => void; children: ReactNode; labelledBy?: string;
}) {
    const ref = useRef<HTMLDivElement>(null);
    useDialogFocus(ref);
    return (
        <div className="lib-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div ref={ref} className="lib-modal" role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} onKeyDown={e => dialogKeyDown(e, ref, onClose)}>
                <h2 id={labelledBy}>{title}</h2>
                {description && <p>{description}</p>}
                {children}
            </div>
        </div>
    );
}

export function ConfirmDialog({ title, description, confirmLabel, busy, onConfirm, onClose }: {
    title: string; description: string; confirmLabel: string; busy?: boolean; onConfirm: () => void; onClose: () => void;
}) {
    return (
        <Modal title={title} description={description} onClose={busy ? () => undefined : onClose}>
            <div className="lib-modal-actions">
                <button type="button" className="lib-btn" onClick={onClose} disabled={busy} data-initial-focus>Cancelar</button>
                <button type="button" className="lib-btn is-danger" onClick={onConfirm} disabled={busy}>{busy ? 'Excluindo…' : confirmLabel}</button>
            </div>
        </Modal>
    );
}
/* ───────────── foto do jogador (iniciais enquanto carrega ou sem foto) ───────────── */

/** Jogadores criados à mão têm id gerado localmente: só ids da API-Football têm foto. */
function playerPhotoUrl(playerId: number): string | undefined {
    if (!Number.isInteger(playerId) || playerId <= 0 || playerId >= 1e8) return undefined;
    return getProxiedLogoUrl(`https://media.api-sports.io/football/players/${playerId}.png`);
}

export function PlayerAvatar({ playerId, name, large }: { playerId: number; name: string; large?: boolean }) {
    const src = playerPhotoUrl(playerId);
    const [failed, setFailed] = useState(false);
    return (
        <span className={`lib-avatar${large ? ' lg' : ''}`} aria-hidden="true">
            {initials(name)}
            {src && !failed && <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />}
        </span>
    );
}

/* ───────────── grade masonry (ordem da esquerda para a direita) ───────────── */

/**
 * Grade em linhas de 1px: cada cartão ocupa tantas linhas quanto a sua altura
 * mais o espaçamento. O posicionamento automático da grade continua indo da
 * esquerda para a direita e só depois desce, ao contrário das colunas CSS.
 */
export function MasonryGrid({ children, ...rest }: React.HTMLAttributes<HTMLUListElement>) {
    const ref = useRef<HTMLUListElement>(null);
    useLayoutEffect(() => {
        const grid = ref.current;
        if (!grid) return;
        const fit = (el: HTMLElement) => {
            const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
            el.style.gridRowEnd = `span ${Math.max(1, Math.ceil(el.getBoundingClientRect().height + gap))}`;
        };
        const observer = new ResizeObserver(entries => entries.forEach(e => fit(e.target as HTMLElement)));
        const watch = () => {
            observer.disconnect();
            for (const el of Array.from(grid.children) as HTMLElement[]) { fit(el); observer.observe(el); }
        };
        watch();
        const mutations = new MutationObserver(watch);
        mutations.observe(grid, { childList: true });
        return () => { observer.disconnect(); mutations.disconnect(); };
    }, []);
    return <ul ref={ref} {...rest}>{children}</ul>;
}
