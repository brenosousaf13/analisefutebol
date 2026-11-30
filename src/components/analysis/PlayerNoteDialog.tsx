import type { Player } from '../../types/Player';
import type { TeamIdentity } from '../../utils/teamLibrary';
import PlayerEditModal from '../PlayerEditModal';

/** Nota do jogador em modo leitura. "stacked" quando abre por cima do modal do time (fundo mais leve). */
export default function PlayerNoteDialog({ player, team, teamBgColor, stacked = false, onClose }: { player: Player; team?: TeamIdentity; teamBgColor?: string; stacked?: boolean; onClose: () => void }) {
    return <PlayerEditModal player={player} isOpen readOnly stacked={stacked} onClose={onClose} onSave={() => {}} team={team} teamBgColor={teamBgColor ?? player.backgroundColor} />;
}
