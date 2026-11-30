import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import TeamNotesModal from '../../src/components/analysis/TeamNotesModal';
import PlayerEditModal from '../../src/components/PlayerEditModal';
import CoachNotesModal from '../../src/components/CoachNotesModal';
import type { Player } from '../../src/types/Player';
import '../../src/index.css';

export function NotesFixture() {
    const params = new URLSearchParams(location.search);
    const [value, setValue] = useState(params.get('content') || '');
    const [colors, setColors] = useState({ background: '#090909', foreground: '#FFFFFF' });
    const [open, setOpen] = useState(true);
    const [coachNote, setCoachNote] = useState(params.get('content') || '');
    const [player, setPlayer] = useState<Player>({ id: 1, name: 'Gustavo Scarpa', number: 14, photo: '/__notes-player.svg', position: { x: 32, y: 40 }, note: params.get('content') || '' });
    useEffect(() => {
        const external = (event: Event) => setValue((event as CustomEvent<string>).detail);
        document.addEventListener('notes-external-content', external);
        return () => document.removeEventListener('notes-external-content', external);
    }, []);
    return <>
        <button onClick={() => setOpen(true)}>Abrir notas</button>
        <output id="notes-value" hidden>{params.has('coach') ? coachNote : value}</output>
        {open && params.has('coach') ? <CoachNotesModal coachName="Abel Ferreira" teamName="Palmeiras" teamLogo="/__notes-team.svg" teamBgColor="#005E36" note={coachNote} onChange={setCoachNote} onClose={() => setOpen(false)} readOnly={params.has('readonly')} /> : open && params.has('player') ? <PlayerEditModal player={player} isOpen currentAnalysisId="current" team={{ name: 'Palmeiras', logo: '/__notes-team.svg' }} teamBgColor="#005E36" onSave={setPlayer} onChange={next => { setPlayer(next); setValue(next.note || ''); }} onClose={() => setOpen(false)} readOnly={params.has('readonly')}
            benchPlayers={[{ id: 2, name: 'Bernard', number: 11, position: { x: 50, y: 50 } }]} onSubstitute={() => {}} onSendToBench={() => {}}
        /> : open && <TeamNotesModal teamName="Atlético-MG" teamLogo="/__notes-team.svg" currentAnalysisId="current" teamColor={colors.foreground} teamBgColor={colors.background} value={value} onChange={setValue} onColorsChange={setColors} onClose={() => setOpen(false)} readOnly={params.has('readonly')}
            players={[
                { id: 1, name: 'Gustavo Scarpa', number: 10, position: { x: 30, y: 40 }, note: 'Recebe entre linhas. Boa bola parada.' },
                { id: 2, name: 'Bernard', number: 11, position: { x: 40, y: 70 }, note: 'Ataca o corredor esquerdo.' },
                { id: 3, name: 'Hulk', number: 9, position: { x: 50, y: 50 }, note: 'Protege a bola de costas para a marcação.' },
            ]}
        />}
    </>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><NotesFixture /></StrictMode>);
