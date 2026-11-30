export const escapeNoteText = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const noteSearchKey = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Texto colado continua seguro, com os formatos Markdown suportados pelo editor. */
export function markdownToNoteHtml(text: string): string {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const inline = (value: string) => escapeNoteText(value).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    let list: 'ul' | 'ol' | null = null;
    let html = '';
    for (const line of lines) {
        const bullet = /^\s*[-*] (.*)$/.exec(line), numbered = /^\s*\d+\. (.*)$/.exec(line);
        const kind = bullet ? 'ul' : numbered ? 'ol' : null;
        if (list && list !== kind) { html += `</${list}>`; list = null; }
        if (kind) {
            if (!list) { html += `<${kind}>`; list = kind; }
            html += `<li>${inline((bullet ?? numbered)![1])}</li>`;
        } else {
            const heading = /^(#{1,3}) (.*)$/.exec(line);
            html += heading ? `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>` : `<p>${inline(line) || '<br>'}</p>`;
        }
    }
    return html + (list ? `</${list}>` : '');
}
