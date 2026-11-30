import type { Editor } from '@tiptap/core';
import { DOMParser as DocumentParser } from '@tiptap/pm/model';
import { EditorState, TextSelection, type SelectionBookmark } from '@tiptap/pm/state';
import { closeHistory } from '@tiptap/pm/history';
import { sanitizeNoteHtml } from '../../utils/sanitizeHtml';
import { markdownToNoteHtml } from '../../utils/noteMarkup';

export interface SlashMatch { from: number; to: number; query: string }

export function noteSlashMatch(editor: Editor): SlashMatch | null {
    const { selection } = editor.state;
    if (!editor.isEditable || editor.view.composing || !selection.empty || !selection.$from.parent.isTextblock) return null;
    const { $from } = selection;
    const before = $from.parent.textBetween(0, $from.parentOffset, '\n', '\ufffc');
    const match = /(?:^|\s)\/([^\s/\ufffc]*)$/.exec(before);
    return match ? { from: $from.pos - match[1].length - 1, to: $from.pos, query: match[1] } : null;
}

/** Echoes of our own onChange never enter here. A genuine external document gets a fresh history. */
export function replaceNoteDocument(editor: Editor, html: string) {
    const container = document.createElement('div');
    container.innerHTML = sanitizeNoteHtml(html);
    const doc = DocumentParser.fromSchema(editor.schema).parse(container);
    editor.view.updateState(EditorState.create({ doc, plugins: editor.state.plugins }));
}

export function noteSelection(editor: Editor, range?: { from: number; to: number }): SelectionBookmark {
    return (range ? TextSelection.create(editor.state.doc, range.from, range.to) : editor.state.selection).getBookmark();
}

export function insertPlayerMention(editor: Editor, range: SlashMatch, id: number, label: string) {
    const { state, view } = editor;
    const mention = state.schema.nodes.playerMention.create({ playerId: id, label });
    const tr = closeHistory(state.tr).replaceWith(range.from, range.to, [mention, state.schema.text(' ')]);
    tr.setSelection(TextSelection.create(tr.doc, range.from + mention.nodeSize + 1));
    view.dispatch(tr.scrollIntoView());
    view.dispatch(closeHistory(view.state.tr));
    view.focus();
}

/** Insert through a fitted document slice, preserving text before/after the selection and list context. */
export function insertNoteFigure(editor: Editor, bookmark: SelectionBookmark, src: string, title: string) {
    const { state, view } = editor;
    const selection = bookmark.resolve(state.doc);
    const tr = closeHistory(state.tr).setSelection(selection);
    const figure = state.schema.nodes.noteFigure.create({ src, title, alt: title });
    tr.replaceSelectionWith(figure);
    // ProseMirror fits the block into paragraphs/list items and records the entire operation for undo.
    const after = tr.selection.to;
    const $after = tr.doc.resolve(after);
    if (!$after.parent.isTextblock) {
        tr.insert(after, state.schema.nodes.paragraph.create());
        tr.setSelection(TextSelection.create(tr.doc, after + 1));
    }
    view.dispatch(tr.scrollIntoView());
    view.dispatch(closeHistory(view.state.tr));
    view.focus();
}

export function pasteNoteContent(editor: Editor, text: string, html?: string) {
    const container = document.createElement('div');
    container.innerHTML = html ? sanitizeNoteHtml(html) : markdownToNoteHtml(text);
    const slice = DocumentParser.fromSchema(editor.schema).parseSlice(container, { preserveWhitespace: true });
    editor.view.dispatch(closeHistory(editor.state.tr).replaceSelection(slice).scrollIntoView());
}

