/**
 * Análise de um time só (análise livre "Um time"): o time ocupa o lado da casa e o lado
 * visitante é gravado sem nome. Nada que lembre um adversário deve aparecer nela.
 */
export function isSingleTeam(awayTeam: string | null | undefined): boolean {
    return !awayTeam?.trim();
}
