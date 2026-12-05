import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import Z14Shell from '../design-system/Z14Shell';

interface AppLayoutProps {
    children: React.ReactNode;
    /**
     * Busca da própria tela. Sem ela, a barra do topo faz a busca geral:
     * ao apertar Enter, abre a Biblioteca com o termo digitado.
     */
    search?: {
        value: string;
        onChange: (value: string) => void;
        placeholder?: string;
        /** Painel de resultados, renderizado ancorado ao campo. */
        dropdown?: React.ReactNode;
        onFocus?: () => void;
        /** Teclas extras do campo (ex.: setas e Enter no painel de resultados). */
        onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
        /** Controle antes do campo (ex.: tipo de busca). */
        prefix?: React.ReactNode;
    };
    /** Ações à direita da busca. */
    actions?: React.ReactNode;
    /** Esconde a barra do topo — telas que trazem o próprio cabeçalho. */
    bare?: boolean;
    /** Mantido por compatibilidade; a nova casca não tem barra lateral recolhível. */
    edgeToggle?: boolean;
}

/**
 * Casca das telas internas no design system Zona 14:
 * coluna de ícones + painel, com a busca fixa e centralizada no topo.
 */
const AppLayout: React.FC<AppLayoutProps> = ({ children, search, actions, bare = false }) => {
    const navigate = useNavigate();
    const inputRef = useRef<HTMLInputElement>(null);
    const [globalQuery, setGlobalQuery] = useState('');

    const value = search ? search.value : globalQuery;
    const setValue = search ? search.onChange : setGlobalQuery;

    // Atalho Ctrl/Cmd + K para a busca, sem indicação visual.
    useEffect(() => {
        if (bare) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                inputRef.current?.focus();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [bare]);

    const submitGlobal = () => {
        const q = globalQuery.trim();
        if (q.length >= 2) navigate(`/biblioteca?q=${encodeURIComponent(q)}`);
    };

    const searchBox = bare ? undefined : (
        <div data-search-box className="relative">
            <div className="z14-search">
                {search?.prefix}
                <Search size={18} />
                <input
                    ref={inputRef}
                    type="text"
                    value={value}
                    onChange={e => setValue(e.target.value)}
                    onFocus={search?.onFocus}
                    onKeyDown={e => {
                        search?.onKeyDown?.(e);
                        if (e.defaultPrevented) return;
                        if (e.key === 'Escape') setValue('');
                        if (e.key === 'Enter' && !search) submitGlobal();
                    }}
                    placeholder={search?.placeholder ?? 'Buscar times, jogadores, técnicos ou partidas'}
                    aria-label={search?.placeholder ?? 'Buscar times, jogadores, técnicos ou partidas'}
                    autoComplete="off"
                    spellCheck={false}
                />
                {value && (
                    <button type="button" className="z14-search-clear" onClick={() => { setValue(''); inputRef.current?.focus(); }} aria-label="Limpar busca">
                        <X size={15} />
                    </button>
                )}
            </div>
            {search?.dropdown}
        </div>
    );

    return (
        <Z14Shell search={searchBox} actions={bare ? undefined : actions}>
            <div className={bare ? '' : 'z14-page'}>{children}</div>
        </Z14Shell>
    );
};

export default AppLayout;