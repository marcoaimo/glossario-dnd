# Glossario D&D in italiano

Il tuo materiale di D&D tradotto in italiano, in un database su Supabase. Lo leggono tutti i tuoi strumenti: la scheda Kindle, l'app di consultazione e quelli che verranno.

```
                       ┌──────────────── Supabase ─────────────────┐
 pipeline D&D Beyond → │ Postgres: fonti · voci · termini · storico │
 (service key)         │ ricerca full-text italiana, RLS, funzioni  │
                       └───────▲──────────────▲──────────────▲──────┘
                               │ login        │ login        │ chiave strumento
                         app (admin)    app (giocatori)   scheda Kindle, altri strumenti
                         legge/modifica  sola lettura      sola lettura, client ES5
```

- `supabase/migrations/` — schema, permessi e funzioni di ricerca/API
- `supabase/migrations/…_dati_srd.sql` — dati di base, come migrazione così arrivano anche in produzione: le 152 voci del glossario nato per la scheda Kindle (sintesi SRD 5.2.1) e 206 termini del lessico
- `app/` — app web (Vite + React + TypeScript) per cercare, consultare e gestire le voci
- `client/glossario-client.js` — client per gli strumenti, ES5 senza dipendenze (va anche sul Kindle)

## Chi vede cosa

| Chi | Come entra | Cosa può fare |
|---|---|---|
| Admin (tu) | login | tutto: voci, fonti, lessico, utenti, chiavi, import/export, storico |
| Lettore (giocatori) | invito creato in *Gestione*, oppure login dopo che gli assegni il ruolo | cerca e legge (con un invito, solo le fonti scelte) |
| Chi ha un link pubblico | link `…/#/link/pub_…` creato in *Gestione*, senza account | legge solo le fonti scelte, finché il link è valido |
| Strumento | chiave `gls_…` creata in *Gestione* | legge tramite le funzioni `glossario_*` |
| Chiunque altro | — | niente (anche chi si registra resta «in attesa» finché non gli dai un ruolo) |

Le tabelle hanno Row Level Security. La chiave pubblica del progetto (anon/publishable) da sola non legge nulla: serve un login con ruolo, un link pubblico valido (l'app lo manda nell'header `x-glossario-link`) oppure una chiave strumento valida. Le fonti visibili si decidono in un solo punto, `glossario_fonti_lettura()`, usato da policy, immagini e funzioni di lettura.

## Messa in funzione

Serve un account Supabase e Node 20+. Docker serve solo se vuoi il database anche in locale.

1. **Crea il progetto** su supabase.com (regione EU, es. Frankfurt). Annota la password del database.
2. **Chiudi le registrazioni**: *Authentication → Sign In / Providers → Email* disattiva «Allow new users to sign up». In *Authentication → URL Configuration* imposta come Site URL l'indirizzo dell'app, e anche `http://localhost:5173` tra i Redirect URLs.
3. **Crea schema e dati**, dalla cartella del progetto:
   ```bash
   npx supabase login
   npx supabase init            # crea supabase/config.toml, non tocca le migrazioni
   npx supabase link --project-ref <ref-del-progetto>
   npx supabase db push         # schema, dati SRD, bucket immagini
   ```
4. **Crea il tuo utente admin**: *Authentication → Users → Add user* con la tua email e una password. Poi nel *SQL Editor*:
   ```sql
   update public.profili set ruolo = 'admin' where email = 'tua@email.it';
   ```
5. **Avvia l'app**:
   ```bash
   cd app
   cp .env.example .env.local   # URL e chiave anon/publishable da Project Settings → API
   npm install
   npm run dev                  # http://localhost:5173
   ```
   L'app non contiene dati: senza login non mostra nulla.

   **Pubblicazione su GitHub Pages** (workflow `.github/workflows/pages.yml`, parte a ogni push su `main` che tocca `app/`):
   - *Settings → Pages → Build and deployment → Source*: **GitHub Actions**
   - *Settings → Secrets and variables → Actions → Variables*: `SUPABASE_URL` e `SUPABASE_ANON_KEY`
   - in Supabase, *Authentication → URL Configuration*: Site URL `https://marcoaimo.github.io/glossario-dnd/`, da aggiungere anche tra i Redirect URLs

   L'indirizzo dell'app è `https://marcoaimo.github.io/glossario-dnd/`.
6. **Giocatori**: in *Gestione → Link di condivisione* crei due tipi di link, entrambi con scadenza e con la scelta delle fonti visibili (tutto il glossario, anche le fonti future, oppure solo quelle spuntate). Il link si vede una volta sola: copialo o condividilo.
   - **Invito con nome** (`…/#/invito/inv_…`): chi lo apre scrive il suo nome ed entra come «Lettore», senza email né password. Lo vedi tra gli utenti, puoi limitare gli usi e togliere l'accesso a chi è entrato. L'accesso resta su quel browser; dal proprio account può collegare un'email per entrare anche altrove. Richiede, una volta sola in Supabase, *Authentication → Sign In / Providers → Allow anonymous sign-ins* attivo. Un accesso anonimo senza invito non vede nulla.
   - **Link pubblico** (`…/#/link/pub_…`): chiunque lo apra legge subito, senza nome né account; il link resta salvato nel browser finché non si esce. Revocato o scaduto, smette di funzionare per tutti alla richiesta successiva.
   - Con *Modifica…* cambi le fonti di un link esistente (vale subito anche per chi è già entrato) e la pagina che apre.
   - **Link a una pagina precisa:** un link (invito o pubblico) può aprire una ricerca, le carte, un confronto, una voce, l'indice di una fonte o il lessico invece della pagina iniziale. Nel campo «Apre la pagina» incolli un link del glossario (intero o solo la parte dopo `#`), oppure usi **Condividi** nella pagina stessa (ricerca, carte, confronto, voce: lo vede solo l'admin), che apre il modulo già compilato. Se scegli solo alcune fonti, quelle della pagina si aggiungono da sole; se le togli, un avviso ricorda che chi apre il link la vedrebbe vuota. Il link resta corto: la pagina è salvata in `inviti.destinazione`.

   In alternativa, account con email: *Authentication → Users → Invite user*; quando hanno impostato la password, in *Gestione → Utenti* assegni il ruolo «Lettore».
7. **Strumenti**: in *Gestione → Chiavi degli strumenti* crei una chiave per ciascuno (si vede una volta sola) e la passi al client.

In locale, con Docker attivo, `npx supabase start` crea un Supabase completo sul Mac con schema e dati iniziali; `npx supabase db reset` lo riporta allo stato pulito.

## Usare il glossario da uno strumento

```html
<script src="glossario-client.js"></script>
<script>
var g = new GlossarioClient({ url: 'https://<ref>.supabase.co', anonKey: '<chiave pubblica>', chiave: 'gls_…' });

g.cerca('afferrare', { tipo: 'condizione' }, function (err, risultati) { /* [{ id, titolo, tipo, estratto, totale, … }] */ });
g.voce('srd521.prono', function (err, v) { box.innerHTML = g.html(v.testo, v.collegamenti); });
g.trova(['Prono', 'Incosciente', 'Grappled'], function (err, mappa) { /* nome → { id, titolo, tipo } */ });
g.lessico(function (err, lessico) { /* { "Faerie Fire": "Luminescenza", … } */ });
</script>
```

`voce`, `trova`, `lessico` e `facette` restano in cache nel browser: senza rete il client restituisce l'ultima copia con `offline: true`. Non mettere la chiave dentro un repository pubblico: fai inserire la chiave dallo strumento stesso, per esempio in una schermata di impostazioni che la salva nel browser.

Le stesse funzioni si chiamano via REST da qualsiasi linguaggio:

```bash
curl -X POST https://<ref>.supabase.co/rest/v1/rpc/glossario_cerca \
  -H "apikey: <chiave pubblica>" -H "Content-Type: application/json" \
  -d '{"q": "prono", "filtri": {"tipo": "condizione"}, "chiave": "gls_…"}'
```

| Funzione | Parametri | Restituisce |
|---|---|---|
| `glossario_cerca` | `q`, `filtri` (`tipo`, `fonte`, `ruleset` 2014·2024, `stato`, `tag`, `padre`, `livello`, `scuola`, `classe`, `concentrazione`, `rituale`, `ordine`: rilevanza·alfabetico·lettura, `solo_titolo`), `limite` ≤ 200, `scarto` | righe con `id`, `titolo`, `titolo_en`, `tipo`, `fonte_id`, `ruleset`, `stato`, `dati`, `estratto`, `punteggio`, `totale` |
| `glossario_voce` | `voce_id` | la voce completa più `fonte`, `padre`, `percorso` (capitoli che la contengono), `figli`, `precedente` e `successiva` (ordine di lettura della fonte), `collegamenti` (riferimenti `[[…]]` già risolti), `citata_da` |
| `glossario_indice` | `fonte` | l'indice della fonte in ordine di lettura: righe con `id`, `titolo`, `titolo_en`, `tipo`, `stato`, `padre_id`, `livello`, `ordinata` (false = voce sciolta, fuori dall'albero), `figli` |
| `glossario_trova` | `nomi[]`, `edizione` (facoltativa) | mappa nome → voce, cercando per id, titolo, titolo inglese e alias; a parità preferisce l'edizione indicata |
| `glossario_facette` | — | tipi, fonti, edizioni e tag con i conteggi, per i filtri |
| `glossario_lessico` | `ruleset_` (`2014`/`2024`, facoltativo) | mappa EN → IT |
| `glossario_importa` | `voci` (array JSON), `sovrascrivi_riviste` | solo admin o service key: inserisce o aggiorna in blocco |

Tutte accettano anche `chiave`; un utente loggato non ne ha bisogno.

## Il modello dei dati

- **fonti**: un manuale, un'avventura, l'SRD, le tue note. `id` corto e minuscolo (`srd51`, `srd521`, `phb24`, `p13`) e `ruleset`: `2014` per le regole 5e, `2024` per le 5.5e. L'edizione della fonte vale per tutte le sue voci:
  - nell'app c'è il filtro «5e (2014) · 5.5e (2024)», che resta come scelta predefinita, e ogni risultato porta il suo bollino;
  - i collegamenti `[[Nome]]` e i link a D&D Beyond si risolvono prima nella stessa edizione della voce che li contiene (Prisoner 13, che è 2014, apre il Prono dell'SRD 5.1);
  - un link a D&D Beyond senza una voce con la stessa `origine` si risolve per nome inglese (`…/monsters/17045-veteran` → la voce con `titolo_en` «Veteran»), per mostri, incantesimi, oggetti magici, talenti, background, classi e specie.
- **voci**: tutto ciò che si consulta: condizioni, regole, incantesimi, mostri, oggetti, sezioni di un'avventura. `id` = `<fonte>.<slug>`.
  - `testo` (italiano) e `testo_en` (originale) in Markdown. Collegamenti con `[[srd521.prono]]`, `[[srd521.prono|a terra]]` o `[[Prono]]`.
  - `stato`: `estratta` (solo inglese) → `tradotta` (automatica) → `rivista` (controllata da te). Le voci riviste non vengono sovrascritte dagli import se non lo chiedi.
  - `dati` (JSON) per i campi strutturati: per gli incantesimi `livello`, `scuola`, `tempo`, `gittata`, `componenti`, `durata`, `concentrazione`, `rituale`, `classi`, che alimentano i filtri. Per i mostri, `stats`.
  - Alcuni dati si ricavano da soli dal testo a ogni salvataggio (trigger `voci_dati_derivati`), dalla prima riga in corsivo: per gli oggetti magici `categoria`, `rarita` (elenco), `sintonia`, `sintonia_con`, `sintonia_classi`; per i mostri `gs` (da `stats.cr`), `taglia` e `tipo_creatura`.
- **voci_vettori**: il vettore (embedding) di ogni voce per la ricerca per significato, con l'impronta del testo da cui è stato calcolato. Lo scrive solo `tools/vettori.mjs`; si legge da `glossario_cerca_significato`.
  - `padre_id` e `ordine` per la struttura di manuali e avventure (capitoli → sezioni).
- **voci_revisioni**: la versione precedente di ogni modifica o eliminazione, ripristinabile dall'app.
- **termini**: il lessico EN → IT che la traduzione automatica usa per tenere gli stessi nomi; `verificato` indica i termini controllati sul manuale italiano.
- **tipi**: condizione, regola, azione, incantesimo, mostro, oggetto, classe, sezione…; se ne possono aggiungere.

## Importare manuali e avventure

Il flusso parte da un link di D&D Beyond:

1. **In Claude**, con la skill *glossario-importa-link* e la cartella del progetto collegata, incolli il link e chiedi di importarlo. Claude legge la pagina dal browser integrato (una pagina alla volta, con la tua sessione), la divide in voci (sezioni, statblock), la traduce usando il lessico in `inbox/lessico.json` e scrive `inbox/<fonte>.json`. Poi lo controlla con `--prova`.
2. **Sul Mac** lanci l'import, che richiede la service key:

```bash
node tools/importa.mjs inbox/p13.json --prova   # controlla il file, senza rete e senza scrivere
node tools/importa.mjs inbox/p13.json           # carica fonte, termini nuovi e voci
node tools/importa.mjs --lessico                # aggiorna solo inbox/lessico.json
```

La service key resta solo sul Mac, in `.env.importa` (escluso da git):

```bash
# .env.importa
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...        # Project Settings → API Keys → secret / service_role
```

Cosa fa lo script (nessuna dipendenza, basta Node 20):

- **Controlli prima di scrivere:** id e tipi validi, `fonte_id` coerente, padri esistenti (nel file o già nel database) e senza cicli. I collegamenti `[[…]]` non risolti generano solo un avviso, e nell'app appaiono tratteggiati. Se c'è un errore non scrive niente.
- **Fonte:** la crea se non esiste; una fonte già presente non viene toccata, così le correzioni fatte nell'app restano.
- **Termini:** aggiunge solo quelli nuovi; i termini esistenti, anche già verificati, restano come sono.
- **Voci:** le passa da `glossario_importa` a blocchi, padri prima dei figli. Le voci con stato `rivista` restano protette, a meno di `--sovrascrivi-riviste`.
- **Lessico:** alla fine salva il lessico aggiornato in `inbox/lessico.json`, così la traduzione successiva usa anche i termini appena aggiunti.

Formato del file: `fonte` (id, titolo, titolo_it, tipo, ruleset, url, livello, estratta_il, note, ordine), `tipi` e `termini` facoltativi (en, it, categoria, ruleset, verificato, mantieni, note) e `voci` con gli stessi campi della tabella `voci`. Nel testo delle voci, oltre al Markdown normale:

- `:::sidebar Titolo` … `:::` per i riquadri laterali (anche `:::nota`, `:::avviso`…; il tipo diventa la classe CSS);
- `> 📊 Statblock: [[p13.prisoner-13|Nome]]` per richiamare lo statblock di un mostro, che ha i numeri in `dati.stats` (`ac`, `hp`, `hp_dice`, `speed`, `abilities` str…cha, `cr`, `xp`, `pb`) e nell'app si vede come scheda;
- link come normali link Markdown all'URL di D&D Beyond, `[testo](https://www.dndbeyond.com/sources/…#Ancora)` (quelli relativi vengono resi assoluti): se esiste una voce con quella `origine`, l'app apre la voce del glossario, altrimenti la pagina su D&D Beyond in una nuova scheda. Così i link si «accendono» da soli man mano che importi altre pagine;
- immagini e mappe come `![Mappa 4.1: didascalia](URL dell'immagine)`: lo script le scarica e le carica nel bucket privato `immagini` di Supabase, e nel testo diventano `storage:<fonte>/<file>`. Nell'app le vedono solo gli utenti con un ruolo, con link temporanei; un tocco le apre a dimensione piena. Se un'immagine non si scarica, resta il link originale e lo script lo segnala.
- immagini locali come `![Mappa 1.01: didascalia](inbox/dh/mappa.jpg)`, con il percorso relativo alla radice del progetto: stesso trattamento, ma il file viene letto dal disco (serve per le mappe dei quickplay, che su D&D Beyond hanno URL firmati che scadono).

Il file può avere anche `tipi`, un elenco di tipi di voce nuovi (`id`, `nome`, `plurale`, `ordine`) che lo script aggiunge se mancano. I tipi `png` (personaggi non giocanti) e `mappa` sono già nella migrazione `20261214100000_tipi_png_mappa.sql`.

### Avventure quickplay (VTT di D&D Beyond)

I quickplay come *Dice Hard* non hanno pagine di compendio: la pagina di presentazione (`/play/campaigns/quickplay/<nome>`) ha solo la sinossi, e l'avventura vive nel VTT (`/games/<id>`) come una scena con mappa, segnaposto e note del DM. Si importano così:

- **Lettura:** Claude apre il gioco con Claude in Chrome (il browser con il login), sceglie una per una le note dal menu del pannello *DM Prep* e ne legge l'HTML, senza toccare la scena, i token o la nebbia. La mappa si prende dall'URL dell'immagine caricata dal VTT. Note e mappa arrivano nella cartella Download e da lì in `inbox/<fonte>/`.
- **Voci:** la sinossi più la nota generale diventano `<fonte>.introduzione`; ogni nota di scena è una `sezione` figlia, nell'ordine dei segnaposto; la mappa è una voce di tipo `mappa` con l'immagine locale e i link alle scene; i PNG delle sezioni «Who's Here?» diventano voci `png` sotto `<fonte>.personaggi`, con il profilo collegato al mostro dell'SRD e i brani di ogni scena in cui compaiono. I riferimenti tra scene diventano `[[<fonte>.<scena>|…]]`.
- **Origine:** l'URL della pagina di presentazione con un'ancora per voce (`…/quickplay/dice-hard#5a-the-gatehouse`), visto che il VTT non ha indirizzi per le singole note.

Le sezioni di un manuale o di un'avventura usano `padre_id` e `ordine`: ogni fonte ha una pagina indice (`#/fonte/<id>`) con capitoli e sezioni come nell'originale, ogni voce mostra il percorso (fonte › capitolo › sezione) e i comandi per passare alla sezione precedente o successiva nell'ordine di lettura, anche tra capitoli diversi. Tra sorelle conta `ordine`, poi il titolo; le voci senza padre e senza `ordine` restano fuori dall'albero e nell'indice compaiono sotto «Altre voci», raggruppate per tipo.

## Ricerca avanzata

**Filtri per oggetti magici e mostri.** Scegliendo il tipo «Oggetti magici» compaiono categoria, rarità, sintonia, «utilizzabili da» (una classe: esclude gli oggetti in sintonia solo con altre classi) e «adatti al livello» (le rarità della tabella della DMG: raro dal 5°, molto raro dall'11°, leggendario dal 17°). Con «Mostri»: GS da/a, taglia, tipo di creatura e ordine per GS.

**Per significato.** Accanto alla ricerca per parole può comparire «Per significato»: si scrive una richiesta («un oggetto per un ladro di livello 5 per muoversi senza essere visti») e l'app:

1. ne ricava i filtri ovvi (tipo di voce, classe, livello, rarità, GS), che compaiono tra i filtri e si possono togliere;
2. chiede il vettore della domanda al **servizio dei vettori** (`servizi/vettori`), che usa lo stesso modello delle voci: il browser manda il testo e riceve 384 numeri, senza scaricare modelli;
3. ordina le voci per somiglianza con il loro vettore (pgvector), con una piccola spinta a quelle che contengono anche le parole.

Se cerchi oggetti per una classe, alla domanda si aggiunge il profilo della classe (per il ladro: furtività, destrezza, armi accurate…), così «per un ladro» pesa anche senza parole precise.

**È spenta finché non la attivi:** in *Gestione → Ricerca per significato* inserisci l'indirizzo del servizio (con «Prova» per controllarlo). Senza indirizzo il pulsante non compare e restano solo la ricerca per parole e i filtri.

Il servizio (`servizi/vettori/server.mjs`, Node 20, nessun database) carica il modello all'avvio (~120 MB su disco, ~300–500 MB di RAM) e risponde in poche decine di millisecondi. Su un droplet:

```bash
# copia la cartella servizi/vettori sul server, poi
cp .env.example .env        # ORIGINI = indirizzo dell'app; SUPABASE_URL e SUPABASE_ANON_KEY = quelli pubblici dell'app
docker build -t glossario-vettori .
docker run -d --name glossario-vettori --restart unless-stopped -p 127.0.0.1:8787:8787 \
  -v glossario-modelli:/app/modelli --env-file .env glossario-vettori
# oppure senza Docker: npm install && node server.mjs (c'è anche glossario-vettori.service per systemd)
```

Davanti serve HTTPS (l'app è su HTTPS): per esempio Caddy con `vettori.tuodominio.it { reverse_proxy 127.0.0.1:8787 }`. Il servizio accetta solo le origini in `ORIGINI`, limita le richieste per IP (`LIMITE_MINUTO`) e, con `SUPABASE_URL` e `SUPABASE_ANON_KEY`, risponde solo a chi può leggere il glossario (login, link pubblico o chiave): l'app gli passa le stesse credenziali che usa con Supabase.

I vettori delle voci si calcolano sul Mac, in locale, con lo stesso modello:

```bash
npm install --prefix tools            # una volta sola (installa @huggingface/transformers, ~500 MB in tools/node_modules)
node tools/vettori.mjs                # vettori mancanti o di voci cambiate
node tools/vettori.mjs --fonte wa     # solo una fonte
node tools/vettori.mjs --tutti        # ricalcola tutto
```

Dopo `npm install --prefix tools`, `importa.mjs` aggiorna da solo i vettori della fonte importata. Il testo indicizzato è titolo, titolo inglese, tipo, alias e i primi ~1.800 caratteri della voce (il modello legge al massimo 512 token): per le sezioni lunghe delle avventure conta soprattutto l'inizio.

## Confronto

Creature, PNG, incantesimi, specie e oggetti magici si possono affiancare (fino a 4 voci): **Confronta** nella pagina della voce o **+** nei risultati di ricerca le mette in una barra in fondo allo schermo, da cui si apre il confronto (`#/confronta?ids=…`, il link si può condividere). La tabella mostra i dati strutturati (GS, CA, PF, velocità, caratteristiche; livello, scuola, componenti; categoria, rarità, sintonia), i campi letti dal testo (sensi, lingue, resistenze, taglia e velocità delle specie…) e i nomi di tratti e azioni per sezione. Il valore più alto di una riga è in grassetto con ▲, le righe uguali per tutte le voci sono in grigio e si possono nascondere con «Solo le differenze»; i tratti in comune hanno ✓. Dalla stessa pagina si cercano altre voci da aggiungere.

## Contenuti e riservatezza

Le regole base sono il testo ufficiale italiano dei System Reference Document di Wizards of the Coast LLC, con licenza CC BY 4.0 (attribuzione completa nella nota di ciascuna fonte):

- **SRD 5.1** (regole 2014, fonte `srd51`): https://dnd.wizards.com/it/resources/systems-reference-document. Il PDF italiano non contiene le condizioni prono, spaventato, stordito e trattenuto: nel glossario sono tradotte dall'SRD 5.1 inglese e restano «da rivedere».
- **SRD 5.2.1** (regole 2024, fonte `srd521`): https://www.dndbeyond.com/srd. Le voci del vecchio glossario sintetico hanno lo stesso id; la sintesi resta in `dati.sintesi`.

I file da importare (`inbox/srd51.json`, `inbox/srd521.json`) si generano dai PDF ufficiali; i nomi inglesi di mostri, incantesimi e oggetti magici sono abbinati con i dati aperti di [5e-database](https://github.com/5e-bits/5e-database) (licenza MIT) e finiscono anche nel lessico.

Il materiale dei manuali acquistati vive solo nel database, accessibile a te e ai giocatori che abiliti. Questo repository contiene schema, codice e dati SRD, quindi può restare pubblico; meglio però tenerlo privato. Contenuto non ufficiale, non approvato né sponsorizzato da Wizards of the Coast.
