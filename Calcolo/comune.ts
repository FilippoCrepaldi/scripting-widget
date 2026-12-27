// comune.ts – conto e valori in comune tra widget, tasti e pannello dello script "Calcolo"
// Nota: Storage è globale in Scripting, NON si importa (importarlo lo rende vuoto e blocca il widget).
import { Widget } from 'scripting'

export type Campo = 'p' | 'g' | 'c' // prezzo, glassatura, cambio
export const apri = (campo: Campo) => `scripting://run_single/Calcolo?campo=${campo}`

// ---------- memoria condivisa tra widget, tasti e app: { shared: true }, sempre come testo ----------
export function leggi(k: string): string | null {
  try { const v = Storage.get<string>(k, { shared: true } as any); if (v != null && v !== '') return v } catch (e) { }
  try { const v = Storage.get<string>(k); if (v != null && v !== '') return v } catch (e) { }
  return null
}
export function scrivi(k: string, v: string) {
  try { Storage.set(k, v, { shared: true } as any) } catch (e) { }
  try { Storage.set(k, v) } catch (e) { }
}
// Storage scrive in background: si aspetta mezzo secondo prima di ridisegnare il widget
export const pausa = (ms: number) => new Promise(r => setTimeout(r, ms))
export function ricaricaWidget() {
  Widget.reloadAll(); try { (Widget as any).reloadUserWidgets?.() } catch (e) { }
}

// ---------- valori ----------
export type Valuta = '€' | '$'
export type Valori = { valuta: Valuta, prezzo: number, glassatura: number, cambio: number, mio: boolean }

// limiti accettati per ogni valore
export const LIMITI: Record<Campo, [number, number]> = { p: [0.01, 999], g: [0, 90], c: [0.5, 2] }
export const valido = (campo: Campo, n: number) => Number.isFinite(n) && n >= LIMITI[campo][0] && n <= LIMITI[campo][1]
const DECIMALI: Record<Campo, number> = { p: 2, g: 1, c: 3 }
const arrotonda = (campo: Campo, n: number) => { const [a, b] = LIMITI[campo], k = 10 ** DECIMALI[campo]; return Math.round(Math.min(b, Math.max(a, n)) * k) / k }

function numero(k: string, campo: Campo, riserva: number): number {
  const v = leggi(k), n = v === null ? NaN : Number(v)
  return valido(campo, n) ? n : riserva
}

// ultimo cambio salvato dalla Dashboard: lo lascia nella memoria condivisa il widget Acquisti.
// Se manca si parte da quello del 22/12/2026.
export function cambioSalvato(): { v: number, q: string } {
  try {
    const c = JSON.parse(leggi('acquisti-dati') || '{}')?.scorte?.dash?.cambio
    if (c && valido('c', Number(c.v))) return { v: Number(c.v), q: String(c.q || '') }
  } catch (e) { }
  return { v: 1.071, q: '2026-12-22' }
}

export function valori(): Valori {
  const mio = numero('calcolo-cambio', 'c', 0)
  return {
    valuta: leggi('calcolo-valuta') === '€' ? '€' : '$',
    prezzo: numero('calcolo-prezzo', 'p', 5), glassatura: numero('calcolo-glassatura', 'g', 20),
    cambio: mio || cambioSalvato().v, mio: mio > 0,
  }
}
export function salva(campo: Campo, n: number) {
  scrivi(campo === 'p' ? 'calcolo-prezzo' : campo === 'g' ? 'calcolo-glassatura' : 'calcolo-cambio', String(arrotonda(campo, n)))
}
export function salvaValuta(v: string) { scrivi('calcolo-valuta', v === '€' ? '€' : '$') }
export function togliCambio() { scrivi('calcolo-cambio', '-') } // si torna a quello della Dashboard

// ---------- conto ----------
// lordo = euro al kg con il ghiaccio; netto = euro al kg del solo prodotto
export function conto(v: Valori) {
  const lordo = v.valuta === '$' ? v.prezzo / v.cambio : v.prezzo
  return { lordo, netto: lordo / (1 - v.glassatura / 100) }
}

// ---------- testi ----------
export const num = (n: number, d: number) => n.toFixed(d).replace('.', ',')
export const perc = (n: number) => num(n, n % 1 ? 1 : 0)
export const daTesto = (s: string) => { const t = s.trim().replace(',', '.'); return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Number(t) : NaN }
export const ggmm = (s: string) => /^\d{4}-\d{2}-\d{2}/.test(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : ''
