export interface Player {
    id: number;
    name: string;
    number: number;
    position: {
        x: number; // 0-100%
        y: number; // 0-100%
    };
    isManual?: boolean;
    note?: string;
    photo?: string;
    color?: string; // Legacy
    backgroundColor?: string;
    borderColor?: string;
    isStarter?: boolean;
    /** Posição real vinda da API-Football (G). Não vai para o banco: fica em events._meta.goalkeeperIds. */
    isGoalkeeper?: boolean;
}
