import { useState, useEffect } from 'react';
import { apiFootballService } from '../services/apiFootballService';
import type { ApiCountry, ApiTeam } from '../types/api-football';
import { Search, Check } from 'lucide-react';
import { useDebounce } from '../hooks/useDebounce';
import TeamLogoImage from './TeamLogoImage';

interface TeamSelectionProps {
    label: string;
    onSelect: (team: ApiTeam) => void;
}

export default function TeamSelection({ label, onSelect }: TeamSelectionProps) {
    // Data State
    const [countries, setCountries] = useState<ApiCountry[]>([]);
    const [teams, setTeams] = useState<ApiTeam[]>([]);

    // Selection State
    const [selectedCountry, setSelectedCountry] = useState<string | null>('Brazil'); // Default to Brazil for convenience
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedTeam, setSelectedTeam] = useState<number | null>(null);

    // UI State
    const [loadingCountries, setLoadingCountries] = useState(false);
    const [loadingTeams, setLoadingTeams] = useState(false);

    // Debounce search term to avoid too many requests
    const debouncedSearch = useDebounce(searchTerm, 500);

    useEffect(() => {
        loadCountries();
    }, []);

    useEffect(() => {
        // Trigger search when country is selected and search term is valid (>= 3 chars)
        if (selectedCountry && debouncedSearch.length >= 3) {
            searchTeams(selectedCountry, debouncedSearch);
        } else if (debouncedSearch.length < 3) {
            setTeams([]);
        }
    }, [selectedCountry, debouncedSearch]);

    async function loadCountries() {
        setLoadingCountries(true);
        try {
            const data = await apiFootballService.getCountries();
            setCountries(data);
        } catch (error) {
            console.error('Error loading countries:', error);
        } finally {
            setLoadingCountries(false);
        }
    }

    async function searchTeams(country: string, search: string) {
        console.log(`[UI] Triggering search for: ${search} in ${country}`);
        setLoadingTeams(true);
        try {
            const data = await apiFootballService.searchTeams(country, search);
            console.log(`[UI] Teams found (raw): ${data.length}`);

            // Client-side filtering by country
            const filteredData = data.filter(t => t.team.country === country);
            console.log(`[UI] Teams found (filtered by ${country}): ${filteredData.length}`);

            setTeams(filteredData);
        } catch (error) {
            console.error('[UI] Error searching teams:', error);
        } finally {
            setLoadingTeams(false);
        }
    }

    function handleTeamSelect(team: ApiTeam) {
        setSelectedTeam(team.team.id);
        onSelect(team);
        setSearchTerm(team.team.name);
        setTeams([]); // Clear results after selection
    }

    return (
        <div className="rounded-lg border border-z-sep bg-z-fill-subtle p-4">
            <h3 className="z-lbl m-0 mb-4">{label}</h3>

            <div className="flex flex-col gap-4">
                {/* Country Selection */}
                <label className="z-field">
                    <span>País</span>
                    <span className="relative">
                        <select
                            className="z-input"
                            value={selectedCountry || ''}
                            onChange={(e) => {
                                setSelectedCountry(e.target.value);
                                setTeams([]);
                                setSelectedTeam(null);
                                setSearchTerm('');
                            }}
                            disabled={loadingCountries}
                        >
                            <option value="">Escolha o país</option>
                            {countries.map((c) => (
                                <option key={c.name} value={c.name}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        {loadingCountries && (
                            <span className="z-spin sm absolute right-9 top-1/2 -translate-y-1/2" />
                        )}
                    </span>
                </label>

                {/* Team Search */}
                <div className="z-field relative">
                    <label htmlFor={`team-search-${label}`}>Clube</label>
                    <span className="z-input">
                        <Search size={16} />
                        <input
                            id={`team-search-${label}`}
                            type="text"
                            placeholder={selectedCountry ? 'Digite o nome do time' : 'Escolha um país primeiro'}
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                if (selectedTeam) setSelectedTeam(null); // Deselect if user types again
                            }}
                            disabled={!selectedCountry}
                        />
                        {loadingTeams && <span className="z-spin sm" />}
                    </span>

                    {/* Search Results Dropdown */}
                    {teams.length > 0 && !selectedTeam && (
                        <div className="z-menu absolute left-0 right-0 top-full mt-1 max-h-60 overflow-y-auto" role="listbox">
                            {teams.map((t) => (
                                <button
                                    key={t.team.id}
                                    type="button"
                                    role="option"
                                    aria-selected={false}
                                    onClick={() => handleTeamSelect(t)}
                                    className="it !h-auto py-2"
                                >
                                    <TeamLogoImage logoUrl={t.team.logo} teamName={t.team.name} className="h-7 w-7 flex-shrink-0" />
                                    <span className="min-w-0">
                                        <span className="block truncate font-bold">{t.team.name}</span>
                                        <span className="z-caption block">{t.venue.city}</span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Selected Team Preview */}
                {selectedTeam && (
                    <div className="z-alert info !items-center">
                        <Check size={16} />
                        <span>Time escolhido</span>
                    </div>
                )}
            </div>
        </div>
    );
}
