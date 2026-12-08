import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

const ThemeToggle: React.FC = () => {
    const { theme, toggleTheme } = useTheme();

    return (
        <button
            type="button"
            onClick={toggleTheme}
            className="z-ibtn glass"
            title={theme === 'default' ? 'Escurecer o campo' : 'Clarear o campo'}
            aria-label={theme === 'default' ? 'Escurecer o campo' : 'Clarear o campo'}
        >
            {/* If theme is default (light/green), show Moon to switch to Dark. 
                If theme is dark, show Sun to switch to Default. */}
            {theme === 'default' ? (
                <Moon size={18} />
            ) : (
                <Sun size={18} />
            )}
        </button>
    );
};

export default ThemeToggle;
