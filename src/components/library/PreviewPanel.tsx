import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Share2, X } from 'lucide-react';
import type { SavedAnalysisSummary } from '../../services/analysisService';
import { loadPartidaPreview, type PartidaPreview, type PitchPlayer } from '../../services/libraryService';
import { KIND_LABEL, formatDay, formatRelative, type AnotacaoItem, type LibraryItem, type MidiaItem, type PartidaItem } from '../../utils/libraryModel';
import { parseVideoUrl } from '../../utils/mediaEmbed';
import { playerNoteHtml } from '../../utils/playerNotes';
import { Crest, PlayerAvatar } from './ui';
import { providerLabel } from './helpers';
import { playerProfilePath, teamProfilePath, type Side } from '../../utils/profileModel';
import { ItemMenu, type MenuEntry } from './Menus';

/* ───────────── campo somente para leitura ───────────── */

/** `focus` marca um jogador só com um contorno lima (perfil do jogador); as cores do time continuam. */
export function PitchSvg({ home, away, homeColor, awayColor, focus }: {
    home: PitchPlayer[]; away: PitchPlayer[]; homeColor: string; awayColor: string;
    focus?: (player: PitchPlayer, side: Side) => boolean;
}) {
    const dot = (p: PitchPlayer, fill: string, key: string, side: Side) => {
        const x = Math.min(100, Math.max(0, p.x)) * 1.05, y = Math.min(100, Math.max(0, p.y)) * 0.68;
        return (
            <g key={key}>
                {focus?.(p, side) && <circle cx={x} cy={y} r="3.7" fill="none" stroke="var(--z-lime, #b8f03c)" strokeWidth="1" />}
                <circle cx={x} cy={y} r="2.5" fill={fill} stroke="#fff" strokeWidth=".5" />
                {p.number != null && <text x={x} y={y + 0.9} textAnchor="middle" fontSize="2.3" fontWeight="700" fill="#fff" stroke="#0007" strokeWidth=".25" paintOrder="stroke">{p.number}</text>}
            </g>
        );
    };
    return (
        <svg viewBox="0 0 105 68" role="img" aria-label="Campinho da cena">
            <g fill="none" stroke="#ffffffcc" strokeWidth=".4">
                <rect x="2" y="2" width="101" height="64" />
                <line x1="52.5" y1="2" x2="52.5" y2="66" />
                <circle cx="52.5" cy="34" r="8.5" />
                <rect x="2" y="13.5" width="16" height="41" /><rect x="87" y="13.5" width="16" height="41" />
                <rect x="2" y="24.5" width="5.5" height="19" /><rect x="97.5" y="24.5" width="5.5" height="19" />
            </g>
            {away.map(p => dot(p, awayColor, `a${p.id}`, 'away'))}
            {home.map(p => dot(p, homeColor, `h${p.id}`, 'home'))}
        </svg>
    );
}

/* ───────────── pecas comuns ───────────── */

interface PanelProps {
    item: LibraryItem;
    items: LibraryItem[];
    analysesById: Map<string, SavedAnalysisSummary>;
    menu: MenuEntry[];
    previewCache: Map<string, PartidaPreview>;
    onClose: () => void;
    onSelectKey: (key: string) => void;
    onOpenEditor: (analysisId: string) => void;
    onShare: (analysisId: string) => void;
    onEditMedia: (item: MidiaItem) => void;
    /** No perfil de um time: o lado dele em cada análise. A prévia mostra só as notas desse lado. */
    sideOf?: (analysisId: string) => Side | undefined;
}

function Head({ tag, onClose }: { tag: string; onClose: () => void }) {
    return (
        <div className="lib-panel-head">
            <button type="button" className="lib-icon-btn lib-panel-back" onClick={onClose} aria-label="Voltar para a lista"><ArrowLeft size={18} /></button>
            <span className="lib-pill">{tag}</span>
            <span className="spacer" />
            <button type="button" className="lib-icon-btn lib-panel-close" onClick={onClose} aria-label="Fechar prévia"><X size={18} /></button>
        </div>
    );
}

function PartidaLink({ analysis, onClick }: { analysis: SavedAnalysisSummary; onClick: () => void }) {
    return (
        <button type="button" className="lib-linkcard" onClick={onClick}>
            <span style={{ display: 'flex', gap: 4 }}>
                <Crest logo={analysis.home_team_logo} name={analysis.home_team_name} size={28} />
                <Crest logo={analysis.away_team_logo} name={analysis.away_team_name} size={28} />
            </span>
            <span style={{ minWidth: 0 }}>
                <span className="t" style={{ display: 'block' }}>{analysis.titulo}</span>
                <span className="s">{[analysis.competition, analysis.season, formatDay(analysis.created_at)].filter(Boolean).join(' · ')}</span>
            </span>
        </button>
    );
}

/* ───────────── partida ───────────── */

function usePartidaPreview(id: string, cache: Map<string, PartidaPreview>) {
    const [state, setState] = useState<{ id: string; status: 'ready' | 'error'; data?: PartidaPreview } | null>(null);
    const hit = cache.get(id);
    useEffect(() => {
        if (cache.has(id)) return;
        let cancelled = false;
        loadPartidaPreview(id)
            .then(data => { cache.set(id, data); if (!cancelled) setState({ id, status: 'ready', data }); })
            .catch(() => { if (!cancelled) setState({ id, status: 'error' }); });
        return () => { cancelled = true; };
    }, [id, cache]);
    if (hit) return { status: 'ready' as const, data: hit };
    if (state && state.id === id) return state;
    return { status: 'loading' as const, data: undefined };
}

function TeamLink({ name, logo }: { name: string; logo?: string | null }) {
    const to = teamProfilePath({ name, logo });
    return to ? <Link className="lib-team-link" to={to}>{name}</Link> : <span className="lib-team-link">{name}</span>;
}

function PartidaPanel({ item, items, menu, previewCache, onClose, onSelectKey, onOpenEditor, onShare, sideOf }: PanelProps & { item: PartidaItem }) {
    const a = item.analysis;
    const side = sideOf?.(a.id);
    const preview = usePartidaPreview(a.id, previewCache);
    const [scene, setScene] = useState(0);
    const current = preview.data?.scenes[Math.min(scene, (preview.data?.scenes.length ?? 1) - 1)];
    const linkedMedia = items.filter((i): i is MidiaItem => i.kind === 'midia' && i.analysisId === a.id);

    return (
        <>
            <Head tag="Partida" onClose={onClose} />
            <div className="lib-panel-body">
                {preview.status === 'loading' && <div className="lib-skel" style={{ aspectRatio: '105 / 68' }} aria-label="Carregando campinho" />}
                {preview.status === 'error' && <div className="lib-error-inline">Não foi possível carregar o campinho desta análise.</div>}
                {preview.status === 'ready' && current && (
                    <>
                        <div className="lib-pitchbox"><PitchSvg home={current.home} away={current.away} homeColor={preview.data!.homeColor} awayColor={preview.data!.awayColor} /></div>
                        {preview.data!.scenes.length > 1 && (
                            <div className="lib-scenes" role="group" aria-label="Cenas">
                                {preview.data!.scenes.map((s, i) => (
                                    <button key={s.id ?? 'base'} type="button" className="lib-scene" aria-pressed={i === scene} onClick={() => setScene(i)}>{s.title}</button>
                                ))}
                            </div>
                        )}
                    </>
                )}
                <div className="lib-match-line">
                    <Crest logo={a.home_team_logo} name={a.home_team_name} size={30} />
                    <span className="t">{a.home_score + a.away_score > 0 ? `${a.home_score} × ${a.away_score}` : '×'}</span>
                    <Crest logo={a.away_team_logo} name={a.away_team_name} size={30} />
                </div>
                <div className="lib-match-names">
                    <TeamLink name={a.home_team_name} logo={a.home_team_logo} />
                    {a.away_team_name && <TeamLink name={a.away_team_name} logo={a.away_team_logo} />}
                </div>
                <h2 className="lib-h2" style={{ marginTop: 10 }}>{a.titulo}</h2>
                <div className="lib-sub">{[a.competition, a.season, formatDay(a.created_at), `editada ${formatRelative(a.updated_at)}`].filter(Boolean).join(' · ')}</div>

                {(() => {
                    const note = side ? preview.data?.sideNotes[side] : preview.data?.collectiveNote;
                    return note ? <><div className="lib-label">Notas coletivas</div><div className="lib-text">{note}</div></> : null;
                })()}

                {item.players.length > 0 && (
                    <>
                        <div className="lib-label">Jogadores com anotação</div>
                        <div className="lib-people">
                            {item.players.map(name => {
                                const note = items.find((i): i is AnotacaoItem => i.kind === 'anotacao' && i.analysisId === a.id && i.playerName === name);
                                return (
                                    <button key={name} type="button" className="lib-person" style={{ border: 0 }} onClick={() => note && onSelectKey(note.key)}>
                                        <PlayerAvatar playerId={note?.playerId ?? 0} name={name} />{name}
                                    </button>
                                );
                            })}
                        </div>
                    </>
                )}

                {linkedMedia.length > 0 && (
                    <>
                        <div className="lib-label">Mídias ligadas</div>
                        {linkedMedia.map(m => (
                            <button key={m.key} type="button" className="lib-other" onClick={() => onSelectKey(m.key)}>
                                <span className="t">{m.title}</span><span className="s">{providerLabel(m.media)}</span>
                            </button>
                        ))}
                    </>
                )}
            </div>
            <div className="lib-panel-foot">
                <button type="button" className="lib-btn is-primary" onClick={() => onOpenEditor(a.id)}>Abrir análise</button>
                <button type="button" className="lib-btn" onClick={() => onShare(a.id)}><Share2 size={15} /> Compartilhar</button>
                <ItemMenu entries={menu} name={a.titulo} up />
            </div>
        </>
    );
}

/* ───────────── anotacao ───────────── */

function teamOf(a: SavedAnalysisSummary, teamName: string) {
    return a.away_team_name === teamName ? { name: a.away_team_name, logo: a.away_team_logo } : { name: a.home_team_name, logo: a.home_team_logo };
}

function AnotacaoPanel({ item, items, analysesById, onClose, onSelectKey, onOpenEditor }: PanelProps & { item: AnotacaoItem }) {
    const analysis = item.analysisId ? analysesById.get(item.analysisId) : undefined;
    const others = items
        .filter((i): i is AnotacaoItem => i.kind === 'anotacao' && i.playerKey === item.playerKey && i.key !== item.key)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, 3);
    return (
        <>
            <Head tag="Anotação" onClose={onClose} />
            <div className="lib-panel-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <PlayerAvatar playerId={item.playerId} name={item.playerName} large />
                    <div style={{ minWidth: 0 }}>
                        <h2 className="lib-h2"><Link className="lib-profile-link" to={playerProfilePath({ playerId: item.playerId, name: item.playerName }, analysis ? teamOf(analysis, item.teamName) : { name: item.teamName })}>{item.playerName}</Link></h2>
                        <div className="lib-sub">{item.number ? `#${item.number} · ` : ''}<TeamLink name={item.teamName} logo={analysis ? teamOf(analysis, item.teamName).logo : undefined} /></div>
                    </div>
                </div>
                <div className="lib-sub" style={{ marginTop: 14 }}>Escrita em {formatDay(item.createdAt)} · análise editada {formatRelative(item.updatedAt)}</div>
                <div className="lib-text note-content" style={{ marginTop: 10 }} dangerouslySetInnerHTML={{ __html: playerNoteHtml(item.noteHtml) }} />

                {analysis && (<><div className="lib-label">Ligada a</div><PartidaLink analysis={analysis} onClick={() => onSelectKey(`partida:${analysis.id}`)} /></>)}

                {others.length > 0 && (
                    <>
                        <div className="lib-label">Outras anotações sobre {item.playerName}</div>
                        {others.map(o => (
                            <button key={o.key} type="button" className="lib-other" onClick={() => onSelectKey(o.key)}>
                                <span className="t">{o.title}</span><span className="s">{formatDay(o.createdAt)}</span>
                            </button>
                        ))}
                    </>
                )}
            </div>
            <div className="lib-panel-foot">
                {item.analysisId && <button type="button" className="lib-btn is-primary" onClick={() => onOpenEditor(item.analysisId!)}>Abrir na análise</button>}
            </div>
        </>
    );
}

/* ───────────── midia ───────────── */

function MidiaPanel({ item, analysesById, menu, onClose, onSelectKey, onEditMedia }: PanelProps & { item: MidiaItem }) {
    const m = item.media;
    const video = m.kind === 'video' ? parseVideoUrl(m.url) : null;
    const analysis = item.analysisId ? analysesById.get(item.analysisId) : undefined;
    return (
        <>
            <Head tag={m.kind === 'image' ? 'Imagem' : 'Vídeo'} onClose={onClose} />
            <div className="lib-panel-body">
                <div className="lib-media-frame">
                    {video ? (
                        <iframe
                            key={video.embedUrl} src={video.embedUrl} title={m.title} loading="lazy"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
                            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
                        />
                    ) : m.kind === 'image' ? <img src={m.url} alt={m.title} /> : <div className="lib-ph-video">Vídeo indisponível</div>}
                </div>
                <h2 className="lib-h2" style={{ marginTop: 14 }}>{m.title}</h2>
                <div className="lib-sub">{providerLabel(m)} · enviado em {formatDay(m.created_at)}</div>

                <div className="lib-label">Ligada a</div>
                {analysis
                    ? <PartidaLink analysis={analysis} onClick={() => onSelectKey(`partida:${analysis.id}`)} />
                    : <button type="button" className="lib-btn" onClick={() => onEditMedia(item)}>Ligar a uma partida</button>}
            </div>
            <div className="lib-panel-foot">
                <a className="lib-btn is-primary" style={{ justifyContent: 'center', textDecoration: 'none', flex: 1 }} href={video?.watchUrl ?? m.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink size={15} /> {m.kind === 'image' ? 'Abrir imagem' : `Abrir no ${providerLabel(m)}`}
                </a>
                <ItemMenu entries={menu} name={m.title} up />
            </div>
        </>
    );
}

export default function PreviewPanel(props: PanelProps) {
    const { item } = props;
    return (
        <aside className="lib-panel" aria-label={`Prévia: ${KIND_LABEL[item.kind]}`}>
            {item.kind === 'partida' && <PartidaPanel {...props} item={item} />}
            {item.kind === 'anotacao' && <AnotacaoPanel {...props} item={item} />}
            {item.kind === 'midia' && <MidiaPanel {...props} item={item} />}
        </aside>
    );
}