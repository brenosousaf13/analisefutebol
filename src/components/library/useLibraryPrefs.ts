import { useState } from 'react';
import { PREFS_KEY, parsePrefs, type LibraryPrefs } from '../../utils/libraryModel';

function readPrefs(): LibraryPrefs {
    let stored: string | null = null;
    try { stored = window.localStorage.getItem(PREFS_KEY); } catch { /* sem armazenamento */ }
    const prefs = parsePrefs(stored);
    // Primeira visita no celular: a lista é a visão padrão.
    if (stored === null && window.matchMedia('(max-width: 719px)').matches) return { ...prefs, view: 'lista' };
    return prefs;
}

/** Ordem, agrupamento e grade/lista da Biblioteca e do perfil do time: as mesmas preferências, guardadas no navegador. */
export function useLibraryPrefs(): [LibraryPrefs, (next: LibraryPrefs) => void] {
    const [prefs, setPrefsState] = useState<LibraryPrefs>(readPrefs);
    const setPrefs = (next: LibraryPrefs) => {
        setPrefsState(next);
        try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* sem armazenamento: vale só nesta visita */ }
    };
    return [prefs, setPrefs];
}
