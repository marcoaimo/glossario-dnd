import { useMemo } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import type { Rif } from './tipi'

marked.setOptions({ gfm: true, breaks: true })

const LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g
// Riquadri:  :::sidebar  …  :::   (il tipo dopo i due punti diventa la classe; senza tipo è "riquadro")
const RIQUADRO = /^:::[ \t]*([a-z0-9-]*)[ \t]*([^\n]*)\n([\s\S]*?)\n:::[ \t]*$/gim

/** [[id|testo]] → link Markdown alla voce, se il riferimento è risolto; altrimenti testo sottolineato a tratteggio */
export function preparaLink(md: string, collegamenti: Record<string, Rif> = {}): string {
  return md.replace(LINK, (_m, bersaglio: string, etichetta?: string) => {
    const r = collegamenti[bersaglio]
    const testo = etichetta || r?.titolo || bersaglio
    if (!r) return `<span class="nolink" title="Voce non trovata: ${bersaglio.replace(/"/g, '')}">${testo}</span>`
    return `[${testo}](#/voce/${encodeURIComponent(r.id)})`
  })
}

/** Toglie la sintassi dei collegamenti e dei riquadri (per estratti e anteprime) */
export function senzaLink(md: string): string {
  return md.replace(LINK, (_m, b: string, e?: string) => e || b).replace(/^:::[ \t]*[a-z0-9-]*[ \t]*$/gim, '').replace(/^#{1,6}\s+/gm, '')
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

export function Testo({ md, collegamenti, className }: { md: string; collegamenti?: Record<string, Rif>; className?: string }) {
  const html = useMemo(() => markdownHtml(md, collegamenti), [md, collegamenti])
  return <div className={className ?? 'testo'} dangerouslySetInnerHTML={{ __html: html }} />
}

export function Estratto({ md }: { md: string }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parseInline(senzaLink(md || '').replace(/\s+/g, ' ')) as string), [md])
  return <div className="estratto" dangerouslySetInnerHTML={{ __html: html }} />
}
