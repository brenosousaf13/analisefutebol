import React, { useEffect } from 'react';
import { BookOpen, CalendarDays, Library, MousePointer2, PenLine, Share2, UserCog } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';

interface Section {
    id: string;
    title: string;
    icon: LucideIcon;
    intro: string;
    items: React.ReactNode[];
}

const SECTIONS: Section[] = [
    {
        id: 'inicio',
        title: 'Tela inicial',
        icon: CalendarDays,
        intro: 'A Home mostra os jogos de hoje e é o ponto de partida de toda análise.',
        items: [
            <><b>Jogos por campeonato.</b> Cada campeonato é um bloco; toque no cabeçalho para recolher. Os recolhidos ficam lembrados neste aparelho.</>,
            <><b>Filtros.</b> Todos, Ao vivo, Próximos e Encerrados mostram só a situação escolhida.</>,
            <><b>Escalação confirmada.</b> Perto do início do jogo, a tag avisa que a escalação oficial já saiu.</>,
            <><b>Criar a partir de um jogo.</b> Clique no jogo: a análise nasce com a escalação da API. Se ela ainda não saiu, o campo vem com o time padrão.</>,
            <><b>Quais ligas aparecem.</b> Em Minha conta &gt; Ligas você escolhe o que mostrar.</>,
        ],
    },
    {
        id: 'livre',
        title: 'Análise livre',
        icon: PenLine,
        intro: 'Para estudar um time ou montar qualquer confronto, sem depender da agenda.',
        items: [
            <><b>Um time</b> ou <b>Confronto</b> (dois times). Use o botão “+ Análise livre” no topo da Home (só “+” no celular).</>,
            <><b>Campeonato.</b> Com um time só, ele é preenchido sozinho. No confronto, informe o campeonato, a temporada e a data, para a Biblioteca ficar organizada.</>,
            <><b>Titulares.</b> O campo começa vazio com o elenco completo no banco: clique no jogador para colocá-lo em campo.</>,
        ],
    },
    {
        id: 'editor',
        title: 'Editor da partida',
        icon: MousePointer2,
        intro: 'O campo tático, onde a análise acontece.',
        items: [
            <><b>Mover jogadores.</b> Arraste a peça. No celular, toque na peça para abrir a barra com Ao banco, Substituir, Anotar, Biblioteca e Editar.</>,
            <><b>Ferramentas.</b> Seta (<kbd className="z-kbd">A</kbd>), linha (<kbd className="z-kbd">L</kbd>), retângulo (<kbd className="z-kbd">R</kbd>), círculo (<kbd className="z-kbd">O</kbd>), borracha (<kbd className="z-kbd">E</kbd>), bola (<kbd className="z-kbd">B</kbd>) e mover (<kbd className="z-kbd">V</kbd>). Os atalhos valem no computador.</>,
            <><b>Desfazer.</b> <kbd className="z-kbd">Ctrl</kbd> + <kbd className="z-kbd">Z</kbd> ou o botão da barra.</>,
            <><b>Setas ligadas ao jogador.</b> Uma seta que começa ou termina numa peça acompanha o jogador quando você o arrasta.</>,
            <><b>Cenas.</b> Use as abas acima do campo para criar momentos diferentes (ataque, bola parada, contra-ataque). Duplo clique ou toque longo renomeia ou exclui.</>,
            <><b>Substituições.</b> Clique com o botão direito na peça (ou no “⋯” da lista) para enviar ao banco, colocar em campo ou substituir.</>,
        ],
    },
    {
        id: 'notas',
        title: 'Anotações',
        icon: BookOpen,
        intro: 'Notas de equipe, de jogador e do técnico, com formatação.',
        items: [
            <><b>Onde.</b> Abra o time, o jogador ou o técnico para escrever. A anotação do técnico é salva a cada alteração.</>,
            <><b>Comandos.</b> Digite <kbd className="z-kbd">/</kbd> para títulos, listas, imagem (<kbd className="z-kbd">/img</kbd>, com título) e para citar um jogador pelo nome.</>,
            <><b>Biblioteca do time.</b> Na aba Biblioteca do modal você vê o que já anotou sobre aquele time ou jogador em outras partidas.</>,
        ],
    },
    {
        id: 'compartilhar',
        title: 'Salvar, baixar e compartilhar',
        icon: Share2,
        intro: 'Leve a análise para fora do app.',
        items: [
            <><b>Salvar.</b> O salvamento é manual. Se você sair com alterações, o app pergunta se quer salvar, voltar ou descartar.</>,
            <><b>Baixar.</b> Gera a imagem do campo da cena atual.</>,
            <><b>Compartilhar.</b> Cria um link público (só leitura) que qualquer pessoa abre, sem conta.</>,
        ],
    },
    {
        id: 'biblioteca',
        title: 'Biblioteca e perfis',
        icon: Library,
        intro: 'Todo o seu acervo em um lugar.',
        items: [
            <><b>Partidas, mídias e anotações.</b> Busque, filtre por time, jogador e campeonato, e alterne entre grade e lista.</>,
            <><b>Perfis.</b> Toque no nome de um time ou jogador para ver todas as análises sobre ele.</>,
            <><b>Busca no topo.</b> A mesma em todas as telas: digite um time ou jogador e vá direto ao perfil.</>,
        ],
    },
    {
        id: 'conta',
        title: 'Sua conta',
        icon: UserCog,
        intro: 'Disponível no menu da logo (celular) ou na sua foto (computador).',
        items: [
            <><b>Aparência.</b> Tema claro ou escuro.</>,
            <><b>Ligas.</b> Escolha quais campeonatos aparecem nos jogos de hoje.</>,
            <><b>Perfil.</b> Troque a foto e altere a senha.</>,
        ],
    },
];

const Guide: React.FC = () => {
    useEffect(() => { document.title = 'Guia do Zona 14'; }, []);

    return (
        <AppLayout>
            <div className="acc-doc guide">
                <h1 className="z-display">Guia do Zona 14</h1>
                <p className="z-body acc-lead">Tudo o que o Zona 14 faz, em poucos minutos de leitura.</p>
                <nav className="guide-toc" aria-label="Neste guia">
                    {SECTIONS.map(section => <a key={section.id} href={`#${section.id}`} className="z-chip">{section.title}</a>)}
                </nav>
                {SECTIONS.map(({ id, title, icon: Icon, intro, items }) => (
                    <section key={id} id={id} className="z-glass acc-card guide-section" aria-labelledby={`${id}-title`}>
                        <h2 id={`${id}-title`} className="z-title-s guide-title"><Icon size={18} aria-hidden="true" />{title}</h2>
                        <p className="z-caption acc-card-sub">{intro}</p>
                        <ul className="guide-list">
                            {items.map((item, index) => <li key={index}>{item}</li>)}
                        </ul>
                    </section>
                ))}
            </div>
        </AppLayout>
    );
};

export default Guide;
