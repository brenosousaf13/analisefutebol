import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Users, Search, RefreshCw, Smartphone, Mail, FileText, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';

interface UserStat {
    id: string;
    email: string;
    full_name: string;
    phone: string;
    cpf: string;
    created_at: string;
    last_sign_in_at: string | null;
    analysis_count: number;
}

const AdminDashboard: React.FC = () => {
    const navigate = useNavigate();
    const [stats, setStats] = useState<UserStat[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState('');

    const fetchStats = async () => {
        setLoading(true);
        setError(null);
        try {
            const { data, error } = await supabase.rpc('get_admin_dashboard_stats');

            if (error) throw error;

            setStats(data || []);
        } catch (err: any) {
            console.error('Error fetching admin stats:', err);
            setError(err.message || 'Erro ao carregar dados. Verifique se você tem permissão de administrador.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStats();
    }, []);

    const filteredStats = stats.filter(user =>
        (user.full_name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (user.email?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (user.phone || '').includes(searchTerm) ||
        (user.cpf || '').includes(searchTerm)
    );

    const formatDate = (dateString: string | null) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const th = 'z-lbl px-3 py-2 text-left border-b border-z-sep-strong';
    const td = 'px-3 py-2.5 border-b border-z-sep align-middle';

    return (
        <AppLayout>
            <div className="flex flex-col gap-6">
                <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h1 className="z-display">Painel administrativo</h1>
                        <p className="m-0 mt-2 text-body text-z-text-2">Usuários cadastrados e o que cada um já criou.</p>
                    </div>
                    <button type="button" onClick={fetchStats} disabled={loading} className="z-btn secondary">
                        {loading ? <span className="spin" /> : <RefreshCw size={16} />}
                        {loading ? 'Atualizando…' : 'Atualizar'}
                    </button>
                </div>

                <div className="flex flex-col items-stretch justify-between gap-3 md:flex-row md:items-center">
                    <label className="z-input z-search sm w-full md:max-w-md">
                        <Search size={16} />
                        <input
                            type="text"
                            placeholder="Buscar por nome, e-mail, telefone ou CPF"
                            aria-label="Buscar usuários"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </label>
                    <span className="z-caption flex items-center gap-2">
                        <Users size={16} />
                        <span className="z-tnum font-extrabold text-z-text">{filteredStats.length}</span> usuários
                    </span>
                </div>

                {error ? (
                    <div className="z-alert danger">
                        <AlertCircle size={16} />
                        <div>
                            <b>Não deu para abrir o painel</b>
                            <span>{error}</span>
                            <div className="act">
                                <button type="button" onClick={() => navigate('/')} className="z-btn secondary sm">Voltar para o início</button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="z-panel !p-3">
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-[13px]">
                                <thead>
                                    <tr>
                                        <th className={th}>Usuário</th>
                                        <th className={`${th} hidden md:table-cell`}>Celular</th>
                                        <th className={`${th} hidden lg:table-cell`}>CPF</th>
                                        <th className={`${th} !text-center`}>Análises</th>
                                        <th className={`${th} !text-right`}>Cadastro</th>
                                        <th className={`${th} hidden !text-right xl:table-cell`}>Último acesso</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {loading ? (
                                        Array.from({ length: 5 }).map((_, i) => (
                                            <tr key={i}>
                                                <td className={td}><div className="z-skel h-3 w-32" /></td>
                                                <td className={`${td} hidden md:table-cell`}><div className="z-skel h-3 w-28" /></td>
                                                <td className={`${td} hidden lg:table-cell`}><div className="z-skel h-3 w-24" /></td>
                                                <td className={td}><div className="z-skel mx-auto h-3 w-8" /></td>
                                                <td className={td}><div className="z-skel ml-auto h-3 w-24" /></td>
                                                <td className={`${td} hidden xl:table-cell`}><div className="z-skel ml-auto h-3 w-24" /></td>
                                            </tr>
                                        ))
                                    ) : filteredStats.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-3 py-10 text-center text-z-text-2">
                                                Nenhum usuário com essa busca.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredStats.map((user) => (
                                            <tr key={user.id} className="transition-colors duration-fast hover:bg-z-fill-hover">
                                                <td className={td}>
                                                    <div className="flex flex-col">
                                                        <span className="font-bold text-z-text">{user.full_name || 'Sem nome'}</span>
                                                        <span className="z-caption mt-0.5 flex items-center gap-1.5">
                                                            <Mail size={12} />
                                                            {user.email}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className={`${td} hidden text-z-text-2 md:table-cell`}>
                                                    <span className="flex items-center gap-2">
                                                        <Smartphone size={14} className="text-z-text-3" />
                                                        {user.phone || '–'}
                                                    </span>
                                                </td>
                                                <td className={`${td} hidden text-z-text-2 lg:table-cell`}>
                                                    <span className="z-tnum flex items-center gap-2">
                                                        <FileText size={14} className="text-z-text-3" />
                                                        {user.cpf || '–'}
                                                    </span>
                                                </td>
                                                <td className={`${td} text-center`}>
                                                    <span className={`z-badge z-tnum ${user.analysis_count > 0 ? 'accent' : 'neutral'}`}>
                                                        {user.analysis_count}
                                                    </span>
                                                </td>
                                                <td className={`${td} z-tnum whitespace-nowrap text-right text-caption text-z-text-3`}>
                                                    {formatDate(user.created_at)}
                                                </td>
                                                <td className={`${td} z-tnum hidden whitespace-nowrap text-right text-caption text-z-text-3 xl:table-cell`}>
                                                    {formatDate(user.last_sign_in_at)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
};

export default AdminDashboard;
