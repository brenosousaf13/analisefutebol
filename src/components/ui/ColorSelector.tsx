// Adapted from beUI color-selector: https://github.com/starc007/ui-components
// Copyright (c) 2026 Saurabh Chauhan. MIT; see THIRD_PARTY_NOTICES.md.
import { useId } from 'react';
import { arc, LayoutGroup, motion, useReducedMotion } from 'motion/react';

export const TEAM_COLORS = [
    '#F4F3EF', '#0A0A0F', '#FF2A2A', '#C2113F', '#6E0C2A', '#FF6A00', '#FFD400', '#FF2E93',
    '#7A2BF0', '#0A1A6B', '#0B4DFF', '#2EC4FF', '#9FB0D0', '#00593A', '#00A859', '#39E75F',
] as const;

export default function ColorSelector({ label, value, onChange, disabled = false }: {
    label: string; value: string; onChange: (value: string) => void; disabled?: boolean;
}) {
    const id = useId();
    const reduce = useReducedMotion();
    return <fieldset disabled={disabled} className="min-w-0 border-0 p-0">
        <legend className="mb-4 text-sm font-medium text-content-secondary">{label}</legend>
        <LayoutGroup id={id}>
            <div className="flex flex-wrap items-center gap-2 p-1 sm:gap-3">
                {TEAM_COLORS.map(color => <motion.label key={color} title={color} whileTap={reduce || disabled ? undefined : { scale: 0.94 }} className="relative inline-flex shrink-0 cursor-pointer rounded-full">
                    <input type="radio" name={id} value={color} aria-label={`Cor ${color}`} checked={value.toUpperCase() === color} onChange={() => onChange(color)} className="peer sr-only" />
                    <span className="relative flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-brand-primary">
                        {value.toUpperCase() === color && <motion.span layoutId={reduce ? undefined : 'color-selection'} initial={false} transition={{ type: 'spring', stiffness: 400, damping: 30, layout: { type: 'spring', stiffness: 400, damping: 30, path: arc({ strength: -0.2 }) } }} className="pointer-events-none absolute -inset-1 rounded-full border-2" style={{ borderColor: `color-mix(in srgb, ${color} 65%, transparent)` }} />}
                        <span className="h-5 w-5 rounded-full border border-white/10" style={{ backgroundColor: color }} />
                    </span>
                </motion.label>)}
            </div>
        </LayoutGroup>
    </fieldset>;
}
