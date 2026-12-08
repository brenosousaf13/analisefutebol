import { useCallback, useSyncExternalStore } from 'react';
import { HIDDEN_LEAGUES_KEY, parseHiddenLeagues, serializeHiddenLeagues } from '../utils/leaguePrefs';

const CHANGE_EVENT = 'zona14:hidden-leagues';

function readRaw(): string {
    try { return localStorage.getItem(HIDDEN_LEAGUES_KEY) ?? ''; } catch { return ''; }
}

// useSyncExternalStore compara o snapshot por identidade: devolver sempre o mesmo Set
// enquanto o texto salvo não mudar evita re-renderizar a Home à toa.
let cache: { raw: string; set: ReadonlySet<number> } = { raw: '', set: new Set() };

function getSnapshot(): ReadonlySet<number> {
    const raw = readRaw();
    if (raw !== cache.raw) cache = { raw, set: parseHiddenLeagues(raw || null) };
    return cache.set;
}

function subscribe(onChange: () => void): () => void {
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener('storage', onChange); // outra aba
    return () => {
        window.removeEventListener(CHANGE_EVENT, onChange);
        window.removeEventListener('storage', onChange);
    };
}

/** Ligas ocultas da Home, sincronizadas entre telas e abas. */
export function useHiddenLeagues(): [ReadonlySet<number>, (next: ReadonlySet<number>) => void] {
    const hidden = useSyncExternalStore(subscribe, getSnapshot, () => cache.set);

    const save = useCallback((next: ReadonlySet<number>) => {
        try {
            if (next.size === 0) localStorage.removeItem(HIDDEN_LEAGUES_KEY);
            else localStorage.setItem(HIDDEN_LEAGUES_KEY, serializeHiddenLeagues(next));
        } catch { /* storage indisponível: a preferência vale só até recarregar */ }
        window.dispatchEvent(new Event(CHANGE_EVENT));
    }, []);

    return [hidden, save];
}
