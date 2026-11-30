import assert from 'node:assert/strict';
import { test } from 'node:test';
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { startNotesBrowser } from './helpers/notes-browser.mjs';

test('collective notes: real browser, keyboard, document structure and history', { timeout: 180000 }, async t => {
    const b = await startNotesBrowser();
    t.after(() => b.close());
    const html = () => b.evaluate('document.querySelector("#notes-value").textContent');
    const text = () => b.evaluate('document.querySelector(".note-editor").textContent');
    const check = expression => b.evaluate(expression);
    const subtest = async (name, run) => t.test(name, run);
    const paste = (plain, rich = '') => check(`(()=>{const data=new DataTransfer();data.setData('text/plain',${JSON.stringify(plain)});${rich ? `data.setData('text/html',${JSON.stringify(rich)});` : ''}document.querySelector('.note-editor').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))})()`);
    const select = (selector, from, to = from) => check(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.closest('.note-editor').focus();const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);const texts=[];while(walker.nextNode())texts.push(walker.currentNode);const pos=offset=>{for(const n of texts){if(offset<=n.length)return[n,offset];offset-=n.length}return[e,e.childNodes.length]};const a=pos(${from}),z=pos(${to});const r=document.createRange();r.setStart(...a);r.setEnd(...z);const s=getSelection();s.removeAllRanges();s.addRange(r);document.dispatchEvent(new Event('selectionchange'))})()`);
    const afterSelection = () => check('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
    const attachImage = async () => {
        await b.send('Page.setInterceptFileChooserDialog', { enabled: true });
        await b.type('/img'); await b.key('Enter');
        const { root } = await b.send('DOM.getDocument');
        const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type="file"]' });
        // The app only sees a real image File; uploads are replaced in the isolated test server.
        await b.send('DOM.setFileInputFiles', { nodeId, files: [b.uploadPath] });
        await b.waitFor(`!!document.querySelector('input[required]')`);
    };
    const confirmImage = async title => {
        await b.click('input[required]'); await b.type(title);
        await b.click('[role="dialog"] button[type="submit"]');
        await b.waitFor(`document.querySelectorAll('[role="dialog"]').length===1`);
        await afterSelection();
    };

    for (const level of [1, 2, 3]) await subtest(`H${level} → Enter → bullet preserves the heading and starts a separate list`, async () => {
        await b.reset(); await b.type('#'.repeat(level) + ' Plano de jogo'); await b.key('Enter'); await b.type('- Pressionar alto');
        assert.equal(await html(), `<h${level}>Plano de jogo</h${level}><ul><li><p>Pressionar alto</p></li></ul>`);
        assert.equal(await check('document.querySelectorAll(".note-editor h1 ul,.note-editor h2 ul,.note-editor h3 ul").length'), 0);
    });
    await subtest('Enter after heading returns to a normal paragraph without changing the title', async () => {
        await b.reset(); await b.type('# Título\nTexto abaixo');
        assert.equal(await html(), '<h1>Título</h1><p>Texto abaixo</p>');
    });
    await subtest('Enter in the middle of a heading preserves both halves and caret position', async () => {
        await b.reset('<h1>Plano completo</h1>'); await select('.note-editor h1', 5); await afterSelection(); await b.key('Enter'); await b.type('Novo');
        assert.equal(await check('document.querySelector(".note-editor h1").textContent'), 'Plano');
        assert.match(await text(), /PlanoNovo completo/);
    });
    await subtest('lists continue, exit on an empty item and resume plain text', async () => {
        await b.reset(); await b.type('- Primeiro\nSegundo\n\nFora da lista');
        assert.equal(await html(), '<ul><li><p>Primeiro</p></li><li><p>Segundo</p></li></ul><p>Fora da lista</p>');
    });
    await subtest('Tab/Shift+Tab indent only the current list item, keeping focus in notes', async () => {
        await b.reset(); await b.type('- Primeiro\nSegundo'); await b.key('Tab'); await b.type(' nível 2');
        assert.equal(await check('document.querySelectorAll(".note-editor ul ul li").length'), 1);
        await b.key('Tab', 8);
        assert.equal(await check('document.querySelectorAll(".note-editor ul ul").length'), 0);
        assert.ok(await check('document.activeElement.classList.contains("note-editor")'));
    });
    await subtest('ordered list after heading keeps its initial number when saved', async () => {
        await b.reset(); await b.type('## Etapas\n3. Construir\nFinalizar');
        assert.match(await html(), /<h2>Etapas<\/h2><ol start="3">/);
        assert.equal(await check('document.querySelectorAll(".note-editor ol li").length'), 2);
    });
    await subtest('Backspace at the beginning of a list lifts it without moving text into the title', async () => {
        await b.reset(); await b.type('# Título\n- Item'); await b.key('Home'); await afterSelection(); await b.key('Backspace');
        assert.equal(await html(), '<h1>Título</h1><p>Item</p>');
    });
    await subtest('bold input rule and continued typing do not steal spaces or keep bold active', async () => {
        await b.reset(); await b.type('Usar **pressão alta** coordenada.');
        assert.equal(await html(), '<p>Usar <strong>pressão alta</strong> coordenada.</p>');
    });
    await subtest('Ctrl+B works on a selection and Ctrl+Z/Ctrl+Y restore formatting', async () => {
        await b.reset('<p>Marcar espaço</p>'); await select('.note-editor p', 0, 6); await afterSelection(); await b.key('b', 2);
        assert.equal(await html(), '<p><strong>Marcar</strong> espaço</p>');
        await b.key('z', 2); assert.equal(await html(), '<p>Marcar espaço</p>');
        await b.key('y', 2); assert.equal(await html(), '<p><strong>Marcar</strong> espaço</p>');
    });
    await subtest('Backspace can undo an automatic Markdown transform', async () => {
        await b.reset(); await b.type('# '); await b.key('Backspace');
        assert.equal(await check('document.querySelector(".note-editor").textContent'), '# ');
        assert.equal(await check('document.querySelectorAll(".note-editor h1").length'), 0);
    });
    await subtest('Markdown markers in the middle of a sentence do not reformat other blocks', async () => {
        await b.reset(); await b.type('# Título\nTexto com # e - no meio.');
        assert.equal(await html(), '<h1>Título</h1><p>Texto com # e - no meio.</p>');
    });
    await subtest('moving the caret into earlier text edits exactly there', async () => {
        await b.reset('<h1>Plano</h1><p>Saída curta</p><ul><li>Pressionar</li></ul>');
        await select('.note-editor p', 6); await afterSelection(); await b.type('bem ');
        assert.equal(await check('document.querySelector(".note-editor p").textContent'), 'Saída bem curta');
        assert.equal(await check('document.querySelector(".note-editor h1").textContent'), 'Plano');
    });
    await subtest('plain Markdown paste creates headings, bold and lists as valid blocks', async () => {
        await b.reset(); await paste('# Plano\n## Construção\n### Detalhe\n- **Pressão**\n- Cobertura');
        assert.ok(await check('!!document.querySelector(".note-editor h1")&&!!document.querySelector(".note-editor h3")'));
        assert.equal(await check('document.querySelectorAll(".note-editor li").length'), 2);
        assert.equal(await check('document.querySelector(".note-editor strong").textContent'), 'Pressão');
    });
    await subtest('rich paste is sanitized and preserves supported formatting', async () => {
        await b.reset(); await paste('Plano', '<h2>Plano</h2><p><b>Pressão</b><script>alert(1)</script><img src="javascript:alert(2)" onerror="alert(3)"></p>');
        assert.equal(await check('document.querySelector(".note-editor h2").textContent'), 'Plano');
        assert.ok(!(await html()).match(/script|onerror|javascript:/));
    });
    await subtest('replacing a selected range preserves text outside the selection', async () => {
        await b.reset('<p>Antes meio depois</p>'); await select('.note-editor p', 6, 10); await afterSelection(); await b.type('novo');
        assert.equal(await text(), 'Antes novo depois');
    });
    await subtest('Shift+Enter creates a line break without starting a new block', async () => {
        await b.reset(); await b.type('Linha 1'); await b.key('Enter', 8); await b.type('Linha 2');
        assert.equal(await html(), '<p>Linha 1<br>Linha 2</p>');
    });
    await subtest('Ctrl+A/Delete and typing from empty document work repeatedly', async () => {
        await b.reset('<h1>Título</h1><ul><li>Item</li></ul>'); await b.key('a', 2); await b.key('Backspace'); await b.type('# Novo\n- Item novo');
        assert.equal(await check('document.querySelector(".note-editor h1").textContent'), 'Novo');
        assert.equal(await check('document.querySelector(".note-editor li").textContent'), 'Item novo');
    });
    await subtest('player command preserves surrounding spaces and inserts one atomic link', async () => {
        await b.reset(); await b.type('Buscar /gustavo-scarpa'); await b.key('Enter'); await b.type('entre linhas.');
        assert.equal(await text(), 'Buscar Gustavo Scarpa entre linhas.');
        assert.equal(await check('document.querySelectorAll(".note-editor a[data-player-id]").length'), 1);
        assert.match(await html(), /href="#jogador-1"/);
    });
    await subtest('player link opens notes with one click, then returns to the editor', async () => {
        await b.reset(); await b.type('/hulk'); await b.key('Enter'); await b.click('.note-editor a');
        await b.waitFor('Array.from(document.querySelectorAll("[role=dialog]")).at(-1).textContent.includes("Protege a bola")');
        assert.ok(await check('Array.from(document.querySelectorAll("[role=dialog]")).at(-1).textContent.includes("Protege a bola")'));
        await b.key('Escape'); await b.waitFor('document.querySelectorAll("[role=dialog]").length===1');
    });
    await subtest('mention insertion is undoable and redoable as one operation', async () => {
        await b.reset(); await b.type('/bernard'); await b.key('Enter'); await b.key('z', 2);
        assert.equal(await text(), '/bernard');
        await b.key('y', 2); assert.equal(await text(), 'Bernard ');
    });
    await subtest('Escape closes slash suggestions without closing the modal or changing the text', async () => {
        await b.reset(); await b.type('/gustavo'); await b.key('Escape');
        assert.equal(await check('document.querySelectorAll("[role=listbox]").length'), 0);
        assert.equal(await text(), '/gustavo');
        assert.equal(await check('document.querySelectorAll("[role=dialog]").length'), 1);
    });
    await subtest('unknown slash commands do not swallow Enter or change other blocks', async () => {
        await b.reset(); await b.type('/inexistente\nTexto normal');
        assert.equal(await html(), '<p>/inexistente</p><p>Texto normal</p>');
    });
    await subtest('image requires a nonblank title before upload', async () => {
        await b.reset(); await attachImage(); await b.click('[role="dialog"] button[type="submit"]');
        await b.waitFor("document.querySelector('img[alt=\"Prévia da imagem\"]')?.naturalWidth>0");
        assert.equal(await check('globalThis.__notesUploads||0'), 0);
        await b.type('   '); await b.click('[role="dialog"] button[type="submit"]');
        assert.equal(await check('globalThis.__notesUploads||0'), 0);
        assert.ok(await check('document.querySelector("[role=alert]").textContent.includes("Informe um título")'));
    });
    await subtest('canceling an image retains the command and the existing text', async () => {
        await b.reset(); await b.type('Antes '); await attachImage(); await b.click('[aria-label="Cancelar imagem"]');
        assert.equal(await text(), 'Antes /img');
        assert.equal(await check('document.querySelectorAll(".note-editor figure").length'), 0);
    });
    await subtest('captioned image is a block; typing continues after it; undo/redo restore it', async () => {
        await b.reset(); await attachImage(); await confirmImage('Pressão central');
        assert.equal(await check('document.querySelector(".note-editor figure").parentElement.classList.contains("note-editor")'), true);
        assert.equal(await check('document.querySelector(".note-editor figcaption").textContent'), 'Pressão central');
        await b.key('z', 2); assert.equal(await check('document.querySelectorAll(".note-editor figure").length'), 0);
        await b.key('y', 2); assert.equal(await check('document.querySelectorAll(".note-editor figure").length'), 1);
        await b.type('Depois da imagem.'); assert.match(await text(), /Depois da imagem\./);
    });
    await subtest('deleting a selected image removes only that block and undo restores its caption', async () => {
        await b.reset('<p>Antes</p><figure><img src="/__notes-image.svg" alt="Imagem"><figcaption>Imagem</figcaption></figure><p>Depois</p>');
        await b.click('.note-editor figure'); await b.key('Backspace');
        assert.equal(await check('document.querySelectorAll(".note-editor figure").length'), 0);
        assert.equal(await text(), 'AntesDepois');
        await b.key('z', 2); assert.equal(await check('document.querySelector(".note-editor figcaption").textContent'), 'Imagem');
    });
    await subtest('images pasted from the clipboard also require a title', async () => {
        await b.reset();
        await check(`(()=>{const data=new DataTransfer();data.items.add(new File([new Uint8Array([1,2,3])],'colada.png',{type:'image/png'}));document.querySelector('.note-editor').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))})()`);
        await b.waitFor('!!document.querySelector("input[required]")');
        assert.equal(await check('globalThis.__notesUploads||0'), 0);
        await b.click('[aria-label="Cancelar imagem"]');
        assert.equal(await text(), '');
    });
    await subtest('composition input preserves accents without applying block shortcuts to composing text', async () => {
        await b.reset();
        await b.send('Input.imeSetComposition', { text: 'ação', selectionStart: 4, selectionEnd: 4 });
        await b.send('Input.insertText', { text: 'ação' });
        await b.type(' coordenada');
        assert.equal(await text(), 'ação coordenada');
    });
    await subtest('removing a mention and undoing it never edits its label partially', async () => {
        await b.reset(); await b.type('/hulk'); await b.key('Enter'); await b.key('Backspace'); await b.key('Backspace');
        assert.equal(await check('document.querySelectorAll(".note-editor a[data-player-id]").length'), 0);
        await b.key('z', 2); assert.equal(await check('document.querySelector(".note-editor a[data-player-id]").textContent'), 'Hulk');
    });
    await subtest('image in the middle of a paragraph retains text on both sides', async () => {
        await b.reset('<p>Antes depois</p>'); await select('.note-editor p', 6); await afterSelection(); await attachImage(); await confirmImage('No meio');
        assert.match(await text(), /Antes/); assert.match(await text(), /depois/);
        assert.equal(await check('document.querySelectorAll(".note-editor p figure").length'), 0);
    });
    await subtest('image inside a list preserves the title and the other list items', async () => {
        await b.reset(); await b.type('# Título\n- Primeiro\n'); await attachImage(); await confirmImage('Dentro da lista'); await b.type('Texto após imagem');
        assert.equal(await check('document.querySelector(".note-editor h1").textContent'), 'Título');
        assert.match(await text(), /Primeiro/); assert.match(await text(), /Texto após imagem/);
        assert.equal(await check('document.querySelectorAll(".note-editor p figure,.note-editor h1 figure").length'), 0);
    });
    await subtest('typing headings and lists after an image never moves them into its caption', async () => {
        await b.reset(); await attachImage(); await confirmImage('Legenda fixa');
        await b.type('## Após a imagem\n- Nova lista');
        assert.equal(await check('document.querySelector(".note-editor figcaption").textContent'), 'Legenda fixa');
        assert.equal(await check('document.querySelector(".note-editor h2").textContent'), 'Após a imagem');
        assert.equal(await check('document.querySelector(".note-editor li").textContent'), 'Nova lista');
    });
    await subtest('canceling the native file picker retains command text and allows typing', async () => {
        await b.reset(); await b.send('Page.setInterceptFileChooserDialog', { enabled: true });
        await b.type('/img'); await b.key('Enter');
        await check('document.querySelector("input[type=file]").dispatchEvent(new Event("cancel"))');
        await b.key('End'); await afterSelection(); await b.type(' cancelado');
        assert.equal(await text(), '/img cancelado');
    });
    await subtest('failed upload keeps text and title and supports retry', async () => {
        await b.reset(); await attachImage(); await check('globalThis.__notesUploadFail=true');
        await b.type('Título preservado'); await b.click('[role="dialog"] button[type="submit"]'); await b.waitFor('!!document.querySelector("[role=alert]")');
        assert.equal(await check('document.querySelector("input[required]").value'), 'Título preservado');
        assert.match(await text(), /\/img/);
        await check('globalThis.__notesUploadFail=false'); await b.click('[role="dialog"] button[type="submit"]'); await b.waitFor('document.querySelectorAll("[role=dialog]").length===1');
        assert.equal(await check('document.querySelector(".note-editor figcaption").textContent'), 'Título preservado');
    });
    await subtest('switching modal tabs preserves text, selection history and undo', async () => {
        await b.reset(); await b.type('Texto preservado'); await b.click('[role="tab"][id$="-edit"]'); await b.click('[role="tab"][id$="-notes"]');
        assert.equal(await text(), 'Texto preservado');
        await check('document.querySelector(".note-editor").focus()'); await b.key('z', 2); assert.notEqual(await text(), 'Texto preservado');
    });
    await subtest('external restore is parsed once and undo cannot resurrect the previous note', async () => {
        await b.reset(); await b.type('Documento antigo');
        await check('document.dispatchEvent(new CustomEvent("notes-external-content",{detail:"<h2>Restaurado</h2><p>Correto</p>"}))');
        await b.waitFor('document.querySelector(".note-editor h2")?.textContent==="Restaurado"');
        await check('document.querySelector(".note-editor").focus()'); await b.key('z', 2);
        assert.ok(!(await text()).includes('Documento antigo')); assert.match(await text(), /RestauradoCorreto/);
    });
    await subtest('legacy headings, plain images, captions and player links survive load and save', async () => {
        await b.reset('<div>Nota antiga</div><h3>Detalhe</h3><p><img src="/__notes-image.svg" alt="Imagem antiga"></p><p><a href="#jogador-1" data-player-id="1">Gustavo Scarpa</a></p>');
        await b.type(' fim');
        assert.match(await html(), /Nota antiga/); assert.match(await html(), /<h3>Detalhe<\/h3>/); assert.match(await html(), /Imagem antiga/); assert.match(await html(), /data-player-id="1"/);
    });
    await subtest('readonly mode permits player note viewing and prevents content editing', async () => {
        await b.reset('<p>Nota <a href="#jogador-1" data-player-id="1">Gustavo Scarpa</a></p>', '&readonly=1');
        assert.equal(await check('document.querySelector(".note-editor").getAttribute("contenteditable")'), 'false');
        await b.click('.note-editor a'); assert.equal(await check('document.querySelectorAll("[role=dialog]").length'), 2);
    });
    await subtest('typing accents, emoji and a long note does not reset the cursor on parent re-renders', async () => {
        await b.reset(); const content = 'Transição ⚽ ação, João e organização. '.repeat(25); await b.type(content);
        assert.equal((await text()).replace(/\u00a0/g, ' '), content);
    });
    await subtest('image caption edits by click, stays required and supports cancel/undo', async () => {
        await b.reset('<figure><img src="/__notes-image.svg" alt="Original"><figcaption>Original</figcaption></figure><p></p>');
        await b.click('.note-editor figcaption');
        await b.key('a', 2); await b.type('Nova legenda'); await b.key('Enter');
        assert.match(await html(), /<figcaption>Nova legenda<\/figcaption>/);
        await check('document.querySelector(".note-editor").focus()'); await b.key('z', 2);
        assert.match(await html(), /<figcaption>Original<\/figcaption>/);
        await b.click('.note-editor figcaption'); await b.key('a', 2); await b.key('Backspace'); await b.key('Enter');
        assert.ok(await check('document.querySelector(".note-figure-caption-error").textContent.includes("precisa de um título")'));
        assert.match(await html(), /<figcaption>Original<\/figcaption>/);
        await b.key('Escape'); await b.waitFor('document.querySelectorAll("[role=dialog]").length===1');
    });
    await subtest('image resize preserves proportions and saved width, with undo/redo', async () => {
        await b.reset('<figure><img src="/__notes-image.svg" alt="Plano"><figcaption>Plano</figcaption></figure><p></p>');
        await b.waitFor('document.querySelector(".note-editor figure img").naturalWidth>0');
        const before = await check('document.querySelector(".note-editor figure img").getBoundingClientRect().toJSON()');
        await b.click('.note-editor figure img');
        const handle = await check('(()=>{const r=document.querySelector(".note-figure-resize").getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()');
        await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...handle, button: 'left', buttons: 1, clickCount: 1 });
        for (let i = 1; i <= 6; i++) await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: handle.x - 130 * i / 6, y: handle.y - 25 * i / 6, button: 'left', buttons: 1 });
        await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: handle.x - 130, y: handle.y - 25, button: 'left', clickCount: 1 });
        const after = await check('document.querySelector(".note-editor figure img").getBoundingClientRect().toJSON()');
        assert.ok(after.width < before.width - 80);
        assert.ok(Math.abs(after.width / after.height - before.width / before.height) < 0.02);
        assert.match(await html(), /data-note-width="[\d.]+"/);
        await check('document.querySelector(".note-editor").focus()'); await b.key('z', 2);
        assert.ok(!(await html()).includes('data-note-width'));
        await b.key('y', 2); assert.match(await html(), /data-note-width/);
        const saved = await html(); await b.reset(saved);
        assert.match(await check('document.querySelector(".note-editor figure").style.width'), /%/);
    });
    await subtest('read-only images retain width and caption but expose no editing controls', async () => {
        await b.reset('<figure data-note-width="50" style="width:50%"><img src="/__notes-image.svg"><figcaption>Fixa</figcaption></figure>', '&readonly=1');
        assert.equal(await check('document.querySelector(".note-editor figure").style.width'), '50%');
        assert.ok(await check('document.querySelector(".note-figure-resize").hidden'));
        await b.click('.note-editor figcaption');
        assert.ok(await check('document.querySelector(".note-figure-caption-input").hidden'));
    });
    await subtest('player modal is compact (700 x 720), team modal is 960 x 780, and both show their identity', async () => {
        await b.reset(); const teamBounds = await check('(()=>{const p=document.querySelector("[role=dialog]");return{width:p.offsetWidth,height:p.offsetHeight}})()');
        await b.reset('<h1>Observações individuais</h1><p>Recebe entre linhas.</p>', '&player=1');
        const bounds = await check('(()=>{const p=document.querySelector("[role=dialog]");return{width:p.offsetWidth,height:p.offsetHeight}})()');
        assert.equal(teamBounds.width, 960); assert.equal(teamBounds.height, 780); assert.equal(bounds.width, 700); assert.equal(bounds.height, 720);
        assert.ok(await check('document.querySelector("header").textContent.includes("Palmeiras")'), 'team name chip in the player header');
        assert.equal(await check('document.querySelectorAll("[role=tab]").length'), 2);
        assert.ok(await check('document.querySelector("header").textContent.includes("14")&&document.querySelector("header").textContent.includes("Gustavo Scarpa")'));
        await b.waitFor("document.querySelector('header img')?.naturalWidth>0");
        assert.ok(await check('document.querySelector("header").style.background.includes("linear-gradient")'));
        if (process.env.NOTES_SCREENSHOTS) { await mkdir(process.env.NOTES_SCREENSHOTS, { recursive: true }); const { data } = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); await writeFile(join(process.env.NOTES_SCREENSHOTS, 'jogador-desktop.png'), Buffer.from(data, 'base64')); }
    });
    await subtest('pencil edits name and number without closing notes or losing content', async () => {
        await b.reset('<p>Anotação preservada</p>', '&player=1'); await b.click('[aria-label="Editar nome e número do jogador"]');
        await b.key('a', 2); await b.type('Gustavo S.'); await b.click('input[type="number"]'); await b.key('a', 2); await b.type('20'); await b.click('form button[type="submit"]');
        await b.waitFor('!document.querySelector("form")');
        assert.ok(await check('document.querySelector("header").textContent.includes("Gustavo S.")&&document.querySelector("header").textContent.includes("20")'));
        assert.equal(await text(), 'Anotação preservada'); assert.equal(await check('document.querySelectorAll("[role=dialog]").length'), 1);
    });
    await subtest('player library shows earlier individual notes and opens complete analysis in a new tab', async () => {
        await b.reset('<p>Nota atual</p>', '&player=1'); await b.click('[role="tab"][id$="-library"]'); await b.waitFor('document.querySelectorAll("article").length===2');
        await b.click('button[aria-controls="player-library-previous"]');
        assert.ok(await check('document.querySelector("#player-library-previous").textContent.includes("Recebe entre linhas")'));
        assert.equal(await check('document.querySelector("#player-library-previous a").target'), '_blank');
        if (process.env.NOTES_SCREENSHOTS) { await check('new Promise(resolve=>setTimeout(resolve,450))'); const { data } = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); await writeFile(join(process.env.NOTES_SCREENSHOTS, 'jogador-biblioteca.png'), Buffer.from(data, 'base64')); }
    });
    await subtest('player library lists only matches with a note by the player, and says so when there are none', async () => {
        await b.reset('', '&player=1'); await b.click('[role="tab"][id$="-library"]'); await b.waitFor('document.querySelectorAll("article").length===1');
        assert.ok(await check('!!document.querySelector("#player-library-previous")||!!document.querySelector("button[aria-controls=player-library-previous]")'), 'only the match with a note is listed');
        assert.equal(await check('document.querySelectorAll("button[aria-controls=player-library-current]").length'), 0, 'the current match has no note yet');
        await check('globalThis.__playerLibraryNoNotes=true'); await b.reset('', '&player=1'); await check('globalThis.__playerLibraryNoNotes=true');
        await b.click('[role="tab"][id$="-library"]'); await b.waitFor('document.body.textContent.includes("ainda não tem anotações")');
        assert.equal(await check('document.querySelectorAll("article").length'), 0);
    });
    await subtest('player lineup actions are a small menu, and Substituir opens the bench list inside the modal', async () => {
        await b.reset('', '&player=1'); await b.click('[aria-label="Ações do jogador"]');
        assert.equal(await check('document.querySelectorAll("[role=dialog]").length'), 1, 'the actions menu is not another dialog');
        assert.ok(await check('document.querySelector("[role=menu]").textContent.includes("Enviar para o banco")'));
        await b.key('Escape'); await b.waitFor('document.querySelectorAll("[role=menu]").length===0');
        assert.equal(await check('document.querySelectorAll("[role=dialog]").length'), 1, 'Esc closes only the menu');
        await b.click('[aria-label="Ações do jogador"]'); await b.click('[role=menuitem]:nth-of-type(2)');
        await b.waitFor('!!document.querySelector("input[aria-label=\'Buscar jogador para substituição\']")');
        assert.ok(await check('document.querySelector("[role=dialog]").textContent.includes("Bernard")'));
        await b.key('Escape'); await b.waitFor('!document.querySelector("input[aria-label=\'Buscar jogador para substituição\']")');
        assert.equal(await check('document.querySelectorAll("[role=dialog]").length'), 1, 'Esc goes back from the list, it does not close the modal');
    });
    await subtest('team library puts the current match first and the earlier ones under "Anteriores"', async () => {
        await b.reset(); await b.click('[role="tab"][id$="-library"]'); await b.waitFor('document.querySelectorAll("article").length===3');
        assert.equal(await check('document.querySelectorAll("section[aria-label=\\"Partida atual\\"] article").length'), 1);
        assert.equal(await check('document.querySelectorAll("section[aria-label=\\"Anteriores\\"] article").length'), 2);
        assert.ok(await check('document.querySelector("section[aria-label=\\"Partida atual\\"]").textContent.includes("Santos")'));
        assert.equal(await check('document.querySelectorAll("article:first-of-type img").length>=2'), true, 'team and opponent crests');
        await b.click('button[aria-controls="team-library-current"]');
        assert.ok(await check('document.querySelector("#team-library-current a").target==="_blank"'));
    });
    await subtest('coach modal uses the same editor, has no tabs and keeps an empty note empty', async () => {
        await b.reset('', '&coach=1');
        assert.ok(await check('document.querySelector("header").textContent.includes("Abel Ferreira")&&document.querySelector("header").textContent.includes("Palmeiras")&&document.querySelector("header").textContent.includes("Técnico")'));
        assert.equal(await check('document.querySelectorAll("[role=tab]").length'), 0);
        assert.ok(await check('document.querySelector(".note-editor p").dataset.placeholder.includes("técnico")'));
        await b.type('Prefere linha de quatro'); assert.match(await html(), /Prefere linha de quatro/);
        await b.key('a', 2); await b.key('Backspace'); assert.equal(await html(), '');
    });
    await subtest('a click starting inside the modal and ending on the backdrop does not close it', async () => {
        await b.reset('<p>Texto para selecionar</p>');
        const inside = await check('(()=>{const r=document.querySelector(".note-editor p").getBoundingClientRect();return{x:r.x+10,y:r.y+r.height/2}})()');
        await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...inside, button: 'left', clickCount: 1 });
        await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 8, y: 8, button: 'left' });
        await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 8, y: 8, button: 'left', clickCount: 1 });
        await check('new Promise(resolve=>setTimeout(resolve,300))');
        assert.equal(await check('document.querySelectorAll("[role=dialog]").length'), 1);
        await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 8, y: 8, button: 'left', clickCount: 1 });
        await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 8, y: 8, button: 'left', clickCount: 1 });
        await b.waitFor('document.querySelectorAll("[role=dialog]").length===0');
    });
    await subtest('a player note opened from the team notes sits on top with a lighter backdrop', async () => {
        await b.reset('<p><a href="#jogador-1" data-player-id="1">Gustavo Scarpa</a></p>', '&readonly=1');
        await b.click('.note-editor a'); await b.waitFor('document.querySelectorAll("[role=dialog]").length===2');
        assert.equal(await check('document.querySelectorAll(".z14-entity-layer").length'), 2);
        assert.equal(await check('document.querySelectorAll(".z14-entity-layer.is-stacked").length'), 1);
        assert.ok(await check('Array.from(document.querySelectorAll("[role=dialog]")).at(-1).querySelector("header").textContent.includes("Atlético-MG")'), 'the player header names the team');
    });
    await subtest('mobile viewport handles heading → list → image and keeps the modal inside the screen', async () => {
        await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
        await b.reset(); await b.type('### No celular\n- Primeiro\nSegundo');
        assert.equal(await check('document.querySelector(".note-editor h3").textContent'), 'No celular');
        assert.equal(await check('document.querySelectorAll(".note-editor li").length'), 2);
        assert.ok(await check('document.body.scrollWidth===390'));
        if (process.env.NOTES_SCREENSHOTS) {
            await mkdir(process.env.NOTES_SCREENSHOTS, { recursive: true });
            const { data } = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
            await writeFile(join(process.env.NOTES_SCREENSHOTS, 'notas-celular.png'), Buffer.from(data, 'base64'));
        }
    });
    await subtest('player modal fits the mobile screen and supports image resizing by touch', async () => {
        await b.reset('<h2>Plano individual</h2><p>Receber entre linhas e acelerar a circulação.</p><figure data-note-width="70" style="width:70%"><img src="/__notes-image.svg" alt="Detalhe"><figcaption>Detalhe do movimento</figcaption></figure><p></p>', '&player=1');
        await b.waitFor('document.querySelector(".note-editor figure img").naturalWidth>0');
        assert.ok(await check('document.body.scrollWidth===390&&document.querySelector("header").scrollWidth<=document.querySelector("header").clientWidth'));
        await b.send('Emulation.setTouchEmulationEnabled', { enabled: true });
        const p = await check('(()=>{const r=document.querySelector(".note-figure-resize").getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()');
        await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...p, id: 1 }] });
        for (let i = 1; i <= 5; i++) await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x - i * 8, y: p.y - i, id: 1 }] });
        await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        assert.ok(await check('Number(document.querySelector(".note-editor figure").dataset.noteWidth)<70'));
        if (process.env.NOTES_SCREENSHOTS) { const { data } = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); await writeFile(join(process.env.NOTES_SCREENSHOTS, 'jogador-celular.png'), Buffer.from(data, 'base64')); }
        await b.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    });
    await subtest('desktop visual fixture preserves captions, headings and readable spacing', async () => {
        await b.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
        await b.reset('<h1>Plano de jogo</h1><p>Controlar o ritmo e ocupar os espaços entre linhas.</p><h2>Com a bola</h2><ul><li><p>Abrir o campo pelos corredores.</p></li><li><p>Aproximar <a href="#jogador-1" data-player-id="1">Gustavo Scarpa</a> da construção.</p></li></ul><h3>Após perder a posse</h3><p>Manter a <strong>pressão coordenada</strong>.</p><figure><img src="/__notes-image.svg" alt="Plano de pressão"><figcaption>Plano de pressão</figcaption></figure><p></p>');
        if (process.env.NOTES_SCREENSHOTS) {
            const { data } = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
            await writeFile(join(process.env.NOTES_SCREENSHOTS, 'notas-desktop.png'), Buffer.from(data, 'base64'));
        }
        assert.ok(await check('document.body.scrollWidth===1600'));
        assert.ok(await check('(()=>{const el=document.querySelector(".note-editor-scroll");return el.scrollHeight<=el.clientHeight+1})()'), 'Short note should not show a vertical scrollbar');
    });
    assert.deepEqual(b.errors, [], 'No uncaught browser errors');
});
