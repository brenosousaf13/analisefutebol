import React from 'react';
import { Toaster, ToastBar } from 'react-hot-toast';
import { Check, AlertTriangle } from 'lucide-react';

/**
 * Aviso flutuante do design system (z-toast): embaixo, no centro, 4 s (com ação, 6 s: passe duration).
 * Um só <Toaster> no app (App.tsx). No celular, a tela da partida sobe os avisos acima da paleta
 * definindo --z-toast-bottom.
 */
const Z14Toaster: React.FC = () => (
    <Toaster
        position="bottom-center"
        containerStyle={{ zIndex: 60, bottom: 'var(--z-toast-bottom, 16px)' }}
        toastOptions={{ duration: 4000 }}
    >
        {t => (
            <ToastBar toast={t} style={{ padding: 0, background: 'transparent', boxShadow: 'none', maxWidth: 'none', borderRadius: 0 }}>
                {({ message }) => (
                    <div className="z-toast" role={t.type === 'error' ? 'alert' : 'status'}>
                        {t.type === 'success' && <span className="ic ok"><Check size={15} strokeWidth={2.6} /></span>}
                        {t.type === 'error' && <span className="ic err"><AlertTriangle size={15} strokeWidth={2} /></span>}
                        {t.type === 'loading' && <span className="z-spin sm" aria-hidden="true" />}
                        <span className="msg">{message}</span>
                    </div>
                )}
            </ToastBar>
        )}
    </Toaster>
);

export default Z14Toaster;
