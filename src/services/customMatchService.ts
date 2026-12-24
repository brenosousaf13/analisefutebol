import { analysisService } from './analysisService';
import { apiFootballService } from './apiFootballService';
import { squadToBench } from '../utils/squadToBench';
import { goalkeeperMetadata } from '../utils/analysisMetadata';
import type { TeamOption } from '../types/teamOption';

export interface CustomMatchInput {
    home: TeamOption;
    away: TeamOption;
    /** Nome da competição (da lista acompanhada ou digitado). */
    competition: string;
    /** Temporada ("2026" ou "2025/26"). */
    season: string;
    /** AAAA-MM-DD */
    date: string;
    /** HH:MM, opcional. */
    time?: string;
}

export interface OneTeamInput {
    team: TeamOption;
    /** AAAA-MM-DD */
    date: string;
}

export interface CustomMatchResult {
    analysisId: string;
    /** Times cujo elenco a API não devolveu — a análise nasce com reservas vazios para eles. */
    missingSquads: string[];
}

/**
 * Cria uma análise a partir de dois times escolhidos à mão: o campo começa VAZIO
 * (nenhum titular) e o elenco completo de cada time fica na lista de reservas,
 * de onde o usuário escolhe os titulares.
 */
export async function createAnalysisFromTeams(input: CustomMatchInput): Promise<CustomMatchResult> {
    const { home, away } = input;
    // Uma falha em um elenco não derruba a criação: o usuário ainda consegue montar o time à mão.
    const [homeSquad, awaySquad] = await Promise.all([
        apiFootballService.getSquad(home.id).catch(() => []),
        apiFootballService.getSquad(away.id).catch(() => []),
    ]);

    const homeBench = squadToBench(homeSquad, true);
    const awayBench = squadToBench(awaySquad, false);
    const analysisId = await analysisService.createBlankAnalysis('analise_completa', {
        titulo: `${home.name} vs ${away.name}`,
        events: [{ type: '_meta', ...goalkeeperMetadata(homeBench, awayBench) }],
        matchId: null,
        matchDate: input.date,
        matchTime: input.time || undefined,
        competition: input.competition,
        homeTeam: home.name,
        awayTeam: away.name,
        homeTeamLogo: home.logo,
        awayTeamLogo: away.logo,
        homeScore: 0,
        awayScore: 0,
        homePlayersDef: [],
        homePlayersOff: [],
        awayPlayersDef: [],
        awayPlayersOff: [],
        homeSubstitutes: homeBench,
        awaySubstitutes: awayBench,
    });
    await analysisService.setSeason(analysisId, input.season);

    return {
        analysisId,
        missingSquads: [
            ...(homeSquad.length === 0 ? [home.name] : []),
            ...(awaySquad.length === 0 ? [away.name] : []),
        ],
    };
}

/**
 * Análise de um time só (por exemplo, para estudar o modelo de jogo). O time ocupa o lado "casa":
 * campo vazio e o elenco completo na lista de reservas. O lado visitante nasce vazio, sem nome.
 * É assim que as telas reconhecem a análise de um time só (ver utils/singleTeam.ts).
 *
 * O campeonato e a temporada vêm da API (o principal que o time disputa agora). Se ela não
 * responder, a análise é criada sem eles.
 */
export async function createAnalysisFromTeam(input: OneTeamInput): Promise<CustomMatchResult> {
    const { team } = input;
    const [squad, competition] = await Promise.all([
        apiFootballService.getSquad(team.id).catch(() => []),
        apiFootballService.getTeamCompetition(team.id).catch(() => null),
    ]);

    const bench = squadToBench(squad, true);
    const analysisId = await analysisService.createBlankAnalysis('analise_completa', {
        titulo: `Análise de ${team.name}`,
        events: [{ type: '_meta', ...goalkeeperMetadata(bench) }],
        matchId: null,
        matchDate: input.date,
        competition: competition?.name,
        homeTeam: team.name,
        awayTeam: '',
        homeTeamLogo: team.logo,
        awayTeamLogo: '',
        homeScore: 0,
        awayScore: 0,
        homePlayersDef: [],
        homePlayersOff: [],
        awayPlayersDef: [],
        awayPlayersOff: [],
        homeSubstitutes: bench,
        awaySubstitutes: [],
    });
    await analysisService.setSeason(analysisId, competition?.season);

    return { analysisId, missingSquads: squad.length === 0 ? [team.name] : [] };
}
