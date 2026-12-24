import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { dialogKeyDown, useDialogFocus } from '../../utils/dialogFocus';
import TeamLogoImage from '../TeamLogoImage';
import { EntityModalContext, useEntityModal } from './entityModalContext';

type Phase = 'pre' | 'open' | 'closing';

/**
 * Casca dos modais de time, jogador e técnico: portal, fundo, painel centralizado (folha de baixo
 * no celular), animação de entrada e saída, foco preso, Esc e clique no fundo. O clique só fecha
 * se começou e terminou no fundo; selecionar texto nas notas e soltar o mouse fora não fecha.
 * Visual do design system (z-modal-layer, z-scrim, z-modal lg/md); as fases de entrada e saída e a folha
 * do celular ficam em design-system/editor.css (.z14-entity-*). O conteúdo usa useEntityModal /
 * useEntityEscape / useEntityCloseHandler (entityModalContext.ts).
 */
export function EntityModalFrame({ size, stacked = false, labelId, onClose, children }: {
    size: 'team' | 'compact';
    /** Obsoleto: a camada é sempre --z-modal; a janela aberta depois fica por cima. */
    zIndex?: number;
    /** Abre por cima de outro modal: o fundo escurece menos, para somar um degrau só. */
    stacked?: boolean;
    labelId: string;
    onClose: () => void;
    children: ReactNode;
}) {
    const panelRef = useRef<HTMLElement>(null);
    const layerRef = useRef<HTMLDivElement>(null);
    const [phase, setPhase] = useState<Phase>('pre');
    const closing = useRef(false);
    const timer = useRef<number | undefined>(undefined);
    const closeRef = useRef(onClose);
    const closeOverride = useRef<(() => void) | null>(null);
    const escapeRef = useRef<(() => boolean) | null>(null);
    const drag = useRef<{ y: number; at: number } | null>(null);
    // Quem abre com um clique e clica de novo por hábito (duplo clique) não fecha a janela sem querer.
    const openedAt = useRef(0);
    useEffect(() => { openedAt.current = performance.now(); }, []);
    useDialogFocus(panelRef);
    useEffect(() => { closeRef.current = onClose; });
    useEffect(() => {
        let second = 0;
        const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setPhase(current => current === 'pre' ? 'open' : current)); });
        return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); window.clearTimeout(timer.current); };
    }, []);

    // Celular: na tela da partida a folha sobe até a borda de cima do campo (o elemento marcado com
    // data-sheet-anchor) e, com o teclado aberto, ocupa a área visível inteira (até o topo da tela).
    useLayoutEffect(() => {
        const layer = layerRef.current;
        if (!layer) return;
        const narrow = window.matchMedia('(max-width: 639px)');
        const viewport = window.visualViewport;
        // Altura da tela sem teclado. No Android antigo o teclado encolhe a própria janela, então a
        // comparação é com a maior altura já vista nesta largura (girar o aparelho zera a referência).
        let base = { width: window.innerWidth, height: window.innerHeight };
        const update = () => {
            if (window.innerWidth !== base.width) base = { width: window.innerWidth, height: window.innerHeight };
            base.height = Math.max(base.height, window.innerHeight);
            const anchor = narrow.matches ? document.querySelector('[data-sheet-anchor]') : null;
            const top = anchor ? Math.max(0, anchor.getBoundingClientRect().top) : 0;
            layer.classList.toggle('has-anchor', !!anchor && top > 0);
            if (anchor) layer.style.setProperty('--z-sheet-top', top + 'px');
            const visible = viewport?.height ?? window.innerHeight;
            const keyboard = narrow.matches && base.height - visible > 120;
            layer.classList.toggle('has-keyboard', keyboard);
            layer.style.top = keyboard ? (viewport?.offsetTop ?? 0) + 'px' : '';
            layer.style.height = keyboard ? visible + 'px' : '';
            layer.style.bottom = keyboard ? 'auto' : '';
        };
        update();
        viewport?.addEventListener('resize', update);
        viewport?.addEventListener('scroll', update);
        window.addEventListener('resize', update);
        return () => {
            viewport?.removeEventListener('resize', update);
            viewport?.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
        };
    }, []);

    const requestClose = useCallback((after?: () => void) => {
        if (closing.current) return;
        closing.current = true;
        setPhase('closing');
        const wait = Number.parseFloat(layerRef.current ? getComputedStyle(layerRef.current).getPropertyValue('--z-exit') : '') || 120;
        timer.current = window.setTimeout(() => (after ?? closeOverride.current ?? closeRef.current)(), wait);
    }, []);
    const registerEscape = useCallback((handler: (() => boolean) | null) => { escapeRef.current = handler; }, []);
    const registerClose = useCallback((handler: (() => void) | null) => { closeOverride.current = handler; }, []);
    const context = useMemo(() => ({ requestClose, registerEscape, registerClose }), [requestClose, registerEscape, registerClose]);

    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if (event.key === 'Escape' && escapeRef.current?.()) { event.preventDefault(); return; }
        dialogKeyDown(event, panelRef, () => requestClose());
    };

    // Alça da folha de baixo (celular): arrastar para baixo fecha; um empurrão rápido basta.
    const dragStart = (event: ReactPointerEvent<HTMLDivElement>) => {
        drag.current = { y: event.clientY, at: Date.now() };
        event.currentTarget.setPointerCapture(event.pointerId);
        if (panelRef.current) panelRef.current.style.transition = 'none';
    };
    const dragMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!drag.current || !panelRef.current) return;
        panelRef.current.style.transform = 'translateY(' + Math.max(0, event.clientY - drag.current.y) + 'px)';
    };
    const dragEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
        const start = drag.current;
        const panel = panelRef.current;
        drag.current = null;
        if (!start || !panel) return;
        const distance = event.clientY - start.y;
        const speed = distance / Math.max(1, Date.now() - start.at);
        panel.style.transition = '';
        if (distance > 110 || speed > 0.5) {
            panel.style.transform = 'translateY(' + distance + 'px)';
            requestAnimationFrame(() => { panel.style.transform = ''; requestClose(); });
        } else panel.style.transform = '';
    };

    return createPortal(<div ref={layerRef} className={'z-modal-layer z14-entity-layer' + (size === 'compact' ? ' is-compact' : '') + (stacked ? ' is-stacked' : '')} data-state={phase} onKeyDown={onKeyDown}>
        <div className="z-scrim z14-entity-scrim" onClick={() => { if (performance.now() - openedAt.current > 400) requestClose(); }} />
        <section ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={labelId} className={'z-modal z14-entity-panel ' + (size === 'team' ? 'lg' : 'md')}>
            <div className="z-sheet-handle z14-entity-handle" onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd} />
            <EntityModalContext.Provider value={context}>{children}</EntityModalContext.Provider>
        </section>
    </div>, document.body);
}

/** Botão de fechar do topo. */
export function EntityCloseButton({ label }: { label: string }) {
    const { requestClose } = useEntityModal();
    return <button type="button" aria-label={label} onClick={() => requestClose()} className="z-ibtn sm glass shrink-0"><X size={18} /></button>;
}

/** Etiqueta com escudo e nome do time. Sem escudo mostra só o nome. */
export function TeamChip({ name, logo }: { name: string; logo?: string }) {
    return <span className="z-badge neutral max-w-full self-start !pl-1">
        {logo && <TeamLogoImage logoUrl={logo} teamName={name} className="h-4 w-4 shrink-0" bareFallback />}
        <span className={'truncate' + (logo ? '' : ' pl-1')}>{name}</span>
    </span>;
}
