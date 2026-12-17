// Carte degli incantesimi da stampare: 63 × 88 mm, nove per foglio A4.
// Il testo si stringe finché entra nella carta; se non entra neanche al minimo, continua su altre carte («segue»).
import { markdownHtml } from './testo'

export interface IncantesimoCarta {
  id: string
  titolo: string
  titolo_en?: string | null
  testo: string
  testo_en?: string | null
  dati: Record<string, unknown>
}

export interface Carta {
  chiave: string
  voce: IncantesimoCarta
  /** html del corpo, già pulito */
  corpo: string
  /** corpo del testo, in punti tipografici */
  pt: number
  parte: number
  parti: number
}

/** corpo del testo provato in ordine: il primo che entra vince */
const CORPI = [7.6, 7.3, 7, 6.7, 6.4, 6.1]
/** corpi provati quando il testo va su più carte: vince quello che usa meno carte (a parità, il più grande) */
const CORPI_SEGUITO = [7, 6.6, 6.2]

const CARATTERISTICHE = 'Forza|Destrezza|Costituzione|Intelligenza|Saggezza|Carisma'
const TIRO_SALVEZZA = new RegExp(`(<strong>)?(tir[oi] salvezza (?:su|di) (?:${CARATTERISTICHE}))`, 'gi')
/** Paragrafi «Utilizzo di uno slot di livello superiore», «A livelli superiori», «Potenziamento del trucchetto»… */
const LIVELLI_SUPERIORI = /livell[oi] superior|slot|trucchett|potenziament|higher.level|cantrip upgrade/i

const testoDi = (v: IncantesimoCarta) => (v.testo || '').trim() || (v.testo_en || '').trim()

export function livelloNumero(d: Record<string, unknown>): number | null {
  const n = Number(d.livello)
  return d.livello === undefined || d.livello === '' || Number.isNaN(n) ? null : n
}

/** «Divinazione di 2° livello», «Trucchetto di invocazione», con «(rituale)» se serve */
export function sottotitolo(d: Record<string, unknown>): string {
  const l = livelloNumero(d)
  const scuola = typeof d.scuola === 'string' ? d.scuola.trim() : ''
  let s = l === 0
    ? `Trucchetto${scuola ? ' di ' + scuola.toLowerCase() : ''}`
    : `${scuola || 'Incantesimo'}${l !== null ? ` di ${l}° livello` : ''}`
  if (d.rituale && !/rituale/i.test(String(d.tempo || ''))) s += ' (rituale)'
  return s
}

/** Numero nell'angolo: il livello, «T» per i trucchetti */
export function angolo(d: Record<string, unknown>): string {
  const l = livelloNumero(d)
  return l === null ? '' : l === 0 ? 'T' : String(l)
}

export function inizialeScuola(d: Record<string, unknown>): string {
  return typeof d.scuola === 'string' ? d.scuola.trim().charAt(0).toUpperCase() : ''
}

export function campi(d: Record<string, unknown>): [string, string][] {
  const out: [string, string][] = []
  const t = (x: unknown) => (Array.isArray(x) ? x.join(', ') : String(x ?? '')).trim()
  if (t(d.tempo)) out.push(['Tempo di lancio', t(d.tempo)])
  if (t(d.gittata)) out.push(['Gittata', t(d.gittata)])
  if (t(d.componenti)) out.push(['Componenti', t(d.componenti)])
  let durata = t(d.durata)
  if (d.concentrazione && !/concentrazione/i.test(durata)) durata = durata ? `Concentrazione, ${durata.charAt(0).toLowerCase()}${durata.slice(1)}` : 'Concentrazione'
  if (durata) out.push(['Durata', durata])
  return out
}

/** Markdown della voce → html per la carta: niente link né immagini, tiri salvezza in grassetto */
export function corpoCarta(md: string): string {
  const html = markdownHtml(md)
  const box = document.createElement('div')
  box.innerHTML = html
  box.querySelectorAll('figure, img').forEach(n => n.remove())
  box.querySelectorAll('a, span.nolink').forEach(n => n.replaceWith(...Array.from(n.childNodes)))
  box.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(h => {
    const p = document.createElement('p')
    p.className = 'carta-intestazione'
    p.innerHTML = h.innerHTML
    h.replaceWith(p)
  })
  box.querySelectorAll('p').forEach(p => {
    const primo = p.firstElementChild
    if (primo?.tagName === 'STRONG' && p.innerHTML.trimStart().startsWith('<strong>') && LIVELLI_SUPERIORI.test(primo.textContent || '')) p.classList.add('livelli-superiori')
  })
  return box.innerHTML.replace(TIRO_SALVEZZA, (m, aperto: string | undefined, t: string) => aperto ? m : `<strong>${t}</strong>`)
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Titolo, sottotitolo e campi; sulle carte che continuano solo titolo e «segue» */
export function intestazioneHtml(v: IncantesimoCarta, seguito: boolean): string {
  const titolo = `<h2 class="carta-titolo">${esc(v.titolo || v.titolo_en || v.id)}</h2>`
  if (seguito) return `${titolo}<div class="carta-sotto">segue</div>`
  const righe = campi(v.dati || {}).map(([k, x]) => `<div>${esc(k)}: ${esc(x)}</div>`).join('')
  return `${titolo}<div class="carta-sotto">${esc(sottotitolo(v.dati || {}))}</div>${righe ? `<div class="carta-campi">${righe}</div>` : ''}`
}

// ---------- impaginazione ----------

const VUOTI = new Set(['br', 'img', 'hr', 'wbr'])

/** Divide l'html di un paragrafo in parole, tenendo i tag a parte */
function gettoni(html: string): string[] {
  return html.split(/(<[^>]+>|\s+)/).filter(x => x !== '')
}

/** Primi n gettoni con i tag chiusi, e il resto con i tag riaperti */
function taglia(g: string[], n: number): [string, string] {
  const aperti: string[] = []
  for (let i = 0; i < n; i++) {
    const m = /^<(\/)?([a-z0-9]+)/i.exec(g[i])
    if (!m || VUOTI.has(m[2].toLowerCase()) || g[i].endsWith('/>')) continue
    if (m[1]) aperti.pop(); else aperti.push(g[i])
  }
  const chiudi = aperti.slice().reverse().map(t => `</${/^<([a-z0-9]+)/i.exec(t)![1]}>`).join('')
  return [g.slice(0, n).join('') + chiudi, aperti.join('') + g.slice(n).join('').replace(/^\s+/, '')]
}

const parole = (g: string[]) => g.reduce((n, x, i) => (!x.startsWith('<') && /\S/.test(x) ? (n.push(i + 1), n) : n), [] as number[])

export interface Misuratore {
  /** carta di prova, fuori schermo, con la stessa struttura e gli stessi stili delle carte vere */
  carta: HTMLElement
  corpo: HTMLElement
  intestazione: (v: IncantesimoCarta, seguito: boolean) => void
}

/** margine in px: la stampa impagina il testo in modo appena diverso dallo schermo */
const MARGINE = 3

function entra(m: Misuratore): boolean {
  const ultimo = m.corpo.lastElementChild
  if (!ultimo) return true
  return ultimo.getBoundingClientRect().bottom <= m.corpo.getBoundingClientRect().bottom - MARGINE
}

/** Le carte di un incantesimo: una sola se il testo entra, altrimenti più carte col testo che continua */
export function impagina(v: IncantesimoCarta, m: Misuratore): Carta[] {
  const html = corpoCarta(testoDi(v))
  const carta = (corpo: string, pt: number, parte: number, parti: number): Carta => ({ chiave: `${v.id}#${parte}`, voce: v, corpo, pt, parte, parti })

  m.intestazione(v, false)
  m.corpo.innerHTML = html
  for (const pt of CORPI) {
    m.corpo.style.fontSize = `${pt}pt`
    if (entra(m)) return [carta(html, pt, 1, 1)]
  }

  // non entra: si riempie una carta alla volta, blocco per blocco
  let meglio: string[] = []
  let ptMeglio = CORPI_SEGUITO[0]
  for (const pt of CORPI_SEGUITO) {
    const pagine = dividi(html, v, m, pt)
    if (!meglio.length || pagine.length < meglio.length) { meglio = pagine; ptMeglio = pt }
  }
  return meglio.map((p, i) => carta(p, ptMeglio, i + 1, meglio.length))
}

function dividi(html: string, v: IncantesimoCarta, m: Misuratore, pt: number): string[] {
  m.intestazione(v, false)
  m.corpo.style.fontSize = `${pt}pt`
  const blocchi: HTMLElement[] = []
  const box = document.createElement('div')
  box.innerHTML = html
  for (const n of Array.from(box.children) as HTMLElement[]) {
    // gli elenchi si possono spezzare tra una voce e l'altra
    if ((n.tagName === 'UL' || n.tagName === 'OL') && n.children.length > 1) {
      for (const li of Array.from(n.children)) { const l = document.createElement(n.tagName); l.appendChild(li); blocchi.push(l) }
    } else blocchi.push(n)
  }

  const pagine: string[] = []
  let attuale: string[] = []
  const prova = (extra: string) => { m.corpo.innerHTML = attuale.join('') + extra; return entra(m) }
  const chiudi = () => {
    // un'intestazione non resta in fondo alla carta: passa alla successiva col suo contenuto
    const portati: string[] = []
    while (attuale.length > 1 && attuale[attuale.length - 1].includes('class="carta-intestazione"')) portati.unshift(attuale.pop()!)
    pagine.push(attuale.join('')); attuale = portati; m.intestazione(v, true)
  }

  for (let i = 0; i < blocchi.length; i++) {
    const b = blocchi[i]
    if (prova(b.outerHTML)) { attuale.push(b.outerHTML); continue }
    if (b.tagName === 'P') {
      // paragrafo spezzato: quante parole stanno ancora in questa carta
      const g = gettoni(b.innerHTML)
      const fine = parole(g)
      const apri = b.outerHTML.slice(0, b.outerHTML.indexOf('>') + 1)
      const chiusoP = (s: string) => `${apri}${s}</p>`
      let lo = 0, hi = fine.length
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2)
        if (prova(chiusoP(taglia(g, fine[mid - 1])[0]))) lo = mid; else hi = mid - 1
      }
      if (lo > 0) {
        const [prima, resto] = taglia(g, fine[lo - 1])
        attuale.push(chiusoP(prima))
        chiudi()
        // il resto del paragrafo riparte su un paragrafo semplice
        const r = document.createElement('p')
        r.className = 'continua'
        r.innerHTML = resto
        blocchi.splice(i + 1, 0, r)
        continue
      }
    }
    if (attuale.length) { chiudi(); i--; continue }
    // blocco più grande di una carta vuota (una tabella lunga): resta com'è
    attuale.push(b.outerHTML)
    chiudi()
  }
  if (attuale.length) pagine.push(attuale.join(''))
  return pagine
}

/** Gruppi di nove carte, uno per foglio A4 */
export function fogli<T>(carte: T[], perFoglio = 9): T[][] {
  const out: T[][] = []
  for (let i = 0; i < carte.length; i += perFoglio) out.push(carte.slice(i, i + perFoglio))
  return out
}
