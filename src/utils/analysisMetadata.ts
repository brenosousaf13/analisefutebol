export interface CoachNotes {
    home: string;
    away: string;
}

export function readAnalysisMetadata(events: readonly unknown[] = []): Record<string, unknown> {
    return events.reduce<Record<string, unknown>>((meta, event) => {
        if (event && typeof event === 'object' && 'type' in event && event.type === '_meta') {
            return { ...meta, ...event };
        }
        return meta;
    }, {});
}

export function readCoachNotes(metadata: Record<string, unknown>): CoachNotes {
    const value = metadata.coachNotes;
    const notes = value && typeof value === 'object' ? value as Record<string, unknown> : {};
    return {
        home: typeof notes.home === 'string' ? notes.home : '',
        away: typeof notes.away === 'string' ? notes.away : '',
    };
}

/** Ids dos goleiros (posição "G" da API-Football), guardados em events._meta sem mexer no schema. */
export function readGoalkeeperIds(metadata: Record<string, unknown>): Set<number> {
    const value = metadata.goalkeeperIds;
    return new Set(Array.isArray(value) ? value.filter((id): id is number => Number.isSafeInteger(id)) : []);
}

/** Metadados a gravar na criação: só os goleiros reais, com id da API. */
export function goalkeeperMetadata(...groups: Array<readonly { id: number; isGoalkeeper?: boolean }[]>): Record<string, unknown> {
    const ids = [...new Set(groups.flat().filter(p => p.isGoalkeeper && p.id > 0).map(p => p.id))];
    return ids.length ? { goalkeeperIds: ids } : {};
}

/** Preserva video e metadados antigos sem criar um evento visivel na linha do tempo. */
export function eventsWithMetadata<T extends { type?: string }>(events: readonly T[], metadata: Record<string, unknown>) {
    const merged = { ...readAnalysisMetadata(events), ...metadata, type: '_meta' };
    const visible = events.filter(event => event.type !== '_meta');
    return Object.keys(merged).length > 1 ? [...visible, merged] : visible;
}
