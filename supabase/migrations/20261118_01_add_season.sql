-- Temporada da análise ("2026" no Brasil, "2025/26" na Europa).
-- Preenchida pela análise livre (obrigatória) e pelas análises criadas a partir de um jogo da
-- API-Football. A Biblioteca mostra "Campeonato · Temporada".
--
-- O app funciona sem esta coluna: analysisService detecta a ausência, não grava a temporada e
-- refaz a consulta sem ela. Rodar esta migration apenas habilita o campo.
-- Não altera nenhuma outra tabela nem a função save_analysis_v1 (que não mexe nesta coluna).

ALTER TABLE analyses ADD COLUMN IF NOT EXISTS season TEXT;
