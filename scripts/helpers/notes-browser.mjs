import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import { createServer, normalizePath } from 'vite';
import react from '@vitejs/plugin-react';

export async function startNotesBrowser() {
    const root = resolve(import.meta.dirname, '../..');
    const storagePath = normalizePath(join(root, 'src/services/storageService.ts'));
    const teamLibraryPath = normalizePath(join(root, 'src/services/teamLibraryService.ts'));
    const html = '<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module" src="/scripts/fixtures/notes-editor.tsx"></script></body></html>';
    const server = await createServer({ root, configFile: false, plugins: [
        { name: 'notes-fixture', enforce: 'pre',
            load(id) {
                if (normalizePath(id).split('?')[0] === normalizePath(join(root, 'src/services/playerLibraryService.ts'))) return `export async function getPlayerMatchLibrary(){
                    if(globalThis.__notesLibraryFail)throw new Error('Falha de teste');
                    return [
                        {id:'current',home_team_name:'Palmeiras',away_team_name:'Santos',opponent:'Santos',competition:'Brasileirão Série A',match_date:'2026-11-10',created_at:'2026-11-10',notes:[]},
                        {id:'previous',home_team_name:'Flamengo',away_team_name:'Palmeiras',opponent:'Flamengo',competition:'Copa do Brasil',match_date:'2026-11-04',created_at:'2026-11-04',notes:globalThis.__playerLibraryNoNotes?[]:[{scene:'Partida',note:'<h2>Boa construção</h2><p>Recebe entre linhas e acelera o passe.</p>'}]}
                    ];
                }`;
                if (normalizePath(id).split('?')[0] === teamLibraryPath) return `export async function getTeamMatchLibrary(){
                    if(globalThis.__teamLibraryFail)throw new Error('Falha de teste');
                    return [
                        {id:'current',side:'home',home_team_name:'Atlético-MG',away_team_name:'Santos',opponent:'Santos',opponentLogo:'/__notes-team.svg',competition:'Brasileirão Série A',match_date:'2026-11-10',created_at:'2026-11-10'},
                        {id:'previous',side:'away',home_team_name:'Flamengo',away_team_name:'Atlético-MG',opponent:'Flamengo',opponentLogo:'/__notes-team.svg',competition:'Copa do Brasil',match_date:'2026-11-04',created_at:'2026-11-04'},
                        {id:'older',side:'home',home_team_name:'Atlético-MG',away_team_name:'Cruzeiro',opponent:'Cruzeiro',opponentLogo:null,competition:null,match_date:'2026-10-20',created_at:'2026-10-20'}
                    ];
                }`;
                if (normalizePath(id).split('?')[0] !== storagePath) return;
                return `export async function uploadNoteImage(file) {
                    globalThis.__notesUploads = (globalThis.__notesUploads || 0) + 1;
                    if (globalThis.__notesUploadFail) throw new Error('Falha de envio. Tente novamente.');
                    return '/__notes-image.svg';
                }`;
            },
            configureServer(vite) {
                vite.middlewares.use(async (req, res, next) => {
                    if (req.url?.startsWith('/__notes-image.svg')) {
                        res.setHeader('Content-Type', 'image/svg+xml');
                        res.end('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="160"><rect width="600" height="160" fill="#284c39"/><text x="24" y="90" fill="white" font-size="24">Plano de jogo</text></svg>');
                    } else if (req.url?.startsWith('/__notes-team.svg')) {
                        res.setHeader('Content-Type', 'image/svg+xml');
                        res.end('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><path d="M12 8h72v44c0 22-36 38-36 38S12 74 12 52z" fill="#c8102e"/><path d="M12 8h72v14H12z" fill="#fff"/></svg>');
                    } else if (req.url?.startsWith('/__notes-player.svg')) {
                        res.setHeader('Content-Type', 'image/svg+xml');
                        res.end('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#1b3028"/><circle cx="48" cy="32" r="18" fill="#95b3a3"/><path d="M12 96V86a36 36 0 0 1 72 0v10" fill="#95b3a3"/></svg>');
                    } else if (req.url?.startsWith('/__notes-editor')) {
                        res.setHeader('Content-Type', 'text/html');
                        res.end(await vite.transformIndexHtml(req.url, html));
                    } else next();
                });
            },
        }, react(),
    ], server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
    await server.listen();
    const url = server.resolvedUrls.local[0];
    const profile = await mkdtemp(join(tmpdir(), 'zona14-notes-browser-'));
    const uploadPath = join(profile, 'notes-upload.png');
    await writeFile(uploadPath, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64'));
    const browser = spawn(process.env.NOTES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
        '--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
    ], { windowsHide: true, detached: true, stdio: 'ignore' });
    browser.unref();
    let debugPort;
    for (let attempt = 0; attempt < 100; attempt++) {
        try { debugPort = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); break; } catch { /* Edge writes the port when ready. */ }
        await new Promise(resolveWait => setTimeout(resolveWait, 100));
    }
    if (!debugPort) { await server.close(); throw new Error(`Edge did not create DevToolsActivePort in ${profile}`); }
    const origin = `http://127.0.0.1:${debugPort}`;
    const targets = await (await fetch(`${origin}/json/list`)).json();
    const socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
    await once(socket, 'open');
    let sequence = 0;
    const requests = new Map();
    const errors = [];
    socket.addEventListener('message', event => {
        const message = JSON.parse(event.data);
        const request = requests.get(message.id);
        if (request) { requests.delete(message.id); message.error ? request.reject(message.error) : request.resolve(message.result); }
        if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    });
    const send = (method, params = {}) => new Promise((resolveRequest, reject) => {
        const id = ++sequence;
        requests.set(id, { resolve: resolveRequest, reject });
        socket.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async expression => {
        const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
        return result.result.value;
    };
    const waitFor = expression => evaluate(`new Promise((resolve,reject)=>{let count=0;const timer=setInterval(()=>{if(${expression}){clearInterval(timer);resolve(true)}else if(count++>200){clearInterval(timer);reject('Timed out: '+${JSON.stringify(expression)}+' '+document.body.innerText.slice(0,300))}},50)})`);
    const key = async (name, modifiers = 0) => {
        const codes = { Enter: 13, Escape: 27, Tab: 9, Backspace: 8, Delete: 46, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35, ' ': 32 };
        const code = name === ' ' ? 'Space' : name.length === 1 ? `Key${name.toUpperCase()}` : name;
        const vk = codes[name] || name.toUpperCase().charCodeAt(0);
        await send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers, ...(!modifiers && name === ' ' ? { text: ' ' } : {}), ...(!modifiers && name === 'Enter' ? { text: '\r' } : {}) });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    };
    const type = async text => {
        // Real text input (not DOM mutation), with keyDown+text for spaces so
        // preventDefault/input rules behave as they do on a physical keyboard.
        for (const char of text) {
            if (char === ' ') await key(' ');
            else if (char === '\n') await key('Enter');
            else await send('Input.dispatchKeyEvent', { type: 'keyDown', key: char, text: char });
        }
    };
    const click = async selector => {
        const point = await evaluate(`(()=>{const element=document.querySelector(${JSON.stringify(selector)});if(!element)throw new Error('Missing '+${JSON.stringify(selector)});element.scrollIntoView({block:'nearest'});const r=element.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
        await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
        await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
    };
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    const reset = async (content = '', extra = '') => {
        await send('Page.navigate', { url: `${url}__notes-editor?content=${encodeURIComponent(content)}${extra}` });
        await waitFor(`!!document.querySelector('.note-editor[contenteditable]')`);
        // Os modais entram em 200 ms (320 ms no celular). Medir ou tocar antes disso pega o painel em movimento.
        await waitFor(`document.querySelector('.z14-entity-layer')?.dataset.state==='open'`);
        await new Promise(resolveSettle => setTimeout(resolveSettle, 380));
        if (!extra.includes('readonly')) {
            await evaluate(`document.querySelector('.note-editor').focus()`);
            // Place the caret at the end, also for pre-existing content.
            await key('End', 2);
        }
    };
    const close = async () => {
        await send('Browser.close').catch(() => {});
        socket.close();
        if (browser.exitCode === null) await Promise.race([once(browser, 'exit'), new Promise(resolveExit => setTimeout(resolveExit, 1500))]);
        if (browser.exitCode === null) browser.kill();
        await server.close();
        await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
    };
    return { send, evaluate, waitFor, key, type, click, reset, close, errors, url, uploadPath };
}
