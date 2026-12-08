import React, { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { X, Plus, Tag } from 'lucide-react';

interface TagInputProps {
    tags: string[];
    onTagsChange: (tags: string[]) => void;
    placeholder?: string;
    readOnly?: boolean;
}

export function TagInput({ tags = [], onTagsChange, placeholder = "Adicionar tag", readOnly = false }: TagInputProps) {
    const [inputValue, setInputValue] = useState('');

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && inputValue.trim()) {
            e.preventDefault();
            if (!tags.includes(inputValue.trim())) {
                const newTags = [...tags, inputValue.trim()];
                if (typeof onTagsChange === 'function') {
                    onTagsChange(newTags);
                }
            }
            setInputValue('');
        }
    };

    const addTag = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (inputValue.trim()) {
            if (!tags.includes(inputValue.trim())) {
                const newTags = [...tags, inputValue.trim()];
                if (typeof onTagsChange === 'function') {
                    onTagsChange(newTags);
                }
            }
            setInputValue('');
        }
    };

    const removeTag = (tagToRemove: string) => {
        if (typeof onTagsChange === 'function') {
            onTagsChange(tags.filter(tag => tag !== tagToRemove));
        }
    };

    return (
        <div className="w-full">
            <div className="flex flex-wrap gap-2 mb-2">
                {tags.map((tag, index) => (
                    <span
                        key={index}
                        className="z-chip"
                    >
                        <Tag size={14} />
                        {tag}
                        {!readOnly && (
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); removeTag(tag); }}
                                className="x -mr-1 grid h-5 w-5 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-inherit hover:bg-z-fill-hover"
                                aria-label={`Remover tag ${tag}`}
                            >
                                <X className="w-3 h-3 pointer-events-none" />
                            </button>
                        )}
                    </span>
                ))}
            </div>

            {!readOnly && (
                <div className="z-input sm">
                    <input
                        type="text"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={placeholder}
                        aria-label="Nova tag"
                    />
                    <button
                        type="button"
                        onMouseDown={addTag}
                        disabled={!inputValue.trim()}
                        className="z-ibtn sm -mr-2"
                        title="Adicionar tag"
                        aria-label="Adicionar tag"
                    >
                        <Plus size={16} className="pointer-events-none" />
                    </button>
                </div>
            )}
        </div>
    );
}
