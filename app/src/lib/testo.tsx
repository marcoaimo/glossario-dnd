import { useMemo } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import type { Rif } from './tipi'

marked.setOptions({ gfm: true, breaks: true })

const LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g

/** [[id|testo]] → link Markdown alla voce, se il riferimento è risolto; altrimenti testo sottolineato a tratteggio */
export function preparaLink(md: string, collegamenti: Record<string, Rif> = {}): string {
  return md.replace(LINK, (_m, bersaglio: string, etichetta?: string) => {
    const r = collegamenti[bersaglio]
    const testo = etichetta || r?.titolo || bersaglio
    if (!r) return `<span class="nolink" title="Voce non trovata: ${bersaglio.replace(/"/g, '')}">${testo}</span>`
    return `[${testo}](#/voce/${encodeURIComponent(r.id)})`
  })
}

/** Toglie la sintassi dei collegamenti (per estratti e anteprime) */
export function senzaLink(md: string): string {
  return md.replace(LINK, (_m, b: string, e?: string) => e || b)
}

export function Testo({ md, collegamenti, className }: { md: string; collegamenti?: Record<string, Rif>; className?: string }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(preparaLink(md || '', collegamenti)) as string), [md, collegamenti])
  return <div className={className ?? 'testo'} dangerouslySetInnerHTML={{ __html: html }} />
}

export function Estratto({ md }: { md: string }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parseInline(senzaLink(md || '').replace(/\s+/g, ' ')) as string), [md])
  return <div className="estratto" dangerouslySetInnerHTML={{ __html: html }} />
}
