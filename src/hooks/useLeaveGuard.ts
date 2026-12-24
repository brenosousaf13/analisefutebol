import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const isGuardEntry = () => !!(window.history.state as { z14Guard?: boolean } | null)?.z14Guard;

/**
 * Segura a saída da tela enquanto há alterações não salvas.
 *
 * - Fechar ou recarregar a aba: aviso do próprio navegador (não dá para personalizar).
 * - Voltar do navegador ou do celular: enquanto há alterações existe uma entrada extra no
 *   histórico, com o mesmo endereço. O primeiro "voltar" só consome essa entrada (a tela não
 *   desmonta) e chama `onAttempt`. O roteador do app (BrowserRouter) não tem bloqueio próprio.
 *
 * `rearm` recoloca a entrada quando o usuário decide ficar; `leave` sai de verdade.
 */
export function useLeaveGuard(dirty: boolean, onAttempt: () => void) {
    const navigate = useNavigate();
    const armed = useRef(false);
    const leaving = useRef(false);
    const dirtyRef = useRef(dirty);
    const attemptRef = useRef(onAttempt);
    useEffect(() => { dirtyRef.current = dirty; attemptRef.current = onAttempt; });

    const rearm = useCallback(() => {
        if (armed.current || leaving.current) return;
        const state = (window.history.state ?? {}) as { idx?: number };
        window.history.pushState({ ...state, idx: (state.idx ?? 0) + 1, z14Guard: true }, '');
        armed.current = true;
    }, []);

    useEffect(() => {
        armed.current = isGuardEntry(); // recarregou a página em cima da entrada extra
        const path = window.location.pathname;
        const onPop = () => {
            if (leaving.current || window.location.pathname !== path) return;
            if (isGuardEntry()) { armed.current = true; return; } // "avançar"
            if (!armed.current) return;
            armed.current = false;
            if (dirtyRef.current) attemptRef.current();
            else window.history.back(); // já salvo: a entrada extra não pode custar um "voltar" a mais
        };
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, []);

    useEffect(() => {
        if (!dirty) return;
        rearm();
        const onBeforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [dirty, rearm]);

    const leave = useCallback(() => {
        if (leaving.current) return;
        leaving.current = true;
        const extra = armed.current ? 1 : 0;
        const index = ((window.history.state as { idx?: number } | null)?.idx ?? 0) - extra;
        if (index > 0) navigate(-1 - extra);
        else navigate('/biblioteca', { replace: true });
    }, [navigate]);

    return { rearm, leave };
}
