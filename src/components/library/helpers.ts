import type { LibraryItem, MidiaItem } from '../../utils/libraryModel';

export function initials(name?: string | null): string {
    const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return '?';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

export function providerLabel(media: MidiaItem['media']): string {
    if (media.kind === 'image') return 'Imagem';
    if (media.provider === 'youtube') return 'YouTube';
    if (media.provider === 'vimeo') return 'Vimeo';
    return 'Vídeo';
}

/** "Ligado a": de onde o item vem. */
export function linkedText(item: LibraryItem, partidaTitle?: (id: string) => string | undefined): string {
    if (item.kind === 'partida') return item.teams.join(', ');
    if (item.kind === 'anotacao') return item.playerName;
    return (item.analysisId && partidaTitle?.(item.analysisId)) || 'Sem ligação';
}

export function detailText(item: LibraryItem): string {
    if (item.kind === 'partida') return item.analysis.home_score + item.analysis.away_score > 0 ? `Placar ${item.analysis.home_score} × ${item.analysis.away_score}` : '';
    if (item.kind === 'midia') return providerLabel(item.media);
    return `${item.number ? `#${item.number} · ` : ''}${item.teamName}`;
}
