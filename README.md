# Lista della Spesa

Versione corrente: **1.1.3**

Lista della spesa ordinata per corsie del supermercato, con archivio dei prodotti, storico delle spese e statistiche.
È un'app web installabile (PWA): **funziona anche offline**, in modalità aereo, e **i dati restano solo nel browser del dispositivo**.
Questo repository contiene solo il codice: nessun prodotto, corsia personale o spesa. Ognuno carica i propri dati da un file.

---

## 1. Come si usa

- **Lista**: le voci sono raggruppate per corsia, nell'ordine del giro; si spuntano con un tocco. Quantità con − / +, note, unità ("2 casse", "1 chilo", "x6" nella nota impostano la quantità).
- **Aggiungi**: la barra di ricerca trova i prodotti in archivio, o ne crea di nuovi. La corsia viene proposta dal nome; se non c'è una proposta sicura il prodotto va in **Da smistare** e si sistema dopo, tutto insieme.
- **Incolla una lista scritta** (da WhatsApp o dalle note): riconosce prodotti e quantità.
- **Modelli**: gruppi di prodotti da mettere in lista con un tocco.
- **Forse finiti**: suggerisce i prodotti il cui intervallo abituale tra un acquisto e l'altro è passato.
- **Concludi spesa**: le voci prese vanno nello storico, quelle non trovate restano in lista.
- **Vista solo lista**: caratteri grandi, schermo sempre acceso, solo le voci da spuntare.
- **Annulla / Ripeti** su tutte le modifiche alla lista.
- **Negozi**: ogni negozio ha la sua lista (es. il supermercato grande e quello veloce sotto casa). In alto nella lista il selettore **Negozio ▾** apre l'elenco: tocca un negozio per passarci, la matita per rinominarlo, collegargli una tessera o eliminarlo. Prodotti, corsie, modelli e storico sono in comune; lo storico indica il negozio. Le voci della versione 1.0.0 finiscono nel negozio «Principale».
- **Tessere**: menu → **Tessere**. Una tessera ha un nome, un numero e un formato di codice (EAN-13, EAN-8, UPC-A, Code 128, Code 39, ITF, QR). Si inserisce **scansionando il codice con la fotocamera** (Chrome su Android), **leggendo il codice da una foto**, oppure **scrivendo il numero**: l'app disegna il codice a barre e mostra anche il numero. Formato «Automatico» lo sceglie dal numero; se alla cassa non viene letto, prova un altro formato. Come ripiego si può aggiungere la **foto** della tessera (fronte e retro). Con una tessera collegata al negozio, sulla lista compare il pulsante **Tessera**: schermo bianco, codice grande, schermo sempre acceso; con **Foto** si vede la foto, con la freccia indietro del telefono si torna alla lista.
- **Impostazioni** per dispositivo: schermata iniziale, dimensione del testo, tema, opzioni della lista.

## 2. I dati

Tutto è salvato nel `localStorage` del browser, mai su un server. Il file di salvataggio è un JSON con:

| Campo | Contenuto |
|---|---|
| `aisles`, `aislesMod` | corsie in ordine e data dell'ultima modifica |
| `products` | archivio prodotti (nome, corsia, quantità abituale, alias, pausa) |
| `history` | spese concluse (con il negozio, `store`) |
| `items` | voci in lista di tutti i negozi, ognuna con il negozio (`lid`) |
| `templates` | modelli |
| `stores` | negozi (nome, data di modifica) |
| `tomb` | elementi eliminati di recente (servono alla sincronizzazione) |
| `settings` | impostazioni dell'interfaccia |

Ogni elemento modificato porta la data `mod`. I file delle versioni precedenti (`format: 1` e `2`) si caricano lo stesso: le voci senza negozio vanno nel «Principale».

**Tessere**: stanno solo nel telefono (numeri nel `localStorage`, foto in IndexedDB). Entrano **solo** nel file di «Scarica backup» (campi `cards` e `links`, foto comprese) e **non** nel file di «Invia file» né nella sincronizzazione tra telefoni. Il backup con le tessere contiene i numeri delle tue tessere: conservalo con cura.

> **Non caricare mai i file di salvataggio in questo repository.** Contengono i tuoi dati. Il `.gitignore` esclude `*.json` e `*.txt` per chi usa git, ma il caricamento dal sito di GitHub ("Add file → Upload files") **non** lo rispetta: lì carica solo i file elencati al punto 3.

## 3. Pubblicazione su GitHub Pages

1. Su GitHub crea un repository **pubblico** (es. `lista-spesa`).
2. **Add file → Upload files** e carica: `index.html`, `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `.nojekyll`. La cartella `tests` e questo README sono facoltativi. → **Commit changes**.
3. **Settings → Pages** → *Source*: "Deploy from a branch" → *Branch*: `main`, cartella `/ (root)` → **Save**.
4. Dopo 1–2 minuti l'app è su `https://<utente>.github.io/lista-spesa/`.

## 4. Installazione sul telefono

1. Apri l'indirizzo in **Chrome** (Android) o **Safari** (iPhone).
2. Android: menu ⋮ → **Installa app** (o "Aggiungi a schermata Home"). iPhone: Condividi → **Aggiungi alla schermata Home**.
3. Apri l'app dall'icona una volta con la rete attiva: da quel momento funziona anche offline.
4. Al primo avvio: **Carica file** e scegli il tuo file di salvataggio, poi **Sincronizza**. Spunta "Applica anche le impostazioni del file" se vuoi le stesse impostazioni.

## 5. Sincronizzare due telefoni

Non c'è un server: i telefoni si scambiano il file.

1. Telefono A: Storico → **Sincronizza e backup** → **Invia file** → WhatsApp (o email). Su Android il file arriva come `.txt`, perché la condivisione non accetta i `.json`: il contenuto è lo stesso.
2. Telefono B: salva il file ricevuto, poi Storico → **Ricarica da file** → scegli il file → **Sincronizza**.
3. Per allineare anche A, ripeti al contrario.

Aggiornare **tutti e due** i telefoni alla 1.1.0 prima di scambiarsi i file: la 1.0.0 non conosce i negozi e metterebbe tutte le voci in un'unica lista.

Regole dell'unione:
- **lista**: voce per voce (di tutti i negozi); se la stessa voce è stata cambiata su entrambi, vince la modifica più recente;
- **spese**: si sommano;
- **prodotti, corsie, modelli, negozi**: vince la modifica più recente;
- **eliminazioni**: ciò che è stato tolto da una parte (anche con "Concludi spesa") sparisce dall'altra, e un file vecchio non lo fa ricomparire.

Conviene usare l'orologio del telefono impostato in automatico, perché l'ordine delle modifiche si basa sull'ora.
"Sostituisci tutto con il file" cancella i dati del telefono e li rimpiazza con quelli del file: serve per ripartire da zero.

Nelle Impostazioni si può dare un **nome al telefono**: compare nel nome dei file inviati.

## 6. Aggiornare l'app

1. Modifica `index.html`, alza la versione in `APP_VERSION` (index.html) e in `CACHE` (sw.js), aggiorna questo README.
2. Carica i file nel repository. I telefoni vedono la nuova versione alla seconda apertura (la prima scarica l'aggiornamento in sottofondo).

I dati nel telefono non vengono toccati dagli aggiornamenti. Prima di aggiornamenti grossi conviene comunque un **Scarica backup**.

## 7. Test

```
npm i playwright
node tests/test_app.js
```
```
node tests/test_negozi_tessere.js
```
I test usano dati di esempio inventati. Il primo simula due telefoni che si scambiano il file; il secondo prova migrazione dalla 1.0.0, liste per negozio, tessere con foto, backup e scambio con negozi eliminati. La lettura con la fotocamera non si può provare nei test: va verificata a mano sul telefono.

## 8. Storico versioni

| Versione | Data | Cosa |
|---|---|---|
| 1.1.3 | 2026-12-30 | Piccolo cronometro in testa alla lista: un tocco lo avvia, «Concludi spesa» lo ferma e il tempo resta nello Storico |
| 1.1.2 | 2026-12-30 | «Salva backup in…» (scelta di cartella e nome); riaggiungendo un prodotto i pezzi ripartono da 1 (pesi e volumi restano); dopo l'inserimento la lista va sulla voce e la evidenzia |
| 1.1.1 | 2026-12-20 | La tessera a tutto schermo si trascina con il dito in su e in giù (per avvicinare il codice al lettore fisso) e al rilascio torna al centro |
| 1.1.0 | 2026-12-20 | **Negozi** (una lista per negozio, voci della 1.0.0 nel «Principale», storico per negozio, formato file 3) e **Tessere** (codice a barre/QR disegnato dal numero, scansione con la fotocamera, foto di ripiego, pulsante «Tessera» sulla lista, tessere solo nel backup scaricato). Va aggiornato anche l'altro telefono prima di scambiare file |
| 1.0.0 | 2026-12-07 | Prima versione pubblica: PWA offline, dati solo nel dispositivo, scheletro senza dati personali, sincronizzazione tra telefoni con unione voce per voce ed eliminazioni ricordate, invio del file con la condivisione del telefono, impostazioni incluse nel file |
