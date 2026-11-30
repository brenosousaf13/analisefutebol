import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Check, Shield, User, Calendar, FileText, ArrowLeft, AlertCircle, Loader2 } from 'lucide-react';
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

    return (
        <div className="flex flex-col lg:flex-row h-screen w-full bg-app-bg font-sans selection:bg-emerald-500 selected:text-white overflow-hidden">
            {/* Left Panel: Immersive Visual */}
            <div data-theme="dark" className="relative hidden lg:flex w-5/12 flex-col justify-end overflow-hidden bg-surface-overlay group">
                {/* Background Image */}
                <div
                    className="absolute inset-0 bg-cover bg-center transition-transform duration-1000 group-hover:scale-105"
                    style={{ backgroundImage: "url('https://images.unsplash.com/photo-1577223625816-7546f13df25d?q=80&w=3540&auto=format&fit=crop')" }}
                ></div>

                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent opacity-90"></div>

                {/* Content */}
                <div className="relative z-10 p-12 flex flex-col gap-6 text-left">
                    <div className="w-12 h-1 rounded-full bg-brand-primary mb-2"></div>
                    <h1 className="text-white text-[64px] xl:text-[80px] leading-[0.95]">
                        Onde a análise<br />
                        <span className="text-brand-primary">
                            vira tática.
                        </span>
                    </h1>
                    <p className="text-gray-300 text-lg max-w-md leading-relaxed">
                        Desenhe, revise e apresente suas ideias com uma prancheta feita para analistas.
                    </p>


                </div>
            </div>

            {/* Right Panel: Login Form */}
            <div className="flex-1 flex flex-col justify-center items-center p-4 sm:p-6 bg-app-bg relative overflow-y-auto overflow-x-hidden">
                {/* Mobile decorative background logic */}
                <div className="absolute inset-0 bg-app-bg -z-10"></div>

                <div className="w-full max-w-[440px] flex flex-col gap-8 lg:p-10 lg:rounded-xl lg:border lg:border-line my-auto animate-in fade-in zoom-in-95 duration-500">
                    {/* Header */}
                    <div className="flex flex-col gap-2">
                        <div className="flex justify-center mb-6">
                            <Z14Logo label="Zona 14" className="!h-12" />
                        </div>
                    </div>

                    {showConfirmation ? (
                        // SUCCESS CONFIRMATION SCREEN
                        <div className="flex flex-col items-center text-center gap-6 animate-in fade-in slide-in-from-right duration-300">
                            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mb-2">
                                <Mail className="w-10 h-10 text-emerald-600" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-white mb-2">Verifique seu E-mail</h2>
                                <p className="text-gray-400 leading-relaxed">
                                    Enviamos um link de confirmação para <br />
                                    <span className="font-semibold text-white">{formData.email}</span>.
                                </p>
                                <p className="text-sm text-yellow-500 mt-4 bg-yellow-500/10 p-3 rounded-lg border border-yellow-500/20">
                                    Por favor, confirme seu cadastro clicando no link enviado antes de fazer login.
                                </p>
                            </div>
                            <button
                                onClick={() => {
                                    setShowConfirmation(false);
                                    setIsRegistering(false);
                                    setStep(1);
                                }}
                                className="w-full py-3 bg-brand-primary text-nav-dark rounded-lg font-semibold hover:brightness-95 transition"
                            >
                                Voltar para o Login
                            </button>
                        </div>
                    ) : (
                        // LOGIN / REGISTER FORM
                        <>
                            <div className="text-center">
                                <p className="text-gray-400 text-sm">
                                    {isRegistering
                                        ? (step === 1 ? "Etapa 1: Dados Pessoais" : "Etapa 2: Credenciais de Acesso")
                                        : "Entre com suas credenciais para acessar o painel."}
                                </p>
                            </div>

                            {/* Auth Error Alert */}
                            {authError && (
                                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2 text-red-400 text-sm animate-in fade-in slide-in-from-top-2">
                                    <AlertCircle size={16} />
                                    <span>{authError}</span>
                                </div>
                            )}

                            <form className="flex flex-col gap-6" onSubmit={handleSubmit}>

                                {/* REGISTER STEP 1: PERSONAL DATA */}
                                {isRegistering && step === 1 && (
                                    <>
                                        {/* Name */}
                                        <label className="flex flex-col gap-1.5 group">
                                            <div className="flex justify-between">
                                                <span className="text-xs font-medium text-gray-400 group-focus-within:text-content-primary transition-colors">Nome</span>
                                            </div>
                                            <div className="relative flex items-center">
                                                <div className="absolute left-3.5 text-gray-500 flex items-center pointer-events-none group-focus-within:text-white transition-colors">
                                                    <User size={20} />
                                                </div>
                                                <input
                                                    name="firstName"
                                                    value={formData.firstName}
                                                    onChange={handleChange}
                                                    className={`w-full bg-surface-base border rounded-lg py-3 pl-11 pr-4 text-white placeholder:text-gray-600 font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary/25 focus:border-brand-primary transition-all shadow-sm ${errors.firstName ? 'border-red-500' : 'border-line-strong'}`}
                                                    placeholder="João"
                                                    type="text"
                                                />
                                            </div>
                                            {errors.firstName && <span className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={10} /> {errors.firstName}</span>}
                                        </label>

                                        {/* Surname */}
                                        <label className="flex flex-col gap-1.5 group">
                                            <div className="flex justify-between">
                                                <span className="text-xs font-medium text-gray-400 group-focus-within:text-content-primary transition-colors">Sobrenome</span>
                                            </div>
                                            <input
                                                name="lastName"
                                                value={formData.lastName}
                                                onChange={handleChange}
                                                className={`w-full bg-surface-base border rounded-lg py-3 px-4 text-white placeholder:text-gray-600 font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary/25 focus:border-brand-primary transition-all shadow-sm ${errors.lastName ? 'border-red-500' : 'border-line-strong'}`}
                                                placeholder="Silva"
                                                type="text"
                                            />
                                            {errors.lastName && <span className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={10} /> {errors.lastName}</span>}
                                        </label>

                                        {/* Birth Date */}
                                        <label className="flex flex-col gap-1.5 group">
                                            <div className="flex justify-between">
                                                <span className="text-xs font-medium text-gray-400 group-focus-within:text-content-primary transition-colors">Nascimento</span>
                                            </div>
                                            <div className="relative flex items-center">
                                                <div className="absolute left-3.5 text-gray-500 flex items-center pointer-events-none group-focus-within:text-white transition-colors">
                                                    <Calendar size={20} />
                                                </div>
                                                <input
                                                    name="birthDate"
                                                    value={formData.birthDate}
                                                    onChange={handleChange}
                                                    maxLength={10}
                                                    className={`w-full bg-surface-base border rounded-lg py-3 pl-11 pr-4 text-white placeholder:text-gray-600 font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary/25 focus:border-brand-primary transition-all shadow-sm ${errors.birthDate ? 'border-red-500' : 'border-line-strong'}`}
                                                    placeholder="DD/MM/AAAA"
                                                    type="text"
                                                />
                                            </div>
                                            {errors.birthDate && <span className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={10} /> {errors.birthDate}</span>}
                                        </label>

                                        {/* CPF */}
                                        <label className="flex flex-col gap-1.5 group">
                                            <div className="flex justify-between">
                                                <span className="text-xs font-medium text-gray-400 group-focus-within:text-content-primary transition-colors">CPF</span>
                                            </div>
                                            <div className="relative flex items-center">
                                                <div className="absolute left-3.5 text-gray-500 flex items-center pointer-events-none group-focus-within:text-white transition-colors">
                                                    <FileText size={20} />
                                                </div>
                                                <input
                                                    name="cpf"
                                                    value={formData.cpf}
                                                    onChange={handleChange}
                                                    maxLength={14}
                                                    className={`w-full bg-surface-base border rounded-lg py-3 pl-11 pr-4 text-white placeholder:text-gray-600 font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary/25 focus:border-brand-primary transition-all shadow-sm ${errors.cpf ? 'border-red-500' : 'border-line-strong'}`}
                                                    placeholder="000.000.000-00"
                                                    type="text"
                                                />
                                            </div>
                                            {errors.cpf && <span className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={10} /> {errors.cpf}</span>}
                                        </label>

                                        {/* Phone */}
                                        <label className="flex flex-col gap-1.5 group">
                                            <div className="flex justify-between">
                                                <span className="text-xs font-medium text-gray-400 group-focus-within:text-content-primary transition-colors">Celular</span>
                                            </div>
                                            <div className="relative flex items-center">
                                                <div className="absolute left-3.5 text-gray-500 flex items-center pointer-events-none group-focus-within:text-white transition-colors">
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                                                </div>
                                                <input
                                                    name="phone"
                                                    value={formData.phone}
                                                    onChange={handleChange}
                                                    maxLength={15}
                                                    className={`w-full bg-surface-base border rounded-lg py-3 pl-11 pr-4 text-white placeholder:text-gray-600 font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary/25 focus:border-brand-primary transition-all shadow-sm ${errors.phone ? 'border-red-500' : 'border-line-strong'}`}
                                                    placeholder="(11) 99999-9999"
                                                    type="text"
                                                />
                                            </div>
                                            {errors.phone && <span className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={10} /> {errors.phone}</span>}
                                        </label>
                                    </>
                                )}

                                {/* REGISTER STEP 2 or LOGIN */}
                                {(!isRegistering || step === 2) && (
                                    <>
                                        {/* Credential ID / Email */}
                                        <label className="flex flex-col gap-1.5 group">
                                            <div className="flex justify-between">
                                                <span className="text-xs font-medium text-gray-400 group-focus-within:text-content-primary transition-colors">E-mail</span>
                                            </div>
                                            <div className="relative flex items-center">
                                                <div className="absolute left-3.5 text-gray-500 flex items-center pointer-events-none group-focus-within:text-white transition-colors">
                                                    <Mail size={20} />
                                                </div>
                                                <input
                                                    name="email"
                                                    value={formData.email}
                                                    onChange={handleChange}
                                                    className={`w-full bg-surface-base border rounded-lg py-3 pl-11 pr-4 text-white placeholder:text-gray-600 font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary/25 focus:border-brand-primary transition-all shadow-sm ${errors.email ? 'border-red-500' : 'border-line-strong'}`}
                                                    placeholder="analista@clube.com"
                                                    type="email"
                                                />
                                            </div>
                                            {errors.email && <span className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={10} /> {errors.email}</span>}
                                        </label>

                                        {/* Confirm Email (Register Step 2 only) */}
                                        {isRegistering && step === 2 && (
                                            <label className="flex flex-col gap-1.5 group">
                                                <div className="flex justify-between">
                                                    <span className="text-xs font-medium text-gray-400 group-focus-within:text-content-primary transition-colors">Confirmar E-mail</span>
                                                </div>
                                                <div className="relative flex items-center">
                                                    <div className="absolute left-3.5 text-gray-500 flex items-center pointer-events-none group-focus-within:text-white transition-colors">
                                                        <Check size={20} />
                                                    </div>
                                                    <input
                                                        name="confirmEmail"
                                                        value={formData.confirmEmail}
                                                        onChange={handleChange}
                                                        onBlur={handleBlur}
                                                        className={`w-full bg-surface-base border rounded-lg py-3 pl-11 pr-4 text-white placeholder:text-gray-600 font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary/25 focus:border-brand-primary transition-all shadow-sm ${errors.confirmEmail ? 'border-red-500' : 'border-line-strong'}`}
                                                        placeholder="Confirme seu e-mail"
                                                        type="email"
                                                    />
                                                </div>
                                                {errors.confirmEmail && <span className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={10} /> {errors.confirmEmail}</span>}
                                            </label>
                                        )}

                                        {/* Secure Key / Password */}
                                        <label className="flex flex-col gap-1.5 group">
                                            <div className="flex justify-between">
                                                <span className="text-xs font-medium text-gray-400 group-focus-within:text-content-primary transition-colors">Senha</span>
                                                {!isRegistering && (
                                                    <a href="#" className="text-xs font-medium text-gray-400 hover:text-white transition-colors">Esqueceu a senha?</a>
                                                )}
                                            </div>
                                            <div className="relative flex items-center">
                                                <div className="absolute left-3.5 text-gray-500 flex items-center pointer-events-none group-focus-within:text-white transition-colors">
                                                    <Lock size={20} />
                                                </div>
                                                <input
                                                    name="password"
                                                    value={formData.password}
                                                    onChange={handleChange}
                                                    className={`w-full bg-surface-base border rounded-lg py-3 pl-11 pr-4 text-white placeholder:text-gray-600 font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary/25 focus:border-brand-primary transition-all shadow-sm tracking-widest ${errors.password ? 'border-red-500' : 'border-line-strong'}`}
                                                    placeholder="••••••••"
                                                    type={showPassword ? "text" : "password"}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPassword(!showPassword)}
                                                    className="absolute right-3.5 text-gray-500 hover:text-emerald-500 transition-colors flex items-center cursor-pointer"
                                                >
                                                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                                </button>
                                            </div>
                                            {errors.password && <span className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={10} /> {errors.password}</span>}
                                        </label>

                                        {/* Confirm Password (Register Step 2 only) */}
                                        {isRegistering && step === 2 && (
                                            <label className="flex flex-col gap-1.5 group">
                                                <div className="flex justify-between">
                                                    <span className="text-xs font-medium text-gray-400 group-focus-within:text-content-primary transition-colors">Confirmar Senha</span>
                                                </div>
                                                <div className="relative flex items-center">
                                                    <div className="absolute left-3.5 text-gray-500 flex items-center pointer-events-none group-focus-within:text-white transition-colors">
                                                        <Check size={20} />
                                                    </div>
                                                    <input
                                                        name="confirmPassword"
                                                        value={formData.confirmPassword}
                                                        onChange={handleChange}
                                                        onBlur={handleBlur}
                                                        className={`w-full bg-surface-base border rounded-lg py-3 pl-11 pr-4 text-white placeholder:text-gray-600 font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary/25 focus:border-brand-primary transition-all shadow-sm tracking-widest ${errors.confirmPassword ? 'border-red-500' : 'border-line-strong'}`}
                                                        placeholder="••••••••"
                                                        type={showConfirmPassword ? "text" : "password"}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                        className="absolute right-3.5 text-gray-500 hover:text-emerald-500 transition-colors flex items-center cursor-pointer"
                                                    >
                                                        {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                                    </button>
                                                </div>
                                                {errors.confirmPassword && <span className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={10} /> {errors.confirmPassword}</span>}
                                            </label>
                                        )}
                                    </>
                                )}

                                {/* Navigation Buttons for Register Flow */}
                                {isRegistering && step === 1 && (
                                    <button
                                        type="button"
                                        onClick={handleNextStep}
                                        className="relative group overflow-hidden w-full h-12 rounded-lg bg-brand-primary hover:brightness-95 transition-all duration-200 flex items-center justify-center"
                                    >
                                        <div className="relative flex items-center gap-2 z-10">
                                            <span className="text-nav-dark font-semibold text-sm">Próximo</span>
                                            <ArrowRight className="text-nav-dark" size={18} />
                                        </div>
                                    </button>
                                )}

                                {/* Navigation Buttons for Step 2 */}
                                {isRegistering && step === 2 && (
                                    <div className="flex gap-3">
                                        <button
                                            type="button"
                                            onClick={handlePrevStep}
                                            className="h-12 w-12 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors"
                                        >
                                            <ArrowLeft size={20} className="text-slate-600" />
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={isLoading}
                                            className="relative flex-1 group overflow-hidden h-12 rounded-lg bg-brand-primary hover:brightness-95 transition-all duration-200 flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed"
                                        >
                                            <div className="relative flex items-center gap-2 z-10">
                                                {isLoading ? (
                                                    <Loader2 className="animate-spin text-nav-dark" size={20} />
                                                ) : (
                                                    <>
                                                        <span className="text-nav-dark font-semibold text-sm">Efetuar Cadastro</span>
                                                        <ArrowRight className="text-nav-dark" size={18} />
                                                    </>
                                                )}
                                            </div>
                                        </button>
                                    </div>
                                )}

                                {/* Login Button (Only when NOT registering) */}
                                {!isRegistering && (
                                    <>
                                        <div className="flex items-center gap-3 py-1">
                                            <div className="relative flex items-center">
                                                <input
                                                    id="remember"
                                                    type="checkbox"
                                                    className="peer h-5 w-5 cursor-pointer appearance-none rounded border border-gray-600 bg-app-bg checked:border-brand-primary checked:bg-brand-primary transition-all hover:border-brand-primary/50 focus:ring-2 focus:ring-brand-primary/25 focus:ring-offset-1"
                                                />
                                                <Check className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-nav-dark opacity-0 peer-checked:opacity-100" size={14} strokeWidth={4} />
                                            </div>
                                            <label htmlFor="remember" className="text-sm font-medium text-gray-400 cursor-pointer select-none">
                                                Mantenha-me conectado
                                            </label>
                                        </div>
                                        <button
                                            type="submit"
                                            disabled={isLoading}
                                            className="relative group overflow-hidden w-full h-12 rounded-lg bg-brand-primary hover:brightness-95 transition-all duration-200 flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed"
                                        >
                                            <div className="relative flex items-center gap-2 z-10">
                                                {isLoading ? (
                                                    <Loader2 className="animate-spin text-nav-dark" size={20} />
                                                ) : (
                                                    <>
                                                        <span className="text-nav-dark font-semibold text-sm">Iniciar Sessão</span>
                                                        <ArrowRight className="text-nav-dark" size={18} />
                                                    </>
                                                )}
                                            </div>
                                        </button>
                                    </>
                                )}
                            </form>

                            {/* Footer Request */}
                            <div className="text-center mt-2">
                                <p className="text-sm text-slate-500">
                                    {isRegistering ? "Já tem uma conta de analista? " : "Não tem uma conta de analista? "}
                                    <button
                                        onClick={toggleMode}
                                        className="text-white font-semibold hover:underline underline-offset-4"
                                    >
                                        {isRegistering ? "Iniciar Sessão" : "Criar Conta"}
                                    </button>
                                </p>
                            </div>
                        </>
                    )}
                </div>

                {/* Bottom decorative */}
                <div className="relative mt-8 text-center hidden lg:block">
                    <p className="text-[11px] text-slate-400 flex items-center justify-center gap-2">
                        <Shield size={10} />
                        Protegido por criptografia de ponta a ponta
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Login;
