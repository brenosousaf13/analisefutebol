import { Extension, Node } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { noteFigureView } from './noteFigureView';
import { noteImageWidth } from '../../utils/noteImages';

/** Stored as the existing HTML link, but edited as one inline document node. */
const PlayerMention = Node.create({
    name: 'playerMention', group: 'inline', inline: true, atom: true, selectable: true,
    addAttributes() {
        return { playerId: { default: null }, label: { default: '' } };
    },
    parseHTML() {
        return [{ tag: 'a[data-player-id]', priority: 100,
            getAttrs: element => {
                const id = element.getAttribute('data-player-id');
                return id && /^\d+$/.test(id) ? { playerId: Number(id), label: element.textContent || 'Jogador' } : false;
            },
        }];
    },
    renderHTML({ node }) {
        return ['a', { href: `#jogador-${node.attrs.playerId}`, 'data-player-id': String(node.attrs.playerId), contenteditable: 'false' }, node.attrs.label];
    },
    renderText({ node }) { return node.attrs.label; },
});

/** A captioned image is one selectable block, never a figure nested in a paragraph. */
const NoteFigure = Node.create({
    name: 'noteFigure', group: 'block', atom: true, selectable: true, draggable: true,
    addAttributes() {
        return { src: { default: '' }, title: { default: '' }, alt: { default: '' }, width: { default: null } };
    },
    parseHTML() {
        return [
            { tag: 'figure', priority: 100, getAttrs: element => {
                const img = element.querySelector('img');
                if (!img?.getAttribute('src')) return false;
                return { src: img.getAttribute('src'), alt: img.getAttribute('alt') || '', title: element.querySelector('figcaption')?.textContent || img.getAttribute('title') || img.getAttribute('alt') || '', width: noteImageWidth(element.getAttribute('data-note-width')) };
            } },
            // Preserve images from notes saved before captions were introduced.
            { tag: 'img[src]', getAttrs: element => ({ src: element.getAttribute('src'), alt: element.getAttribute('alt') || '', title: element.getAttribute('title') || element.getAttribute('alt') || '' }) },
        ];
    },
    renderHTML({ node }) {
        const width = noteImageWidth(node.attrs.width);
        return ['figure', { contenteditable: 'false', ...(width !== null ? { 'data-note-width': width, style: `width: ${width}%` } : {}) },
            ['img', { src: node.attrs.src, alt: node.attrs.alt || node.attrs.title, title: node.attrs.title }],
            ...(node.attrs.title ? [['figcaption', {}, node.attrs.title]] : []),
        ];
    },
    addNodeView() { return noteFigureView; },
});

const NoteEditingKeys = Extension.create({
    name: 'noteEditingKeys', priority: 1100,
    addKeyboardShortcuts() {
        return { Backspace: () => {
            const { editor } = this;
            if (editor.commands.undoInputRule()) return true;
            const { empty, $from } = editor.state.selection;
            if (!empty || $from.parentOffset !== 0) return false;
            // At the first bullet, remove the bullet before ever joining a
            // preceding heading. Subsequent bullets retain native list joining.
            for (let depth = $from.depth; depth > 0; depth--) {
                if ($from.node(depth).type.name === 'listItem' && $from.index(depth - 1) === 0 && $from.index(depth) === 0) return editor.commands.liftListItem('listItem');
            }
            return false;
        } };
    },
});

export function noteEditorExtensions(placeholder = 'Escreva suas notas…') {
    return [
        StarterKit.configure({
            heading: { levels: [1, 2, 3] },
            code: false, codeBlock: false, horizontalRule: false, strike: false,
            // Existing links remain readable. Clicking inside the editor doesn't navigate away.
            link: { openOnClick: false, autolink: false, linkOnPaste: false },
            // Only atom blocks need a trailing paragraph. Adding one after a
            // heading also creates an extra transaction that breaks input-rule undo.
            trailingNode: { notAfter: ['paragraph', 'heading', 'bulletList', 'orderedList', 'blockquote'] },
        }),
        PlayerMention,
        NoteFigure,
        NoteEditingKeys,
        Placeholder.configure({ placeholder, showOnlyCurrent: false, includeChildren: false }),
    ];
}
