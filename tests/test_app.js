/*
  Test end-to-end di Lista della Spesa con dati di esempio inventati.
  Uso:  npm i playwright  &&  node tests/test_app.js
  Simula due telefoni che si scambiano il file di salvataggio.
*/
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'spesa-test-'));
const srv = http.createServer((q, r) => {
  let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(d); });
}).listen(8766);
const esempio = {
  app: 'lista-spesa', kind: 'completo', format: 2, exportedAt: '2026-01-01T10:00:00.000Z', aislesMod: '2026-01-01T10:00:00.000Z',
  aisles: [{ id: 'x1', name: 'Frutta e verdura' }, { id: 'x2', name: 'Latticini e formaggi' }, { id: 'x3', name: 'Pane e forno' }],
  products: [{ id: 'mele', name: 'Mele', aisle: 'x1' }, { id: 'latte', name: 'Latte', aisle: 'x2' }, { id: 'pane', name: 'Pane', aisle: 'x3' }],
  history: [{ id: 'h1', date: '2026-01-01T10:00:00.000Z', items: [{ pid: 'mele', name: 'Mele', note: '', qty: 1 }] }],
  items: [], templates: []
};
const fail = m => { console.error('FALLITO:', m); process.exitCode = 1; };
(async () => {
  const fx = path.join(TMP, 'esempio.json'); fs.writeFileSync(fx, JSON.stringify(esempio));
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}); const errori = [];
  const telefono = async () => { const c = await b.newContext({ acceptDownloads: true, viewport: { width: 400, height: 1400 } }); const pg = await c.newPage(); pg.on('pageerror', e => errori.push(e.message)); await pg.goto('http://localhost:8766/'); return pg; };
  const stato = pg => pg.evaluate(() => JSON.parse(localStorage.getItem('spesa-local-v1') || 'null'));
  const carica = async (pg, f) => { await pg.setInputFiles('#impFile', f); await pg.click('[data-act="impApply"][data-v="sync"]'); await pg.waitForTimeout(150); };
  const vai = async (pg, pag) => { await pg.click('.burger'); await pg.click(`.ditem[data-go="${pag}"]`); };
  const aggiungi = async (pg, q) => { await vai(pg, 'lista'); await pg.fill('#q', q); await pg.click('#res .res:not(.create)'); };
  const invia = async (pg, nome) => { await vai(pg, 'storico'); const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-act="shareAll"]')]); const p = path.join(TMP, nome); await dl.saveAs(p); return p; };

  const A = await telefono(), B = await telefono();
  if (!(await A.$('.notice'))) fail('manca il messaggio di benvenuto');
  await carica(A, fx); await carica(B, fx);
  if (Object.keys((await stato(A)).products).length !== 3) fail('import iniziale');
  await aggiungi(A, 'mele'); await aggiungi(A, 'latte'); await aggiungi(B, 'pane');
  const fa = await invia(A, 'a.json'); await carica(B, fa);
  let s = await stato(B); if (s.items.length !== 3) fail('B dovrebbe avere 3 voci, ne ha ' + s.items.length);
  await vai(B, 'lista'); await B.click('.item:has-text("Mele") .chk'); await B.click('[data-act="end"]'); await B.click('[data-act="endYes"]'); await B.waitForTimeout(150);
  const fb = await invia(B, 'b.json'); await carica(A, fb);
  s = await stato(A);
  if (s.items.some(i => i.pid === 'mele')) fail('le Mele comprate da B sono rimaste nella lista di A');
  if (s.history.length !== 2) fail('A dovrebbe avere 2 spese');
  await carica(B, fa); s = await stato(B);
  if (s.items.some(i => i.pid === 'mele')) fail('un file vecchio ha fatto ricomparire le Mele');
  if (errori.length) fail('errori nella pagina: ' + errori.join(' | '));
  console.log(process.exitCode ? 'Alcuni test sono falliti' : 'Tutti i test superati');
  await b.close(); srv.close();
})();
