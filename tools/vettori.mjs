#!/usr/bin/env node
/**
 * Calcola i vettori (embedding) delle voci per la ricerca per significato, sul tuo computer:
 * nessuna API esterna, il modello multilingual-e5-small viene scaricato una volta da Hugging Face
 * (~120 MB, poi resta in cache) e gira in locale.
 *
 *   npm install --prefix tools          una volta sola, installa @huggingface/transformers
 *   node tools/vettori.mjs               vettori mancanti o di voci cambiate, in tutte le fonti
 *   node tools/vettori.mjs --fonte wa    solo una fonte
 *   node tools/vettori.mjs --tutti       ricalcola tutto (dopo un cambio di modello o di testo indicizzato)
 *
 * tools/importa.mjs lo lancia da solo dopo ogni import, se le dipendenze sono installate.
 * Credenziali come importa.mjs: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY da .env.importa o dall'ambiente.
 */
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const MODELLO = "Xenova/multilingual-e5-small";
export const DIMENSIONI = 384;
const NOME_MODELLO = "multilingual-e5-small";   // in voci_vettori.modello
const MAX_CARATTERI = 1800;                      // il modello legge al massimo 512 token
const LOTTO = 16;

/** Markdown della voce → testo semplice da indicizzare (stessa logica per tutte le voci) */
export function testoDaIndicizzare(v, nomeTipo = v.tipo) {
  const pulito = (s) => (s || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")                        // immagini
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, "$1")                   // [[id|testo]]
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")                       // [testo](url)
    .replace(/^:::\w*\s*/gm, "").replace(/^@@\w+\s*/gm, "")
    .replace(/[#>*_|`]+/g, " ").replace(/-{3,}/g, " ")
    .replace(/\s+/g, " ").trim();
  const testa = [v.titolo, v.titolo_en && v.titolo_en !== v.titolo ? `(${v.titolo_en})` : "", "—", nomeTipo,
    (v.alias || []).length ? `· ${(v.alias || []).join(", ")}` : ""].filter(Boolean).join(" ");
  const corpo = pulito(v.testo) || pulito(v.testo_en);
  return `passage: ${testa}. ${corpo}`.slice(0, MAX_CARATTERI);
}
export const impronta = (testo) => createHash("md5").update(`${NOME_MODELLO}\n${testo}`).digest("hex");

/** Vettore di prova senza modello (GLOSSARIO_VETTORI_FINTI=1): parole → 384 dimensioni, solo per i test */
export function vettoreFinto(testo) {
  const v = new Float32Array(DIMENSIONI);
  for (const p of testo.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z0-9]{3,}/g) || []) {
    let h = 2166136261;
    for (const c of p.slice(0, 6)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    v[Math.abs(h) % DIMENSIONI] += 1;
  }
  const n = Math.hypot(...v) || 1;
  return Array.from(v, (x) => x / n);
}

async function creaCalcolatore() {
  if (process.env.GLOSSARIO_VETTORI_FINTI === "1") return async (testi) => testi.map(vettoreFinto);
  let pipeline;
  try {
    ({ pipeline } = await import("@huggingface/transformers"));   // da tools/node_modules
  } catch {
    throw new Error("Manca @huggingface/transformers: lancia una volta «npm install --prefix tools».");
  }
  const estrattore = await pipeline("feature-extraction", MODELLO, { dtype: "q8" });
  return async (testi) => {
    const out = await estrattore(testi, { pooling: "mean", normalize: true });
    return out.tolist();
  };
}

function credenziali() {
  const envFile = join(ROOT, ".env.importa");
  if (existsSync(envFile)) {
    for (const line of readFileSync(envFile, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  const url = (process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!url || !key) throw new Error("Mancano SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (in .env.importa o nelle variabili d'ambiente).");
  return { url, headers: { apikey: key, "Content-Type": "application/json", ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) } };
}

/** Aggiorna i vettori: restituisce { calcolati, gia } */
export async function aggiornaVettori({ fonte = null, tutti = false, log = console.log } = {}) {
  const { url, headers } = credenziali();
  const api = async (path, { method = "GET", body, prefer } = {}) => {
    const r = await fetch(`${url}/rest/v1/${path}`, { method, headers: { ...headers, ...(prefer ? { Prefer: prefer } : {}) }, body: body && JSON.stringify(body) });
    const t = await r.text();
    if (!r.ok) throw new Error(`${method} ${path} → ${r.status}: ${t}`);
    return t ? JSON.parse(t) : null;
  };
  const tutte = async (path) => {
    const out = [];
    for (let da = 0; ; da += 1000) {
      const pag = await api(`${path}${path.includes("?") ? "&" : "?"}limit=1000&offset=${da}`);
      out.push(...pag);
      if (pag.length < 1000) return out;
    }
  };

  const tipi = Object.fromEntries((await api("tipi?select=id,nome")).map((t) => [t.id, t.nome]));
  const voci = await tutte(`voci?select=id,tipo,titolo,titolo_en,alias,testo,testo_en&order=id${fonte ? `&fonte_id=eq.${encodeURIComponent(fonte)}` : ""}`);
  const esistenti = new Map((await tutte("voci_vettori?select=voce_id,impronta")).map((r) => [r.voce_id, r.impronta]));
  const daFare = voci.map((v) => ({ id: v.id, testo: testoDaIndicizzare(v, tipi[v.tipo] || v.tipo) }))
    .map((v) => ({ ...v, impronta: impronta(v.testo) }))
    .filter((v) => tutti || esistenti.get(v.id) !== v.impronta);
  if (!daFare.length) { log(`✔ vettori: tutti aggiornati (${voci.length} voci)`); return { calcolati: 0, gia: voci.length }; }

  log(`… vettori: ${daFare.length} da calcolare su ${voci.length} voci${fonte ? ` di ${fonte}` : ""} (la prima volta scarica il modello)`);
  const calcola = await creaCalcolatore();
  const inizio = Date.now();
  for (let i = 0; i < daFare.length; i += LOTTO) {
    const lotto = daFare.slice(i, i + LOTTO);
    const vettori = await calcola(lotto.map((v) => v.testo));
    await api("voci_vettori?on_conflict=voce_id", {
      method: "POST", prefer: "resolution=merge-duplicates,return=minimal",
      body: lotto.map((v, j) => ({ voce_id: v.id, impronta: v.impronta, modello: NOME_MODELLO, vettore: `[${vettori[j].map((x) => x.toFixed(6)).join(",")}]`, aggiornato_il: new Date().toISOString() })),
    });
    if (process.stdout.isTTY) process.stdout.write(`\r  ${Math.min(i + LOTTO, daFare.length)}/${daFare.length}`);
  }
  if (process.stdout.isTTY) process.stdout.write("\n");
  log(`✔ vettori: ${daFare.length} calcolati in ${Math.round((Date.now() - inizio) / 1000)} s, ${voci.length - daFare.length} già aggiornati`);
  return { calcolati: daFare.length, gia: voci.length - daFare.length };
}

// uso da riga di comando
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const args = process.argv.slice(2);
  const i = args.indexOf("--fonte");
  try {
    await aggiornaVettori({ fonte: i >= 0 ? args[i + 1] : null, tutti: args.includes("--tutti") });
  } catch (e) {
    console.error(`✖ ${e.message}`);
    process.exit(1);
  }
}
