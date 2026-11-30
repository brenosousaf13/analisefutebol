import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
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
    bubble: { left: number; width: number; top?: number; bottom?: number; arrow: number; above: boolean };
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
    const width = Math.min(320, vw - EDGE * 2);
    const left = Math.min(Math.max(r.left - PAD, EDGE), vw - width - EDGE);
    const above = r.top + r.height / 2 > vh / 2;
    return {
        spot: { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 },
        bubble: {
            left, width, above,
            top: above ? undefined : r.bottom + PAD + GAP,
            bottom: above ? vh - r.top + PAD + GAP : undefined,
            arrow: Math.min(Math.max(r.left + r.width / 2 - left, 22), width - 22),
        },
    };
}

/**
 * Tutorial do primeiro acesso: a tela escurece, o elemento explicado fica iluminado e um balão
 * mostra "1 de 2" com "Pular" e "Próximo" (formato do monday.com). Esc e ✕ também fecham.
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
            className="z14-tour"
            role="dialog"
            aria-modal="true"
            aria-label="Tutorial"
            tabIndex={-1}
            onKeyDown={e => dialogKeyDown(e, rootRef, onFinish)}
        >
            {layout ? (
                <>
                    <div className="z14-tour-spot" style={layout.spot} aria-hidden="true" />
                    <div
                        className={`z14-tour-bubble${layout.bubble.above ? ' is-above' : ''}`}
                        style={{ left: layout.bubble.left, width: layout.bubble.width, top: layout.bubble.top, bottom: layout.bubble.bottom, '--arrow': `${layout.bubble.arrow}px` } as React.CSSProperties}
                    >
                        <button type="button" className="z14-tour-x" onClick={onFinish} aria-label="Fechar tutorial"><X size={14} /></button>
                        <b className="z14-tour-title">{step.title}</b>
                        <p className="z14-tour-text">{step.text}</p>
                        <div className="z14-tour-foot">
                            <span className="z14-tour-step" aria-live="polite">{index + 1} de {steps.length}</span>
                            {!last && <button type="button" className="z14-tour-skip" onClick={onFinish}>Pular</button>}
                            <button ref={nextRef} type="button" className="z14-tour-next" onClick={next}>{last ? 'Entendi' : 'Próximo'}</button>
                        </div>
                    </div>
                </>
            ) : (
                <div className="z14-tour-dim" aria-hidden="true" />
            )}
        </div>
    );
};

export default HomeTour;
