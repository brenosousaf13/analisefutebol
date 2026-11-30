import { useEffect, type KeyboardEvent, type RefObject } from 'react';

export function useDialogFocus(ref: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        (ref.current?.querySelector<HTMLElement>('[data-initial-focus]') ?? ref.current)?.focus();
        return () => { if (previous?.isConnected) previous.focus(); };
    }, [ref]);
}

export function dialogKeyDown(e: KeyboardEvent, ref: RefObject<HTMLElement | null>, close: () => void) {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const visible = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href], [contenteditable="true"], [tabindex="0"]') ?? [])
        .filter(el => el.tabIndex >= 0 && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    const items = visible.filter(el => {
        if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || !el.name) return true;
        const group = visible.filter((item): item is HTMLInputElement => item instanceof HTMLInputElement && item.type === 'radio' && item.name === el.name);
        return el === (group.find(item => item.checked) ?? group[0]);
    });
    const first = items[0], last = items.at(-1);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || document.activeElement === ref.current)) { e.preventDefault(); first?.focus(); }
}
