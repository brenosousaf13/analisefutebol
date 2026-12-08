import React, { useState } from 'react';
import { X, Shield, Swords, Tag } from 'lucide-react';
import { TagInput } from './TagInput';

interface AnalysisSidebarProps {
    isOpen: boolean;
    onClose: () => void;

    // Team Info
    homeTeamName: string;
    awayTeamName: string;

    // Home Notes
    homeDefensiveNotes: string;
    homeOffensiveNotes: string;
    onHomeDefensiveNotesChange: (notes: string) => void;
    onHomeOffensiveNotesChange: (notes: string) => void;

    // Away Notes
    awayDefensiveNotes: string;
    awayOffensiveNotes: string;
    onAwayDefensiveNotesChange: (notes: string) => void;
    onAwayOffensiveNotesChange: (notes: string) => void;

    autoSaveStatus?: 'idle' | 'saving' | 'saved' | 'error';
    readOnly?: boolean;

    // Tags
    tags: string[];
    onTagsChange: (tags: string[]) => void;

    // Tab Control
    activeTab?: 'home' | 'away';
    onTabChange?: (tab: 'home' | 'away') => void;
}

const AnalysisSidebar: React.FC<AnalysisSidebarProps> = ({
    isOpen,
    onClose,
    homeTeamName,
    awayTeamName,

    homeDefensiveNotes,
    homeOffensiveNotes,
    onHomeDefensiveNotesChange,
    onHomeOffensiveNotesChange,

    awayDefensiveNotes,
    awayOffensiveNotes,
    onAwayDefensiveNotesChange,
    onAwayOffensiveNotesChange,



    autoSaveStatus = 'idle',
    readOnly = false,

    tags,
    onTagsChange,

    activeTab: controlledActiveTab,
    onTabChange
}: AnalysisSidebarProps) => {
    const [localActiveTab, setLocalActiveTab] = useState<'home' | 'away'>('home');

    // Use controlled state if provided, otherwise local
    const activeTab = controlledActiveTab || localActiveTab;

    const handleTabChange = (tab: 'home' | 'away') => {
        if (onTabChange) {
            onTabChange(tab);
        } else {
            setLocalActiveTab(tab);
        }
    };

    const getStatusText = () => {
        switch (autoSaveStatus) {
            case 'saving': return 'Salvando…';
            case 'saved': return 'Salvo automaticamente';
            case 'error': return 'Não deu para salvar. Confira a conexão e tente de novo.';
            default: return 'Salvamento automático ligado';
        }
    };

    const isHome = activeTab === 'home';
    const textareaCls = 'z-input min-h-[400px] flex-1 !h-auto resize-none !p-4 leading-relaxed disabled:cursor-default';

    return (
        <div className={`fixed inset-0 z-modal ${isOpen ? 'visible' : 'invisible'}`}>
            {/* Overlay/Backdrop */}
            <div
                className={`z-scrim !absolute transition-opacity duration-slow ${isOpen ? 'opacity-100' : 'opacity-0'}`}
                onClick={onClose}
            />

            {/* Sidebar Panel */}
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="analysis-sidebar-title"
                className={`
                absolute top-0 left-0 bottom-0 w-full sm:w-[600px] lg:w-[800px] xl:w-[1100px] max-w-full sm:max-w-[calc(100vw-64px)]
                bg-z-pop border-r border-z-edge shadow-z-3 backdrop-blur-xl cursor-default text-z-text
                transform transition-transform duration-slow ease-in-out
                flex flex-col
                ${isOpen ? 'translate-x-0' : '-translate-x-full'}
            `}>

                {/* Header */}
                <div className="flex shrink-0 items-center justify-between border-b border-z-sep p-6">
                    <h2 id="analysis-sidebar-title" className="z-title">Análise tática</h2>
                    <button type="button" onClick={onClose} className="z-ibtn" aria-label="Fechar">
                        <X size={18} />
                    </button>
                </div>

                {/* Tags Section */}
                <div className="border-b border-z-sep px-6 py-4">
                    <h3 className="z-lbl m-0 mb-2 flex items-center gap-2">
                        <Tag size={12} />
                        Tags da análise
                    </h3>
                    <TagInput
                        tags={tags}
                        onTagsChange={onTagsChange}
                        placeholder="Adicionar tag (ex.: pressão alta)"
                        readOnly={readOnly}
                    />
                </div>

                {/* Team Switcher Tabs */}
                <div className="px-6 pt-4">
                    <div className="z-seg stretch" role="tablist" aria-label="Time">
                        <button type="button" role="tab" aria-selected={activeTab === 'home'} onClick={() => handleTabChange('home')}>
                            {homeTeamName}
                        </button>
                        <button type="button" role="tab" aria-selected={activeTab === 'away'} onClick={() => handleTabChange('away')}>
                            {awayTeamName}
                        </button>
                    </div>
                </div>

                {/* Content with scroll */}
                <div className="min-h-0 flex-1 overflow-y-auto p-6">
                    <div className="grid grid-cols-2 gap-6 h-full min-h-[600px]">

                        {/* Column 1: Defensive */}
                        <div className="flex flex-col gap-6">
                            <div className="flex flex-col h-full">
                                <h3 className="z-lbl m-0 mb-3 flex items-center gap-2">
                                    <Shield size={14} />
                                    Fase defensiva
                                </h3>
                                <textarea
                                    value={isHome ? homeDefensiveNotes : awayDefensiveNotes}
                                    onChange={(e) => isHome ? onHomeDefensiveNotesChange(e.target.value) : onAwayDefensiveNotesChange(e.target.value)}
                                    placeholder={`Padrões defensivos do ${isHome ? homeTeamName : awayTeamName}`}
                                    className={textareaCls}
                                    readOnly={readOnly}
                                    disabled={readOnly}
                                />
                            </div>
                        </div>

                        {/* Column 2: Offensive */}
                        <div className="flex flex-col gap-6">

                            {/* Offensive */}
                            <div className="flex flex-col h-full">
                                <h3 className="z-lbl m-0 mb-3 flex items-center gap-2">
                                    <Swords size={14} />
                                    Fase ofensiva
                                </h3>
                                <textarea
                                    value={isHome ? homeOffensiveNotes : awayOffensiveNotes}
                                    onChange={(e) => isHome ? onHomeOffensiveNotesChange(e.target.value) : onAwayOffensiveNotesChange(e.target.value)}
                                    placeholder={`Padrões ofensivos do ${isHome ? homeTeamName : awayTeamName}`}
                                    className={textareaCls}
                                    readOnly={readOnly}
                                    disabled={readOnly}
                                />
                            </div>

                        </div>
                    </div>
                </div>

                {/* Footer with save status */}
                <div className="shrink-0 border-t border-z-sep px-4 py-2 text-center">
                    <span className={`z-caption ${autoSaveStatus === 'error' && !readOnly ? '!text-z-danger' : ''}`}>
                        {readOnly ? 'Somente leitura' : getStatusText()}
                    </span>
                </div>
            </div>
        </div>
    );
};

export default AnalysisSidebar;
