import { useState, useEffect, useRef } from 'react';
import { X, Copy, Check, Globe, Link as LinkIcon, Lock } from 'lucide-react';
import { analysisService } from '../services/analysisService';
import toast from 'react-hot-toast';

interface ShareModalProps {
    isOpen: boolean;
    onClose: () => void;
    analysisId: string;
    existingShareToken?: string;
    analysisTitle: string;
}

export default function ShareModal({
    isOpen,
    onClose,
    analysisId,
    existingShareToken,
    analysisTitle
}: ShareModalProps) {
    const [shareToken, setShareToken] = useState<string | undefined>(existingShareToken);
    const [loading, setLoading] = useState(false);
    const [copied, setCopied] = useState(false);
    const downOnScrim = useRef(false);

    useEffect(() => {
        if (existingShareToken) {
            setShareToken(existingShareToken);
        }
    }, [existingShareToken]);

    // Esc fecha a janela.
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const shareUrl = shareToken
        ? `${window.location.origin}/s/${shareToken}`
        : '';

    const handleGenerateLink = async () => {
        setLoading(true);
        try {
            const token = await analysisService.generateShareLink(analysisId);
            setShareToken(token);
            toast.success('Link gerado');
        } catch (error) {
            console.error('Error generating link:', error);
            toast.error('Não deu para gerar o link. Tente de novo.');
        } finally {
            setLoading(false);
        }
    };

    const handleCopyLink = () => {
        if (!shareUrl) return;
        navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        toast.success('Link copiado');
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="z-modal-layer" role="presentation">
            <div
                className="z-scrim"
                onPointerDown={e => { downOnScrim.current = e.target === e.currentTarget; }}
                onClick={e => { if (downOnScrim.current && e.target === e.currentTarget) onClose(); }}
            />
            <div className="z-modal sm" role="dialog" aria-modal="true" aria-labelledby="share-title">
                <div className="mh">
                    <div className="min-w-0">
                        <h2 id="share-title">Compartilhar análise</h2>
                        <small className="truncate">{analysisTitle}</small>
                    </div>
                    <button type="button" onClick={onClose} className="z-ibtn sm close" aria-label="Fechar">
                        <X size={16} />
                    </button>
                </div>

                <div className="mb flex flex-col gap-4">
                    <p className="m-0">Quem tiver o link vê a análise em modo leitura. Ninguém consegue editar.</p>

                    {!shareToken ? (
                        <div className="z-empty max-w-none">
                            <span className="ic"><Lock size={22} /></span>
                            <b>Ainda sem link público</b>
                            <p>Gere o link para mandar a análise a quem não usa o Zona 14.</p>
                            <button type="button" onClick={handleGenerateLink} disabled={loading} className="z-btn primary">
                                {loading ? <><span className="spin" />Gerando link…</> : <><LinkIcon size={16} />Gerar link</>}
                            </button>
                        </div>
                    ) : (
                        <div className="z-field">
                            <label htmlFor="share-url">Link da análise</label>
                            <div className="flex gap-2">
                                <span className="z-input">
                                    <Globe size={16} />
                                    <input id="share-url" type="text" readOnly value={shareUrl} onFocus={e => e.currentTarget.select()} />
                                </span>
                                <button type="button" onClick={handleCopyLink} className="z-btn primary !h-11 shrink-0">
                                    {copied ? <><Check size={16} />Copiado</> : <><Copy size={16} />Copiar</>}
                                </button>
                            </div>
                            <small>O link é público, mas só para leitura.</small>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
