#!/usr/bin/env node
/**
 * Carica nel database una fonte preparata dalla skill glossario-importa-link (o a mano).
 *
 *   node tools/importa.mjs inbox/p13.json                       importa
 *   node tools/importa.mjs inbox/p13.json --prova               controlla il file, senza rete e senza scrivere
 *   node tools/importa.mjs inbox/p13.json --sovrascrivi-riviste anche le voci già rivedute
 *   node tools/importa.mjs --lessico                            salva il lessico del database in inbox/lessico.json
 *
 * Il file JSON ha questa forma:
 *   {
 *     "fonte":   { id, titolo, titolo_it, tipo, ruleset, url, livello, estratta_il, note, ordine },
 *     "termini": [ { en, it, categoria, ruleset, verificato, mantieni, note } ],   // facoltativo
 *     "voci":    [ { id, fonte_id, tipo, titolo, titolo_en, alias, tag, testo, testo_en,
 *                    stato, padre_id, ordine, pagina, origine, dati } ],
 *     "tipi":    [ { id, nome, plurale, ordine } ]                                   // facoltativo: tipi di voce nuovi
 *   }
 *
 * Credenziali: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY dalle variabili d'ambiente
 * oppure dal file .env.importa nella radice del progetto (escluso da git).
 * La service key resta su questo computer: non va mai nell'app, negli strumenti o nel repository.
 *
 * Dopo ogni import riuscito aggiorna inbox/lessico.json, che la skill usa per tradurre
 * con la terminologia del database.
 *
 * Link e immagini nel testo delle voci:
 *   [testo](https://www.dndbeyond.com/...)  resta un link: l'app lo apre come voce del glossario
 *                                           se esiste una voce con quella "origine", altrimenti su D&D Beyond.
 *                                           I link relativi (/sources/...) diventano assoluti.
 *   ![didascalia](https://...immagine)      l'immagine viene scaricata e caricata nel bucket privato
 *                                           "immagini" di Supabase; nel testo diventa storage:<fonte>/<file>.
 *   ![didascalia](inbox/dh/mappa.jpg)       stessa cosa per un file locale sotto inbox/ (es. la mappa di un quickplay
 *                                           scaricata dal VTT), con il percorso relativo alla radice del progetto.
 *
 * Nessuna dipendenza: serve solo Node 20 o successivo. Se è installato «npm install --prefix tools»,
 * alla fine calcola anche i vettori per la ricerca per significato (tools/vettori.mjs).
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const prova = args.includes("--prova");
const soloLessico = args.includes("--lessico");
const sovrascriviRiviste = args.includes("--sovrascrivi-riviste");

if (!file && !soloLessico) {
  console.error("Uso: node tools/importa.mjs <file.json> [--prova] [--sovrascrivi-riviste]\n     node tools/importa.mjs --lessico");
  process.exit(1);
}

// --- regole del database (supabase/migrations) -------------------------------------
const TIPI_VOCE = ["condizione", "regola", "azione", "incantesimo", "mostro", "oggetto", "oggetto-magico", "classe",
  "sottoclasse", "privilegio", "specie", "background", "talento", "sezione", "tipo-danno", "scuola-magia",
  "caratteristica", "abilita", "proprieta-arma", "maestria-arma", "termine", "png", "mappa"];
const TIPI_FONTE = ["rulebook", "supplement", "adventure", "srd", "homebrew", "note"];
const STATI = ["estratta", "tradotta", "rivista"];
const ID_FONTE = /^[a-z0-9][a-z0-9-]*$/;
const ID_VOCE = /^[a-z0-9][a-z0-9-]*\.[a-z0-9][a-z0-9.-]*$/;
const CAMPI_VOCE = ["id", "fonte_id", "tipo", "titolo", "titolo_en", "alias", "tag", "testo", "testo_en", "stato",
  "padre_id", "ordine", "pagina", "origine", "dati"];
const CAMPI_FONTE = ["id", "titolo", "titolo_it", "tipo", "ruleset", "url", "livello", "estratta_il", "note", "ordine"];
const CAMPI_TERMINE = ["en", "it", "categoria", "ruleset", "verificato", "mantieni", "note"];
const LINK = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;
const IMMAGINE = /!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g;
const IMMAGINE_LOCALE = /!\[([^\]]*)\]\((?:\.\/)?(inbox\/[^)\s]+)\)/g;
const ID_TIPO = /^[a-z][a-z0-9-]*$/;
const LINK_RELATIVO = /(\]\()(\/(?:sources|spells|monsters|magic-items|equipment|feats|backgrounds|classes|species|races|compendium|attachments)[^)\s]*)\)/g;
const BUCKET = "immagini";

// --- credenziali e API ------------------------------------------------------------
const envFile = join(ROOT, ".env.importa");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const URL_ = (process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
if (!prova && (!URL_ || !KEY)) {
  console.error("Mancano SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (in .env.importa o nelle variabili d'ambiente).");
  process.exit(1);
}
// Chiavi JWT legacy (eyJ…) vanno anche in Authorization; le nuove sb_secret_… solo in apikey
const headers = { apikey: KEY, "Content-Type": "application/json", ...(KEY.startsWith("eyJ") ? { Authorization: `Bearer ${KEY}` } : {}) };

async function api(path, { method = "GET", body, prefer } = {}) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    method,
    headers: { ...headers, ...(prefer ? { Prefer: prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}
async function tutte(path) {
  const out = [];
  for (let da = 0; ; da += 1000) {
    const pag = await api(`${path}${path.includes("?") ? "&" : "?"}limit=1000&offset=${da}`);
    out.push(...pag);
    if (pag.length < 1000) return out;
  }
}

async function salvaLessico() {
  const termini = await tutte("termini?select=en,it,categoria,ruleset,verificato,mantieni,note&order=en");
  mkdirSync(join(ROOT, "inbox"), { recursive: true });
  const dest = join(ROOT, "inbox", "lessico.json");
  writeFileSync(dest, JSON.stringify({ aggiornato_il: new Date().toISOString(), termini }, null, 1));
  console.log(`✔ lessico: ${termini.length} termini in inbox/lessico.json`);
}

if (soloLessico) {
  await salvaLessico();
  process.exit(0);
}

// --- lettura e controlli ------------------------------------------------------------
const dati = JSON.parse(readFileSync(resolve(process.cwd(), file), "utf8"));
const { fonte, termini = [], voci = [], tipi = [] } = dati;
for (const v of voci) for (const campo of ["testo", "testo_en"])
  if (typeof v[campo] === "string") v[campo] = v[campo].replace(LINK_RELATIVO, "$1https://www.dndbeyond.com$2)");
const errori = [];
const avvisi = [];
const scarta = (obj, campi, dove) => {
  const extra = Object.keys(obj).filter((k) => !campi.includes(k));
  if (extra.length) avvisi.push(`${dove}: campi ignorati ${extra.join(", ")}`);
  return Object.fromEntries(campi.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));
};

if (!fonte?.id) errori.push("manca fonte.id");
else {
  if (!ID_FONTE.test(fonte.id)) errori.push(`fonte.id "${fonte.id}": solo minuscole, numeri e trattini`);
  if (!fonte.titolo) errori.push("manca fonte.titolo");
  if (fonte.tipo && !TIPI_FONTE.includes(fonte.tipo)) errori.push(`fonte.tipo "${fonte.tipo}" non valido (${TIPI_FONTE.join(", ")})`);
  if (fonte.ruleset && !["2014", "2024"].includes(String(fonte.ruleset))) errori.push(`fonte.ruleset "${fonte.ruleset}": usa "2014" o "2024"`);
}
if (!Array.isArray(voci) || !voci.length) errori.push("il file non contiene voci");
for (const t of tipi) {
  if (!t.id || !ID_TIPO.test(t.id)) errori.push(`tipo "${t.id}": id non valido (minuscole, numeri e trattini)`);
  if (!t.nome || !t.plurale) errori.push(`tipo "${t.id}": servono nome e plurale`);
}
const tipiValidi = new Set([...TIPI_VOCE, ...tipi.map((t) => t.id)]);

const ids = new Set();
const titoli = new Set();
const conFigli = new Set(voci.map((v) => v.padre_id).filter(Boolean)); // i capitoli possono essere solo un indice
for (const v of voci) {
  const dove = v.id || `(voce senza id: ${v.titolo})`;
  if (!v.id || !ID_VOCE.test(v.id)) errori.push(`${dove}: id non valido (atteso <fonte>.<slug> in minuscolo)`);
  else if (fonte?.id && !v.id.startsWith(`${fonte.id}.`)) errori.push(`${v.id}: l'id deve iniziare con "${fonte.id}."`);
  if (ids.has(v.id)) errori.push(`${v.id}: id ripetuto nel file`);
  ids.add(v.id);
  for (const t of [v.titolo, v.titolo_en, ...(v.alias ?? [])]) if (t) titoli.add(String(t).toLowerCase());
  if (v.fonte_id !== fonte?.id) errori.push(`${dove}: fonte_id "${v.fonte_id}" diverso da "${fonte?.id}"`);
  if (!v.titolo) errori.push(`${dove}: manca il titolo`);
  if (!tipiValidi.has(v.tipo)) errori.push(`${dove}: tipo "${v.tipo}" non valido (aggiungilo in "tipi" se è nuovo)`);
  if (!STATI.includes(v.stato ?? "tradotta")) errori.push(`${dove}: stato "${v.stato}" non valido`);
  if ((v.stato ?? "tradotta") !== "estratta" && !v.testo && !conFigli.has(v.id)) avvisi.push(`${dove}: stato "${v.stato ?? "tradotta"}" ma testo italiano vuoto`);
  if (v.stato === "estratta" && !v.testo_en) avvisi.push(`${dove}: stato "estratta" ma testo_en vuoto`);
  if (v.ordine != null && !Number.isInteger(v.ordine)) errori.push(`${dove}: ordine deve essere un intero`);
  if (v.dati != null && (typeof v.dati !== "object" || Array.isArray(v.dati))) errori.push(`${dove}: dati deve essere un oggetto`);
  if (v.alias != null && !Array.isArray(v.alias)) errori.push(`${dove}: alias deve essere un array`);
  if (v.tag != null && !Array.isArray(v.tag)) errori.push(`${dove}: tag deve essere un array`);
  if (v.tipo === "incantesimo" && v.dati?.livello != null && !(Number.isInteger(v.dati.livello) && v.dati.livello >= 0 && v.dati.livello <= 9))
    errori.push(`${dove}: dati.livello deve essere un intero da 0 a 9`);
  if (v.tipo === "mostro" && v.dati?.stats && typeof v.dati.stats !== "object") errori.push(`${dove}: dati.stats deve essere un oggetto`);
  if (v.padre_id === v.id) errori.push(`${dove}: è padre di se stessa`);
}

// padri e collegamenti fuori dal file: da cercare nel database
const padriEsterni = [...new Set(voci.map((v) => v.padre_id).filter((p) => p && !ids.has(p)))];
const linkEsterni = [...new Set(voci.flatMap((v) => [...`${v.testo ?? ""}\n${v.testo_en ?? ""}`.matchAll(LINK)].map((m) => m[1].trim())))]
  .filter((l) => !ids.has(l) && !titoli.has(l.toLowerCase()));

// cicli tra padri
const padreDi = new Map(voci.map((v) => [v.id, v.padre_id]));
for (const v of voci) {
  const visti = new Set([v.id]);
  for (let p = padreDi.get(v.id); p && padreDi.has(p); p = padreDi.get(p)) {
    if (visti.has(p)) { errori.push(`${v.id}: ciclo tra le voci padre`); break; }
    visti.add(p);
  }
}
for (const [i, t] of termini.entries()) {
  if (!t.en || !t.it) errori.push(`termine ${i + 1}: servono en e it`);
  if (t.ruleset != null && !["2014", "2024"].includes(String(t.ruleset))) errori.push(`termine "${t.en}": ruleset "${t.ruleset}" non valido`);
}

const perTipo = voci.reduce((acc, v) => ((acc[v.tipo] = (acc[v.tipo] ?? 0) + 1), acc), {});
const perStato = voci.reduce((acc, v) => ((acc[v.stato ?? "tradotta"] = (acc[v.stato ?? "tradotta"] ?? 0) + 1), acc), {});
console.log(`Fonte ${fonte?.id} (${fonte?.titolo_it ?? fonte?.titolo}): ${voci.length} voci`, perTipo, perStato, `· ${termini.length} termini proposti`);
avvisi.forEach((a) => console.warn(`! ${a}`));
if (errori.length) {
  errori.forEach((e) => console.error(`✖ ${e}`));
  console.error(`${errori.length} errori: niente è stato importato.`);
  process.exit(1);
}

const urlImmagini = [...new Set(voci.flatMap((v) => [...`${v.testo ?? ""}\n${v.testo_en ?? ""}`.matchAll(IMMAGINE)].map((m) => m[2])))];
const fileImmagini = [...new Set(voci.flatMap((v) => [...`${v.testo ?? ""}\n${v.testo_en ?? ""}`.matchAll(IMMAGINE_LOCALE)].map((m) => m[2])))];
for (const f of fileImmagini) if (!existsSync(join(ROOT, f))) errori.push(`immagine locale non trovata: ${f}`);
if (errori.length) {
  errori.forEach((e) => console.error(`✖ ${e}`));
  console.error(`${errori.length} errori: niente è stato importato.`);
  process.exit(1);
}
const nLink = voci.reduce((n, v) => n + (`${v.testo ?? ""}`.match(/\]\(https?:\/\/(www\.)?dndbeyond\.com\//g) ?? []).length, 0);
if (urlImmagini.length || fileImmagini.length || nLink)
  console.log(`  ${urlImmagini.length + fileImmagini.length} immagini da caricare (${fileImmagini.length} locali) · ${nLink} link a D&D Beyond nel testo italiano`);
for (const v of voci) if (v.origine && !/^https?:\/\//.test(v.origine)) avvisi.push(`${v.id}: origine "${v.origine}" non è un URL assoluto`);

if (prova) {
  if (padriEsterni.length) console.log(`? padri da trovare nel database: ${padriEsterni.join(", ")}`);
  if (linkEsterni.length) console.log(`? collegamenti da trovare nel database: ${linkEsterni.join(", ")}`);
  console.log("✔ file valido (prova: nessuna scrittura)");
  process.exit(0);
}

// --- controlli sul database ---------------------------------------------------------
if (padriEsterni.length) {
  const trovati = new Set((await api(`voci?select=id&id=in.(${padriEsterni.map((p) => `"${p}"`).join(",")})`)).map((r) => r.id));
  const mancanti = padriEsterni.filter((p) => !trovati.has(p));
  if (mancanti.length) {
    console.error(`✖ padri inesistenti nel database: ${mancanti.join(", ")}. Niente è stato importato.`);
    process.exit(1);
  }
}
if (linkEsterni.length) {
  const risolti = await api("rpc/glossario_trova", { method: "POST", body: { nomi: linkEsterni } });
  const nonTrovati = linkEsterni.filter((l) => !risolti?.[l]);
  if (nonTrovati.length) console.warn(`! collegamenti senza voce (nell'app appariranno tratteggiati): ${nonTrovati.join(", ")}`);
}

// --- 1. fonte -----------------------------------------------------------------------
// una fonte già presente non viene toccata: le correzioni fatte nell'app restano
const nuovaFonte = !(await api(`fonti?select=id&id=eq.${encodeURIComponent(fonte.id)}`)).length;
if (nuovaFonte) await api("fonti", { method: "POST", body: scarta(fonte, CAMPI_FONTE, "fonte"), prefer: "return=minimal" });
console.log(`✔ fonte ${fonte.id}${nuovaFonte ? " creata" : " già presente"}`);

// --- 2. termini nuovi (non tocca quelli già presenti) ---------------------------------
if (termini.length) {
  const esistenti = await tutte("termini?select=en,ruleset");
  const chiave = (t) => `${t.en.toLowerCase()}|${t.ruleset ?? ""}`;
  const giaNoti = new Set(esistenti.map(chiave));
  const generici = new Set(esistenti.filter((t) => !t.ruleset).map((t) => t.en.toLowerCase()));
  const visti = new Set();
  const nuovi = termini
    .filter((t) => !giaNoti.has(chiave(t)) && !generici.has(t.en.toLowerCase()) && !visti.has(chiave(t)) && visti.add(chiave(t)))
    // PostgREST vuole le stesse chiavi in tutte le righe
    .map((t) => ({ en: t.en, it: t.it, categoria: t.categoria ?? null, ruleset: t.ruleset != null ? String(t.ruleset) : null,
      verificato: !!t.verificato, mantieni: !!t.mantieni, note: t.note ?? null }));
  if (nuovi.length) await api("termini", { method: "POST", body: nuovi, prefer: "return=minimal" });
  console.log(`✔ termini: ${nuovi.length} nuovi, ${termini.length - nuovi.length} già presenti`);
}

// --- 2b. tipi di voce nuovi (quelli già presenti restano come sono) -------------------
if (tipi.length) {
  await api("tipi?on_conflict=id", { method: "POST", prefer: "resolution=ignore-duplicates,return=minimal",
    body: tipi.map((t) => ({ id: t.id, nome: t.nome, plurale: t.plurale, ordine: t.ordine ?? 100 })) });
  console.log(`✔ tipi: ${tipi.map((t) => t.id).join(", ")}`);
}

// --- 3. immagini: scaricate e caricate nel bucket, riferimenti riscritti ---------------
if (urlImmagini.length || fileImmagini.length) {
  const { createHash } = await import("node:crypto");
  const EST = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg", "image/avif": "avif" };
  const esistenti = new Set();
  try {
    const r = await fetch(`${URL_}/storage/v1/object/list/${BUCKET}`, { method: "POST", headers, body: JSON.stringify({ prefix: `${fonte.id}/`, limit: 10000 }) });
    if (r.ok) for (const o of await r.json()) esistenti.add(o.name.replace(/^.*\//, ""));
  } catch { /* elenco non disponibile: carica comunque */ }
  const mappa = new Map();
  let caricate = 0, gia = 0;
  for (const url of urlImmagini) {
    const base = createHash("sha1").update(url).digest("hex").slice(0, 16);
    const gi = [...esistenti].find((n) => n.startsWith(base + "."));
    if (gi) { mappa.set(url, `storage:${fonte.id}/${gi}`); gia++; continue; }
    try {
      const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh) glossario-dnd/1.0", Accept: "image/*" } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const tipo = (r.headers.get("content-type") ?? "").split(";")[0].trim();
      if (!tipo.startsWith("image/")) throw new Error(`non è un'immagine (${tipo || "tipo sconosciuto"})`);
      const est = EST[tipo] ?? (url.match(/\.(jpe?g|png|webp|gif|svg|avif)(\?|$)/i)?.[1].toLowerCase().replace("jpeg", "jpg") ?? "img");
      const percorso = `${fonte.id}/${base}.${est}`;
      const su = await fetch(`${URL_}/storage/v1/object/${BUCKET}/${percorso}`, {
        method: "POST", headers: { ...headers, "Content-Type": tipo, "x-upsert": "true", "cache-control": "max-age=31536000" },
        body: Buffer.from(await r.arrayBuffer()),
      });
      if (!su.ok) throw new Error(`caricamento: ${su.status} ${await su.text()}`);
      mappa.set(url, `storage:${percorso}`); caricate++;
    } catch (e) {
      console.warn(`! immagine non importata, resta il link originale: ${url} (${e.message})`);
    }
  }
  // file locali sotto inbox/: nome dal contenuto, così un file uguale non viene ricaricato
  const TIPO_EST = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml", avif: "image/avif" };
  for (const f of fileImmagini) {
    try {
      const corpo = readFileSync(join(ROOT, f));
      const est = (f.match(/\.([a-z0-9]+)$/i)?.[1] ?? "").toLowerCase();
      const tipo = TIPO_EST[est];
      if (!tipo) throw new Error(`estensione "${est}" non supportata`);
      const nome = `${createHash("sha1").update(corpo).digest("hex").slice(0, 16)}.${est.replace("jpeg", "jpg")}`;
      if (esistenti.has(nome)) { mappa.set(f, `storage:${fonte.id}/${nome}`); gia++; continue; }
      const su = await fetch(`${URL_}/storage/v1/object/${BUCKET}/${fonte.id}/${nome}`, {
        method: "POST", headers: { ...headers, "Content-Type": tipo, "x-upsert": "true", "cache-control": "max-age=31536000" }, body: corpo,
      });
      if (!su.ok) throw new Error(`caricamento: ${su.status} ${await su.text()}`);
      mappa.set(f, `storage:${fonte.id}/${nome}`); caricate++;
    } catch (e) {
      console.warn(`! immagine locale non importata: ${f} (${e.message})`);
    }
  }
  for (const v of voci) for (const campo of ["testo", "testo_en"])
    if (typeof v[campo] === "string") v[campo] = v[campo]
      .replace(IMMAGINE, (m, alt, url) => mappa.has(url) ? `![${alt}](${mappa.get(url)})` : m)
      .replace(IMMAGINE_LOCALE, (m, alt, f) => mappa.has(f) ? `![${alt}](${mappa.get(f)})` : m);
  const totImm = urlImmagini.length + fileImmagini.length;
  console.log(`✔ immagini: ${caricate} caricate, ${gia} già presenti, ${totImm - caricate - gia} non riuscite`);
}

// --- 4. voci, a blocchi, padri prima dei figli (le "rivista" restano protette) --------
const profondita = (v) => { let n = 0; for (let p = v.padre_id; p && padreDi.has(p); p = padreDi.get(p)) n++; return n; };
const ordinate = voci.map((v) => scarta(v, CAMPI_VOCE, v.id)).sort((a, b) => profondita(a) - profondita(b));
const tot = { nuove: 0, aggiornate: 0, saltate: 0 };
for (let i = 0; i < ordinate.length; i += 25) {
  const r = await api("rpc/glossario_importa", { method: "POST", body: { voci: ordinate.slice(i, i + 25), sovrascrivi_riviste: sovrascriviRiviste } });
  for (const k of Object.keys(tot)) tot[k] += r[k] ?? 0;
}
console.log(`✔ voci: ${tot.nuove} nuove, ${tot.aggiornate} aggiornate, ${tot.saltate} saltate perché riviste`);

await salvaLessico();

// Vettori per la ricerca per significato (tools/vettori.mjs): solo se le dipendenze facoltative sono installate
if (existsSync(join(ROOT, "tools/node_modules/@huggingface/transformers")) || process.env.GLOSSARIO_VETTORI_FINTI === "1") {
  try {
    const { aggiornaVettori } = await import("./vettori.mjs");
    await aggiornaVettori({ fonte: fonte.id });
  } catch (e) {
    console.error(`⚠ vettori non aggiornati: ${e.message}\n  Riprova con: node tools/vettori.mjs --fonte ${fonte.id}`);
  }
} else {
  console.log(`ℹ ricerca per significato: per calcolare i vettori installa una volta «npm install --prefix tools», poi node tools/vettori.mjs`);
}
