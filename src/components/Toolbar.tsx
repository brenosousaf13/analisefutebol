import React from 'react';
import {
    Hand,
    MoveRight,
    Square,
    Palette,
    Eraser,
    FileText,
    Zap,
    Download,
    Save,
    Share2
} from 'lucide-react';

export type ToolType = 'select' | 'arrow' | 'rectangle' | 'line' | 'circle' | 'eraser' | 'text';

interface ToolbarProps {
    activeTool: ToolType;
    onToolChange: (tool: ToolType) => void;
    onOpenColorPicker: () => void;
    onOpenAnalysis: () => void;
    onOpenEvents: () => void;
    onSave: () => void;
    onExport: () => void;
    isSaving?: boolean;
    hasUnsavedChanges?: boolean;
    isExporting?: boolean;
    onShare?: () => void;
}

interface ToolButtonProps {
    icon: React.ReactNode;
    label: string;
    isActive?: boolean;
    onClick: () => void;
    isLoading?: boolean;
    badge?: boolean;
}

const ToolButton: React.FC<ToolButtonProps> = ({
    icon,
    label,
    isActive = false,
    onClick,
    isLoading = false,
    badge = false
}) => (
    <button
        type="button"
        onClick={onClick}
        disabled={isLoading}
        aria-pressed={isActive || undefined}
        className="z-tool relative"
        title={label}
        aria-label={label}
    >
        {isLoading ? <span className="z-spin sm" /> : icon}

        {/* Unsaved changes badge */}
        {badge && !isLoading && (
            <span className="absolute right-1 top-1 h-2 w-2 rounded-full" style={{ background: 'var(--warning)' }} aria-label="Alterações não salvas" />
        )}
    </button>
);

const Toolbar: React.FC<ToolbarProps> = ({
    activeTool,
    onToolChange,
    onOpenColorPicker,
    onOpenAnalysis,
    onOpenEvents,
    onSave,
    onExport,
    isSaving = false,
    hasUnsavedChanges = false,
    isExporting = false,
    onShare
}) => {
    return (
        <div className={`
            fixed z-30
            /* Mobile: Bottom bar horizontal */
            bottom-0 left-0 right-0 h-14
            flex flex-row items-center justify-start sm:justify-around
            bg-z-pop border-t border-z-edge backdrop-blur-xl
            px-2 pb-safe
            overflow-x-auto no-scrollbar
            
            /* Desktop: Sidebar lateral esquerda vertical */
            lg:bottom-auto lg:left-4 lg:right-auto lg:top-1/2 lg:-translate-y-1/2
            lg:h-auto lg:w-auto
            lg:flex-col lg:gap-1 lg:p-1.5 lg:rounded-lg lg:border lg:border-z-edge
            lg:shadow-z-2
            lg:overflow-visible
        `}>

            {/* Drawing Tools */}
            <div className="flex flex-row lg:flex-col gap-1 items-center shrink-0">
                <ToolButton
                    icon={<Hand size={18} />}
                    label="Seleção"
                    isActive={activeTool === 'select'}
                    onClick={() => onToolChange('select')}
                />
                <ToolButton
                    icon={<MoveRight size={18} />}
                    label="Seta"
                    isActive={activeTool === 'arrow'}
                    onClick={() => onToolChange('arrow')}
                />
                <ToolButton
                    icon={<Square size={18} />}
                    label="Área"
                    isActive={activeTool === 'rectangle'}
                    onClick={() => onToolChange('rectangle')}
                />
            </div>

            <div className="h-4 w-px bg-z-sep mx-1 lg:hidden shrink-0" />
            <div className="hidden lg:block h-px w-8 bg-z-sep my-1" />

            {/* Colors & Eraser */}
            <div className="flex flex-row lg:flex-col gap-1 items-center shrink-0">
                <ToolButton
                    icon={<Palette size={18} />}
                    label="Cores"
                    onClick={onOpenColorPicker}
                />
                <ToolButton
                    icon={<Eraser size={18} />}
                    label="Apagar"
                    isActive={activeTool === 'eraser'}
                    onClick={() => onToolChange('eraser')}
                />
            </div>

            <div className="h-4 w-px bg-z-sep mx-1 lg:hidden shrink-0" />
            <div className="hidden lg:block h-px w-8 bg-z-sep my-1" />

            {/* Analysis & Events */}
            <div className="flex flex-row lg:flex-col gap-1 items-center shrink-0">
                <ToolButton
                    icon={<FileText size={18} />}
                    label="Análise"
                    onClick={onOpenAnalysis}
                />
                <ToolButton
                    icon={<Zap size={18} />}
                    label="Eventos"
                    onClick={onOpenEvents}
                />
            </div>

            <div className="hidden lg:block h-px w-8 bg-z-sep my-1" />

            {/* Actions - Desktop mostly, on mobile Save is critical */}
            <div className="flex flex-row lg:flex-col gap-1 items-center">
                <div className="hidden lg:block">
                    <ToolButton
                        icon={<Download size={18} />}
                        label="Exportar"
                        onClick={onExport}
                        isLoading={isExporting}
                    />
                </div>
                <ToolButton
                    icon={<Share2 size={18} />}
                    label="Compartilhar"
                    onClick={onShare || (() => { })}
                />
                <ToolButton
                    icon={<Save size={18} />}
                    label="Salvar"
                    onClick={onSave}
                    isLoading={isSaving}
                    badge={hasUnsavedChanges}
                />
            </div>

            {/* Mobile Menu for hidden items? Or keep simple? keeping simple for now based on request */}
        </div>
    );
};

export default Toolbar;
