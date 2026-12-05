import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import type { SavedAnalysisSummary } from '../../services/analysisService';
import { getPublicLink } from '../../services/libraryService';

/** Abrir no editor e copiar o link público, como na Biblioteca. */
export function useAnalysisActions(analysesById: Map<string, SavedAnalysisSummary>) {
    const navigate = useNavigate();
    const openEditor = useCallback((id: string) => {
        const tipo = analysesById.get(id)?.tipo;
        navigate(tipo === 'analise_completa' ? `/analysis-complete/saved/${id}` : `/analysis/saved/${id}`);
    }, [analysesById, navigate]);
    const share = useCallback(async (id: string) => {
        try {
            await navigator.clipboard.writeText(await getPublicLink(id));
            toast.success('Link copiado.');
        } catch {
            toast.error('Não foi possível copiar o link.');
        }
    }, []);
    return { openEditor, share };
}
