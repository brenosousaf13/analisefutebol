import type { NodeViewRendererProps } from '@tiptap/core';
import type { NodeView } from '@tiptap/pm/view';
import { closeHistory } from '@tiptap/pm/history';
import { noteImageWidth } from '../../utils/noteImages';

/** Editor-only controls. The serialized HTML remains a normal figure/image/caption. */
export function noteFigureView({ node, editor, getPos }: NodeViewRendererProps): NodeView {
    let current = node;
    let editing = false;
    let gesture: { pointer: number; x: number; y: number; width: number; container: number; ratio: number } | null = null;
    const figure = document.createElement('figure');
    figure.className = 'note-figure';
    figure.contentEditable = 'false';
    const media = document.createElement('div'); media.className = 'note-figure-media';
    const img = document.createElement('img'); img.draggable = false;
    const handle = document.createElement('button');
    handle.type = 'button'; handle.className = 'note-figure-resize';
    handle.setAttribute('aria-label', 'Redimensionar imagem');
    handle.title = 'Arraste para redimensionar. Use as setas para ajustar.';
    handle.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 13 13 4M9 13l4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    const caption = document.createElement('figcaption');
    const label = document.createElement('span');
    const input = document.createElement('input');
    input.type = 'text'; input.maxLength = 160; input.className = 'note-figure-caption-input';
    input.setAttribute('aria-label', 'Legenda da imagem');
    const error = document.createElement('span'); error.className = 'note-figure-caption-error'; error.setAttribute('role', 'alert'); error.hidden = true;
    input.hidden = true;
    caption.append(label, input, error);
    media.append(img, handle); figure.append(media, caption);

    const commitAttrs = (attrs: Record<string, unknown>) => {
        const pos = getPos();
        if (typeof pos !== 'number' || editor.isDestroyed || !editor.isEditable) return;
        const live = editor.state.doc.nodeAt(pos);
        if (live?.type !== current.type) return;
        editor.view.dispatch(closeHistory(editor.state.tr).setNodeMarkup(pos, undefined, { ...live.attrs, ...attrs }));
        editor.view.dispatch(closeHistory(editor.state.tr));
    };
    const render = () => {
        if (img.getAttribute('src') !== current.attrs.src) img.src = current.attrs.src;
        img.alt = current.attrs.alt || current.attrs.title; img.title = current.attrs.title;
        const width = noteImageWidth(current.attrs.width);
        figure.style.width = width === null ? 'fit-content' : `${width}%`;
        if (width === null) figure.removeAttribute('data-note-width'); else figure.dataset.noteWidth = String(width);
        figure.dataset.editable = String(editor.isEditable);
        label.textContent = current.attrs.title || (editor.isEditable ? 'Adicionar legenda' : '');
        caption.tabIndex = editor.isEditable ? 0 : -1;
        if (editor.isEditable) { caption.setAttribute('role', 'button'); caption.setAttribute('aria-label', 'Editar legenda da imagem'); }
        else { caption.removeAttribute('role'); caption.removeAttribute('aria-label'); }
        handle.hidden = !editor.isEditable;
        handle.setAttribute('aria-valuetext', width === null ? 'Tamanho original' : `${width}%`);
    };
    const endCaption = (cancel = false) => {
        if (!editing) return;
        const title = input.value.trim();
        if (!cancel && !title) { error.textContent = 'A imagem precisa de um título.'; error.hidden = false; input.setAttribute('aria-invalid', 'true'); return; }
        editing = false; input.hidden = true; label.hidden = false; error.hidden = true; error.textContent = ''; input.removeAttribute('aria-invalid');
        if (!cancel && title !== current.attrs.title) commitAttrs({ title, alt: title });
        render();
    };
    const editCaption = () => {
        if (!editor.isEditable || editing) return;
        editing = true; input.value = current.attrs.title || ''; input.hidden = false; label.hidden = true;
        input.focus(); input.select();
    };
    caption.addEventListener('click', editCaption);
    caption.addEventListener('keydown', event => {
        if (event.target === input) {
            event.stopPropagation();
            if (event.key === 'Enter') { event.preventDefault(); endCaption(); if (!editing) caption.focus(); }
            if (event.key === 'Escape') { event.preventDefault(); endCaption(true); caption.focus(); }
        } else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); editCaption(); }
    });
    input.addEventListener('blur', () => endCaption());
    input.addEventListener('input', () => { error.hidden = true; error.textContent = ''; input.removeAttribute('aria-invalid'); });

    const cancelResize = () => { gesture = null; render(); };
    handle.addEventListener('pointerdown', event => {
        if (!editor.isEditable || event.button !== 0 || gesture) return;
        event.preventDefault(); event.stopPropagation();
        const rect = img.getBoundingClientRect();
        const container = figure.parentElement!.getBoundingClientRect();
        gesture = { pointer: event.pointerId, x: event.clientX, y: event.clientY, width: rect.width, container: container.width, ratio: rect.width / Math.max(rect.height, 1) };
        handle.setPointerCapture(event.pointerId);
        figure.classList.add('is-resizing');
    });
    handle.addEventListener('pointermove', event => {
        if (!gesture || gesture.pointer !== event.pointerId) return;
        const dx = event.clientX - gesture.x, dy = (event.clientY - gesture.y) * gesture.ratio;
        const width = Math.max(15, Math.min(100, (gesture.width + (Math.abs(dx) >= Math.abs(dy) ? dx : dy)) / gesture.container * 100));
        figure.style.width = `${width}%`;
    });
    handle.addEventListener('pointerup', event => {
        if (!gesture || gesture.pointer !== event.pointerId) return;
        gesture = null;
        const width = noteImageWidth(parseFloat(figure.style.width));
        figure.classList.remove('is-resizing');
        if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
        if (width !== null) commitAttrs({ width });
    });
    handle.addEventListener('pointercancel', cancelResize);
    handle.addEventListener('lostpointercapture', () => { if (gesture) cancelResize(); figure.classList.remove('is-resizing'); });
    const blur = () => { cancelResize(); figure.classList.remove('is-resizing'); };
    window.addEventListener('blur', blur);
    handle.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault(); event.stopPropagation();
        const container = figure.parentElement!.getBoundingClientRect().width;
        const width = noteImageWidth(current.attrs.width) ?? img.getBoundingClientRect().width / container * 100;
        commitAttrs({ width: event.key === 'Home' ? 15 : event.key === 'End' ? 100 : Math.max(15, Math.min(100, width + (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 10 : 2))) });
    });
    render();
    return {
        dom: figure,
        update(next) { if (next.type !== current.type) return false; current = next; if (!gesture) render(); return true; },
        stopEvent(event) { return event.target instanceof Element && Boolean(event.target.closest('button,figcaption')); },
        ignoreMutation() { return true; },
        destroy() { window.removeEventListener('blur', blur); gesture = null; },
    };
}
