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
- `supabase/seed.sql` — dati iniziali: le 152 voci del glossario della scheda (sintesi SRD 5.2.1) e 206 termini del lessico
- `app/` — app web (Vite + React + TypeScript) per cercare, consultare e gestire le voci
- `client/glossario-client.js` — client per gli strumenti, ES5 senza dipendenze (va anche sul Kindle)

## Chi vede cosa

| Chi | Come entra | Cosa può fare |
|---|---|---|
| Admin (tu) | login | tutto: voci, fonti, lessico, utenti, chiavi, import/export, storico |
| Lettore (giocatori) | login, dopo che gli assegni il ruolo | cerca e legge |
| Strumento | chiave `gls_…` creata in *Gestione* | legge tramite le funzioni `glossario_*` |
| Chiunque altro | — | niente (anche chi si registra resta «in attesa» finché non gli dai un ruolo) |

Le tabelle hanno Row Level Security. La chiave pubblica del progetto (anon/publishable) da sola non legge nulla: serve un login con ruolo oppure una chiave strumento valida.

## Messa in funzione

Serve un account Supabase e Node 20+. Docker serve solo se vuoi il database anche in locale.

1. **Crea il progetto** su supabase.com (regione EU, es. Frankfurt). Annota la password del database.
2. **Chiudi le registrazioni**: *Authentication → Sign In / Providers → Email* disattiva «Allow new users to sign up». In *Authentication → URL Configuration* imposta come Site URL l'indirizzo dell'app, e anche `http://localhost:5173` tra i Redirect URLs.
3. **Crea schema e dati**, dalla cartella del progetto:
   ```bash
   npx supabase login
   npx supabase init            # crea supabase/config.toml, non tocca migrazioni e seed
   npx supabase link --project-ref <ref-del-progetto>
   npx supabase db push --include-seed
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
6. **Giocatori**: *Authentication → Users → Invite user*. Quando hanno impostato la password, in *Gestione → Utenti* assegni il ruolo «Lettore».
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
| `glossario_cerca` | `q`, `filtri` (`tipo`, `fonte`, `stato`, `tag`, `padre`, `livello`, `scuola`, `classe`, `concentrazione`, `rituale`, `ordine`: rilevanza·alfabetico·lettura, `solo_titolo`), `limite` ≤ 200, `scarto` | righe con `id`, `titolo`, `titolo_en`, `tipo`, `fonte_id`, `stato`, `dati`, `estratto`, `punteggio`, `totale` |
| `glossario_voce` | `voce_id` | la voce completa più `fonte`, `padre`, `figli`, `collegamenti` (riferimenti `[[…]]` già risolti), `citata_da` |
| `glossario_trova` | `nomi[]` | mappa nome → voce, cercando per id, titolo, titolo inglese e alias |
| `glossario_facette` | — | tipi, fonti e tag con i conteggi, per i filtri |
| `glossario_lessico` | `ruleset_` (`2014`/`2024`, facoltativo) | mappa EN → IT |
| `glossario_importa` | `voci` (array JSON), `sovrascrivi_riviste` | solo admin o service key: inserisce o aggiorna in blocco |

Tutte accettano anche `chiave`; un utente loggato non ne ha bisogno.

## Il modello dei dati

- **fonti**: un manuale, un'avventura, l'SRD, le tue note. `id` corto e minuscolo (`srd521`, `phb24`, `p13`) e `ruleset` 2014/2024.
- **voci**: tutto ciò che si consulta: condizioni, regole, incantesimi, mostri, oggetti, sezioni di un'avventura. `id` = `<fonte>.<slug>`.
  - `testo` (italiano) e `testo_en` (originale) in Markdown. Collegamenti con `[[srd521.prono]]`, `[[srd521.prono|a terra]]` o `[[Prono]]`.
  - `stato`: `estratta` (solo inglese) → `tradotta` (automatica) → `rivista` (controllata da te). Le voci riviste non vengono sovrascritte dagli import se non lo chiedi.
  - `dati` (JSON) per i campi strutturati: per gli incantesimi `livello`, `scuola`, `tempo`, `gittata`, `componenti`, `durata`, `concentrazione`, `rituale`, `classi`, che alimentano i filtri. Per i mostri, `stats`.
  - `padre_id` e `ordine` per la struttura di manuali e avventure (capitoli → sezioni).
- **voci_revisioni**: la versione precedente di ogni modifica o eliminazione, ripristinabile dall'app.
- **termini**: il lessico EN → IT che la traduzione automatica usa per tenere gli stessi nomi; `verificato` indica i termini controllati sul manuale italiano.
- **tipi**: condizione, regola, azione, incantesimo, mostro, oggetto, classe, sezione…; se ne possono aggiungere.

## Pipeline di importazione

Ogni fonte da caricare si prepara come file JSON in `inbox/<fonte>.json` (cartella esclusa da git), con `fonte`, `termini` facoltativi e `voci` nel formato della tabella `voci`. Lo prepara la skill *glossario-importa-link* di Claude partendo da un link di D&D Beyond, oppure la pipeline descritta in `FORMATO.md` nel progetto Glossario.

Per caricarlo serve la service key, che resta solo sul Mac in `.env.importa` (escluso da git):

```bash
# .env.importa
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...        # Project Settings → API Keys → secret / service_role
```

```bash
node tools/importa.mjs inbox/p13.json --prova   # controlla il file senza scrivere
node tools/importa.mjs inbox/p13.json           # crea o aggiorna fonte, termini nuovi e voci
```

Lo script aggiunge solo i termini che non esistono già e passa le voci da `glossario_importa`: le voci con stato `rivista` restano protette, a meno di `--sovrascrivi-riviste`. Nessuna dipendenza, basta Node 20.

## Contenuti e riservatezza

Le voci iniziali sono sintesi in italiano del System Reference Document 5.2.1 di Wizards of the Coast LLC (https://www.dndbeyond.com/srd), con licenza CC BY 4.0. Il materiale dei manuali acquistati vive solo nel database, accessibile a te e ai giocatori che abiliti. Questo repository contiene schema, codice e dati SRD, quindi può restare pubblico; meglio però tenerlo privato. Contenuto non ufficiale, non approvato né sponsorizzato da Wizards of the Coast.
