import { useEffect, useState } from 'react'
import { api } from './api'
import type { Facette } from './tipi'

let cache: Facette | null = null
let inCorso: Promise<Facette> | null = null
const ascoltatori = new Set<(f: Facette) => void>()

export function aggiornaFacette(): Promise<Facette> {
  inCorso = api.facette().then(f => { cache = f; inCorso = null; ascoltatori.forEach(a => a(f)); return f })
  return inCorso
}

export function useFacette(): Facette | null {
  const [f, setF] = useState<Facette | null>(cache)
  useEffect(() => {
    ascoltatori.add(setF)
    if (!cache && !inCorso) void aggiornaFacette().catch(() => undefined)
    return () => { ascoltatori.delete(setF) }
  }, [])
  return f
}

export function nomeTipo(f: Facette | null, id: string, plurale = false): string {
  const t = f?.tipi.find(x => x.id === id)
  return t ? (plurale ? t.plurale : t.nome) : id
}

export function nomeFonte(f: Facette | null, id: string): string {
  const x = f?.fonti.find(y => y.id === id)
  return x ? (x.titolo_it || x.titolo) : id
}
