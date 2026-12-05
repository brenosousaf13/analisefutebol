import { Link } from 'react-router-dom';
import { ChevronLeft, Search } from 'lucide-react';
import type { MatchResult } from '../../utils/profileModel';

const RESULT_LABEL: Record<MatchResult, string> = { V: 'Vitória', E: 'Empate', D: 'Derrota' };

export function ResultPill({ result }: { result: MatchResult | null }) {
    if (!result) return null;
    return <span className={`prof-result is-${result}`} title={RESULT_LABEL[result]} aria-label={RESULT_LABEL[result]}>{result}</span>;
}

export function BackLink() {
    return <Link className="prof-back" to="/biblioteca"><ChevronLeft size={16} /> Biblioteca</Link>;
}

/** Controle segmentado com contagem (mesmo visual das abas da Biblioteca). */
export function Segmented<T extends string>({ value, options, onChange, label }: {
    value: T; options: Array<{ value: T; label: string; count?: number }>; onChange: (value: T) => void; label: string;
}) {
    return (
        <div className="lib-tabs" role="group" aria-label={label}>
            {options.map(o => (
                <button key={o.value} type="button" className="lib-tab" aria-selected={value === o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
                    {o.label}{o.count != null && <> <span className="lib-tab-count">{o.count}</span></>}
                </button>
            ))}
        </div>
    );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
    return (
        <label className="prof-search">
            <Search size={15} aria-hidden="true" />
            <input type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
        </label>
    );
}

export function SelectChip({ label, value, options, onChange }: { label: string; value: string; options: Array<{ value: string; label: string }>; onChange: (value: string) => void }) {
    return (
        <label className={`prof-select${value !== options[0]?.value ? ' has-value' : ''}`}>
            <span>{label}:</span>
            <select value={value} onChange={e => onChange(e.target.value)}>
                {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
        </label>
    );
}
