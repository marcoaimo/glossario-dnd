/**
 * Link di condivisione che aprono una pagina precisa (ricerca, carte, confronto, voce, fonte, lessico).
 * La destinazione è il percorso interno all'app, la parte dopo «#»: /carte?tipo=incantesimo&fonte=srd521
 */

/** Pagine che chi riceve un link può vedere (le altre, come Gestione, non hanno senso per un ospite) */
const PAGINE = [/^\/$/, /^\/\?/, /^\/voce\/[^/?#]+$/, /^\/fonti$/, /^\/fonte\/[^/?#]+(\?.*)?$/, /^\/lessico(\?.*)?$/, /^\/confronta(\?.*)?$/, /^\/carte(\?.*)?$/]

/**
 * Da un link del glossario (intero o solo la parte dopo «#») al percorso da salvare; null se non è una pagina condivisibile.
 * «/» e la ricerca vuota tornano '' (nessuna destinazione).
 */
export function percorsoCondivisibile(input: string): string | null {
  let s = input.trim()
  if (!s) return ''
  const cancelletto = s.indexOf('#')
  if (cancelletto >= 0) s = s.slice(cancelletto + 1)
  if (!s.startsWith('/') || s.startsWith('//')) return null
  // i link d'invito o pubblici non si incatenano
  if (/^\/(invito|link|gestione|account|nuova)\b/.test(s) || /\/(modifica|storico)$/.test(s)) return null
  if (!PAGINE.some(p => p.test(s))) return null
  return s === '/' ? '' : s.slice(0, 2000)
}

/** Fonti che la pagina mostra (per avvisare se il link non le condivide) */
export function fontiDelPercorso(percorso: string): string[] {
  const out = new Set<string>()
  const [path, query = ''] = percorso.split('?')
  const p = new URLSearchParams(query)
  if (p.get('fonte')) out.add(p.get('fonte')!)
  for (const chiave of ['ids', 'id']) for (const id of (p.get(chiave) || '').split(',')) if (id.includes('.')) out.add(id.split('.')[0])
  const voce = path.match(/^\/voce\/([^/]+)$/)
  if (voce) { const id = decodeURIComponent(voce[1]); if (id.includes('.')) out.add(id.split('.')[0]) }
  const fonte = path.match(/^\/fonte\/([^/]+)$/)
  if (fonte) out.add(decodeURIComponent(fonte[1]))
  return [...out]
}

/** Descrizione breve della pagina, per l'elenco dei link */
export function descriviPercorso(percorso: string | null | undefined): string {
  if (!percorso) return 'la ricerca'
  const [path, query = ''] = percorso.split('?')
  const p = new URLSearchParams(query)
  if (path === '/confronta') return `un confronto (${(p.get('ids') || '').split(',').filter(Boolean).length} voci)`
  if (path === '/carte') return p.get('id') ? 'carte di incantesimi scelti' : 'le carte di una ricerca di incantesimi'
  if (path.startsWith('/voce/')) return `la voce ${decodeURIComponent(path.slice(6))}`
  if (path.startsWith('/fonte/')) return `l'indice di ${decodeURIComponent(path.slice(7))}`
  if (path === '/fonti') return 'l\'elenco delle fonti'
  if (path === '/lessico') return 'il lessico'
  return p.get('q') ? `la ricerca «${p.get('q')}»` : 'una ricerca con filtri'
}
