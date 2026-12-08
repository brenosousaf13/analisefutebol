import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast, { Toaster } from 'react-hot-toast';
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
        <div className="z14-card">
            <h2>Tema</h2>
            <p>Vale para o app inteiro e fica salvo neste aparelho.</p>
            <div className="z14-theme-options" role="group" aria-label="Tema">
                {options.map(({ value, label, Icon }) => (
                    <button key={value} type="button" className="z14-theme-option" aria-pressed={theme === value} onClick={() => setTheme(value)}>
                        <span className={`z14-theme-preview is-${value}`}>Zona 14</span>
                        <b><Icon size={16} />{label}</b>
                    </button>
                ))}
            </div>
        </div>
    );
};

const LeaguesTab: React.FC = () => {
    const [hidden, saveHidden] = useHiddenLeagues();
    const groups = leagueChoiceGroups();
    const allIds = groups.flatMap(group => group.leagues.map(league => league.id));
    const visibleCount = allIds.filter(id => !hidden.has(id)).length;

    return (
        <div className="z14-card">
            <h2>Ligas na tela inicial</h2>
            <p>Desmarque as competições que você não quer ver em “Jogos de hoje”. Elas continuam disponíveis na análise livre.</p>
            <div className="z14-league-pick-toolbar">
                <span>{visibleCount} de {allIds.length} ligas visíveis</span>
                <span>
                    <button type="button" className="z14-link-action" onClick={() => saveHidden(setLeaguesHidden(hidden, allIds, false))}>Marcar todas</button>
                    {' · '}
                    <button type="button" className="z14-link-action" onClick={() => saveHidden(setLeaguesHidden(hidden, allIds, true))}>Desmarcar todas</button>
                </span>
            </div>
            {groups.map(group => {
                const ids = group.leagues.map(league => league.id);
                const allShown = ids.every(id => !hidden.has(id));
                return (
                    <div key={group.group} className="z14-league-pick-group">
                        <h3>
                            {group.group}
                            <button type="button" className="z14-link-action" onClick={() => saveHidden(setLeaguesHidden(hidden, ids, allShown))}>
                                {allShown ? 'Desmarcar grupo' : 'Marcar grupo'}
                            </button>
                        </h3>
                        {group.leagues.map(league => (
                            <label key={league.id} className="z14-check-row">
                                <input
                                    type="checkbox"
                                    checked={!hidden.has(league.id)}
                                    onChange={e => saveHidden(setLeaguesHidden(hidden, [league.id], !e.target.checked))}
                                />
                                {league.name}
                            </label>
                        ))}
                    </div>
                );
            })}
        </div>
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
            toast.success('Foto atualizada.');
        } catch (error) {
            toast.error(error instanceof UploadError || error instanceof Error ? error.message : 'Não foi possível trocar a foto.');
        } finally {
            setPhotoBusy(false);
        }
    };

    const handleRemovePhoto = async () => {
        setPhotoBusy(true);
        try {
            await removeAvatar();
            toast.success('Foto removida.');
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Não foi possível remover a foto.');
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
            toast.success('Senha alterada.');
        } catch (error) {
            setPasswordError(error instanceof Error ? error.message : 'Não foi possível alterar a senha.');
        } finally {
            setPasswordBusy(false);
        }
    };

    return (
        <>
            <div className="z14-card">
                <h2>Foto</h2>
                <p>PNG, JPG, WEBP, GIF ou AVIF, até 5 MB.</p>
                <div className="z14-profile-photo">
                    <span className="z14-avatar"><AvatarImage name={name} avatarUrl={avatarUrl} /></span>
                    <div className="actions">
                        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden onChange={handleFile} />
                        <button type="button" className="z14-btn z14-btn-primary" disabled={photoBusy} onClick={() => fileRef.current?.click()}>
                            {photoBusy ? 'Enviando…' : 'Trocar foto'}
                        </button>
                        {avatarUrl && (
                            <button type="button" className="z14-btn z14-btn-secondary" disabled={photoBusy} onClick={handleRemovePhoto}>Remover</button>
                        )}
                    </div>
                </div>
            </div>

            <form className="z14-card" onSubmit={handlePassword} noValidate>
                <h2>Senha</h2>
                <p>Escolha uma nova senha para entrar na sua conta{user?.email ? ` (${user.email})` : ''}.</p>
                <div className="z14-acc-row">
                    <label htmlFor="new-password">Nova senha</label>
                    <input id="new-password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />
                </div>
                <div className="z14-acc-row">
                    <label htmlFor="confirm-password">Confirmar nova senha</label>
                    <input id="confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} />
                </div>
                {passwordError && <p role="alert" className="z14-acc-error">{passwordError}</p>}
                <button type="submit" className="z14-btn z14-btn-primary" disabled={passwordBusy || !password}>
                    {passwordBusy ? 'Salvando…' : 'Alterar senha'}
                </button>
            </form>
        </>
    );
};

const Account: React.FC = () => {
    const [params, setParams] = useSearchParams();
    const requested = params.get('aba');
    const tab: TabId = isTab(requested) ? requested : 'aparencia';

    useEffect(() => { document.title = 'Minha conta · Zona 14'; }, []);

    const select = (next: TabId) => setParams({ aba: next }, { replace: true });

    return (
        <AppLayout>
            <div className="z14-doc">
                <h1>Minha conta</h1>
                <p className="z14-doc-lead">Tema, ligas da tela inicial e seus dados de acesso.</p>
                <div className="z14-tabs" role="tablist" aria-label="Seções da conta">
                    {TABS.map(item => (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            id={`tab-${item.id}`}
                            aria-selected={tab === item.id}
                            aria-controls={`panel-${item.id}`}
                            tabIndex={tab === item.id ? 0 : -1}
                            className="z14-tab"
                            onClick={() => select(item.id)}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
                <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
                    {tab === 'aparencia' && <AppearanceTab />}
                    {tab === 'ligas' && <LeaguesTab />}
                    {tab === 'perfil' && <ProfileTab />}
                </div>
            </div>
            <Toaster position="bottom-right" />
        </AppLayout>
    );
};

export default Account;
