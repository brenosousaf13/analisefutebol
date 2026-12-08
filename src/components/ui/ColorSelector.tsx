import { useId } from 'react';

export const TEAM_COLORS = [
    '#F4F3EF', '#0A0A0F', '#FF2A2A', '#C2113F', '#6E0C2A', '#FF6A00', '#FFD400', '#FF2E93',
    '#7A2BF0', '#0A1A6B', '#0B4DFF', '#2EC4FF', '#9FB0D0', '#00593A', '#00A859', '#39E75F',
] as const;

/**
 * Seletor de cor do time: as 16 cores em z-swatch (28 px, anel do design system na escolhida),
 * com o código da cor ao lado do rótulo. Rádios nativos por baixo, para teclado e leitores de tela.
 */
export default function ColorSelector({ label, value, onChange, disabled = false }: {
    label: string; value: string; onChange: (value: string) => void; disabled?: boolean;
}) {
    const id = useId();
    const current = value.toUpperCase();
    return <fieldset disabled={disabled} className="min-w-0 border-0 p-0">
        <legend className="sr-only">{label}</legend>
        <div aria-hidden className="mb-3 flex items-center justify-between gap-3">
            <span className="z-field">{label}</span>
            <span className="z-tnum text-xs font-bold text-z-text-3">{current}</span>
        </div>
        <div className="grid grid-cols-8 gap-x-2 gap-y-3 justify-items-center">
            {TEAM_COLORS.map(color => <label key={color} title={color} className="relative inline-flex cursor-pointer">
                <input type="radio" name={id} value={color} aria-label={`Cor ${color}`} checked={current === color} onChange={() => onChange(color)} className="peer sr-only" />
                <span aria-hidden className={'z-swatch lg peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--lime-ring)]' + (current === color ? ' on' : '')} style={{ backgroundColor: color }} />
            </label>)}
        </div>
    </fieldset>;
}
