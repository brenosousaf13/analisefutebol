import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ImagePlus, Link2 } from 'lucide-react';
import toast from 'react-hot-toast';
import type { SavedAnalysisSummary } from '../../services/analysisService';
import { createMedia, updateMedia, uploadMediaImage } from '../../services/libraryService';
import { formatDay, type LibraryMedia, type MidiaItem } from '../../utils/libraryModel';
import { parseVideoUrl } from '../../utils/mediaEmbed';
import { Modal } from './ui';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];

interface Props {
    /** Quando vem uma midia, a janela edita; senao, cria. */
    editing?: MidiaItem | null;
    partidas: SavedAnalysisSummary[];
    initialFile?: File | null;
    /** false quando a tabela de midias ainda nao existe no banco. */
    available: boolean;
    onClose: () => void;
    onSaved: (media?: LibraryMedia) => void;
}

function PartidaSelect({ value, onChange, partidas }: { value: string; onChange: (id: string) => void; partidas: SavedAnalysisSummary[] }) {
    return (
        <label className="z-field">
            <span>Ligar a uma partida (opcional)</span>
            <select className="z-input" value={value} onChange={e => onChange(e.target.value)}>
                <option value="">Sem ligação</option>
                {partidas.map(p => <option key={p.id} value={p.id}>{p.titulo} · {formatDay(p.created_at)}</option>)}
            </select>
        </label>
    );
}

export default function MediaDialog({ editing, partidas, initialFile, available, onClose, onSaved }: Props) {
    const [mode, setMode] = useState<'video' | 'imagem'>(initialFile ? 'imagem' : 'video');
    const [url, setUrl] = useState('');
    const [file, setFile] = useState<File | null>(initialFile ?? null);
    const [title, setTitle] = useState(editing?.title ?? '');
    const [partidaId, setPartidaId] = useState(editing?.analysisId ?? '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const video = useMemo(() => parseVideoUrl(url), [url]);
    const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

    const sorted = useMemo(() => [...partidas].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)), [partidas]);

    const pickFile = (next: File | null) => {
        setError(null);
        if (next && !IMAGE_TYPES.includes(next.type)) { setError('Formato não suportado. Use PNG, JPG, WEBP, GIF ou AVIF.'); return; }
        if (next && next.size > MAX_IMAGE_BYTES) { setError('Imagem muito grande. O limite é 5 MB.'); return; }
        setFile(next);
    };

    const canSave = editing ? title.trim().length > 0 : mode === 'video' ? !!video : !!file;

    const save = async () => {
        if (busy || !canSave) return;
        setBusy(true); setError(null);
        try {
            if (editing) {
                await updateMedia(editing.media.id, { title: title.trim(), analysisId: partidaId || null });
                toast.success('Mídia atualizada.');
                onSaved();
            } else if (mode === 'video' && video) {
                const created = await createMedia({
                    kind: 'video', url: video.watchUrl, provider: video.provider, thumbnailUrl: video.thumbnailUrl,
                    title: title.trim() || `Vídeo do ${video.provider === 'youtube' ? 'YouTube' : 'Vimeo'}`, analysisId: partidaId || null,
                });
                toast.success('Mídia adicionada.');
                onSaved(created);
            } else if (file) {
                const publicUrl = await uploadMediaImage(file);
                const created = await createMedia({
                    kind: 'image', url: publicUrl, thumbnailUrl: publicUrl,
                    title: title.trim() || file.name.replace(/\.[^.]+$/, '') || 'Imagem', analysisId: partidaId || null,
                });
                toast.success('Mídia adicionada.');
                onSaved(created);
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Não foi possível salvar. Tente de novo.');
            setBusy(false);
        }
    };

    return (
        <Modal
            title={editing ? 'Editar mídia' : 'Adicionar mídia'} onClose={busy ? () => undefined : onClose} labelledBy="lib-media-title"
            footer={(
                <>
                    <button type="button" className="z-btn ghost" onClick={onClose} disabled={busy}>Cancelar</button>
                    <button type="button" className="z-btn primary" onClick={save} disabled={busy || !canSave || (!available && !editing)}>
                        {busy && <span className="spin" aria-hidden="true" />}{busy ? 'Salvando…' : editing ? 'Salvar' : 'Adicionar'}
                    </button>
                </>
            )}
        >
            <div className="lib-form">
                {!available && !editing && (
                    <div className="z-alert warning" role="status">
                        <AlertTriangle size={18} />
                        <span>As mídias ainda não foram ativadas no banco de dados. Por enquanto não é possível adicionar.</span>
                    </div>
                )}

                {!editing && (
                    <div className="z-seg stretch" role="tablist" aria-label="Tipo de mídia">
                        <button type="button" role="tab" aria-selected={mode === 'video'} onClick={() => { setMode('video'); setError(null); }}><Link2 size={15} /> Link de vídeo</button>
                        <button type="button" role="tab" aria-selected={mode === 'imagem'} onClick={() => { setMode('imagem'); setError(null); }}><ImagePlus size={15} /> Imagem</button>
                    </div>
                )}

                {!editing && mode === 'video' && (
                    <div className={`z-field${url.trim() !== '' && !video ? ' err' : ''}`}>
                        <label htmlFor="lib-media-url">Link do vídeo</label>
                        <input id="lib-media-url" className="z-input" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" inputMode="url" autoComplete="off" spellCheck={false} data-initial-focus />
                        {url.trim() === '' && <small>Funciona com links do YouTube e do Vimeo. O vídeo toca dentro do Zona.</small>}
                        {url.trim() !== '' && !video && <small>Esse link não parece ser do YouTube ou do Vimeo.</small>}
                        {video && <small className="lib-hint-ok">{video.provider === 'youtube' ? 'YouTube' : 'Vimeo'} reconhecido.</small>}
                        {video?.thumbnailUrl && <img className="lib-media-thumb" src={video.thumbnailUrl} alt="" referrerPolicy="no-referrer" />}
                    </div>
                )}

                {!editing && mode === 'imagem' && (
                    <div className="z-field">
                        <span>Imagem</span>
                        <label className="lib-drop-zone">
                            {preview ? <img src={preview} alt="Prévia da imagem escolhida" /> : <><ImagePlus size={22} /><b>Escolher uma imagem</b><small className="z-hint">PNG, JPG, WEBP, GIF ou AVIF, até 5 MB</small></>}
                            <input type="file" accept={IMAGE_TYPES.join(',')} hidden onChange={e => pickFile(e.target.files?.[0] ?? null)} />
                        </label>
                    </div>
                )}

                <label className="z-field">
                    <span>Título{editing ? '' : ' (opcional)'}</span>
                    <input className="z-input" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder={mode === 'video' ? 'Ex.: Pressão pós-perda no 1º tempo' : 'Ex.: Bloco baixo do adversário'} autoComplete="off" data-initial-focus={editing ? true : undefined} />
                </label>

                <PartidaSelect value={partidaId} onChange={setPartidaId} partidas={sorted} />

                {error && <p className="z-error" role="alert">{error}</p>}
            </div>
        </Modal>
    );
}
