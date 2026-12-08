import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Moon, Sun } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { AvatarImage } from '../components/account/AccountMenu';
import { useAuth } from '../contexts/AuthContext';
import { useAppTheme, type AppTheme } from '../design-system/AppTheme';
import { useHiddenLeagues } from '../hooks/useHiddenLeagues';
import { changePassword, removeAvatar, updateAvatar } from '../services/accountService';
import { UploadError } from '../services/storageService';
import { leagueChoiceGroups, setLeaguesHidden } from '../utils/leaguePrefs';
import { validateNewPassword } from '../utils/passwordRules';

type TabId = 'aparencia' | 'ligas' | 'perfil';

const TABS: { id: TabId; label: string }[] = [
    { id: 'aparencia', label: 'Aparência' },
    { id: 'ligas', label: 'Ligas' },
    { id: 'perfil', label: 'Perfil' },
];

function isTab(value: string | null): value is TabId {
    return TABS.some(tab => tab.id === value);
}

const AppearanceTab: React.FC = () => {
    const { theme, setTheme } = useAppTheme();
    const options: { value: AppTheme; label: string; Icon: typeof Sun }[] = [
        { value: 'light', label: 'Claro', Icon: Sun },
        { value: 'dark', label: 'Escuro', Icon: Moon },
    ];
    return (
        <section className="z-glass acc-card" aria-labelledby="acc-theme-title">
            <h2 id="acc-theme-title" className="z-title-s">Tema</h2>
            <p className="z-caption acc-card-sub">Vale para o app inteiro e fica salvo neste aparelho.</p>
            <div className="acc-theme-options" role="radiogroup" aria-label="Tema">
                {options.map(({ value, label, Icon }) => {
                    const on = theme === value;
                    return (
                        <button key={value} type="button" role="radio" aria-checked={on} className={`z-card acc-theme-option${on ? ' on' : ''}`} onClick={() => setTheme(value)}>
                            {/* A prévia usa os tokens do próprio tema (data-theme), sem cores soltas. */}
                            <span className="acc-theme-preview" data-theme={value} aria-hidden="true">
                                <span className="z-glass acc-theme-rail" />
                                <span className="acc-theme-body">
                                    <span className="z-glass acc-theme-panel"><i /><i /></span>
                                    <span className="acc-theme-dot" />
                                </span>
                            </span>
                            <span className="acc-theme-label">
                                <Icon size={16} />
                                <b>{label}</b>
                                <span className={`z-radio${on ? ' on' : ''}`} />
                            </span>
                        </button>
                    );
                })}
            </div>
        </section>
    );
};

const LeaguesTab: React.FC = () => {
    const [hidden, saveHidden] = useHiddenLeagues();
    const groups = leagueChoiceGroups();
    const allIds = groups.flatMap(group => group.leagues.map(league => league.id));
    const visibleCount = allIds.filter(id => !hidden.has(id)).length;

    return (
        <section className="z-glass acc-card" aria-labelledby="acc-leagues-title">
            <h2 id="acc-leagues-title" className="z-title-s">Ligas na tela inicial</h2>
            <p className="z-caption acc-card-sub">Desmarque as competições que você não quer ver em “Jogos de hoje”. Elas continuam na análise livre.</p>
            <div className="acc-toolbar">
                <span className="z-caption z-tnum">{visibleCount} de {allIds.length} ligas visíveis</span>
                <span className="acc-toolbar-acts">
                    <button type="button" className="z-btn ghost sm" onClick={() => saveHidden(setLeaguesHidden(hidden, allIds, false))}>Marcar todas</button>
                    <button type="button" className="z-btn ghost sm" onClick={() => saveHidden(setLeaguesHidden(hidden, allIds, true))}>Desmarcar todas</button>
                </span>
            </div>
            {groups.map(group => {
                const ids = group.leagues.map(league => league.id);
                const allShown = ids.every(id => !hidden.has(id));
                return (
                    <div key={group.group} className="acc-group">
                        <div className="acc-group-head">
                            <h3 className="z-lbl">{group.group}</h3>
                            <button type="button" className="z-btn ghost sm" onClick={() => saveHidden(setLeaguesHidden(hidden, ids, allShown))}>
                                {allShown ? 'Desmarcar grupo' : 'Marcar grupo'}
                            </button>
                        </div>
                        <div className="acc-group-list">
                            {group.leagues.map(league => (
                                <label key={league.id} className="z-row hoverable acc-check-row">
                                    <input
                                        type="checkbox"
                                        className="z-check"
                                        checked={!hidden.has(league.id)}
                                        onChange={e => saveHidden(setLeaguesHidden(hidden, [league.id], !e.target.checked))}
                                    />
                                    <span className="nm">{league.name}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                );
            })}
        </section>
    );
};

const ProfileTab: React.FC = () => {
    const { user } = useAuth();
    const name = (user?.user_metadata?.full_name as string | undefined) || 'Analista';
    const avatarUrl = (user?.user_metadata?.avatar_url as string | undefined) || undefined;
    const fileRef = useRef<HTMLInputElement>(null);
    const [photoBusy, setPhotoBusy] = useState(false);
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [passwordError, setPasswordError] = useState<string | null>(null);
    const [passwordBusy, setPasswordBusy] = useState(false);

    const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setPhotoBusy(true);
        try {
            await updateAvatar(file);
            toast.success('Foto atualizada');
        } catch (error) {
            toast.error(error instanceof UploadError || error instanceof Error ? error.message : 'Não deu para trocar a foto. Tente de novo.');
        } finally {
            setPhotoBusy(false);
        }
    };

    const handleRemovePhoto = async () => {
        setPhotoBusy(true);
        try {
            await removeAvatar();
            toast.success('Foto removida');
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Não deu para remover a foto. Tente de novo.');
        } finally {
            setPhotoBusy(false);
        }
    };

    const handlePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        const problem = validateNewPassword(password, confirmation);
        setPasswordError(problem);
        if (problem) return;
        setPasswordBusy(true);
        try {
            await changePassword(password);
            setPassword('');
            setConfirmation('');
            toast.success('Senha alterada');
        } catch (error) {
            setPasswordError(error instanceof Error ? error.message : 'Não deu para alterar a senha. Tente de novo.');
        } finally {
            setPasswordBusy(false);
        }
    };

    return (
        <>
            <section className="z-glass acc-card" aria-labelledby="acc-photo-title">
                <h2 id="acc-photo-title" className="z-title-s">Foto</h2>
                <p className="z-caption acc-card-sub">PNG, JPG, WEBP, GIF ou AVIF, até 5 MB.</p>
                <div className="acc-photo">
                    <span className="z-avatar acc-avatar"><AvatarImage name={name} avatarUrl={avatarUrl} /></span>
                    <div className="acc-photo-acts">
                        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden onChange={handleFile} />
                        <button type="button" className="z-btn primary" disabled={photoBusy} onClick={() => fileRef.current?.click()}>
                            {photoBusy && <span className="spin" aria-hidden="true" />}
                            {photoBusy ? 'Enviando…' : 'Trocar foto'}
                        </button>
                        {avatarUrl && (
                            <button type="button" className="z-btn danger-soft" disabled={photoBusy} onClick={handleRemovePhoto}>Remover foto</button>
                        )}
                    </div>
                </div>
            </section>

            <form className="z-glass acc-card" onSubmit={handlePassword} noValidate aria-labelledby="acc-password-title">
                <h2 id="acc-password-title" className="z-title-s">Senha</h2>
                <p className="z-caption acc-card-sub">Escolha uma nova senha para entrar na sua conta{user?.email ? ` (${user.email})` : ''}.</p>
                <div className="acc-fields">
                    <div className="z-field">
                        <label htmlFor="new-password">Nova senha</label>
                        <input id="new-password" className="z-input" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />
                        <small>Pelo menos 8 caracteres.</small>
                    </div>
                    <div className={`z-field${passwordError ? ' err' : ''}`}>
                        <label htmlFor="confirm-password">Confirmar nova senha</label>
                        <input id="confirm-password" className="z-input" type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} />
                        {passwordError && <small role="alert">{passwordError}</small>}
                    </div>
                </div>
                <div className="acc-card-foot">
                    <button type="submit" className="z-btn primary" disabled={passwordBusy || !password}>
                        {passwordBusy && <span className="spin" aria-hidden="true" />}
                        {passwordBusy ? 'Salvando…' : 'Alterar senha'}
                    </button>
                </div>
            </form>
        </>
    );
};

const Account: React.FC = () => {
    const [params, setParams] = useSearchParams();
    const requested = params.get('aba');
    const tab: TabId = isTab(requested) ? requested : 'aparencia';
    const segRef = useRef<HTMLDivElement>(null);
    const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);

    useEffect(() => { document.title = 'Minha conta · Zona 14'; }, []);

    // Fundo da aba ativa (z-seg-thumb) desliza até a aba escolhida.
    useLayoutEffect(() => {
        const measure = () => {
            const el = segRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
            if (el) setThumb({ x: el.offsetLeft, w: el.offsetWidth });
        };
        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, [tab]);

    const select = (next: TabId) => setParams({ aba: next }, { replace: true });

    return (
        <AppLayout>
            <div className="acc-doc">
                <h1 className="z-display">Minha conta</h1>
                <p className="z-body acc-lead">Tema, ligas da tela inicial e seus dados de acesso.</p>
                <div ref={segRef} className={`z-seg acc-tabs${thumb ? ' has-thumb' : ''}`} role="tablist" aria-label="Seções da conta">
                    {thumb && <i className="z-seg-thumb" style={{ transform: `translateX(${thumb.x}px)`, width: thumb.w }} aria-hidden="true" />}
                    {TABS.map(item => (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            id={`tab-${item.id}`}
                            aria-selected={tab === item.id}
                            aria-controls={`panel-${item.id}`}
                            tabIndex={tab === item.id ? 0 : -1}
                            onClick={() => select(item.id)}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
                <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="acc-panel">
                    {tab === 'aparencia' && <AppearanceTab />}
                    {tab === 'ligas' && <LeaguesTab />}
                    {tab === 'perfil' && <ProfileTab />}
                </div>
            </div>
        </AppLayout>
    );
};

export default Account;
