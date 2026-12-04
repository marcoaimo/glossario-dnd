import { useEffect, useMemo, useRef } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { supabase } from './supabase'
import type { Rif } from './tipi'

const LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g
// Link Markdown verso D&D Beyond: se la voce è stata importata, l'app apre la voce del glossario
const LINK_DDB = /\]\((https?:\/\/(?:www\.)?dndbeyond\.com\/[^)\s]+)\)/g
// Riquadri:  :::sidebar Titolo  …  :::   (il tipo dopo i due punti diventa la classe; senza tipo è "riquadro")
const RIQUADRO = /^:::[ \t]*([a-z0-9-]*)[ \t]*([^\n]*)\n([\s\S]*?)\n:::[ \t]*$/gim
const BUCKET = 'immagini'

marked.use({
  gfm: true,
  breaks: true,
  renderer: {
    // ![didascalia](storage:fonte/file.jpg) → figura con didascalia; l'URL firmato arriva dopo (vedi Testo)
    image({ href, text }) {
      const alt = (text || '').replace(/"/g, '&quot;')
      const img = href.startsWith('storage:')
        ? `<img data-storage="${href.slice(8).replace(/"/g, '')}" alt="${alt}" loading="lazy">`
        : `<img src="${href.replace(/"/g, '&quot;')}" alt="${alt}" loading="lazy" referrerpolicy="no-referrer">`
      return `<figure class="immagine">${img}${text ? `<figcaption>${text}</figcaption>` : ''}</figure>`
    },
  },
})

// I link esterni si aprono in una nuova scheda
DOMPurify.addHook('afterSanitizeAttributes', nodo => {
  if (nodo.tagName === 'A' && /^https?:/i.test(nodo.getAttribute('href') || '')) {
    nodo.setAttribute('target', '_blank')
    nodo.setAttribute('rel', 'noopener noreferrer')
  }
})

/** [[id|testo]] → link alla voce, se risolto; link a D&D Beyond → voce importata, se esiste */
export function preparaLink(md: string, collegamenti: Record<string, Rif> = {}): string {
  return md
    .replace(LINK, (_m, bersaglio: string, etichetta?: string) => {
      const r = collegamenti[bersaglio]
      const testo = etichetta || r?.titolo || bersaglio
      if (!r) return `<span class="nolink" title="Voce non trovata: ${bersaglio.replace(/"/g, '')}">${testo}</span>`
      return `[${testo}](#/voce/${encodeURIComponent(r.id)})`
    })
    .replace(LINK_DDB, (m, url: string) => {
      const r = collegamenti[url]
      return r ? `](#/voce/${encodeURIComponent(r.id)})` : m
    })
}

/** Toglie la sintassi di collegamenti, immagini e riquadri (per estratti e anteprime) */
export function senzaLink(md: string): string {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '')
    .replace(LINK, (_m, b: string, e?: string) => e || b)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^:::[ \t]*[a-z0-9-]*[ \t]*$/gim, '')
    .replace(/^#{1,6}\s+/gm, '')
}

export function markdownHtml(md: string, collegamenti?: Record<string, Rif>): string {
  const riquadri: string[] = []
  const conSegnaposto = preparaLink(md || '', collegamenti).replace(RIQUADRO, (_m, tipo: string, titolo: string, dentro: string) => {
    const intestazione = titolo.trim() ? `<p class="titolo-riquadro"><b>${marked.parseInline(titolo.trim()) as string}</b></p>` : ''
    riquadri.push(`<aside class="riquadro-${(tipo || 'riquadro').toLowerCase()}">${intestazione}${marked.parse(dentro) as string}</aside>`)
    return `\n\n<!--riquadro-${riquadri.length - 1}-->\n\n`
  })
  const html = (marked.parse(conSegnaposto) as string).replace(/<!--riquadro-(\d+)-->/g, (_m, i: string) => riquadri[Number(i)])
  return DOMPurify.sanitize(html)
}

// URL firmati delle immagini private, condivisi tra le voci aperte nella sessione
const firmati = new Map<string, { url: string; scade: number }>()

async function firma(percorsi: string[]): Promise<void> {
  const ora = Date.now()
  const mancanti = percorsi.filter(p => !firmati.has(p) || firmati.get(p)!.scade < ora + 60_000)
  if (!mancanti.length) return
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(mancanti, 3600)
  if (error || !data) return
  for (const d of data) if (d.signedUrl && d.path) firmati.set(d.path, { url: d.signedUrl, scade: ora + 3600_000 })
}

export function Testo({ md, collegamenti, className }: { md: string; collegamenti?: Record<string, Rif>; className?: string }) {
  const html = useMemo(() => markdownHtml(md, collegamenti), [md, collegamenti])
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    // immagine esterna non raggiungibile: resta solo la didascalia
    el.querySelectorAll<HTMLImageElement>('img:not([data-storage])').forEach(img => {
      const segna = () => img.closest('figure')?.classList.add('immagine-mancante')
      if (img.complete && img.naturalWidth === 0 && img.src) segna(); else img.addEventListener('error', segna, { once: true })
    })
    const imgs = Array.from(el.querySelectorAll<HTMLImageElement>('img[data-storage]'))
    if (!imgs.length) return
    let vivo = true
    void firma(imgs.map(i => i.dataset.storage!)).then(() => {
      if (!vivo) return
      for (const img of imgs) {
        const f = firmati.get(img.dataset.storage!)
        if (!f) { img.closest('figure')?.classList.add('immagine-mancante'); continue }
        img.src = f.url
        // tocco sull'immagine: si apre a dimensione piena (utile per le mappe)
        if (!img.parentElement || img.parentElement.tagName !== 'A') {
          const a = document.createElement('a')
          a.href = f.url; a.target = '_blank'; a.rel = 'noopener'
          img.replaceWith(a); a.appendChild(img)
        }
      }
    })
    return () => { vivo = false }
  }, [html])

  return <div ref={box} className={className ?? 'testo'} dangerouslySetInnerHTML={{ __html: html }} />
}

export function Estratto({ md }: { md: string }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parseInline(senzaLink(md || '').replace(/\s+/g, ' ')) as string), [md])
  return <div className="estratto" dangerouslySetInnerHTML={{ __html: html }} />
}
