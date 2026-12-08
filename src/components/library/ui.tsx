import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { initials } from './helpers';
import { getProxiedLogoUrl } from '../../utils/logoUrl';
import { dialogKeyDown, useDialogFocus } from '../../utils/dialogFocus';


/* ───────────── menu suspenso (z-menu; vira folha de baixo no celular) ───────────── */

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
                    <div className="z-scrim lib-pop-scrim" onClick={() => setOpen(false)} aria-hidden="true" />
                    <div className={`z-menu lib-pop${align === 'end' ? ' is-end' : ''}${up ? ' is-up' : ''}`} role="dialog" aria-label={label} data-lib-pop>
                        <div className="z-sheet-handle lib-sheet-only" aria-hidden="true" />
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
        <input
            type="checkbox" className="z-check" checked={checked} aria-label={label}
            onClick={e => e.stopPropagation()} onChange={e => onChange(e.target.checked)}
        />
    );
}

/** Escudo na forma-mãe (30%). Sem imagem, as iniciais no mesmo formato. */
export function Crest({ logo, name, size = 40 }: { logo?: string | null; name?: string; size?: number }) {
    const [failed, setFailed] = useState(false);
    const src = getProxiedLogoUrl(logo);
    if (!src || failed) {
        return <span className="cr fallback" style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.32)) }} aria-hidden="true">{initials(name)}</span>;
    }
    return (
        <span className="cr img" style={{ width: size, height: size }} aria-hidden="true">
            <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(true)} />
        </span>
    );
}

/* ───────────── janelas (z-modal: centrada; folha de baixo abaixo de 640 px) ───────────── */

export function Modal({ title, description, onClose, children, footer, size = 'sm', labelledBy = 'lib-modal-title' }: {
    title: string; description?: string; onClose: () => void; children?: ReactNode; footer?: ReactNode; size?: 'sm' | 'md'; labelledBy?: string;
}) {
    const ref = useRef<HTMLDivElement>(null);
    useDialogFocus(ref);
    return (
        <div className="z-modal-layer" data-lib-modal>
            <div className="z-scrim" onMouseDown={onClose} aria-hidden="true" />
            <div ref={ref} className={`z-modal ${size}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} onKeyDown={e => dialogKeyDown(e, ref, onClose)}>
                <div className="z-sheet-handle lib-sheet-only" aria-hidden="true" />
                <div className="mh">
                    <h2 id={labelledBy}>{title}</h2>
                    <button type="button" className="z-ibtn sm close" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
                </div>
                {(description || children) && (
                    <div className="mb">
                        {description && <p className="lib-modal-desc">{description}</p>}
                        {children}
                    </div>
                )}
                {footer && <div className="mf">{footer}</div>}
            </div>
        </div>
    );
}

export function ConfirmDialog({ title, description, confirmLabel, busy, onConfirm, onClose }: {
    title: string; description: string; confirmLabel: string; busy?: boolean; onConfirm: () => void; onClose: () => void;
}) {
    return (
        <Modal
            title={title} description={description} onClose={busy ? () => undefined : onClose}
            footer={(
                <>
                    <button type="button" className="z-btn ghost" onClick={onClose} disabled={busy} data-initial-focus>Cancelar</button>
                    <button type="button" className="z-btn danger" onClick={onConfirm} disabled={busy}>
                        {busy && <span className="spin" aria-hidden="true" />}{busy ? 'Excluindo…' : confirmLabel}
                    </button>
                </>
            )}
        />
    );
}
/* ───────────── foto do jogador (iniciais enquanto carrega ou sem foto) ───────────── */

/** Jogadores criados à mão têm id gerado localmente: só ids da API-Football têm foto. */
function playerPhotoUrl(playerId: number): string | undefined {
    if (!Number.isInteger(playerId) || playerId <= 0 || playerId >= 1e8) return undefined;
    return getProxiedLogoUrl(`https://media.api-sports.io/football/players/${playerId}.png`);
}

/** Avatar do DS (forma-mãe). `size` em px; as iniciais acompanham. */
export function PlayerAvatar({ playerId, name, size = 36 }: { playerId: number; name: string; size?: number }) {
    const src = playerPhotoUrl(playerId);
    const [failed, setFailed] = useState(false);
    return (
        <span className="z-avatar lib-avatar" style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.32)) }} aria-hidden="true">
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
