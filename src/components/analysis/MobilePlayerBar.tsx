import { ArrowLeftRight, Library, NotebookPen, Pencil, UserMinus, X } from 'lucide-react';
import type { Player } from '../../types/Player';

export type PlayerBarAction = 'bench' | 'swap' | 'notes' | 'library' | 'edit';

const ACTIONS: { action: PlayerBarAction; label: string; Icon: typeof X }[] = [
    { action: 'bench', label: 'Ao banco', Icon: UserMinus },
    { action: 'swap', label: 'Substituir', Icon: ArrowLeftRight },
    { action: 'notes', label: 'Anotar', Icon: NotebookPen },
    { action: 'library', label: 'Biblioteca', Icon: Library },
    { action: 'edit', label: 'Editar', Icon: Pencil },
];

/**
 * Barra do jogador no celular (z-pbar, escura nos dois temas porque fica sobre o campo): aparece no
 * lugar da paleta ao tocar numa peça (modo Mover). A peça escolhida fica com o contorno e a etiqueta
 * lima no campo. Ordem pedida pelo Lucas: Ao banco, Substituir, Anotar, Biblioteca, Editar.
 * `teamName`, `color` e `bgColor` continuam na assinatura por compatibilidade.
 */
export default function MobilePlayerBar({ player, hasBench, onAction, onClose }: {
    player: Player;
    teamName: string;
    color: string;
    bgColor: string;
    hasBench: boolean;
    onAction: (action: PlayerBarAction) => void;
    onClose: () => void;
}) {
    return <div role="region" aria-label={'Ações de ' + player.name} className="z-pbar z14-pbar">
        {ACTIONS.map(({ action, label, Icon }) => (
            <button key={action} type="button" disabled={action === 'swap' && !hasBench} onClick={() => onAction(action)} className="z14-pbar-act">
                <Icon size={18} />{label}
            </button>
        ))}
        <i aria-hidden className="z14-pbar-sep" />
        <button type="button" aria-label="Fechar ações do jogador" onClick={onClose} className="z14-pbar-act z14-pbar-close"><X size={18} /></button>
    </div>;
}
