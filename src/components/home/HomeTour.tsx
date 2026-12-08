import React, { useEffect, useRef, useState } from 'react';
import { dialogKeyDown } from '../../utils/dialogFocus';

export interface TourStep {
    /** Valor do atributo data-tour do elemento iluminado. */
    target: string;
    title: string;
    text: string;
}

interface Props {
    steps: TourStep[];
    /** Chamado ao concluir, pular ou fechar. */
    onFinish: () => void;
}

interface Layout {
    spot: { top: number; left: number; width: number; height: number };
    bubble: { left: number; width: number; top?: number; bottom?: number };
}

const PAD = 6;
const GAP = 12;
const EDGE = 12;

function measure(target: string): Layout | null {
    const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return null; // escondido (campeonato recolhido)
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const width = Math.min(300, vw - EDGE * 2);
    const left = Math.min(Math.max(r.left - PAD, EDGE), vw - width - EDGE);
    const above = r.top + r.height / 2 > vh / 2;
    return {
        spot: { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 },
        bubble: {
            left, width,
            top: above ? undefined : r.bottom + PAD + GAP,
            bottom: above ? vh - r.top + PAD + GAP : undefined,
        },
    };
}

/**
 * Tutorial do primeiro acesso: a tela escurece, o elemento explicado fica iluminado e um balão
 * (z-tour do design system) mostra "1 de 2" com "Pular" e "Próximo". Esc fecha.
 */
const HomeTour: React.FC<Props> = ({ steps, onFinish }) => {
    const [index, setIndex] = useState(0);
    const [layout, setLayout] = useState<Layout | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const nextRef = useRef<HTMLButtonElement>(null);
    const step = steps[index];
    const last = index === steps.length - 1;

    useEffect(() => {
        const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
        el?.scrollIntoView({ block: 'center', inline: 'nearest' });
        const update = () => {
            const next = measure(step.target);
            if (next) { setLayout(next); return; }
            // O elemento não está na tela (por exemplo, nenhum jogo hoje): pula este passo.
            if (index < steps.length - 1) setIndex(i => i + 1); else onFinish();
        };
        // Mede no quadro seguinte, já com a rolagem aplicada.
        const frame = window.requestAnimationFrame(update);
        window.addEventListener('resize', update);
        window.addEventListener('scroll', update, true);
        return () => {
            window.cancelAnimationFrame(frame);
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', update, true);
        };
    }, [step.target, index, steps.length, onFinish]);

    const ready = layout !== null;
    useEffect(() => { nextRef.current?.focus(); }, [index, ready]);

    const next = () => (last ? onFinish() : setIndex(index + 1));

    return (
        <div
            ref={rootRef}
            className="home-tour"
            role="dialog"
            aria-modal="true"
            aria-label="Tutorial"
            tabIndex={-1}
            onKeyDown={e => dialogKeyDown(e, rootRef, onFinish)}
        >
            {layout ? (
                <>
                    <div className="home-tour-spot" style={layout.spot} aria-hidden="true" />
                    <div
                        className="z-tour z-pop home-tour-bubble"
                        style={{ left: layout.bubble.left, width: layout.bubble.width, top: layout.bubble.top, bottom: layout.bubble.bottom }}
                    >
                        <span className="z-caption home-tour-step" aria-live="polite">{index + 1} de {steps.length}</span>
                        <b>{step.title}</b>
                        <p>{step.text}</p>
                        <div className="ft">
                            {!last && <button type="button" className="z-btn ghost sm" onClick={onFinish}>Pular</button>}
                            <span className="z-caption" />
                            <button ref={nextRef} type="button" className="z-btn primary sm" onClick={next}>{last ? 'Entendi' : 'Próximo'}</button>
                        </div>
                    </div>
                </>
            ) : (
                <div className="home-tour-dim" aria-hidden="true" />
            )}
        </div>
    );
};

export default HomeTour;
