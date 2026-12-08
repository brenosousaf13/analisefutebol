import { useLayoutEffect, useRef, useState } from 'react';

export interface PillTab { value: string; label: string; disabled?: boolean }

/**
 * Abas do design system: o controle segmentado (z-seg) com o fundo da aba ativa deslizando
 * (z-seg-thumb, 320 ms). Teclado: setas, Home e End.
 */
export default function PillTabs({ tabs, value, onChange, id, label = 'Equipe', stretch = false }: {
    tabs: PillTab[]; value: string; onChange: (value: string) => void; id: string; label?: string;
    /** Ocupa a largura toda e cada aba divide o espaço (janelas de time e jogador). */
    stretch?: boolean;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null);

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        const measure = () => {
            const tab = el.querySelector<HTMLElement>('[aria-selected="true"]');
            setThumb(prev => {
                if (!tab) return null;
                const next = { left: tab.offsetLeft, width: tab.offsetWidth };
                return prev && prev.left === next.left && prev.width === next.width ? prev : next;
            });
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [value, tabs]);

    return <div ref={ref} role="tablist" aria-label={label} className={'z-seg has-thumb' + (stretch ? ' stretch w-full' : '')}
        onKeyDown={e => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
            e.preventDefault();
            const enabled = tabs.filter(t => !t.disabled);
            const current = enabled.findIndex(t => t.value === value);
            const next = e.key === 'Home' ? 0 : e.key === 'End' ? enabled.length - 1 : (current + (e.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length;
            onChange(enabled[next].value);
            document.getElementById(id + '-tab-' + enabled[next].value)?.focus();
        }}>
        {thumb && <i aria-hidden className="z-seg-thumb" style={{ width: thumb.width, transform: `translateX(${thumb.left}px)` }} />}
        {tabs.map(tab => <button key={tab.value} type="button" role="tab" id={id + '-tab-' + tab.value} aria-controls={id + '-panel-' + tab.value} aria-selected={value === tab.value} tabIndex={value === tab.value ? 0 : -1} disabled={tab.disabled}
            onClick={() => onChange(tab.value)}
            className="!min-h-0 min-w-0 disabled:cursor-not-allowed disabled:opacity-45"
        >{tab.label}</button>)}
    </div>;
}
