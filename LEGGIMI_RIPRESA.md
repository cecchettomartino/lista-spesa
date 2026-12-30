# Lista della Spesa — LEGGIMI per riprendere il lavoro (per Claude)

- App: Lista della Spesa (PWA offline, un solo `index.html`, JavaScript puro)
- **Versione codice: 1.1.3** · **Ultimo zip completo: v1.1.0** · data: 2026-12-20
- File: `index.html`, `sw.js`, `manifest.webmanifest`, 3 icone, `tests/test_app.js`, `tests/test_negozi_tessere.js`, `README.md`, questo file.
- Repository pubblico `cecchettomartino/lista-spesa` (GitHub Pages dal branch `main`).

## 2. Come riprendere in una nuova chat
Allega lo zip (o di' «riprendiamo lista della spesa» se c'è il repository) e scrivi «riprendiamo». Estrai in una cartella nuova e vuota, leggi questo file, poi `index.html` e `README.md`, ripristina i test (`npm i playwright`, `node tests/test_app.js`, `node tests/test_negozi_tessere.js`; con Chrome di sistema `CHROME_PATH=/usr/bin/google-chrome`) e riferisci in due righe: versione, esito test, cosa è in sospeso.

## 3. Chi e cosa
- L'autore sviluppa app per uso personale, attento alla privacy (GDPR): i dati restano sul dispositivo, nessun server.
- Il repository è **pubblico**: dentro solo codice, nessun dato personale, nessun numero di tessera reale (nei test solo dati inventati).
- Due telefoni si allineano scambiandosi un file (WhatsApp). Chi usa già l'app non deve perdere dati: modifiche retrocompatibili.
- Android/Chrome è il caso d'uso principale.

## 4. Regole di lavoro
- Versionamento X.Y.Z: Z ritocchi, Y funzioni nuove, X cambi di impianto. Versione in `APP_VERSION` (index.html), `CACHE` e intestazione di `sw.js`, `<title>`, README (versione + storico), questo file.
- Ritocchi: modifica sul posto, commit su GitHub dei soli file toccati, niente zip; zip completo solo a cambio di versione Y/X o a fine sessione. Revisione Opus solo su `git diff` se tocca sicurezza/dati/concorrenza.
- Lingua: italiano, risposte brevi. Non incollare codice nei messaggi.
- Mai caricare nel repository file di salvataggio (`*.json`, `*.txt`) o dati reali.

## 5. Struttura dei dati
`localStorage`: `spesa-local-v1` (aisles, aislesMod, products, history, items di TUTTI i negozi con `lid`, stores, templates, tomb), `spesa-settings-v1` (impostazioni del dispositivo, incluso `store` = negozio aperto), `spesa-sync-v1` (info ultimo scambio), `spesa-cards-v1` (tessere e collegamenti negozio→tessera). IndexedDB `spesa-foto`/`p`: chiavi `<idTessera>:f` e `:b` con la foto come data URL JPEG (max 1280 px).
Tessera: `{id,name,fmt,code,mod,createdAt,pf,pb}` (`fmt` = formato BarcodeDetector come `ean_13`, oppure `photo` se solo foto). Negozio: `{id,name,mod}`; il negozio `main` («Principale») è quello di migrazione.
File di salvataggio: `app:'lista-spesa'`, `kind` storico/lista/completo, `format` 3 (1 e 2 si caricano). `completo` ha stores, items con `lid`, history con `store`, tomb (con `stores`), settings (senza `store`, `device`, `lastTab`). Il campo `cards` (+ `links`) è presente **solo** nel backup scaricato (`exportAllWithCards`), mai nell'invio (`shareAll`).

## 6. Funzioni e comportamento
- In memoria `S.items` = voci del negozio aperto; `S.other` = voci degli altri. Tutto il codice storico lavora su `S.items`. `allItems()`, `splitItems()`, `setAllItems()`, `ensureStores()` tengono insieme i pezzi; dopo ogni caricamento o unione si chiama `ensureStores(); splitItems()`.
- Cambio negozio (`setStore`): `saveItems()`, `splitItems()` (che azzera `lastItemKeys`), annulla/ripeti azzerati.
- Unione (`syncFrom`): lavora sull'insieme di tutte le voci; negozi uniti per `mod` con lapidi (`tomb.stores`); un negozio eliminato porta via le sue voci (lapidi sulle voci); non si elimina mai l'ultimo negozio. Voci con `lid` sconosciuto vanno nel Principale.
- Tessere: non entrano nella sincronizzazione; `applyCards` le unisce dal backup (vince `mod` più recente, nessuna cancellazione).
- Codici: `BC` (script separato) disegna SVG per EAN-13/8, UPC-A, Code 128 (set B, set C per cifre pari), Code 39, ITF, QR (libreria `qrcode-generator` 1.4.4, MIT, inclusa minificata nello stesso file). Formato «auto»: 13/12/8 cifre con controllo valido → EAN/UPC, altrimenti Code 128.
- Scansione: `BarcodeDetector` + `getUserMedia` (solo Chrome Android e browser compatibili); altrimenti numero a mano o foto.
- Tessera a tutto schermo: overlay bianco, `wakeLock`, `history.pushState` + `popstate` per il tasto indietro.

## 7. Configurazione tecnica
PWA con `sw.js` (risposta dalla cache e aggiornamento in sottofondo; si vede alla seconda apertura). Pubblicazione su GitHub Pages (`main`, root). Nessuna dipendenza di rete a parte i font Google (facoltativi).

## 8. Decisioni e scelte scartate
- Negozio = lista + tessera collegata; corsie uguali per tutti i negozi (ordine per negozio scartato per ora). Una tessera può servire più negozi.
- Apertura: lista del negozio usato per ultimo con pulsante «Tessera» in alto (non la tessera subito).
- Inserimento tessere: scansione + numero a mano + foto di ripiego (IndexedDB).
- Tessere solo nel backup scaricato, non nel file inviato né nella sincronizzazione.
- Firebase e server scartati (dati solo nel dispositivo). Sincronizzazione automatica con Apps Script + Drive: proposta, **non decisa**.

## 9. Rischi e limiti noti
- **Non provato dal vivo**: lettura con la fotocamera e `BarcodeDetector` (i test non hanno fotocamera); aspetto del codice sullo schermo e lettura da parte dello scanner del negozio (da verificare alla cassa). Il disegno dei codici è stato verificato con un decodificatore indipendente (zxing-cpp) per tutti i formati.
- Un telefono con la 1.0.0 che riceve un file 1.1.0 unisce tutte le liste in una sola: aggiornare entrambi.
- Eliminare una tessera e poi ricaricare un vecchio backup la fa ricomparire.
- Formati non disegnabili (Data Matrix, PDF417, Aztec, Codabar, UPC-E, Code 93): resta il numero e serve la foto.
- Revisione Opus 1.1.0 fatta (4 bug corretti, vedi sezione 11). Rischi residui: telefoni con versioni diverse (aggiornare entrambi); il tasto indietro durante la scansione non chiude la fotocamera (si preme «Annulla»); tornando da secondo piano lo schermo non resta più acceso; backup più pesante con molte foto.

## 10. Test
`node tests/test_app.js` (scambio file tra due telefoni) e `node tests/test_negozi_tessere.js` (migrazione, negozi, tessere con foto, backup, eliminazione negozio, file 1.0.0). Dipendenza: `playwright` (+ Chrome). Attesi: «Tutti i test superati» da entrambi (il secondo include 11 sezioni). Porte 8766 e 8767.

## 11. Storico tecnico
- 1.1.0 (2026-12-20): negozi, tessere, formato file 3, versione nel titolo e nel menu. Funzioni nuove: blocco «negozi» e «tessere» in `index.html`, script `BC`. Revisione Opus: (1) `mergeProducts` non aggiornava `mod` delle voci degli altri negozi; (2) `fmt` tessera importato non validato (HTML injection in `renderCardEdit`), ora `/^[a-z0-9_]{1,20}$/`; (3) wake lock rilasciato se la tessera si chiude prima; (4) doppia fotocamera con due tocchi su Scansiona. Test nelle sezioni 8–11 del file test_negozi_tessere.js.

## 12. Stato e da fare
- Da provare sul telefono: scansione fotocamera, lettura dello scanner del negozio.
- Idee: ordine delle corsie per negozio; sincronizzazione automatica (Apps Script + Drive) in una versione successiva; app a parte per le tessere se diventano molte.

### Diario delle consegne leggere
- 2026-12-20 · 1.1.1 · tessera a tutto schermo trascinabile in verticale (pointer events su `#cv-area`, ritorno al centro al rilascio, limiti: sotto l'intestazione e fondo schermo) · decisione di Martino: come Google Wallet, per lettori fissi e bassi · da provare sul telefono (gesto col dito vero); revisione Opus saltata (solo interfaccia, nessun dato toccato).
- 2026-12-30 · 1.1.2 · «Salva backup in…» come nel Correttore (card anche in Impostazioni; ultimo file ricordato in IndexedDB `backup:handle` e passato come `startIn`; «Scarica backup» solo se il selettore manca o fallisce); pezzi a 1 quando si riaggiunge (kg/etti/g/l restano; i modelli tengono le loro quantità); dopo ricerca/crea la lista scorre sulla voce · test `tests/test_v112.js` · da provare sul telefono con cartella Drive; revisione Opus saltata (formato del backup invariato).
- 2026-12-30 · 1.1.3 · cronometro spesa (`spesa-timer-v1`, per telefono), si ferma con «Concludi spesa», durata in `history[].secs` (facoltativo, nei file di scambio; oltre 6 ore non salvato); tocco mentre corre → «Azzera» · test in `tests/test_v112.js` · revisione Opus saltata.
