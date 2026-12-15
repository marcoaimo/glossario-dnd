#!/usr/bin/env node
/**
 * Servizio dei vettori per la ricerca per significato del glossario.
 *
 * Calcola il vettore (embedding) di una domanda con lo stesso modello che tools/vettori.mjs usa per le voci
 * (multilingual-e5-small, quantizzato): il browser manda il testo e riceve 384 numeri, senza scaricare niente.
 * Il modello si carica una volta all'avvio; poi ogni domanda costa poche decine di millisecondi.
 *
 *   POST /vettore   { "testo": "un oggetto per un ladro di livello 5" }  →  { "vettore": [384 numeri], "modello": "…" }
 *   GET  /salute    stato del servizio
 *
 * Variabili d'ambiente:
 *   PORTA               porta HTTP (predefinita 8787)
 *   ORIGINI             origini ammesse per CORS, separate da virgole (es. https://marcoaimo.github.io)
 *   SUPABASE_URL        se impostate, ogni richiesta viene verificata sul glossario: passa solo chi
 *   SUPABASE_ANON_KEY   può leggerlo (login, link pubblico o chiave strumento), con una cache di 10 minuti
 *   LIMITE_MINUTO       richieste al minuto per indirizzo IP (predefinito 60)
 *   CACHE_MODELLI       cartella dove tenere il modello scaricato (predefinita ./modelli)
 *   GLOSSARIO_VETTORI_FINTI=1   vettori di prova senza modello, solo per i test
 *
 * Nessun accesso al database né ai contenuti: riceve un testo e restituisce un vettore.
 */
import { createServer } from "node:http";
import { createHash } from "node:crypto";

const PORTA = Number(process.env.PORTA || 8787);
const ORIGINI = (process.env.ORIGINI || "").split(",").map((s) => s.trim()).filter(Boolean);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const LIMITE_MINUTO = Number(process.env.LIMITE_MINUTO || 60);
const MODELLO = "Xenova/multilingual-e5-small";
const NOME_MODELLO = "multilingual-e5-small";
const DIMENSIONI = 384;
const MAX_CARATTERI = 1000;

// --- modello -------------------------------------------------------------------------
function vettoreFinto(testo) {
  const v = new Float32Array(DIMENSIONI);
  for (const p of testo.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z0-9]{3,}/g) || []) {
    let h = 2166136261;
    for (const c of p.slice(0, 6)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    v[Math.abs(h) % DIMENSIONI] += 1;
  }
  const n = Math.hypot(...v) || 1;
  return Array.from(v, (x) => x / n);
}

let pronto = false;
let calcola;
async function caricaModello() {
  if (process.env.GLOSSARIO_VETTORI_FINTI === "1") {
    calcola = async (t) => vettoreFinto(t);
  } else {
    const { pipeline, env } = await import("@huggingface/transformers");
    env.cacheDir = process.env.CACHE_MODELLI || new URL("./modelli/", import.meta.url).pathname;
    const estrattore = await pipeline("feature-extraction", MODELLO, { dtype: "q8" });
    calcola = async (t) => Array.from((await estrattore(t, { pooling: "mean", normalize: true })).data);
    await calcola("query: prova");   // riscalda il modello
  }
  pronto = true;
  console.log(`✔ modello pronto (${process.env.GLOSSARIO_VETTORI_FINTI === "1" ? "finto, per i test" : NOME_MODELLO})`);
}

// --- verifica dell'accesso (facoltativa) ---------------------------------------------
const accessi = new Map();   // impronta delle credenziali → scadenza
async function puoLeggere(req) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return true;
  const auth = req.headers.authorization || "";
  const link = req.headers["x-glossario-link"] || "";
  if (!auth && !link) return false;
  const chiave = createHash("sha256").update(`${auth}\n${link}`).digest("hex");
  if ((accessi.get(chiave) || 0) > Date.now()) return true;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/glossario_verifica`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json",
      Authorization: auth || `Bearer ${SUPABASE_ANON_KEY}`, ...(link ? { "x-glossario-link": link } : {}) },
    body: JSON.stringify({ chiave: null }),
  }).catch(() => null);
  if (!r?.ok) return false;
  accessi.set(chiave, Date.now() + 10 * 60_000);
  if (accessi.size > 5000) accessi.clear();
  return true;
}

// --- limite di richieste ---------------------------------------------------------------
const finestre = new Map();   // ip → { inizio, n }
function troppeRichieste(ip) {
  const ora = Date.now();
  const f = finestre.get(ip);
  if (!f || ora - f.inizio > 60_000) { finestre.set(ip, { inizio: ora, n: 1 }); return false; }
  f.n++;
  if (finestre.size > 10_000) finestre.clear();
  return f.n > LIMITE_MINUTO;
}

// --- HTTP ------------------------------------------------------------------------------
function cors(req, res) {
  const origine = req.headers.origin;
  if (origine && (ORIGINI.includes(origine) || ORIGINI.includes("*"))) {
    res.setHeader("Access-Control-Allow-Origin", origine);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "authorization, content-type, x-glossario-link");
    res.setHeader("Access-Control-Max-Age", "86400");
  }
}
const invia = (res, stato, corpo) => { res.writeHead(stato, { "Content-Type": "application/json" }); res.end(JSON.stringify(corpo)); };

const server = createServer(async (req, res) => {
  cors(req, res);
  const percorso = new URL(req.url, "http://x").pathname;
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  if (req.method === "GET" && percorso === "/salute") return invia(res, pronto ? 200 : 503, { pronto, modello: NOME_MODELLO, dimensioni: DIMENSIONI });
  if (req.method !== "POST" || percorso !== "/vettore") return invia(res, 404, { errore: "non trovato" });

  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket.remoteAddress || "";
  if (troppeRichieste(ip)) return invia(res, 429, { errore: "Troppe richieste: riprova tra un minuto." });
  if (!pronto) return invia(res, 503, { errore: "Il modello si sta caricando: riprova tra qualche secondo." });

  let corpo = "";
  for await (const pezzo of req) { corpo += pezzo; if (corpo.length > 20_000) return invia(res, 413, { errore: "Richiesta troppo grande" }); }
  let testo;
  try { testo = String(JSON.parse(corpo).testo || "").trim(); } catch { return invia(res, 400, { errore: "JSON non valido" }); }
  if (!testo) return invia(res, 400, { errore: "Manca il testo" });
  if (!(await puoLeggere(req))) return invia(res, 401, { errore: "Accesso al glossario non valido" });

  try {
    const vettore = await calcola(`query: ${testo.slice(0, MAX_CARATTERI)}`);
    invia(res, 200, { vettore: vettore.map((x) => Math.round(x * 1e6) / 1e6), modello: NOME_MODELLO });
  } catch (e) {
    console.error(e);
    invia(res, 500, { errore: "Calcolo del vettore non riuscito" });
  }
});

server.listen(PORTA, () => console.log(`… servizio vettori sulla porta ${PORTA}${ORIGINI.length ? `, origini: ${ORIGINI.join(", ")}` : ", nessuna origine CORS ammessa"}${SUPABASE_URL ? ", accesso verificato sul glossario" : ""}`));
caricaModello().catch((e) => { console.error(`✖ modello non caricato: ${e.message}`); process.exit(1); });
