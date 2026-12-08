import React, { useId, useState } from 'react';
import { Search, X } from 'lucide-react';
import TeamBadge from './TeamBadge';
import { MIN_TEAM_SEARCH_CHARS, useTeamSearch } from '../../hooks/useTeamSearch';
import type { TeamOption } from '../../types/teamOption';
import { countryLabel } from '../../utils/leagueDisplay';

interface Props {
    label: string;
    value: TeamOption | null;
    onChange: (team: TeamOption | null) => void;
    /** Time já escolhido do outro lado: não pode ser escolhido de novo. */
    excludeId?: number;
    disabled?: boolean;
    autoFocus?: boolean;
}

const MAX_VISIBLE = 30;

const TeamLine: React.FC<{ team: TeamOption }> = ({ team }) => (
    <>
        <TeamBadge name={team.name} logo={team.logo} size={30} />
        <span className="nm home-picker-text">
            <b>{team.name}</b>
            <span className="z-caption">{team.national ? 'Seleção' : countryLabel(team.country)}</span>
        </span>
    </>
);

/** Escolha de um time: digitou 3 letras, os resultados aparecem logo abaixo do campo. */
const TeamPicker: React.FC<Props> = ({ label, value, onChange, excludeId, disabled, autoFocus }) => {
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const inputId = useId();
    const { tooShort, loading, teams, error } = useTeamSearch(query);
    const options = teams.slice(0, MAX_VISIBLE);
    const hasQuery = query.trim().length > 0;

    const pick = (team: TeamOption) => {
        if (team.id === excludeId) return;
        onChange(team);
        setQuery('');
        setActive(0);
    };

    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive(i => Math.min(i + 1, options.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive(i => Math.max(i - 1, 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const team = options[active];
            if (team) pick(team);
        }
    };

    return (
        <div className="z-field home-picker">
            <label htmlFor={inputId}>{label}</label>

            {value ? (
                <div className="z-input home-picker-selected">
                    <TeamLine team={value} />
                    <button
                        type="button"
                        onClick={() => onChange(null)}
                        disabled={disabled}
                        aria-label={`Trocar ${label.toLowerCase()}`}
                        className="z-search-clear"
                    >
                        <X size={15} />
                    </button>
                </div>
            ) : (
                <>
                    <div className="z-input">
                        <Search size={17} />
                        <input
                            id={inputId}
                            type="text"
                            value={query}
                            onChange={e => { setQuery(e.target.value); setActive(0); }}
                            onKeyDown={onKeyDown}
                            placeholder="Digite o nome do time"
                            autoComplete="off"
                            spellCheck={false}
                            autoFocus={autoFocus}
                            data-initial-focus={autoFocus ? '' : undefined}
                            disabled={disabled}
                            role="combobox"
                            aria-expanded={hasQuery}
                            aria-controls={`${inputId}-list`}
                        />
                        {loading && <span className="z-spin sm" aria-hidden="true" />}
                    </div>

                    {hasQuery && (
                        <ul id={`${inputId}-list`} role="listbox" aria-label={`Times para ${label.toLowerCase()}`} className="z-pop home-picker-list">
                            {tooShort && <li className="z-caption home-picker-note">Digite pelo menos {MIN_TEAM_SEARCH_CHARS} letras</li>}
                            {!tooShort && error && <li className="z-caption home-picker-note is-warning">Não deu para buscar os times. Tente de novo.</li>}
                            {!tooShort && !error && !loading && options.length === 0 && <li className="z-caption home-picker-note">Nenhum time encontrado</li>}
                            {!tooShort && !error && options.length === 0 && loading && <li className="z-caption home-picker-note">Buscando…</li>}
                            {options.map((team, index) => {
                                const blocked = team.id === excludeId;
                                return (
                                    <li key={team.id} role="option" aria-selected={index === active} aria-disabled={blocked}>
                                        <button
                                            type="button"
                                            disabled={blocked}
                                            onClick={() => pick(team)}
                                            onMouseEnter={() => setActive(index)}
                                            className={`z-row home-picker-option${index === active ? ' is-active' : ''}`}
                                        >
                                            <TeamLine team={team} />
                                            {blocked && <span className="tail">Já escolhido</span>}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </>
            )}
        </div>
    );
};

export default TeamPicker;
