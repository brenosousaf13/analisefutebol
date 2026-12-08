import React from 'react';
import { X } from 'lucide-react';
import { TEAM_COLORS } from './ui/ColorSelector';

interface ColorPickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    homeTeamName: string;
    awayTeamName: string;
    homeTeamColor: string;
    awayTeamColor: string;
    homeTeamBgColor: string;
    awayTeamBgColor: string;
    onHomeColorChange: (color: string) => void;
    onAwayColorChange: (color: string) => void;
    onHomeBgColorChange: (color: string) => void;
    onAwayBgColorChange: (color: string) => void;
}

/** Fileira de cores com a prévia do marcador (fundo = cor principal, número e borda = cor da borda). */
function Row({ label, bg, fg, value, onPick }: { label: string; bg: string; fg: string; value: string; onPick: (color: string) => void }) {
    return <div className="flex items-center gap-3">
        <span className="z-num shrink-0 !h-11 !w-11 text-[11px]" style={{ backgroundColor: bg, color: fg, borderColor: fg }}>{label}</span>
        <div className="flex flex-1 flex-wrap gap-2" role="radiogroup" aria-label={label}>
            {TEAM_COLORS.map(color => <button key={color} type="button" role="radio" aria-checked={value.toUpperCase() === color} aria-label={`${label} ${color}`} title={color}
                onClick={() => onPick(color)} className="z-swatch" style={{ backgroundColor: color }} />)}
        </div>
    </div>;
}

const ColorPickerModal: React.FC<ColorPickerModalProps> = ({
    isOpen, onClose, homeTeamName, awayTeamName, homeTeamColor, awayTeamColor, homeTeamBgColor, awayTeamBgColor,
    onHomeColorChange, onAwayColorChange, onHomeBgColorChange, onAwayBgColorChange,
}) => {
    if (!isOpen) return null;
    const team = (name: string, side: string, bg: string, fg: string, onBg: (c: string) => void, onFg: (c: string) => void) => <section className="space-y-3">
        <h4 className="z-lbl">{name} ({side})</h4>
        <Row label="Fundo" bg={bg} fg={fg} value={bg} onPick={onBg} />
        <Row label="Borda" bg={bg} fg={fg} value={fg} onPick={onFg} />
    </section>;
    return <div className="z-modal-layer">
        <div className="z-scrim" aria-hidden onClick={onClose} />
        <div role="dialog" aria-modal="true" aria-label="Cores dos times" className="z-modal sm">
            <div className="mh">
                <h3>Cores dos times</h3>
                <button type="button" aria-label="Fechar" onClick={onClose} className="z-ibtn sm"><X size={18} /></button>
            </div>
            <div className="mb space-y-6">
                {team(homeTeamName, 'Casa', homeTeamBgColor, homeTeamColor, onHomeBgColorChange, onHomeColorChange)}
                {team(awayTeamName, 'Visitante', awayTeamBgColor, awayTeamColor, onAwayBgColorChange, onAwayColorChange)}
            </div>
            <div className="mf">
                <button type="button" onClick={onClose} className="z-btn primary">Aplicar</button>
            </div>
        </div>
    </div>;
};

export default ColorPickerModal;
