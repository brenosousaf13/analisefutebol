import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type AppTheme = 'light' | 'dark';
const THEME_KEY = 'zona14_ds_theme';

function readAppTheme(): AppTheme {
    try {
        return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
        return 'light';
    }
}

interface AppThemeContextType {
    theme: AppTheme;
    setTheme: (theme: AppTheme) => void;
    toggleTheme: () => void;
}

const AppThemeContext = createContext<AppThemeContextType>({
    theme: 'light',
    setTheme: () => { },
    toggleTheme: () => { },
});

/** Tema claro/escuro do app inteiro, aplicado no <html data-theme>. */
export const AppThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [theme, setTheme] = useState<AppTheme>(readAppTheme);

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        try {
            localStorage.setItem(THEME_KEY, theme);
        } catch { /* storage indisponível */ }
    }, [theme]);

    const toggleTheme = useCallback(() => setTheme(t => (t === 'light' ? 'dark' : 'light')), []);

    return (
        <AppThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
            {children}
        </AppThemeContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAppTheme = () => useContext(AppThemeContext);