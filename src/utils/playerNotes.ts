import type { Player } from '../types/Player';
import type { AnalysisBoard } from '../services/analysisService';
import { markdownToNoteHtml } from './noteMarkup.ts';
import { sanitizeNoteHtml } from './sanitizeHtml';

/** Older player notes are plain text; new ones share the team's HTML format. */
export function playerNoteHtml(note?: string | null): string {
    if (!note) return '';
    const html = /<(?:p|div|h[123]|ul|ol|li|strong|b|em|i|figure|img|a|blockquote)(?:\s|>)/i.test(note) ? note : markdownToNoteHtml(note);
    return sanitizeNoteHtml(html);
}

export function updatePlayerDetails(list: Player[], player: Player): Player[] {
    return list.map(original => original.id === player.id
        ? { ...original, name: player.name, number: player.number, note: player.note, ...(player.photo ? { photo: player.photo } : {}) }
        : original);
}

type Groups = Pick<AnalysisBoard, 'homePlayersDef' | 'homePlayersOff' | 'awayPlayersDef' | 'awayPlayersOff' | 'homeSubstitutes' | 'awaySubstitutes'>;
export function updatePlayerGroupDetails<T extends Groups>(groups: T, player: Player): T {
    return { ...groups,
        homePlayersDef: updatePlayerDetails(groups.homePlayersDef, player), homePlayersOff: updatePlayerDetails(groups.homePlayersOff, player),
        awayPlayersDef: updatePlayerDetails(groups.awayPlayersDef, player), awayPlayersOff: updatePlayerDetails(groups.awayPlayersOff, player),
        homeSubstitutes: updatePlayerDetails(groups.homeSubstitutes, player), awaySubstitutes: updatePlayerDetails(groups.awaySubstitutes, player),
    };
}
