/* Test 1.1.2: pezzi a 1, posizione del prodotto inserito, «Salva backup in…». Uso: node tests/test_v112.js (dati inventati). */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
const srv = http.createServer((q, r) => {
  let p = path.join(ROOT, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(d); });
}).listen(8768);

const products = { latte: { id: 'latte', name: 'Latte', aisle: 'x1', lastQty: 6, lastUnit: 'bottiglie' }, carne: { id: 'carne', name: 'Macinato', aisle: 'x1', lastQty: 500, lastUnit: 'g' }, zz: { id: 'zz', name: 'Zafferano', aisle: 'x2' } };
const items = [];
for (let i = 0; i < 25; i++) { products['p' + i] = { id: 'p' + i, name: 'Prodotto ' + i, aisle: 'x1' }; items.push({ id: 'i' + i, pid: 'p' + i, qty: 1, checked: false }); }
const dati = { aisles: [{ id: 'x1', name: 'Uno' }, { id: 'x2', name: 'Due' }], products, items, templates: [], tomb: {},
  history: [{ id: 'h1', date: '2026-01-01T10:00:00.000Z', items: [{ pid: 'latte', name: 'Latte', qty: 6, unit: 'bottiglie' }, { pid: 'carne', name: 'Macinato', qty: 500, unit: 'g' }] }] };

(async () => {
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const pg = await b.newPage({ viewport: { width: 390, height: 700 } });
  const errori = []; pg.on('pageerror', e => errori.push(e.message));
  await pg.addInitScript(d => {
    if (!localStorage.getItem('spesa-local-v1')) localStorage.setItem('spesa-local-v1', d);
    window.salvati = []; window.opzioni = []; window.annulla = false;
    window.showSaveFilePicker = async o => {
      window.opzioni.push({ id: o.id, startIn: o.startIn ? o.startIn.name : null });
      if (window.annulla) throw new DOMException('no', 'AbortError');
      return { name: o.suggestedName, createWritable: async () => ({ write: async t => window.salvati.push(t), close: async () => {}, abort: async () => {} }) };
    };
  }, JSON.stringify(dati));
  await pg.goto('http://localhost:8768/');
  const voce = pid => pg.evaluate(p => JSON.parse(localStorage.getItem('spesa-local-v1')).items.find(i => i.pid === p), pid);
  const vai = async t => { await pg.click('.burger'); await pg.click(`.ditem[data-go="${t}"]`); };
  const inVista = () => pg.$eval('.item.flash', e => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; });

  for (const [q, pid, qty, unit] of [['Latte', 'latte', 1, 'bottiglie'], ['Macinato', 'carne', 500, 'g']]) {
    await pg.fill('#q', q); await pg.click('#res .res:not(.create)');
    const v = await voce(pid); assert.deepStrictEqual([v.qty, v.unit], [qty, unit]);
  }
  await pg.fill('#q', 'Zafferano'); await pg.click('#res .res:not(.create)');
  assert(await inVista(), 'voce inserita non in vista');
  await pg.evaluate(() => scrollTo(0, 0));
  await pg.fill('#q', 'Novità'); await pg.click('#res .res.create'); await pg.click('[data-act="doCreate"]');
  await pg.waitForSelector('.item.flash'); assert(await inVista(), 'prodotto nuovo non in vista');

  // da storico
  await pg.click('[data-act="clear"]'); await pg.click('[data-act="clearAll"]');
  await vai('storico'); await pg.click('details summary >> nth=0').catch(() => {}); 
  await pg.$eval('[data-act="reuse"]', e => e.click());
  assert.strictEqual((await voce('latte')).qty, 1); assert.strictEqual((await voce('carne')).qty, 500);

  // salva backup
  await vai('storico');
  assert.strictEqual(await pg.$('[data-act="expAll"]'), null);
  await pg.click('[data-act="saveIn"]'); await pg.waitForFunction(() => window.salvati.length === 1);
  await pg.click('[data-act="saveIn"]'); await pg.waitForFunction(() => window.salvati.length === 2);
  const o = await pg.evaluate(() => window.opzioni);
  assert.strictEqual(o[0].id, 'backup-spesa'); assert(o[1].startIn && o[1].startIn.endsWith('.json'), 'non riparte dall ultimo file');
  const file = JSON.parse(await pg.evaluate(() => window.salvati[0])); assert(Array.isArray(file.cards)); assert.strictEqual(file.kind, 'completo');
  await pg.evaluate(() => window.annulla = true); await pg.click('[data-act="saveIn"]'); await pg.waitForTimeout(200);
  assert.strictEqual(await pg.$('[data-act="expAll"]'), null, 'annullare non è un errore');
  await vai('impostazioni'); assert(await pg.$('[data-act="saveIn"]'), 'manca in Impostazioni');
  // cronometro
  await vai('lista'); await pg.click('.timer');
  await pg.evaluate(() => localStorage.setItem('spesa-timer-v1', String(Date.now() - 32 * 60000)));
  await pg.fill('#q', 'Latte'); await pg.click('#res .res:not(.create)');
  assert((await pg.textContent('.timer')).includes('32:'), 'il cronometro non conta');
  await pg.click('.timer'); assert(await pg.$('#toast [data-act="timerReset"]'), 'manca Azzera');
  await pg.screenshot({ path: '/tmp/timer.png' });
  await pg.click('.chk >> nth=0'); await pg.click('[data-act="end"]'); await pg.click('[data-act="endYes"]');
  const ultima = await pg.evaluate(() => JSON.parse(localStorage.getItem('spesa-local-v1')).history[0]);
  assert(ultima.secs >= 1920 && ultima.secs < 1980, 'durata non salvata'); assert((await pg.textContent('.timer')).includes('Avvia'));
  await vai('storico'); assert((await pg.textContent('#main')).includes('32 min'));
  await pg.evaluate(() => window.annulla = false); await pg.click('[data-act="saveIn"]'); await pg.waitForFunction(() => window.salvati.length === 3);
  assert(JSON.parse(await pg.evaluate(() => window.salvati[2])).history.some(h => h.secs >= 1920));
  await pg.setViewportSize({ width: 360, height: 700 }); await vai('lista');
  assert(await pg.evaluate(() => document.documentElement.scrollWidth <= 360), 'intestazione troppo larga');
  assert.deepStrictEqual(errori, []);
  console.log('Tutti i test superati'); await b.close(); srv.close();
})().catch(e => { console.error('FALLITO:', e.message); process.exit(1); });
