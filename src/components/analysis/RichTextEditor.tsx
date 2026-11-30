import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import type { SelectionBookmark } from '@tiptap/pm/state';
import { ImagePlus, UserRound } from 'lucide-react';
import type { Player } from '../../types/Player';
import { sanitizeNoteHtml } from '../../utils/sanitizeHtml';
import { noteSearchKey } from '../../utils/noteMarkup';
import { uploadNoteImage } from '../../services/storageService';
import { noteEditorExtensions } from './noteEditorExtensions';
import { insertNoteFigure, insertPlayerMention, noteSelection, noteSlashMatch, pasteNoteContent, replaceNoteDocument, type SlashMatch } from './noteEditorCommands';
import NoteImageDialog from './NoteImageDialog';

interface Props {
    value: string;
    onChange: (html: string) => void;
    teamName: string;
    players?: Player[];
    onPlayerNote?: (id: number) => void;
    readOnly?: boolean;
    onError?: (message: string) => void;
    /** Texto do editor vazio. Cada modal diz o que dá para fazer ali. */
    placeholder?: string;
}
interface SlashMenu extends SlashMatch { x: number; y: number; selected: number }
type SlashOption = { type: 'image'; label: string } | { type: 'player'; label: string; player: Player };

/**
 * ProseMirror owns the document, selection and history. React only receives HTML
 * snapshots for the existing save format; it never rewrites the live editor DOM.
 */
export default function RichTextEditor({ value, onChange, teamName, players = [], onPlayerNote, readOnly = false, onError, placeholder }: Props) {
    const wrapperRef = useRef<HTMLDivElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const menuContainerRef = useRef<HTMLDivElement>(null);
    const imageSelection = useRef<SelectionBookmark | null>(null);
    const lastProp = useRef(value);
    const lastEmitted = useRef<string | null>(null);
    const dismissed = useRef<string | null>(null);
    const menuRef = useRef<SlashMenu | null>(null);
    const [menu, setMenu] = useState<SlashMenu | null>(null);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [initialContent] = useState(() => sanitizeNoteHtml(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const extensions = useMemo(() => noteEditorExtensions(placeholder), []);
    const menuId = useId();

    function showMenu(next: SlashMenu | null) {
        const previous = menuRef.current;
        menuRef.current = next;
        if (JSON.stringify(previous) !== JSON.stringify(next)) setMenu(next);
    }
    function optionsFor(query: string): SlashOption[] {
        const key = noteSearchKey(query);
        const image = !key || ['img', 'imagem', 'image'].some(name => name.startsWith(key));
        return [
            ...(image ? [{ type: 'image' as const, label: 'Imagem' }] : []),
            ...players.filter(player => noteSearchKey(player.name).includes(key)).slice(0, 7)
                .map(player => ({ type: 'player' as const, label: player.name, player })),
        ];
    }
    function refreshMenu(current: Editor) {
        if (!current.isInitialized || current.isDestroyed) { showMenu(null); return; }
        const match = noteSlashMatch(current);
        if (!match || !current.view.hasFocus() || imageSelection.current || dismissed.current === `${match.from}:${match.query}`) { showMenu(null); return; }
        const bounds = wrapperRef.current?.getBoundingClientRect();
        if (!bounds || !bounds.height) { showMenu(null); return; }
        const caret = current.view.coordsAtPos(match.to);
        const count = optionsFor(match.query).length;
        const selected = menuRef.current?.query === match.query ? Math.min(menuRef.current.selected, Math.max(0, count - 1)) : 0;
        showMenu({ ...match, selected,
            x: Math.max(8, Math.min(caret.left - bounds.left, bounds.width - 320)),
            y: Math.max(8, Math.min(caret.bottom - bounds.top + 8, bounds.height - Math.min(320, count * 44 + 16))),
        });
    }
    function chooseOption(current: Editor, index: number) {
        const active = menuRef.current;
        if (!active || !current.isEditable) return;
        const option = optionsFor(active.query)[index];
        if (!option) return;
        dismissed.current = `${active.from}:${active.query}`;
        showMenu(null);
        if (option.type === 'image') {
            // Keep /img until insertion succeeds. Canceling never deletes user text.
            imageSelection.current = noteSelection(current, active);
            fileRef.current?.click();
        } else insertPlayerMention(current, active, option.player.id, option.player.name);
    }
    function beginImage(current: Editor, file: File, position?: number) {
        if (!current.isEditable) return;
        imageSelection.current ??= noteSelection(current, position === undefined ? undefined : { from: position, to: position });
        showMenu(null);
        setImageFile(file);
    }
    function cancelImage() {
        const bookmark = imageSelection.current;
        imageSelection.current = null;
        setImageFile(null);
        if (editor && !editor.isDestroyed && bookmark) {
            editor.view.dispatch(editor.state.tr.setSelection(bookmark.resolve(editor.state.doc)));
            editor.view.focus();
        }
    }

    const editor = useEditor({
        extensions,
        content: initialContent,
        editable: !readOnly,
        shouldRerenderOnTransaction: false,
        editorProps: {
            attributes: { class: 'note-editor flex-1 outline-none', role: 'textbox', 'aria-multiline': 'true', 'aria-label': `Anotações de ${teamName}`, 'aria-autocomplete': 'list', spellcheck: 'true' },
            handleKeyDown(_view, event) {
                if (!editor?.isEditable || editor.view.composing || event.isComposing) return false;
                const active = menuRef.current;
                if (active && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(event.key)) {
                    const options = optionsFor(active.query);
                    if (!options.length && ['Enter', 'Tab'].includes(event.key)) { showMenu(null); return false; }
                    event.preventDefault(); event.stopPropagation();
                    if (event.key === 'Escape') { dismissed.current = `${active.from}:${active.query}`; showMenu(null); }
                    else if (event.key === 'Enter' || event.key === 'Tab') chooseOption(editor, active.selected);
                    else showMenu({ ...active, selected: (active.selected + (event.key === 'ArrowDown' ? 1 : -1) + Math.max(options.length, 1)) % Math.max(options.length, 1) });
                    return true;
                }
                if (active && event.key === ' ' && ['img', 'imagem'].includes(noteSearchKey(active.query))) {
                    event.preventDefault(); chooseOption(editor, 0); return true;
                }
                // Nested list shortcuts must run before the enclosing modal's focus trap.
                if (event.key === 'Tab' && editor.isActive('listItem')) {
                    const handled = event.shiftKey ? editor.commands.liftListItem('listItem') : editor.commands.sinkListItem('listItem');
                    if (handled) { event.preventDefault(); event.stopPropagation(); return true; }
                }
                return false;
            },
            handleClick(_view, _position, event) {
                const link = (event.target as Element).closest?.('a[data-player-id]');
                if (!link) return false;
                event.preventDefault();
                onPlayerNote?.(Number(link.getAttribute('data-player-id')));
                return true;
            },
            handlePaste(_view, event) {
                if (!editor?.isEditable || !event.clipboardData) return false;
                const file = Array.from(event.clipboardData.files).find(item => item.type.startsWith('image/'));
                event.preventDefault();
                if (file) beginImage(editor, file);
                else pasteNoteContent(editor, event.clipboardData.getData('text/plain'), event.clipboardData.getData('text/html') || undefined);
                return true;
            },
            handleDrop(view, event, _slice, moved) {
                if (!editor?.isEditable || moved) return false;
                const file = event.dataTransfer?.files[0];
                if (!file) return false;
                event.preventDefault();
                beginImage(editor, file, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
                return true;
            },
            transformPastedHTML: html => sanitizeNoteHtml(html),
        },
        onUpdate({ editor: current }) {
            const html = sanitizeNoteHtml(current.getHTML());
            lastEmitted.current = html;
            onChange(html);
        },
        onTransaction({ editor: current, transaction }) {
            if (transaction.docChanged && imageSelection.current) imageSelection.current = imageSelection.current.map(transaction.mapping);
            refreshMenu(current);
        },
        onBlur() { showMenu(null); },
    });

    useEffect(() => {
        if (editor && editor.isEditable === readOnly) editor.setEditable(!readOnly, false);
    }, [editor, readOnly]);
    useEffect(() => {
        const input = fileRef.current;
        input?.addEventListener('cancel', cancelImage);
        return () => input?.removeEventListener('cancel', cancelImage);
    });
    useEffect(() => {
        if (!editor || value === lastProp.current) return;
        lastProp.current = value;
        if (value === lastEmitted.current) return;
        // A restore/new document is distinct from a local keystroke echo.
        imageSelection.current = null;
        dismissed.current = null;
        showMenu(null);
        replaceNoteDocument(editor, value);
    }, [editor, value]);
    const options = menu ? optionsFor(menu.query) : [];
    useEffect(() => {
        if (!editor?.isInitialized || editor.isDestroyed) return;
        const dom = editor.view.dom;
        dom.setAttribute('aria-autocomplete', 'list');
        if (menu) {
            dom.setAttribute('aria-controls', menuId);
            if (options.length) dom.setAttribute('aria-activedescendant', `${menuId}-${menu.selected}`);
            else dom.removeAttribute('aria-activedescendant');
        } else {
            dom.removeAttribute('aria-controls');
            dom.removeAttribute('aria-activedescendant');
        }
        const list = menuContainerRef.current;
        const option = list?.querySelector<HTMLElement>('[aria-selected="true"]');
        if (list && option) {
            if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
            else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
        }
    }, [editor, menu, menuId, options.length]);

    return <div ref={wrapperRef} className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <EditorContent editor={editor} className="note-editor-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-5 text-base leading-7 text-content-primary sm:px-8 sm:py-8 [&_.note-editor]:mx-auto [&_.note-editor]:w-full [&_.note-editor]:max-w-[680px]"
            onScroll={() => { if (editor) refreshMenu(editor); }}
        />
        {menu && <div ref={menuContainerRef} id={menuId} role="listbox" aria-label="Inserir nas notas" className="absolute z-20 max-h-80 w-80 max-w-[calc(100%-16px)] overflow-y-auto rounded-card border border-line-strong bg-surface-raised p-1.5 shadow-pop" style={{ left: menu.x, top: menu.y }}>
            {options.length ? options.map((option, index) => <Fragment key={option.type === 'player' ? option.player.id : 'image'}>
                {(index === 0 || options[index - 1].type !== option.type) && <div role="presentation" className="px-2.5 pb-1 pt-2 text-[10.5px] font-bold uppercase tracking-[0.07em] text-content-muted">{option.type === 'image' ? 'Inserir' : 'Jogadores'}</div>}
                <button type="button" role="option" id={menuId + '-' + index} aria-selected={menu.selected === index} onMouseDown={event => event.preventDefault()} onClick={() => { if (editor) chooseOption(editor, index); }} className={'flex min-h-11 w-full items-center gap-3 rounded-control px-2.5 py-2 text-left text-sm ' + (menu.selected === index ? 'bg-surface-hover text-content-primary' : 'text-content-secondary hover:bg-surface-overlay')}>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control bg-surface-overlay text-content-secondary">{option.type === 'image' ? <ImagePlus size={17} /> : <UserRound size={17} />}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium text-content-primary">{option.label}</span>{option.type === 'image' && <span className="block text-xs text-content-muted">Enviar, colar ou arrastar</span>}</span>
                    {option.type === 'player' && <span className="ml-auto text-xs tabular-nums text-content-muted">#{option.player.number}</span>}
                </button>
            </Fragment>) : <p className="px-3 py-3 text-sm text-content-muted">Nenhum jogador encontrado.</p>}
        </div>}
        <input ref={fileRef} type="file" aria-label="Carregar imagem nas notas" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" className="hidden" onChange={event => {
            const file = event.target.files?.[0];
            if (file && editor) beginImage(editor, file);
            else cancelImage();
            event.target.value = '';
        }} />
        {imageFile && <NoteImageDialog file={imageFile} onClose={cancelImage} onInsert={async title => {
            if (!editor?.isEditable || !imageSelection.current) throw new Error('O documento mudou. Feche esta janela e insira a imagem novamente.');
            try {
                const url = await uploadNoteImage(imageFile);
                if (editor.isDestroyed || !imageSelection.current) throw new Error('O documento foi fechado. Abra a nota e insira a imagem novamente.');
                const bookmark = imageSelection.current;
                imageSelection.current = null;
                insertNoteFigure(editor, bookmark, url, title);
                setImageFile(null);
            } catch (error) { onError?.(error instanceof Error ? error.message : 'Não foi possível enviar a imagem.'); throw error; }
        }} />}
    </div>;
}
