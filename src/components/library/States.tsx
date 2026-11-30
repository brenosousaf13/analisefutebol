import { FileText, FilterX, Film, Library, NotebookPen, RefreshCw, SearchX } from 'lucide-react';
import type { TabKey } from '../../utils/libraryModel';
import { MasonryGrid } from './ui';

export function SkeletonList({ view }: { view: 'grade' | 'lista' }) {
    if (view === 'lista') {
        return (
            <div className="lib-table" aria-busy="true" aria-label="Carregando">
                {Array.from({ length: 8 }, (_, i) => (
                    <div key={i} className="lib-row" style={{ cursor: 'default' }}>
                        <span className="lib-col-check" /><div className="lib-skel" style={{ width: 48, height: 48 }} />
                        <div><div className="lib-skel" style={{ height: 14, width: `${50 + (i % 4) * 10}%` }} /><div className="lib-skel" style={{ height: 11, width: '30%', marginTop: 6 }} /></div>
                        <span className="lib-col-extra" /><span className="lib-col-extra" /><span className="lib-col-extra" /><span className="lib-col-extra" /><span />
                    </div>
                ))}
            </div>
        );
    }
    return (
        <MasonryGrid className="lib-grid" aria-busy="true" aria-label="Carregando">
            {Array.from({ length: 8 }, (_, i) => (
                <li key={i} className="lib-card" style={{ padding: 8, gap: 10 }}>
                    <div className="lib-skel" style={{ aspectRatio: '16 / 10' }} />
                    <div style={{ padding: '0 6px 6px' }}><div className="lib-skel" style={{ height: 14, width: '80%' }} /><div className="lib-skel" style={{ height: 11, width: '50%', marginTop: 8 }} /></div>
                </li>
            ))}
        </MasonryGrid>
    );
}

function Empty({ icon, title, text, children }: { icon: React.ReactNode; title: string; text: string; children?: React.ReactNode }) {
    return (
        <div className="lib-empty" role="status">
            <div className="ico">{icon}</div>
            <h3>{title}</h3>
            <p>{text}</p>
            {children && <div className="row">{children}</div>}
        </div>
    );
}

export function EmptyAll({ onNewAnalysis, onNewMedia }: { onNewAnalysis: () => void; onNewMedia: () => void }) {
    return (
        <Empty icon={<Library size={24} />} title="Sua Biblioteca está vazia" text="Análises, mídias e anotações que você criar aparecem aqui.">
            <button type="button" className="lib-btn is-primary" onClick={onNewAnalysis}>Nova análise</button>
            <button type="button" className="lib-btn" onClick={onNewMedia}>Adicionar mídia</button>
        </Empty>
    );
}

export function EmptyTab({ tab, mediaAvailable, onNewAnalysis, onNewMedia }: { tab: TabKey; mediaAvailable: boolean; onNewAnalysis: () => void; onNewMedia: () => void }) {
    if (tab === 'partidas') {
        return <Empty icon={<FileText size={24} />} title="Nenhuma partida ainda" text="Crie uma análise de partida para ela aparecer aqui."><button type="button" className="lib-btn is-primary" onClick={onNewAnalysis}>Nova análise</button></Empty>;
    }
    if (tab === 'midias') {
        return mediaAvailable
            ? <Empty icon={<Film size={24} />} title="Nenhuma mídia ainda" text="Cole o link de um vídeo ou envie uma imagem."><button type="button" className="lib-btn is-primary" onClick={onNewMedia}>Adicionar mídia</button></Empty>
            : <Empty icon={<Film size={24} />} title="Mídias ainda não ativadas" text="As mídias ainda não foram ativadas no banco de dados. Assim que forem, os vídeos e imagens aparecem aqui." />;
    }
    return <Empty icon={<NotebookPen size={24} />} title="Nenhuma anotação de jogador ainda" text="As anotações aparecem aqui quando você escreve uma nota sobre um jogador dentro de uma análise." />;
}

export function NoResults({ query, onClear }: { query: string; onClear: () => void }) {
    return (
        <Empty icon={<SearchX size={24} />} title={query.trim().length >= 2 ? `Nada encontrado para “${query.trim()}”` : 'Nada encontrado'} text="Tente outro nome ou retire algum filtro.">
            <button type="button" className="lib-btn" onClick={onClear}><FilterX size={15} /> Limpar busca e filtros</button>
        </Empty>
    );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
    return (
        <Empty icon={<RefreshCw size={24} />} title="Não foi possível carregar a Biblioteca" text="Verifique a conexão e tente de novo.">
            <button type="button" className="lib-btn is-primary" onClick={onRetry}>Tentar de novo</button>
        </Empty>
    );
}