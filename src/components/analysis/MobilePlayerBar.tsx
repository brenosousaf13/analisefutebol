import { ArrowLeftRight, Library, NotebookPen, Pencil, UserMinus, X } from 'lucide-react';
import type { Player } from '../../types/Player';
import PlayerBadge from './PlayerBadge';

export type PlayerBarAction = 'bench' | 'swap' | 'notes' | 'library' | 'edit';

const ACTIONS: { action: PlayerBarAction; label: string; Icon: typeof X }[] = [
    { action: 'bench', label: 'Ao banco', Icon: UserMinus },
    { action: 'swap', label: 'Substituir', Icon: ArrowLeftRight },
    { action: 'notes', label: 'Anotar', Icon: NotebookPen },
    { action: 'library', label: 'Biblioteca', Icon: Library },
    { action: 'edit', label: 'Editar', Icon: Pencil },
];

/**
 * Barra do jogador no celular: aparece no lugar da paleta ao tocar numa peça (modo Mover).
 * Ordem pedida pelo Lucas: Ao banco, Substituir, Anotar, Biblioteca, Editar.
 */
export default function MobilePlayerBar({ player, teamName, color, bgColor, hasBench, onAction, onClose }: {
    player: Player;
    teamName: string;
    color: string;
    bgColor: string;
    hasBench: boolean;
    onAction: (action: PlayerBarAction) => void;
    onClose: () => void;
}) {
    return <div role="region" aria-label={'Ações de ' + player.name} className="z14-playerbar">
        <div className="flex items-center gap-2.5 px-1">
            <PlayerBadge number={player.number} color={color} bgColor={bgColor} size={34} />
            <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-bold leading-tight">{player.name}</div>
                <div className="truncate text-xs text-content-muted">{teamName} · em campo</div>
            </div>
            <button type="button" aria-label="Fechar ações do jogador" onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-content-secondary transition-colors active:bg-surface-hover"><X size={18} /></button>
        </div>
        <div className="z14-playerbar-acts">
            {ACTIONS.map(({ action, label, Icon }) => (
                <button key={action} type="button" disabled={action === 'swap' && !hasBench} onClick={() => onAction(action)} className="z14-playerbar-act">
                    <Icon size={19} />{label}
                </button>
            ))}
        </div>
    </div>;
}
