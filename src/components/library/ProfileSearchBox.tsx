import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { loadLibrary, type LibraryData } from '../../services/libraryService';
import { MIN_QUERY, buildLibraryItems } from '../../utils/libraryModel';
import ProfileSearchResults from './ProfileSearch';
import { buildProfileIndex, searchProfiles, type ProfileHit } from './profileIndex';
import './library.css';

const PLACEHOLDER = 'Pesquise um time ou jogador';

/**
 * Busca de perfis de time e de jogador: o "header" fixo de todas as telas internas (Home, Biblioteca,
 * perfis...), sempre no mesmo lugar e com o mesmo comportamento. Só fica de fora o editor de análise.
 * O acervo só é carregado no primeiro foco do campo, para não pesar a tela.
 */
export default function ProfileSearchBox() {
    const navigate = useNavigate();
    const inputRef = useRef<HTMLInputElement>(null);
    const [data, setData] = useState<LibraryData | null>(null);
    const [requested, setRequested] = useState(false);
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);

    useEffect(() => {
        if (!requested) return;
        let cancelled = false;
        loadLibrary()
            .then(result => { if (!cancelled) setData(result); })
            .catch(error => console.error('[Busca de perfis] Erro ao carregar:', error));
        return () => { cancelled = true; };
    }, [requested]);

    const index = useMemo(() => {
        if (!data) return [];
        const analysesById = new Map(data.analyses.map(a => [a.id, a]));
        return buildProfileIndex(buildLibraryItems(data), analysesById);
    }, [data]);
    const results = useMemo(
        () => (query.trim().length < MIN_QUERY ? [] : searchProfiles(index, query, 12)),
        [index, query],
    );

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => { if (!(e.target as Element).closest?.('[data-profile-search]')) setOpen(false); };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, [open]);

    // Atalho Ctrl/Cmd + K para a busca, sem indicação visual.
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                inputRef.current?.focus();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const pick = (hit: ProfileHit) => { setOpen(false); setQuery(''); navigate(hit.to); };
    const current = Math.min(active, results.length - 1);

    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape') { setQuery(''); setOpen(false); return; }
        if (results.length === 0) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setActive(i => (Math.min(i, results.length - 1) + step + results.length) % results.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            pick(results[current]);
        }
    };

    return (
        <div data-profile-search className="relative">
            <div className="z-input z-search">
                <Search size={16} />
                <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={e => { setQuery(e.target.value); setActive(0); setOpen(true); }}
                    onFocus={() => { setRequested(true); setOpen(true); }}
                    onKeyDown={onKeyDown}
                    placeholder={PLACEHOLDER}
                    aria-label={PLACEHOLDER}
                    autoComplete="off"
                    spellCheck={false}
                />
                {query && (
                    <button type="button" className="z-search-clear" onClick={() => { setQuery(''); inputRef.current?.focus(); }} aria-label="Limpar busca">
                        <X size={15} />
                    </button>
                )}
            </div>
            {open && data && query.trim().length >= MIN_QUERY && (
                <ProfileSearchResults hits={results} active={current} onPick={pick} onHover={setActive} />
            )}
        </div>
    );
}
