// Adapted from beUI tabs (pill): https://github.com/starc007/ui-components
// Copyright (c) 2026 Saurabh Chauhan. MIT; see THIRD_PARTY_NOTICES.md.
import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface PillTab { value: string; label: string; disabled?: boolean }

export default function PillTabs({ tabs, value, onChange, id, label = 'Equipe', stretch = false }: {
    tabs: PillTab[]; value: string; onChange: (value: string) => void; id: string; label?: string;
    /** No celular a barra ocupa a largura toda e cada aba divide o espaço. */
    stretch?: boolean;
}) {
    const layoutId = useId();
    const reduce = useReducedMotion();
    return <motion.div layoutRoot role="tablist" aria-label={label} className={(stretch ? 'flex w-full sm:inline-flex sm:w-auto' : 'inline-flex') + ' items-center gap-0.5 rounded-[10px] bg-surface-overlay p-[3px]'}
        onKeyDown={e => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
            e.preventDefault();
            const enabled = tabs.filter(t => !t.disabled);
            const current = enabled.findIndex(t => t.value === value);
            const next = e.key === 'Home' ? 0 : e.key === 'End' ? enabled.length - 1 : (current + (e.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length;
            onChange(enabled[next].value);
            document.getElementById(id + '-tab-' + enabled[next].value)?.focus();
        }}>
        {tabs.map(tab => <div key={tab.value} className={'relative ' + (stretch ? 'min-w-0 flex-1 sm:flex-none' : 'shrink-0')}>
            {tab.value === value && <motion.span layoutId={reduce ? undefined : layoutId} initial={false} transition={{ type: 'spring', stiffness: 245, damping: 36, mass: 1.2 }} className="absolute inset-0 rounded-control bg-surface-base shadow-[0_0_0_1px_rgb(var(--c-border-strong))]" />}
            <button type="button" role="tab" id={id + '-tab-' + tab.value} aria-controls={id + '-panel-' + tab.value} aria-selected={value === tab.value} tabIndex={value === tab.value ? 0 : -1} disabled={tab.disabled}
                onClick={() => onChange(tab.value)}
                className={'relative z-10 min-h-[34px] rounded-control px-3 py-1.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-primary disabled:cursor-not-allowed disabled:opacity-35 ' + (stretch ? 'w-full sm:w-auto ' : '') + (value === tab.value ? 'text-content-primary' : 'text-content-secondary hover:text-content-primary')}
            >{tab.label}</button>
        </div>)}
    </motion.div>;
}
