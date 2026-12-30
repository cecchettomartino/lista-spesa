/*
  Test di Lista della Spesa 1.1.0: negozi (una lista per negozio) e tessere.
  Uso:  npm i playwright  &&  node tests/test_negozi_tessere.js
  Dati di esempio inventati. Non prova la fotocamera: la lettura dei codici si verifica a mano sul telefono.
*/
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'spesa-test2-'));
const srv = http.createServer((q, r) => {
  let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(d); });
}).listen(8767);
const fail = m => { console.error('FALLITO:', m); process.exitCode = 1; };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) fail(`${m}: atteso ${JSON.stringify(b)}, trovato ${JSON.stringify(a)}`); };

// salvataggio nel formato della 1.0.0: niente negozi, niente "lid"
const vecchio = {
  aisles: [{ id: 'x1', name: 'Frutta e verdura' }, { id: 'x2', name: 'Latticini e formaggi' }],
  aislesMod: '2026-01-01T10:00:00.000Z',
  products: { mele: { id: 'mele', name: 'Mele', aisle: 'x1', mod: '2026-01-01T10:00:00.000Z' }, latte: { id: 'latte', name: 'Latte', aisle: 'x2', mod: '2026-01-01T10:00:00.000Z' }, pane: { id: 'pane', name: 'Pane', aisle: 'x1', mod: '2026-01-01T10:00:00.000Z' } },
  history: [{ id: 'h1', date: '2026-01-01T10:00:00.000Z', items: [{ pid: 'mele', name: 'Mele', note: '', qty: 1 }] }],
  items: [{ id: 'i1', pid: 'mele', name: 'Mele', note: '', qty: 1, checked: false, mod: '2026-01-02T10:00:00.000Z' }],
  templates: [], tomb: { items: {}, history: {}, products: {}, templates: {} }
};

(async () => {
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const errori = [];
  const telefono = async (init) => {
    const c = await b.newContext({ acceptDownloads: true, viewport: { width: 400, height: 1400 } });
    const pg = await c.newPage(); await pg.addInitScript(() => { delete window.showSaveFilePicker; }); pg.on('pageerror', e => errori.push(e.message));
    if (init) await pg.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v) }, ['spesa-local-v1', JSON.stringify(init)]);
    await pg.goto('http://localhost:8767/'); return pg;
  };
  const stato = pg => pg.evaluate(() => JSON.parse(localStorage.getItem('spesa-local-v1') || 'null'));
  const tessere = pg => pg.evaluate(() => JSON.parse(localStorage.getItem('spesa-cards-v1') || 'null'));
  const vai = async (pg, pag) => { await pg.click('.burger'); await pg.click(`.ditem[data-go="${pag}"]`); };
  const aggiungi = async (pg, q) => { await vai(pg, 'lista'); await pg.fill('#q', q); await pg.click('#res .res:not(.create)'); };
  const nuovoNegozio = async (pg, nome) => { await pg.click('[data-act="storePick"]'); await pg.click('[data-act="storeNew"]'); await pg.fill('#st-name', nome); await pg.click('[data-act="storeSave"]'); await pg.waitForTimeout(100); };
  const vaiNegozio = async (pg, nome) => { await pg.click('[data-act="storePick"]'); await pg.click(`.srow:has-text("${nome}") [data-act="storeGo"]`); await pg.waitForTimeout(100); };
  const invia = async (pg, nome, btn = 'shareAll') => { await vai(pg, 'storico'); const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click(`[data-act="${btn}"]`)]); const p = path.join(TMP, nome); await dl.saveAs(p); return p; };
  const carica = async (pg, f, modo = 'sync') => { await pg.setInputFiles('#impFile', f); await pg.click(`[data-act="impApply"][data-v="${modo}"]`); await pg.waitForTimeout(250); };

  // 1. migrazione dalla 1.0.0
  const A = await telefono(vecchio);
  let s;
  eq((await A.$$eval('.item', x => x.length)), 1, 'migrazione: la lista mostra la voce');
  if (!(await A.textContent('.storebar')).includes('Principale')) fail('manca il selettore del negozio');

  // 2. un secondo negozio ha la sua lista
  await nuovoNegozio(A, 'Veloce');
  eq((await A.$$eval('.item', x => x.length)), 0, 'il negozio nuovo parte vuoto');
  await aggiungi(A, 'latte');
  await vaiNegozio(A, 'Principale');
  eq((await A.$$eval('.item', x => x.map(e => e.textContent.includes('Mele')))), [true], 'la lista Principale deve avere solo le Mele');
  s = await stato(A);
  eq(s.items.length, 2, 'salvate tutte le voci di tutti i negozi');
  eq(s.items.find(i => i.pid === 'mele').lid, 'main', 'migrazione: la voce vecchia sta nel Principale');
  eq(s.items.map(i => i.lid).sort(), ['main', s.stores.find(x => x.name === 'Veloce').id].sort(), 'ogni voce ha il suo negozio');
  const idVeloce = s.stores.find(x => x.name === 'Veloce').id;

  // 3. tessere: aggiunta a mano, anteprima del codice, foto, collegamento al negozio
  await vai(A, 'tessere');
  await A.click('.chip[data-act="cardNew"]');
  await A.fill('#cd-name', 'Tessera veloce');
  await A.fill('#cd-code', '4006381333930');             // cifra di controllo sbagliata
  await A.selectOption('#cd-fmt', 'ean_13');
  if (!(await A.textContent('#cd-prev')).includes('cifra di controllo')) fail('numero sbagliato non segnalato');
  await A.fill('#cd-code', '4006381333931');
  await A.selectOption('#cd-fmt', 'auto');
  if (!(await A.$('#cd-prev svg'))) fail('manca il disegno del codice');
  const jpg = path.join(TMP, 'foto.jpg');
  const b64 = await A.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 300, 200); return c.toDataURL('image/jpeg', .8).split(',')[1]; });
  fs.writeFileSync(jpg, Buffer.from(b64, 'base64'));
  const [fc] = await Promise.all([A.waitForEvent('filechooser'), A.click('[data-act="cardPhoto"][data-v="f"]')]); await fc.setFiles(jpg);
  await A.waitForSelector('#th-f img');
  await A.click('[data-act="cardSave"]'); await A.waitForTimeout(250);
  let c = await tessere(A);
  eq(c.cards.length, 1, 'una tessera salvata'); eq(c.cards[0].fmt, 'ean_13', 'formato scelto dal numero'); eq(c.cards[0].pf, true, 'foto fronte segnalata');
  await vai(A, 'lista'); await vaiNegozio(A, 'Veloce');
  await A.click('[data-act="storePick"]'); await A.click(`[data-act="storeEdit"][data-id="${idVeloce}"]`);
  await A.selectOption('#st-card', { label: 'Tessera veloce' }); await A.click('[data-act="storeSave"]');
  await vai(A, 'lista');
  if (!(await A.$('.storebar [data-act="cardShow"]'))) fail('manca il pulsante Tessera nel negozio collegato');
  await vaiNegozio(A, 'Principale');
  if (await A.$('.storebar [data-act="cardShow"]')) fail('il pulsante Tessera non deve comparire nel negozio senza tessera');
  await vaiNegozio(A, 'Veloce');
  await A.click('.storebar [data-act="cardShow"]');
  if (!(await A.isVisible('#cardview svg'))) fail('la tessera a tutto schermo non mostra il codice');
  if (!(await A.textContent('#cardview')).includes('4006381333931')) fail('la tessera non mostra il numero');
  { // trascinamento verticale: la tessera segue il dito e al rilascio torna al centro
    const y0 = async () => (await A.$eval('#cv-main .cv-code', e => e.getBoundingClientRect().top));
    const base = await y0();
    await A.mouse.move(200, 700); await A.mouse.down(); await A.mouse.move(200, 600, { steps: 5 }); await A.mouse.move(200, 100, { steps: 5 });
    const su = await y0();
    if (!(su < base - 100)) fail('la tessera non sale col trascinamento: ' + base + ' -> ' + su);
    if (su < (await A.$eval('.cv-top', e => e.getBoundingClientRect().bottom)) - 1) fail('la tessera finisce sotto l intestazione');
    await A.mouse.move(200, 1390, { steps: 10 });
    const giu = await y0();
    if (!(giu > base + 100)) fail('la tessera non scende col trascinamento');
    if ((await A.$eval('#cv-main .cv-num', e => e.getBoundingClientRect().bottom)) > 1400) fail('la tessera esce dallo schermo');
    await A.mouse.up(); await A.waitForTimeout(500);
    if (Math.abs((await y0()) - base) > 2) fail('la tessera non torna al centro al rilascio');
  }
  await A.click('[data-act="cardPhotoView"]'); await A.waitForSelector('#cv-photo img');
  await A.click('[data-act="cardClose"]'); await A.waitForTimeout(150);
  if (await A.isVisible('#cardview')) fail('la tessera non si chiude');
  await A.click('.storebar [data-act="cardShow"]'); await A.goBack(); await A.waitForTimeout(200);
  if (await A.isVisible('#cardview')) fail('il tasto indietro del telefono non chiude la tessera');

  // 4. file: l'invio non contiene le tessere, il backup sì
  const inviato = await invia(A, 'inviato.json');
  const fi = JSON.parse(fs.readFileSync(inviato, 'utf8'));
  eq(fi.format, 3, 'formato del file'); if (fi.cards) fail('il file inviato non deve contenere le tessere');
  eq(fi.stores.length, 2, 'il file contiene i negozi'); eq(fi.items.length, 2, 'il file contiene le voci di tutti i negozi');
  const backup = await invia(A, 'backup.json', 'expAll');
  const fb = JSON.parse(fs.readFileSync(backup, 'utf8'));
  eq((fb.cards || []).length, 1, 'il backup contiene la tessera'); if (!fb.cards[0].pf || !fb.cards[0].pf.startsWith('data:image/jpeg')) fail('il backup non contiene la foto');
  eq(Object.values(fb.links || {}), [fb.cards[0].id], 'il backup ricorda il collegamento tessera-negozio');

  // 5. scambio tra due telefoni: negozio e voci arrivano, le tessere no
  const B = await telefono(vecchio);
  await carica(B, inviato);
  s = await stato(B);
  eq(s.stores.map(x => x.name).sort(), ['Principale', 'Veloce'], 'B riceve i negozi');
  eq(((await tessere(B)) || { cards: [] }).cards.length, 0, 'B non riceve le tessere dal file inviato');
  await vaiNegozio(B, 'Veloce');
  eq((await B.$$eval('.item', x => x.length)), 1, 'B vede la lista del negozio Veloce');
  await B.click('.item:has-text("Latte") .chk'); await B.click('[data-act="end"]'); await B.click('[data-act="endYes"]'); await B.waitForTimeout(150);
  s = await stato(B);
  eq(s.history.filter(h => h.store === idVeloce).length, 1, 'la spesa conclusa ricorda il negozio');
  eq(s.items.filter(i => i.lid === 'main').length, 1, 'le Mele del Principale restano');
  // B elimina il negozio Veloce e rimanda il file ad A
  await B.click('[data-act="storePick"]'); await B.click(`[data-act="storeEdit"][data-id="${idVeloce}"]`); await B.click('[data-act="storeDel"]'); await B.click('[data-act="storeDelYes"]'); await B.waitForTimeout(100);
  s = await stato(B); eq(s.stores.map(x => x.name), ['Principale'], 'negozio eliminato'); eq(s.history.length, 2, 'lo storico resta dopo l\'eliminazione del negozio');
  const daB = await invia(B, 'daB.json'); await carica(A, daB);
  s = await stato(A);
  eq(s.stores.map(x => x.name), ['Principale'], 'A: il negozio eliminato da B sparisce');
  eq(s.items.every(i => i.lid === 'main'), true, 'A: nessuna voce resta nel negozio eliminato');
  await carica(B, inviato); s = await stato(B);
  eq(s.stores.map(x => x.name), ['Principale'], 'un file vecchio non fa tornare il negozio eliminato');

  // 6. ripristino del backup su un telefono nuovo: tessere, foto e collegamento
  const C = await telefono();
  await carica(C, backup);
  c = await tessere(C); eq(c.cards.length, 1, 'C riceve la tessera dal backup'); eq(Object.keys(c.links).length, 1, 'C riceve il collegamento');
  await vaiNegozio(C, 'Veloce');
  await C.click('.storebar [data-act="cardShow"]'); await C.click('[data-act="cardPhotoView"]');
  await C.waitForSelector('#cv-photo img', { timeout: 3000 }).catch(() => fail('C: la foto non è stata ripristinata'));

  // 7. vecchio file della 1.0.0 su un telefono con più negozi: le voci vanno nel Principale
  const D = await telefono(); await carica(D, backup);
  const v1 = path.join(TMP, 'v1.json');
  fs.writeFileSync(v1, JSON.stringify({ app: 'lista-spesa', kind: 'completo', format: 2, exportedAt: '2026-02-01T10:00:00.000Z', aisles: [{ id: 'x1', name: 'Frutta' }], products: [{ id: 'kiwi', name: 'Kiwi', aisle: 'x1' }], history: [], items: [{ id: 'k1', pid: 'kiwi', name: 'Kiwi', note: '', qty: 1, checked: false, mod: '2026-02-01T10:00:00.000Z' }], templates: [] }));
  await carica(D, v1); s = await stato(D);
  eq(s.items.find(i => i.pid === 'kiwi').lid, 'main', 'file 1.0.0: le voci vanno nel Principale');

  // 8. (revisione) unire due prodotti aggiorna anche le voci degli altri negozi, e la modifica arriva all'altro telefono
  const E = await telefono(vecchio), F = await telefono(vecchio);
  await nuovoNegozio(E, 'Veloce'); await aggiungi(E, 'pane'); await vaiNegozio(E, 'Principale');
  await carica(F, await invia(E, 'e1.json'));
  await vai(E, 'prodotti'); await E.click('[data-act="editProduct"][data-id="pane"]');
  await E.click('.sheet details summary'); await E.selectOption('#p-merge', 'latte'); await E.click('[data-act="mergeAsk"]'); await E.click('[data-act="mergeYes"]'); await E.waitForTimeout(300);
  s = await stato(E); eq(s.items.filter(i => i.lid !== 'main').map(i => i.pid), ['latte'], 'E: la voce dell\'altro negozio passa al prodotto tenuto');
  await carica(F, await invia(E, 'e2.json'));
  s = await stato(F);
  eq(s.items.filter(i => i.lid !== 'main').map(i => i.pid), ['latte'], 'F: l\'unione arriva anche per le voci degli altri negozi');
  if (s.products.pane) fail('F: il prodotto unito non deve ricomparire');

  // 9. (revisione) un formato del codice strano nel backup non deve finire come HTML nella scheda della tessera
  const xss = path.join(TMP, 'xss.json');
  fs.writeFileSync(xss, JSON.stringify({ ...fb, cards: [{ id: 'cx', name: 'Prova', fmt: 'x"><b id=inj>', code: 'ABC', mod: '2026-03-01T10:00:00.000Z' }], links: {} }));
  const G = await telefono(); await carica(G, xss);
  await vai(G, 'tessere'); await G.click('[data-act="cardEdit"][data-id="cx"]');
  if (await G.$('#inj')) fail('il formato della tessera dal file è stato inserito come HTML');
  eq((await tessere(G)).cards[0].fmt, 'code_128', 'formato non valido sostituito');

  // 10. (revisione) chiudendo subito la tessera il blocco dello schermo non resta acceso
  await C.addInitScript(() => {
    window.__wl = { req: 0, rel: 0 };
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: () => new Promise(r => setTimeout(() => { __wl.req++; const t = new EventTarget(); t.release = () => { __wl.rel++; return Promise.resolve(); }; r(t); }, 300)) } });
  });
  await C.reload(); await C.waitForSelector('.storebar [data-act="cardShow"]');
  await C.click('.storebar [data-act="cardShow"]'); await C.click('[data-act="cardClose"]'); await C.waitForTimeout(600);
  eq(await C.evaluate(() => [__wl.req, __wl.rel]), [1, 1], 'blocco dello schermo rilasciato dopo la chiusura veloce');

  // 11. (revisione) due tocchi veloci su «Scansiona» non lasciano accesa una seconda fotocamera
  await C.addInitScript(() => {
    window.__streams = [];
    window.BarcodeDetector = class { static async getSupportedFormats() { return ['ean_13']; } async detect() { return []; } };
    navigator.mediaDevices.getUserMedia = () => new Promise(r => setTimeout(() => { const cv = document.createElement('canvas'); cv.width = 10; cv.height = 10; cv.getContext('2d').fillRect(0, 0, 10, 10); const st = cv.captureStream(5); __streams.push(st); r(st); }, 200));
  });
  await C.reload(); await vai(C, 'tessere'); await C.click('.chip[data-act="cardNew"]');
  await C.evaluate(() => { const b = document.querySelector('[data-act="cardScan"]'); b.click(); b.click(); });
  await C.waitForTimeout(600);
  await C.click('[data-act="scanStop"]');
  eq(await C.evaluate(() => __streams.map(st => st.getTracks().every(t => t.readyState === 'ended'))), [true, true], 'tutte le fotocamere spente dopo «Annulla»');

  if (errori.length) fail('errori nella pagina: ' + errori.join(' | '));
  console.log(process.exitCode ? 'Alcuni test sono falliti' : 'Tutti i test superati');
  await b.close(); srv.close();
})();
