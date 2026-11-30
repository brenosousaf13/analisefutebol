import { createContext, useContext, useEffect } from 'react';

export interface EntityModalContextValue {
    /** Fecha com a animação de saída; ao terminar chama "after" ou, sem ele, o fechamento registrado do modal. */
    requestClose: (after?: () => void) => void;
    registerEscape: (handler: (() => boolean) | null) => void;
    registerClose: (handler: (() => void) | null) => void;
}

export const EntityModalContext = createContext<EntityModalContextValue | null>(null);

export function useEntityModal(): Pick<EntityModalContextValue, 'requestClose'> {
    const context = useContext(EntityModalContext);
    if (!context) throw new Error('useEntityModal precisa estar dentro de um EntityModalFrame');
    return { requestClose: context.requestClose };
}

/** O Esc passa por aqui antes de fechar o modal. Devolva true se ele foi usado (cancelar uma edição, voltar de uma lista). */
export function useEntityEscape(handler: () => boolean) {
    const context = useContext(EntityModalContext);
    useEffect(() => {
        context?.registerEscape(handler);
        return () => context?.registerEscape(null);
    });
}

/** O que acontece quando a animação de saída termina, nos fechamentos sem destino próprio (X, fundo, Esc, alça). */
export function useEntityCloseHandler(handler: () => void) {
    const context = useContext(EntityModalContext);
    useEffect(() => {
        context?.registerClose(handler);
        return () => context?.registerClose(null);
    });
}
