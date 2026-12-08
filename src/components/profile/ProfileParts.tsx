import { Link } from 'react-router-dom';
import { ChevronLeft, Search, X } from 'lucide-react';
import type { MatchResult } from '../../utils/profileModel';

const RESULT_LABEL: Record<MatchResult, string> = { V: 'Vitória', E: 'Empate', D: 'Derrota' };
const RESULT_TONE: Record<MatchResult, string> = { V: 'accent', E: 'neutral', D: 'danger' };

/** V / E / D como z-badge: vitória lima, empate neutro, derrota vermelho. */
export function ResultPill({ result }: { result: MatchResult | null }) {
    if (!result) return null;
    return <span className={`z-badge ${RESULT_TONE[result]} prof-result`} title={RESULT_LABEL[result]} aria-label={RESULT_LABEL[result]}>{result}</span>;
}

export function BackLink() {
    return <Link className="z-btn ghost sm prof-back" to="/biblioteca"><ChevronLeft size={16} /> Biblioteca</Link>;
}

/** Controle segmentado do DS (z-seg). */
export function Segmented<T extends string>({ value, options, onChange, label }: {
    value: T; options: Array<{ value: T; label: string }>; onChange: (value: T) => void; label: string;
}) {
    return (
        <div className="z-seg" role="group" aria-label={label}>
            {options.map(o => (
                <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
                    {o.label}
                </button>
            ))}
        </div>
    );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
    return (
        <label className="z-input z-search sm prof-search">
            <Search size={15} aria-hidden="true" />
            <input type="text" value={value} onChange={e => onChange(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') onChange(''); }} placeholder={placeholder} aria-label={placeholder} autoComplete="off" spellCheck={false} />
            {value && <button type="button" className="z-search-clear" onClick={() => onChange('')} aria-label="Limpar busca"><X size={15} /></button>}
        </label>
    );
}

/** Lista suspensa nativa no visual do campo do DS (z-input sm). */
export function SelectChip({ label, value, options, onChange }: { label: string; value: string; options: Array<{ value: string; label: string }>; onChange: (value: string) => void }) {
    return (
        <select className="z-input sm prof-select" value={value} onChange={e => onChange(e.target.value)} aria-label={label}>
            {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
    );
}
