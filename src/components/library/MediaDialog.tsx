import { useEffect, useMemo, useState } from 'react';
import { ImagePlus, Link2 } from 'lucide-react';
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
        <label className="lib-field">
            <span>Ligar a uma partida (opcional)</span>
            <select className="lib-select" value={value} onChange={e => onChange(e.target.value)}>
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
        <Modal title={editing ? 'Editar mídia' : 'Adicionar mídia'} onClose={busy ? () => undefined : onClose} labelledBy="lib-media-title">
            {!available && !editing && <div className="lib-error-inline" style={{ marginTop: 8 }}>As mídias ainda não foram ativadas no banco de dados. Por enquanto não é possível adicionar.</div>}

            {!editing && (
                <div className="lib-modal-tabs" role="tablist" aria-label="Tipo de mídia">
                    <button type="button" role="tab" aria-selected={mode === 'video'} onClick={() => { setMode('video'); setError(null); }}><Link2 size={14} style={{ verticalAlign: -2 }} /> Link de vídeo</button>
                    <button type="button" role="tab" aria-selected={mode === 'imagem'} onClick={() => { setMode('imagem'); setError(null); }}><ImagePlus size={14} style={{ verticalAlign: -2 }} /> Imagem</button>
                </div>
            )}

            {!editing && mode === 'video' && (
                <label className="lib-field">
                    <span>Link do vídeo</span>
                    <input className="lib-input" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" inputMode="url" autoComplete="off" spellCheck={false} data-initial-focus />
                    {url.trim() === '' && <div className="lib-hint">Funciona com links do YouTube e do Vimeo. O vídeo toca dentro do Zona.</div>}
                    {url.trim() !== '' && !video && <div className="lib-hint is-error">Esse link não parece ser do YouTube ou do Vimeo.</div>}
                    {video && <div className="lib-hint is-ok">{video.provider === 'youtube' ? 'YouTube' : 'Vimeo'} reconhecido.</div>}
                    {video?.thumbnailUrl && <img src={video.thumbnailUrl} alt="" style={{ marginTop: 10, width: '100%', maxHeight: 170, objectFit: 'cover', borderRadius: 8 }} referrerPolicy="no-referrer" />}
                </label>
            )}

            {!editing && mode === 'imagem' && (
                <div className="lib-field">
                    <span style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500, color: 'var(--z-text-2)' }}>Imagem</span>
                    <label className="lib-drop-zone">
                        {preview ? <img src={preview} alt="Prévia da imagem escolhida" /> : <><ImagePlus size={22} /><b>Escolher uma imagem</b><small>PNG, JPG, WEBP, GIF ou AVIF, até 5 MB</small></>}
                        <input type="file" accept={IMAGE_TYPES.join(',')} hidden onChange={e => pickFile(e.target.files?.[0] ?? null)} />
                    </label>
                </div>
            )}

            <label className="lib-field">
                <span>Título{editing ? '' : ' (opcional)'}</span>
                <input className="lib-input" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder={mode === 'video' ? 'Ex.: Pressão pós-perda no 1º tempo' : 'Ex.: Bloco baixo do adversário'} autoComplete="off" data-initial-focus={editing ? true : undefined} />
            </label>

            <PartidaSelect value={partidaId} onChange={setPartidaId} partidas={sorted} />

            {error && <div className="lib-hint is-error" role="alert">{error}</div>}

            <div className="lib-modal-actions">
                <button type="button" className="lib-btn" onClick={onClose} disabled={busy}>Cancelar</button>
                <button type="button" className="lib-btn is-primary" onClick={save} disabled={busy || !canSave || (!available && !editing)}>
                    {busy ? 'Salvando…' : editing ? 'Salvar' : 'Adicionar'}
                </button>
            </div>
        </Modal>
    );
}