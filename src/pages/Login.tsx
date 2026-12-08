import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Check, Shield, User, Calendar, FileText, ArrowLeft, AlertCircle } from 'lucide-react';
import { validateCPF } from '../utils/cpfValidation';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import Z14Logo from '../design-system/Z14Logo';

import { useAuth } from '../contexts/AuthContext';

const Login: React.FC = () => {
    const navigate = useNavigate();
    const { user, loading } = useAuth();
    const [isRegistering, setIsRegistering] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [authError, setAuthError] = useState<string | null>(null);

    // Redirect if already logged in
    React.useEffect(() => {
        if (!loading && user) {
            navigate('/', { replace: true });
        }
    }, [user, loading, navigate]);

    // Step state for registration wizard
    const [step, setStep] = useState(1);
    const [showConfirmation, setShowConfirmation] = useState(false);

    // Password visibility states
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    // Form Data
    const [formData, setFormData] = useState({
        email: '',
        confirmEmail: '',
        password: '',
        confirmPassword: '',
        firstName: '',
        lastName: '',
        birthDate: '',
        cpf: '',
        phone: ''
    });

    // Validation Errors
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Mask functions
    const maskDate = (value: string) => {
        return value
            .replace(/\D/g, '')
            .replace(/(\d{2})(\d)/, '$1/$2')
            .replace(/(\d{2})(\d)/, '$1/$2')
            .replace(/(\d{4})\d+?$/, '$1');
    };

    const maskCPF = (value: string) => {
        return value
            .replace(/\D/g, '')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})/, '$1-$2')
            .replace(/(-\d{2})\d+?$/, '$1');
    };

    const maskPhone = (value: string) => {
        return value
            .replace(/\D/g, '')
            .replace(/(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{5})(\d)/, '$1-$2')
            .replace(/(-\d{4})\d+?$/, '$1');
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
        const { name, value } = e.target;

        // Immediate validation for mismatch
        if (name === 'confirmEmail' && value) {
            if (value !== formData.email) {
                setErrors(prev => ({ ...prev, confirmEmail: 'Os e-mails não coincidem' }));
            } else {
                setErrors(prev => {
                    const newErr = { ...prev };
                    delete newErr.confirmEmail;
                    return newErr;
                });
            }
        }

        if (name === 'confirmPassword' && value) {
            if (value !== formData.password) {
                setErrors(prev => ({ ...prev, confirmPassword: 'As senhas não coincidem' }));
            } else {
                setErrors(prev => {
                    const newErr = { ...prev };
                    delete newErr.confirmPassword;
                    return newErr;
                });
            }
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        let finalValue = value;

        if (name === 'birthDate') finalValue = maskDate(value);
        if (name === 'cpf') finalValue = maskCPF(value);
        if (name === 'phone') finalValue = maskPhone(value);

        setFormData(prev => ({ ...prev, [name]: finalValue }));

        // Clear errors on change
        if (errors[name]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[name];
                return newErrors;
            });
        }
        setAuthError(null);
    };



    const validateStep1 = () => {
        const newErrors: Record<string, string> = {};
        if (!formData.firstName) newErrors.firstName = 'Nome é obrigatório';
        if (!formData.lastName) newErrors.lastName = 'Sobrenome é obrigatório';
        if (!formData.birthDate || formData.birthDate.length < 10) newErrors.birthDate = 'Data inválida';

        // CPF Validation
        if (!formData.cpf) {
            newErrors.cpf = 'CPF é obrigatório';
        } else if (!validateCPF(formData.cpf)) {
            newErrors.cpf = 'CPF inválido';
        }

        if (!formData.phone || formData.phone.length < 15) newErrors.phone = 'Celular inválido';

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const validateFinal = () => {
        const newErrors: Record<string, string> = {};
        if (!formData.email) newErrors.email = 'E-mail é obrigatório';
        if (formData.email !== formData.confirmEmail) newErrors.confirmEmail = 'Os e-mails não coincidem';

        if (!formData.password) newErrors.password = 'Senha é obrigatória';
        if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'As senhas não coincidem';

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleNextStep = (e: React.MouseEvent) => {
        e.preventDefault();
        if (validateStep1()) {
            setStep(2);
        }
    };

    const handlePrevStep = (e: React.MouseEvent) => {
        e.preventDefault();
        setStep(1);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setAuthError(null);

        if (isRegistering) {
            if (validateFinal()) {
                setIsLoading(true);
                try {
                    const { error } = await supabase.auth.signUp({
                        email: formData.email,
                        password: formData.password,
                        options: {
                            emailRedirectTo: window.location.origin,
                            data: {
                                full_name: `${formData.firstName} ${formData.lastName}`,
                                birth_date: formData.birthDate,
                                cpf: formData.cpf,
                                phone: formData.phone,
                            }
                        }
                    });

                    if (error) throw error;

                    // SHOW CONFIRMATION SCREEN instead of redirecting
                    setShowConfirmation(true);
                } catch (error: any) {
                    console.error("Registration error:", error);
                    setAuthError(error.message || "Erro ao criar conta. Tente novamente.");
                } finally {
                    setIsLoading(false);
                }
            }
        } else {
            setIsLoading(true);
            try {
                const { error } = await supabase.auth.signInWithPassword({
                    email: formData.email,
                    password: formData.password
                });

                if (error) throw error;

                navigate('/');
            } catch (error: any) {
                console.error("Login error:", error);

                if (error.message.includes('Invalid login credentials')) {
                    setAuthError('E-mail ou senha incorretos.');
                } else {
                    setAuthError(error.message || "Erro ao entrar. Tente novamente.");
                }
            } finally {
                setIsLoading(false);
            }
        }
    };

    // Toggle mode
    const toggleMode = (e: React.MouseEvent) => {
        e.preventDefault();
        setIsRegistering(!isRegistering);
        setStep(1);
        setErrors({});
        setAuthError(null);
        setShowConfirmation(false);
    };

    const phoneIcon = (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
    );

    /** Campo do design system: rótulo visível em cima, ícone, erro embaixo dizendo o que fazer. */
    const field = (opts: {
        name: keyof typeof formData;
        label: string;
        placeholder: string;
        icon?: React.ReactNode;
        type?: string;
        maxLength?: number;
        onBlur?: boolean;
        aside?: React.ReactNode;
        toggle?: { shown: boolean; onToggle: () => void };
    }) => (
        <div className={`z-field${errors[opts.name] ? ' err' : ''}`}>
            <span className="flex items-center justify-between">
                <label htmlFor={`login-${opts.name}`}>{opts.label}</label>
                {opts.aside}
            </span>
            <span className="z-input">
                {opts.icon}
                <input
                    id={`login-${opts.name}`}
                    name={opts.name}
                    value={formData[opts.name]}
                    onChange={handleChange}
                    onBlur={opts.onBlur ? handleBlur : undefined}
                    maxLength={opts.maxLength}
                    placeholder={opts.placeholder}
                    type={opts.toggle ? (opts.toggle.shown ? 'text' : 'password') : (opts.type ?? 'text')}
                    aria-invalid={errors[opts.name] ? true : undefined}
                />
                {opts.toggle && (
                    <button
                        type="button"
                        onClick={opts.toggle.onToggle}
                        className="z-search-clear"
                        aria-label={opts.toggle.shown ? 'Esconder a senha' : 'Mostrar a senha'}
                    >
                        {opts.toggle.shown ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                )}
            </span>
            {errors[opts.name] && <small>{errors[opts.name]}</small>}
        </div>
    );

    return (
        <div className="flex min-h-screen w-full flex-col gap-3 p-3 lg:h-screen lg:flex-row">
            {/* Painel da imagem (desktop): fica escuro nos dois temas */}
            <div data-theme="dark" className="relative hidden w-5/12 flex-col justify-end overflow-hidden rounded-2xl lg:flex" style={{ background: 'var(--pitch)' }}>
                <div
                    className="absolute inset-0 bg-cover bg-center"
                    style={{ backgroundImage: "url('https://images.unsplash.com/photo-1577223625816-7546f13df25d?q=80&w=3540&auto=format&fit=crop')" }}
                ></div>
                <div className="absolute inset-0" style={{ background: 'linear-gradient(0deg, rgba(6,14,10,.94) 0%, rgba(6,14,10,.6) 45%, rgba(6,14,10,0) 100%)' }}></div>
                <div className="relative flex flex-col gap-4 p-12 text-left">
                    <Z14Logo size={48} />
                    <h1 className="m-0 text-[56px] font-extrabold leading-[1.02] tracking-[-0.035em] text-z-text xl:text-[64px]">
                        Onde a análise<br />vira tática.
                    </h1>
                    <p className="m-0 max-w-md text-body text-z-text-2">
                        Desenhe, revise e apresente suas ideias com uma prancheta feita para analistas.
                    </p>
                </div>
            </div>

            {/* Formulário */}
            <div className="relative flex flex-1 flex-col items-center justify-center overflow-y-auto px-1 py-6">
                <div className="z-glass my-auto flex w-full max-w-[440px] flex-col gap-6 p-6 sm:p-8">
                    <div className="flex flex-col items-center gap-4 text-center">
                        <Z14Logo label="Zona 14" size={56} />
                        {!showConfirmation && (
                            <div className="flex flex-col gap-1">
                                <h2 className="z-title">{isRegistering ? 'Criar conta' : 'Entrar no Zona 14'}</h2>
                                <p className="m-0 text-z-text-2">
                                    {isRegistering
                                        ? (step === 1 ? 'Etapa 1 de 2 · Dados pessoais' : 'Etapa 2 de 2 · Acesso')
                                        : 'Use o e-mail e a senha da sua conta de analista.'}
                                </p>
                            </div>
                        )}
                    </div>

                    {showConfirmation ? (
                        <div className="flex flex-col items-center gap-5 text-center">
                            <span className="grid h-[52px] w-[52px] place-items-center rounded-shape bg-z-lime-soft text-z-lime-text">
                                <Mail size={22} />
                            </span>
                            <div className="flex flex-col gap-2">
                                <h2 className="z-title-s">Confirme seu e-mail</h2>
                                <p className="m-0 text-z-text-2">
                                    Enviamos um link de confirmação para <b className="text-z-text">{formData.email}</b>.
                                </p>
                            </div>
                            <div className="z-alert warning text-left">
                                <AlertCircle size={16} />
                                <span>Clique no link do e-mail antes de entrar. Sem a confirmação, o login não funciona.</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowConfirmation(false);
                                    setIsRegistering(false);
                                    setStep(1);
                                }}
                                className="z-btn primary lg w-full"
                            >
                                Voltar para o login
                            </button>
                        </div>
                    ) : (
                        <>
                            {authError && (
                                <div className="z-alert danger" role="alert">
                                    <AlertCircle size={16} />
                                    <div><b>Não deu para continuar</b><span>{authError}</span></div>
                                </div>
                            )}

                            <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                                {isRegistering && step === 1 && (
                                    <>
                                        {field({ name: 'firstName', label: 'Nome', placeholder: 'Ex.: João', icon: <User size={16} /> })}
                                        {field({ name: 'lastName', label: 'Sobrenome', placeholder: 'Ex.: Silva' })}
                                        {field({ name: 'birthDate', label: 'Nascimento', placeholder: 'DD/MM/AAAA', icon: <Calendar size={16} />, maxLength: 10 })}
                                        {field({ name: 'cpf', label: 'CPF', placeholder: '000.000.000-00', icon: <FileText size={16} />, maxLength: 14 })}
                                        {field({ name: 'phone', label: 'Celular', placeholder: '(11) 99999-9999', icon: phoneIcon, maxLength: 15 })}
                                    </>
                                )}

                                {(!isRegistering || step === 2) && (
                                    <>
                                        {field({ name: 'email', label: 'E-mail', placeholder: 'Ex.: analista@clube.com', icon: <Mail size={16} />, type: 'email' })}
                                        {isRegistering && step === 2 && field({ name: 'confirmEmail', label: 'Confirmar e-mail', placeholder: 'Repita o e-mail', icon: <Check size={16} />, type: 'email', onBlur: true })}
                                        {field({
                                            name: 'password',
                                            label: 'Senha',
                                            placeholder: '••••••••',
                                            icon: <Lock size={16} />,
                                            aside: !isRegistering ? <a href="#" className="text-caption font-bold text-z-text-2 no-underline hover:text-z-text">Esqueci a senha</a> : undefined,
                                            toggle: { shown: showPassword, onToggle: () => setShowPassword(!showPassword) },
                                        })}
                                        {isRegistering && step === 2 && field({
                                            name: 'confirmPassword',
                                            label: 'Confirmar senha',
                                            placeholder: '••••••••',
                                            icon: <Check size={16} />,
                                            onBlur: true,
                                            toggle: { shown: showConfirmPassword, onToggle: () => setShowConfirmPassword(!showConfirmPassword) },
                                        })}
                                    </>
                                )}

                                {isRegistering && step === 1 && (
                                    <button type="button" onClick={handleNextStep} className="z-btn primary lg w-full mt-2">
                                        Continuar
                                        <ArrowRight size={16} />
                                    </button>
                                )}

                                {isRegistering && step === 2 && (
                                    <div className="mt-2 flex gap-2">
                                        <button type="button" onClick={handlePrevStep} className="z-btn secondary lg w-12 !px-0" aria-label="Voltar para a etapa 1">
                                            <ArrowLeft size={16} />
                                        </button>
                                        <button type="submit" disabled={isLoading} className="z-btn primary lg flex-1">
                                            {isLoading ? <><span className="spin" />Criando conta…</> : <>Criar conta<ArrowRight size={16} /></>}
                                        </button>
                                    </div>
                                )}

                                {!isRegistering && (
                                    <>
                                        <label htmlFor="remember" className="z-opt select-none text-z-text-2">
                                            <input id="remember" type="checkbox" className="z-check" />
                                            Manter conectado
                                        </label>
                                        <button type="submit" disabled={isLoading} className="z-btn primary lg w-full">
                                            {isLoading ? <><span className="spin" />Entrando…</> : <>Entrar<ArrowRight size={16} /></>}
                                        </button>
                                    </>
                                )}
                            </form>

                            <p className="m-0 text-center text-z-text-2">
                                {isRegistering ? 'Já tem uma conta de analista?' : 'Ainda não tem conta de analista?'}{' '}
                                <button type="button" onClick={toggleMode} className="z-btn ghost accent sm">
                                    {isRegistering ? 'Entrar' : 'Criar conta'}
                                </button>
                            </p>
                        </>
                    )}
                </div>

                <p className="z-caption mt-6 hidden items-center justify-center gap-2 lg:flex">
                    <Shield size={12} />
                    Protegido por criptografia de ponta a ponta
                </p>
            </div>
        </div>
    );
};

export default Login;
