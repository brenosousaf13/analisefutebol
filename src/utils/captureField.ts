/**
 * Baixa o campinho visivel como PNG.
 *
 * O alvo e o elemento marcado com `data-field-capture` dentro do TacticalField,
 * para a imagem sair so com o campo — sem toolbar, colunas de time ou cabecalho.
 *
 * O html2canvas entra por import dinamico: sao ~200 kB que so fazem sentido
 * baixar quando o usuario realmente clica em exportar.
 */
export async function downloadFieldImage(
    target: HTMLElement | null,
    fileName: string,
): Promise<void> {
    const node = target ?? document.querySelector<HTMLElement>('[data-field-capture]');
    if (!node) throw new Error('Campo não encontrado para captura');

    const { default: html2canvas } = await import('html2canvas');
    // O html2canvas mede a linha de base das fontes numa div solta no <body>,
    // que herda o line-height 1.5 da página — e aí todo texto sai alguns
    // pixels abaixo do lugar no PNG (número fora do centro do botão, nome
    // escorregando para fora da etiqueta). Só durante a captura, essa div
    // de medição passa a usar line-height normal, como o texto real.
    // A mesma div usa uma <img> de 1px alinhada na linha de base como régua,
    // mas o reset do Tailwind deixa toda img como display:block: a régua cai
    // para a linha de baixo e o texto sai ~6px abaixo (número escorregando
    // para fora do quadrado). Ela volta a ser inline só durante a captura.
    const metricsFix = document.createElement('style');
    metricsFix.textContent = [
        'body > div[style*="visibility: hidden"] { line-height: normal !important; }',
        'body > div[style*="visibility: hidden"] > img { display: inline !important; }',
    ].join('\n');
    document.head.appendChild(metricsFix);
    let canvas: HTMLCanvasElement;
    try {
        canvas = await html2canvas(node, {
            backgroundColor: '#0B1111',
            scale: 2,
            useCORS: true,
        });
    } finally {
        metricsFix.remove();
    }

    const link = document.createElement('a');
    link.download = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

/** Nome de arquivo seguro a partir do confronto. */
export function fieldFileName(homeTeam: string, awayTeam: string, suffix?: string): string {
    const slug = [homeTeam, awayTeam && 'x', awayTeam, suffix]
        .filter(Boolean)
        .join('-')
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase();

    return `${slug || 'campinho'}.png`;
}
