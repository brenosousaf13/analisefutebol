import React, { useState, useEffect, useRef } from 'react';
import { Pencil, Check, X } from 'lucide-react';

interface CoachNameDisplayProps {
    coachName: string;
    onSave: (newName: string) => void;
    align?: 'left' | 'right' | 'center';
    readOnly?: boolean;
    placeholder?: string;
}

export const CoachNameDisplay: React.FC<CoachNameDisplayProps> = ({
    coachName,
    onSave,
    align = 'left',
    readOnly = false,
    placeholder = 'Nome do técnico'
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedName, setEditedName] = useState(coachName);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setEditedName(coachName);
    }, [coachName]);

    useEffect(() => {
        if (isEditing && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isEditing]);

    const handleSave = () => {
        if (editedName.trim() !== coachName) {
            onSave(editedName.trim());
        }
        setIsEditing(false);
    };

    const handleCancel = () => {
        setEditedName(coachName);
        setIsEditing(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') handleSave();
        if (e.key === 'Escape') handleCancel();
    };

    const getAlignmentClass = () => {
        switch (align) {
            case 'right': return 'flex-row-reverse';
            case 'center': return 'justify-center';
            default: return '';
        }
    };

    if (isEditing) {
        return (
            <div className={`flex items-center gap-2 ${getAlignmentClass()} z-glass !rounded-md p-1`}>
                <span className="z-lbl whitespace-nowrap pl-1">Técnico</span>
                <input
                    ref={inputRef}
                    type="text"
                    value={editedName}
                    onChange={(e) => setEditedName(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="z-input sm !w-40"
                    placeholder={placeholder}
                />
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={handleSave}
                        className="z-ibtn sm"
                        title="Salvar"
                        aria-label="Salvar"
                    >
                        <Check size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={handleCancel}
                        className="z-ibtn sm"
                        title="Cancelar"
                        aria-label="Cancelar"
                    >
                        <X size={14} />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div
            onDoubleClick={() => !readOnly && setIsEditing(true)}
            className={`group flex items-center gap-2 ${getAlignmentClass()} ${readOnly ? '' : 'cursor-pointer hover:bg-z-fill-hover'} rounded-sm px-2 py-1 transition-colors duration-fast`}
        >
            <span className="z-lbl">Técnico</span>
            <span className={`text-ui font-bold transition-colors ${coachName ? 'text-z-text-2 group-hover:text-z-text' : 'text-z-text-3'}`}>
                {coachName || placeholder}
            </span>
            {!readOnly && (
                <Pencil
                    size={12}
                    className="text-z-text-3 opacity-0 transition-opacity group-hover:opacity-100"
                />
            )}
        </div>
    );
};
