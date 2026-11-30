/**
 * Reconhece links de video que o Zona consegue tocar dentro da propria pagina.
 * Hoje: YouTube e Vimeo. Funcao pura: nao faz nenhuma chamada de rede.
 */
export type VideoProvider = 'youtube' | 'vimeo';

export interface ParsedVideo {
    provider: VideoProvider;
    id: string;
    /** Endereco para colocar dentro de um <iframe>. */
    embedUrl: string;
    /** Miniatura quando o servico oferece uma sem precisar de chave (YouTube). */
    thumbnailUrl: string | null;
    /** Endereco original, para o usuario abrir no site do video. */
    watchUrl: string;
}

const YOUTUBE_ID = /^[\w-]{11}$/;

function toUrl(input: string): URL | null {
    const raw = input.trim();
    if (!raw || /\s/.test(raw)) return null;
    try {
        return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
        return null;
    }
}

/** Aceita "90", "1m30s", "1h2m3s". Devolve segundos (0 quando nao reconhece). */
function startSeconds(value: string | null): number {
    if (!value) return 0;
    if (/^\d+$/.test(value)) return Number(value);
    const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i.exec(value);
    if (!match || !match[0]) return 0;
    return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

export function parseVideoUrl(input: string): ParsedVideo | null {
    const url = toUrl(input);
    if (!url || !/^https?:$/.test(url.protocol)) return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    const parts = url.pathname.split('/').filter(Boolean);

    let youtubeId: string | null = null;
    if (host === 'youtu.be') youtubeId = parts[0] ?? null;
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
        if (url.pathname === '/watch') youtubeId = url.searchParams.get('v');
        else if (['embed', 'shorts', 'live', 'v'].includes(parts[0])) youtubeId = parts[1] ?? null;
    }
    if (youtubeId && YOUTUBE_ID.test(youtubeId)) {
        const start = startSeconds(url.searchParams.get('t') ?? url.searchParams.get('start'));
        const query = `rel=0&modestbranding=1${start ? `&start=${start}` : ''}`;
        return {
            provider: 'youtube',
            id: youtubeId,
            embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}?${query}`,
            thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
            watchUrl: `https://www.youtube.com/watch?v=${youtubeId}${start ? `&t=${start}s` : ''}`,
        };
    }

    let vimeoId: string | null = null;
    let vimeoHash: string | null = null;
    if (host === 'vimeo.com') {
        if (/^\d+$/.test(parts[0] ?? '')) {
            vimeoId = parts[0];
            vimeoHash = /^[a-f0-9]+$/i.test(parts[1] ?? '') ? parts[1] : url.searchParams.get('h');
        }
    } else if (host === 'player.vimeo.com' && parts[0] === 'video' && /^\d+$/.test(parts[1] ?? '')) {
        vimeoId = parts[1];
        vimeoHash = url.searchParams.get('h');
    }
    if (vimeoId) {
        const hash = vimeoHash && /^[a-f0-9]+$/i.test(vimeoHash) ? `?h=${vimeoHash}` : '';
        return {
            provider: 'vimeo',
            id: vimeoId,
            embedUrl: `https://player.vimeo.com/video/${vimeoId}${hash}`,
            thumbnailUrl: null,
            watchUrl: `https://vimeo.com/${vimeoId}${vimeoHash ? `/${vimeoHash}` : ''}`,
        };
    }

    return null;
}