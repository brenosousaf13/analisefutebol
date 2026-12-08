import React, { useState, useEffect, useRef } from 'react';
import {
    X, Home, Users, Bold, Italic, Underline,
    List, Undo, Redo, AlertTriangle, CheckCircle
} from 'lucide-react';

interface NotesModalProps {
    isOpen: boolean;
    onClose: () => void;
    homeTeamName: string;
    awayTeamName: string;
    homeNotes: string;
    awayNotes: string;
    homeUpdatedAt?: string;
    awayUpdatedAt?: string;
    onSave: (team: 'home' | 'away', content: string) => void;
    saveStatus: 'saved' | 'saving' | 'error';
}

const NotesModal: React.FC<NotesModalProps> = ({
    isOpen,
    onClose,
    homeTeamName,
    awayTeamName,
    homeNotes,
    awayNotes,
    homeUpdatedAt,
    awayUpdatedAt,
    onSave,
    saveStatus
}) => {
    const [activeTab, setActiveTab] = useState<'home' | 'away'>('home');
    const [localContent, setLocalContent] = useState('');
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const [showCloseConfirmation, setShowCloseConfirmation] = useState(false);

    const editorRef = useRef<HTMLDivElement>(null);
    const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Initialize content when modal opens or tab changes
    useEffect(() => {
        if (isOpen) {
            const content = activeTab === 'home' ? homeNotes : awayNotes;
            setLocalContent(content);
            if (editorRef.current) {
                editorRef.current.innerHTML = content;
            }
            setHasUnsavedChanges(false);
        }
    }, [isOpen, activeTab, homeNotes, awayNotes]);

    // Handle Tab Switch with Auto-Save
    const handleTabSwitch = (newTab: 'home' | 'away') => {
        if (newTab === activeTab) return;

        // Force save current before switching
        if (hasUnsavedChanges) {
            onSave(activeTab, localContent);
        }

        setActiveTab(newTab);
    };

    // Auto-Save Logic
    const handleContentChange = () => {
        if (!editorRef.current) return;

        const newContent = editorRef.current.innerHTML;
        setLocalContent(newContent);
        setHasUnsavedChanges(true);

        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current);
        }

        saveTimeoutRef.current = setTimeout(() => {
            onSave(activeTab, newContent);
            setHasUnsavedChanges(false); // Optimistic
        }, 2000);
    };

    const handleFormat = (command: string, value?: string) => {
        document.execCommand(command, false, value);
        editorRef.current?.focus();
    };

    const handleClose = () => {
        if (hasUnsavedChanges) {
            setShowCloseConfirmation(true);
        } else {
            onClose();
        }
    };

    const confirmClose = () => {
        onClose();
        setShowCloseConfirmation(false);
    };

    if (!isOpen) return null;

    // Last Updated Display
    const currentUpdatedAt = activeTab === 'home' ? homeUpdatedAt : awayUpdatedAt;
    const formattedDate = currentUpdatedAt
        ? new Date(currentUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '';

    return (
        <div className="z-modal-layer" role="presentation">
            <div className="z-scrim" onClick={handleClose} />
            {/* Modal Container - Full width */}
            <div className="z-modal relative h-[90vh] max-h-[850px] !max-w-[1200px]" role="dialog" aria-modal="true" aria-labelledby="notes-modal-title">

                {/* Confirmation Overlay */}
                {showCloseConfirmation && (
                    <div className="absolute inset-0 z-layer-modal flex items-center justify-center p-4" style={{ background: 'var(--scrim)' }}>
                        <div className="z-pop flex max-w-sm flex-col gap-2 p-6 text-center" role="alertdialog" aria-labelledby="notes-unsaved-title">
                            <h3 id="notes-unsaved-title" className="z-title-s">Alterações não salvas</h3>
                            <p className="m-0 mb-4 text-z-text-2">Você tem alterações que ainda não foram salvas. Quer sair mesmo assim?</p>
                            <div className="flex justify-center gap-2">
                                <button type="button" onClick={() => setShowCloseConfirmation(false)} className="z-btn secondary">
                                    Continuar editando
                                </button>
                                <button type="button" onClick={confirmClose} className="z-btn danger">
                                    Sair sem salvar
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Header */}
                <div className="mh">
                    <h2 id="notes-modal-title">Notas da análise</h2>
                    <button type="button" onClick={handleClose} className="z-ibtn sm close" aria-label="Fechar">
                        <X size={16} />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex justify-center px-5 pb-4">
                    <div className="z-seg" role="tablist" aria-label="Time">
                        <button type="button" role="tab" aria-selected={activeTab === 'home'} onClick={() => handleTabSwitch('home')}>
                            <Home size={14} />
                            {homeTeamName}
                            <small>Casa</small>
                            {homeNotes && <span className="h-1.5 w-1.5 rounded-full bg-z-text-3" aria-label="Com anotação" />}
                        </button>
                        <button type="button" role="tab" aria-selected={activeTab === 'away'} onClick={() => handleTabSwitch('away')}>
                            <Users size={14} />
                            {awayTeamName}
                            <small>Visitante</small>
                            {awayNotes && <span className="h-1.5 w-1.5 rounded-full bg-z-text-3" aria-label="Com anotação" />}
                        </button>
                    </div>
                </div>

                {/* Toolbar */}
                <div className="flex justify-center px-5 pb-3">
                    <div className="z-tools border border-z-edge bg-z-fill" role="toolbar" aria-label="Formatação">
                        <ToolbarBtn icon={<Bold size={16} />} onClick={() => handleFormat('bold')} title="Negrito (Ctrl+B)" />
                        <ToolbarBtn icon={<Italic size={16} />} onClick={() => handleFormat('italic')} title="Itálico (Ctrl+I)" />
                        <ToolbarBtn icon={<Underline size={16} />} onClick={() => handleFormat('underline')} title="Sublinhado (Ctrl+U)" />
                        <span className="sep" aria-hidden="true" />
                        <ToolbarBtn label="H1" onClick={() => handleFormat('formatBlock', 'H3')} title="Título" />
                        <ToolbarBtn icon={<List size={16} />} onClick={() => handleFormat('insertUnorderedList')} title="Lista" />
                        <span className="sep" aria-hidden="true" />
                        <ToolbarBtn icon={<Undo size={16} />} onClick={() => handleFormat('undo')} title="Desfazer" />
                        <ToolbarBtn icon={<Redo size={16} />} onClick={() => handleFormat('redo')} title="Refazer" />
                    </div>
                </div>

                {/* Editor Area */}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-5 pb-5">
                    <div
                        className="z-input !h-auto min-h-0 flex-1 cursor-text !items-start overflow-y-auto !p-6"
                        onClick={() => editorRef.current?.focus()}
                    >
                        <div
                            ref={editorRef}
                            contentEditable
                            className="min-h-full w-full whitespace-pre-wrap leading-relaxed text-z-text outline-none empty:before:text-z-text-3 empty:before:content-[attr(data-placeholder)]"
                            onInput={handleContentChange}
                            // Note: placeholder attribute is not standard on div, utilized CSS empty:before trick
                            data-placeholder={`Escreva a análise do ${activeTab === 'home' ? homeTeamName : awayTeamName}`}
                            onKeyDown={(e) => {
                                if (e.key === 'b' && (e.ctrlKey || e.metaKey)) {
                                    e.preventDefault(); handleFormat('bold');
                                }
                                if (e.key === 'i' && (e.ctrlKey || e.metaKey)) {
                                    e.preventDefault(); handleFormat('italic');
                                }
                                if (e.key === 'u' && (e.ctrlKey || e.metaKey)) {
                                    e.preventDefault(); handleFormat('underline');
                                }
                            }}
                        />
                    </div>
                </div>

                {/* Footer */}
                <div className="mf !justify-between items-center">
                    <div className="z-caption flex items-center gap-2" aria-live="polite">
                        {saveStatus === 'saving' && (
                            <><span className="z-spin sm" /> Salvando…</>
                        )}
                        {saveStatus === 'saved' && (
                            <>
                                <CheckCircle size={14} /> Salvo automaticamente
                                {formattedDate && <span className="z-tnum">· {formattedDate}</span>}
                            </>
                        )}
                        {saveStatus === 'error' && (
                            <span className="flex items-center gap-2 font-bold text-z-danger">
                                <AlertTriangle size={14} /> Não deu para salvar. Confira a conexão.
                            </span>
                        )}
                    </div>

                    <button type="button" onClick={handleClose} className="z-btn secondary">
                        Fechar
                    </button>
                </div>
            </div>
        </div>
    );
};

const ToolbarBtn = ({ icon, label, onClick, title }: any) => (
    <button
        type="button"
        onClick={onClick}
        title={title}
        aria-label={title}
        className="z-tool"
    >
        {icon || <span className="text-caption font-extrabold">{label}</span>}
    </button>
);

export default NotesModal;
