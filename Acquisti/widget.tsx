// widget.tsx – "Acquisti" 2.1: mini Dashboard con cinque pagine, tasti in basso.
// Home: numeri, cose da fare, container, cosa finisce prima. Ordini: Radar a 7 / 14 / 30 giorni e scheda dell'articolo.
// Container: schede Oggi / In viaggio / Spostati e scheda del container (come nella 1.3). Arrivi: in ritardo / 14 giorni / più avanti.
// Analisi: consumi contro budget, budget ritoccato, scadenze dei contratti.
// Niente Link nel widget: con un solo Link il widgetURL verrebbe ignorato ovunque.
import { VStack, HStack, Text, Image, Spacer, Button, RoundedRectangle, Circle, Widget, modifiers } from 'scripting'
import { CambiaPagina, CambiaScheda, ApriContainer, CambiaGiorni, ApriArticolo, Scorri, CambiaArrivi, CambiaGruppo, CambiaAnalisi } from './app_intents'
import {
  carica, leggiPagina, leggiScheda, leggiAperto, leggiGiorni, leggiArticolo, leggiDa, leggiSchedaArrivi, leggiGruppo, leggiAnalisi, PAGINE, MESI, pd, urlDati, APRI_PANNELLO, gg, giornoMese, ggmm, quandoAgg, orePassate, qtaTesto, eContainer,
  type Dati, type DatiContainer, type DatiScorte, type Arrivo, type Pagina, type Scheda, type Dash, type Articolo, type Consegna,
} from './comune'

// Colori della Dashboard (blu notte), uguali con il tema chiaro e scuro
const C: any = {
  sfondo: '#0A1530', tasto: '#142650', tastoSel: '#2E5AA8', riquadro: '#12234A',
  testo: '#FFFFFF', tenue: '#A9BAD8', linea: '#223A6B',
  blu: '#2E6FE0', bluTesto: '#8FC4FF', azzurro: '#8FD8FF',
  rosso: '#C23B34', rossoTesto: '#FF9C92', ambra: '#FFC357', verde: '#4ADE9A', grigioCard: '#1B3363',
  chip: '#3F7FE6', etaFondo: '#4A3610', etaTesto: '#FFC46B',
  koFondo: '#FF9C92', koTesto: '#3A0B07', waFondo: '#4A3A12', okFondo: '#1C3566',
}

// Fondo arrotondato: con modifiers() l'ordine è sicuro (prima il margine, poi la misura, poi il fondo)
function fondo(colore: any, raggio: number, margine: any, misura?: any) {
  const m = modifiers().padding(margine)
  if (misura) m.frame(misura)
  return m.background(<RoundedRectangle cornerRadius={raggio} fill={colore} />)
}

// Formato a pagina intera (iOS 27, "extra large"): stesso disegno del grande, ma con più righe
const XL = () => /ExtraLarge/i.test(String(Widget.family || ''))

function Numero({ n, etichetta, colore }: { n: string, etichetta: string, colore: any }) {
  return <VStack alignment="leading" spacing={1}>
    <Text font={26} fontWeight="bold" foregroundStyle={colore} monospacedDigit lineLimit={1}>{n}</Text>
    <Text font={11} fontWeight="medium" foregroundStyle={C.tenue} lineLimit={1} minScaleFactor={0.8}>{etichetta}</Text>
  </VStack>
}

function Titoletto({ testo, destra, destraRossa = false }: { testo: string, destra?: string, destraRossa?: boolean }) {
  return <HStack spacing={4}>
    <Text font={11} fontWeight="semibold" foregroundStyle={C.tenue} lineLimit={1}>{testo}</Text>
    <Spacer />
    {destra ? <Text font={11} fontWeight={destraRossa ? 'semibold' : 'medium'} foregroundStyle={destraRossa ? C.rossoTesto : C.tenue} lineLimit={1}>{destra}</Text> : null}
  </HStack>
}
function Linea() { return <RoundedRectangle cornerRadius={0} fill={C.linea} frame={{ maxWidth: 'infinity', minHeight: 0.5, maxHeight: 0.5 }} /> }

// ---------- pagina Container ----------
// Barra a schede piccola (usata anche nelle Scorte): ogni voce è un tasto
function Barra({ voci }: { voci: { testo: string, n?: string, colore?: any, sel: boolean, intent: any }[] }) {
  return <HStack spacing={3} modifiers={fondo(C.tasto, 11, 3, { maxWidth: 'infinity' })}>
    {voci.map(v => <Button buttonStyle="plain" intent={v.intent}>
      <HStack spacing={5} modifiers={fondo(v.sel ? C.tastoSel : C.tasto, 9, 0, { maxWidth: 'infinity', minHeight: 26, maxHeight: 26 })}>
        <Text font={12} fontWeight={v.sel ? 'bold' : 'semibold'} foregroundStyle={v.sel ? C.testo : C.tenue} lineLimit={1} minScaleFactor={0.8}>{v.testo}</Text>
        {v.n != null ? <Text font={12} fontWeight="heavy" foregroundStyle={v.colore || C.testo} monospacedDigit>{v.n}</Text> : null}
      </HStack>
    </Button>)}
  </HStack>
}

const ordina = (l: Arrivo[]) => [...l].sort((a, b) => a.eta.localeCompare(b.eta) || a.container.localeCompare(b.container))
function giorniSpost(a: Arrivo) { return a.etaPrima ? gg(a.eta) - gg(a.etaPrima) : 0 }
function tagEta(spostata: boolean, giorni: number) {
  if (!spostata) return ''
  return giorni > 0 ? `ETA +${giorni}` : giorni < 0 ? `ETA ${giorni}` : 'ETA spostata'
}
function Tag({ t }: { t: string }) {
  return <Text font={10.5} fontWeight="semibold" foregroundStyle={C.etaTesto} lineLimit={1}
    modifiers={fondo(C.etaFondo, 5, { top: 1, bottom: 1, leading: 5, trailing: 5 })}>{t}</Text>
}
function quanto(eta: string) { const n = gg(eta); return n > 0 ? `${n} gg` : n === 0 ? 'oggi' : `da ${-n} gg` }

type Gruppo = { eta: string, fornitore: string, prodotto: string, porto: string, n: number, spostata: boolean, giorniSpostata: number, primo: string }
function raggruppa(arrivi: Arrivo[]): Gruppo[] {
  const m = new Map<string, Gruppo>()
  for (const a of ordina(arrivi)) {
    const k = `${a.eta}|${a.fornitore || ''}|${a.porto || ''}`
    const g = m.get(k)
    const spost = giorniSpost(a)
    if (g) { g.n++; if (a.prodotto !== g.prodotto) g.prodotto = ''; if (a.etaSpostata) { g.spostata = true; g.giorniSpostata = Math.max(g.giorniSpostata, spost) } }
    else m.set(k, { eta: a.eta, fornitore: a.fornitore || '', prodotto: a.prodotto || '', porto: a.porto || '', n: 1, spostata: !!a.etaSpostata, giorniSpostata: spost, primo: a.container })
  }
  return [...m.values()]
}
// Se il file è nel formato vecchio (senza stato e titolo), il messaggio si ricava dagli arrivi
function messaggio(c: DatiContainer) {
  if (c.stato && c.titolo) return { stato: c.stato, titolo: c.titolo, azione: c.azione || '' }
  const oggi = (c.arrivi || []).filter(a => gg(a.eta) <= 0)
  if (oggi.length) {
    const porti = [...new Set(oggi.map(a => a.porto).filter(Boolean))]
    const dove = porti.length === 1 ? ` a ${porti[0]}` : ''
    const passati = oggi.some(a => gg(a.eta) < 0)
    return { stato: 'todo', titolo: `${oggi.length} container ${passati ? 'da ritirare' : 'arrivano oggi'}${dove}`, azione: 'Organizza la consegna' }
  }
  const prossimo = ordina(c.arrivi || [])[0]
  return { stato: 'ok', titolo: 'Tutto a posto', azione: prossimo ? `Prossimo arrivo ${giornoMese(prossimo.eta)}${prossimo.porto ? ', ' + prossimo.porto : ''}` : '' }
}
function Riquadro({ c, conChip = false }: { c: DatiContainer, conChip?: boolean }) {
  const msg = messaggio(c)
  const oggi = ordina((c.arrivi || []).filter(a => gg(a.eta) <= 0))
  const stato = msg.stato
  const sfondo = stato === 'urgente' ? C.rosso : stato === 'todo' ? C.blu : C.grigioCard
  const etichetta = stato === 'urgente' ? 'URGENTE' : stato === 'todo' ? 'DA FARE OGGI' : 'TUTTO A POSTO'
  return <VStack alignment="leading" spacing={2}
    modifiers={fondo(sfondo, 14, { top: 9, bottom: 10, leading: 12, trailing: 10 }, { maxWidth: 'infinity', alignment: 'leading' })}>
    <Text font={10.5} fontWeight="semibold" foregroundStyle="white" opacity={0.85}>{etichetta}</Text>
    <Text font={16} fontWeight="bold" foregroundStyle="white" lineLimit={1} minScaleFactor={0.75}>{msg.titolo}</Text>
    {msg.azione ? <Text font={12.5} foregroundStyle="white" lineLimit={1} minScaleFactor={0.8}>{msg.azione}</Text> : null}
    {conChip && oggi.length && stato !== 'ok'
      ? <HStack spacing={5} padding={{ top: 5 }}>
          {oggi.slice(0, 3).map(a => <Text font={10.5} fontWeight="semibold" foregroundStyle="white" monospaced lineLimit={1}
            modifiers={fondo(C.chip, 6, { top: 2, bottom: 2, leading: 6, trailing: 6 })}>{a.container}</Text>)}
          {oggi.length > 3 ? <Text font={10.5} fontWeight="semibold" foregroundStyle="white">{`+${oggi.length - 3}`}</Text> : null}
        </HStack>
      : null}
  </VStack>
}
// nomi corti per stare su una riga: "Polpo oceanico (baby octopus)" → "baby octopus", "Gambero PUD scottato…" → "gambero"
function prodottoBreve(p: string) {
  const tra = p.match(/\(([^)]+)\)?/) // anche se la parentesi è tagliata: "Polpo … (baby"
  if (tra && tra[1].trim().length > 2) return tra[1].trim()
  const w = p.trim().split(/\s+/)[0] || ''
  return w.length > 1 ? w.charAt(0).toLowerCase() + w.slice(1) : w
}
function nomeCorto(fornitore: string, prodotto: string, n = 1, max = 24) {
  if (!prodotto || n > 1) return fornitore
  const prod = prodottoBreve(prodotto)
  let forn = fornitore
  if ((forn + prod).length > max) { const w = forn.split(/\s+/); forn = w[0].length <= 3 && w[1] ? `${w[0]} ${w[1]}` : w[0] }
  return forn ? `${forn} · ${prod}` : prod
}
// una riga della lista: tutta la riga è un tasto che apre il container
function Riga({ id, data, nome, n, tag, porto, quando, ultima, sotto }: { id: string, data: string, nome: string, n: number, tag: string, porto: string, quando: string, ultima: boolean, sotto?: string }) {
  const alto = sotto ? 21 : 26
  return <Button buttonStyle="plain" intent={ApriContainer({ id })}>
    <VStack spacing={0}>
      {sotto ? <Spacer frame={{ height: 4 }} /> : null}
      <HStack spacing={8} frame={{ maxWidth: 'infinity', minHeight: alto, maxHeight: alto }}>
        <Text font={13.5} fontWeight="bold" foregroundStyle={C.testo} frame={{ width: 46, alignment: 'leading' }} lineLimit={1} minScaleFactor={0.8}>{data}</Text>
        <Text font={13} foregroundStyle={C.testo} lineLimit={1}>{nome}</Text>
        {n > 1 ? <Text font={13} foregroundStyle={C.tenue}>{`×${n}`}</Text> : null}
        {tag ? <Tag t={tag} /> : null}
        <Spacer />
        <Text font={12} foregroundStyle={C.tenue} lineLimit={1}>{porto}</Text>
        <Text font={12} foregroundStyle={C.tenue} monospacedDigit frame={{ width: 44, alignment: 'trailing' }} lineLimit={1}>{quando}</Text>
      </HStack>
      {sotto ? <HStack spacing={0} frame={{ maxWidth: 'infinity', minHeight: 16, maxHeight: 16 }} padding={{ bottom: 4 }}>
        <Text font={11} foregroundStyle={C.tenue} lineLimit={1} padding={{ leading: 54 }}>{sotto}</Text><Spacer />
      </HStack> : null}
      {ultima ? null : <Linea />}
    </VStack>
  </Button>
}

// i container di ogni scheda, uno per uno, in ordine di data (servono anche per ↑ ↓)
function liste(c: DatiContainer) {
  const tutti = ordina(c.arrivi || [])
  return {
    oggi: tutti.filter(a => gg(a.eta) <= 0),
    viaggio: tutti.filter(a => gg(a.eta) > 0),
    spostati: tutti.filter(a => a.etaSpostata),
  } as Record<Scheda, Arrivo[]>
}

function Lista({ c, scheda, l }: { c: DatiContainer, scheda: Scheda, l: Arrivo[] }) {
  const xl = XL()
  const MAX = xl ? 6 : 7 // in pagina intera le righe sono doppie (circa 45 punti l'una)
  const vecchio = orePassate(c.aggiornato) > 72 // il tracker si aggiorna dal lunedì al venerdì
  const agg = c.aggiornato ? `agg. ${quandoAgg(c.aggiornato)}` : ''
  let righe: any[] = [], titolo = '', vuoto = '', resto = 0
  if (scheda === 'viaggio') {
    const g = raggruppa(l)
    righe = g.slice(0, MAX).map((x, i, a) => <Riga id={x.primo} data={giornoMese(x.eta)} nome={nomeCorto(x.fornitore, x.prodotto, x.n)} n={x.n}
      tag={tagEta(x.spostata, x.giorniSpostata)} porto={x.porto} quando={quanto(x.eta)} ultima={i === a.length - 1}
      sotto={xl ? sottoGruppo(l, x) : undefined} />)
    resto = g.length - righe.length
    titolo = 'IN VIAGGIO · TOCCA UNA RIGA'; vuoto = 'Nessun container in viaggio'
  } else {
    const max = scheda === 'oggi' ? 5 : MAX
    righe = l.slice(0, max).map((a, i, x) => <Riga id={a.container} data={giornoMese(a.eta)}
      nome={scheda === 'oggi' ? [a.container, (a.fornitore || '').split(/\s+/)[0]].filter(Boolean).join(' · ') : nomeCorto(a.fornitore || '', a.prodotto || '', 1, 20)} n={1}
      tag={scheda === 'spostati' ? tagEta(true, giorniSpost(a)) : ''} porto={a.porto || ''}
      quando={quanto(a.eta)} ultima={i === x.length - 1}
      sotto={xl ? sottoArrivo(a, scheda) : undefined} />)
    resto = l.length - righe.length
    titolo = scheda === 'oggi' ? 'IN PORTO · TOCCA UNA RIGA' : 'ETA SPOSTATA · TOCCA UNA RIGA'
    vuoto = scheda === 'oggi' ? 'Nessun container arriva oggi' : 'Nessuna ETA spostata'
  }
  return <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    {scheda === 'oggi' || xl ? <VStack spacing={0} padding={{ bottom: 8 }}><Riquadro c={c} conChip={xl && scheda === 'oggi'} /></VStack> : null}
    <Titoletto testo={titolo} destra={agg} destraRossa={vecchio} />
    {righe.length ? righe : <Text font={13} foregroundStyle={C.tenue} padding={{ top: 6 }}>{vuoto}</Text>}
    {resto > 0 ? <Text font={11} foregroundStyle={C.tenue} padding={{ top: 3 }}>{`+${resto} dopo · tutti nel pannello`}</Text> : null}
    <Spacer />
    {xl ? <Riepilogo c={c} /> : null}
  </VStack>
}
// seconde righe del formato pagina intera
function sottoGruppo(l: Arrivo[], g: Gruppo) {
  const cont = l.filter(a => a.eta === g.eta && (a.fornitore || '') === g.fornitore && (a.porto || '') === g.porto)
  if (cont.length === 1) return [cont[0].container, cont[0].proforma ? `proforma ${cont[0].proforma}` : ''].filter(Boolean).join(' · ')
  return cont.map(a => a.container).join(' · ')
}
function sottoArrivo(a: Arrivo, scheda: Scheda) {
  if (scheda === 'oggi') return [a.prodotto, a.proforma ? `proforma ${a.proforma}` : ''].filter(Boolean).join(' · ')
  return [a.etaPrima ? `prima era ${giornoMese(a.etaPrima)}` : '', a.container].filter(Boolean).join(' · ')
}
// in fondo alla pagina intera: quanti container per porto e quando arriva il prossimo
function Riepilogo({ c }: { c: DatiContainer }) {
  const futuri = (c.arrivi || []).filter(a => gg(a.eta) > 0)
  const porti = new Map<string, number>()
  for (const a of futuri) porti.set(a.porto || '?', (porti.get(a.porto || '?') || 0) + 1)
  const prossimo = ordina(futuri)[0]
  if (!futuri.length) return null
  return <HStack spacing={12} modifiers={fondo(C.riquadro, 11, { top: 7, bottom: 7, leading: 11, trailing: 11 }, { maxWidth: 'infinity' })}>
    {[...porti.entries()].sort((a, b) => b[1] - a[1]).map(([p, n]) => <HStack spacing={4}>
      <Text font={15} fontWeight="heavy" foregroundStyle={C.testo} monospacedDigit>{String(n)}</Text>
      <Text font={11.5} foregroundStyle={C.tenue}>{p}</Text>
    </HStack>)}
    <Spacer />
    {prossimo ? <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1}>{`prossimo tra ${gg(prossimo.eta)} gg`}</Text> : null}
  </HStack>
}

function TastoPiccolo({ testo, intent, largo = false }: { testo: string, intent: any, largo?: boolean }) {
  return <Button buttonStyle="plain" intent={intent}>
    <Text font={13} fontWeight="bold" foregroundStyle={C.testo} lineLimit={1}
      modifiers={fondo(C.tasto, 15, { leading: largo ? 12 : 0, trailing: largo ? 12 : 0 }, largo ? { minHeight: 30, maxHeight: 30 } : { width: 32, height: 30 })}>{testo}</Text>
  </Button>
}
function Valore({ etichetta, valore, colore, barrato = false }: { etichetta: string, valore: string, colore?: any, barrato?: boolean }) {
  return <VStack alignment="leading" spacing={1}>
    <Text font={10.5} foregroundStyle={C.tenue}>{etichetta}</Text>
    <Text font={16} fontWeight="bold" foregroundStyle={colore || C.testo} lineLimit={1} minScaleFactor={0.8}
      {...(barrato ? { strikethrough: 'systemGray' } : {}) as any}>{valore}</Text>
  </VStack>
}
// scheda di un container: si apre toccando una riga; ↑ ↓ scorrono la lista della scheda scelta
function Dettaglio({ a, l, scheda }: { a: Arrivo, l: Arrivo[], scheda: Scheda }) {
  const i = l.findIndex(x => x.container === a.container)
  const prima = i > 0 ? l[i - 1].container : '', dopo = i >= 0 && i < l.length - 1 ? l[i + 1].container : ''
  const nomeScheda = scheda === 'oggi' ? 'in porto' : scheda === 'spostati' ? 'spostati' : 'in viaggio'
  const sp = giorniSpost(a)
  const tag = tagEta(!!a.etaSpostata, sp)
  return <VStack alignment="leading" spacing={9} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <HStack spacing={6}>
      <TastoPiccolo testo="‹ Lista" intent={ApriContainer({ id: '' })} largo />
      <Spacer />
      <Text font={12} fontWeight="semibold" foregroundStyle={C.tenue}>{i >= 0 ? `${i + 1} di ${l.length} ${nomeScheda}` : ''}</Text>
      <Spacer />
      {prima ? <TastoPiccolo testo="↑" intent={ApriContainer({ id: prima })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 32 }}> </Text>}
      {dopo ? <TastoPiccolo testo="↓" intent={ApriContainer({ id: dopo })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 32 }}> </Text>}
    </HStack>
    <VStack alignment="leading" spacing={4}
      modifiers={fondo(C.riquadro, 14, { top: 11, bottom: 12, leading: 13, trailing: 12 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <HStack spacing={6}>
        <Text font={18} fontWeight="bold" foregroundStyle={C.testo} monospaced lineLimit={1} minScaleFactor={0.8}>{a.container}</Text>
        <Spacer />
        {tag ? <Tag t={sp > 0 ? `ETA +${sp} giorni` : tag} /> : null}
      </HStack>
      <Text font={14.5} fontWeight="bold" foregroundStyle={C.testo} lineLimit={2}>{[a.fornitore, a.prodotto].filter(Boolean).join(' · ') || '–'}</Text>
      <HStack spacing={18} alignment="top" padding={{ top: 5 }}>
        <Valore etichetta="arriva" valore={giornoMese(a.eta)} />
        {a.etaPrima ? <Valore etichetta="prima era" valore={giornoMese(a.etaPrima)} colore={C.tenue} barrato /> : null}
        {a.porto ? <Valore etichetta="porto" valore={a.porto} /> : null}
        <Valore etichetta={gg(a.eta) > 0 ? 'mancano' : 'stato'} valore={gg(a.eta) > 0 ? `${gg(a.eta)} gg` : gg(a.eta) === 0 ? 'oggi' : 'in porto'}
          colore={gg(a.eta) <= 0 ? C.bluTesto : undefined} />
      </HStack>
      {a.proforma ? <Text font={12} foregroundStyle={C.tenue} lineLimit={1} padding={{ top: 4 }}>{`Proforma ${a.proforma}`}</Text> : null}
    </VStack>
    {XL() && i >= 0 && i < l.length - 1
      ? <VStack alignment="leading" spacing={0} padding={{ top: 4 }}>
          <Titoletto testo="DOPO QUESTO · TOCCA UNA RIGA" />
          {l.slice(i + 1, i + 6).map((x, k, arr) => <Riga id={x.container} data={giornoMese(x.eta)} nome={nomeCorto(x.fornitore || '', x.prodotto || '', 1, 20)} n={1}
            tag={x.etaSpostata ? tagEta(true, giorniSpost(x)) : ''} porto={x.porto || ''} quando={quanto(x.eta)} ultima={k === arr.length - 1} />)}
        </VStack>
      : null}
    <Spacer />
  </VStack>
}

function PaginaContainer({ c }: { c: DatiContainer | null }) {
  if (!c) return <Vuoto testo="Dati dei container non disponibili" />
  const L = liste(c)
  const scheda = leggiScheda()
  const aperto = leggiAperto()
  // il container aperto si cerca prima nella scheda scelta, poi in tutti (se nel frattempo i dati sono cambiati)
  let lista = L[scheda], a = aperto ? lista.find(x => x.container === aperto) : undefined
  if (aperto && !a) { lista = ordina(c.arrivi || []); a = lista.find(x => x.container === aperto) }
  const barra = <Barra voci={[
    { testo: 'Oggi', n: String(L.oggi.length), colore: L.oggi.length ? C.bluTesto : C.tenue, sel: scheda === 'oggi', intent: CambiaScheda({ scheda: 'oggi' }) },
    { testo: 'In viaggio', n: String(L.viaggio.length), sel: scheda === 'viaggio', intent: CambiaScheda({ scheda: 'viaggio' }) },
    { testo: 'Spostati', n: String(L.spostati.length), colore: L.spostati.length ? C.ambra : C.tenue, sel: scheda === 'spostati', intent: CambiaScheda({ scheda: 'spostati' }) },
  ]} />
  return <VStack alignment="leading" spacing={8} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    {a ? <Dettaglio a={a} l={lista} scheda={L[scheda].includes(a) ? scheda : 'viaggio'} /> : barra}
    {a ? null : <Lista c={c} scheda={scheda} l={L[scheda]} />}
  </VStack>
}

// ---------- pagina Scorte: calendario a 7 / 14 / 30 giorni ----------
// Nella lista solo le cose da fare (rosso = ora, ambra = a breve).
// Quello che è sotto scorta ma già in arrivo va in una riga sola in fondo: non c'è niente da fare.
type Evento = { data: string, nome: string, tipo: 'rosso' | 'ambra', nota: string, dettaglio: string }
function eventi(s: DatiScorte): Evento[] {
  const e: Evento[] = []
  for (const v of s.voci || []) {
    const data = v.entro || v.finisce
    if (!data || isNaN(gg(data))) continue
    const tipo = v.stato === 'rosso' || v.ora || gg(data) <= 0 ? 'rosso' : 'ambra'
    const q = v.qta != null && v.qta > 0 ? `${Math.round(v.qta).toLocaleString('it-IT')} ${(v.udm || '').toLowerCase()}`.trim() : ''
    const fin = v.finisce && !isNaN(gg(v.finisce)) ? `finisce ${ggmm(v.finisce)}` : ''
    if (v.azione) { e.push({ data, nome: v.nome, tipo, nota: v.azione, dettaglio: [v.azione, fin].filter(Boolean).join(' · ') }); continue }
    const cosa = tipo === 'rosso' ? 'ordina oggi' : `ordina entro ${ggmm(data)}`
    e.push({ data, nome: v.nome, tipo, nota: [q, v.fornitore].filter(Boolean).join(' · ') || cosa,
      dettaglio: [cosa, q, v.fornitore, fin].filter(Boolean).join(' · ') })
  }
  // prima le cose da fare ora, poi in ordine di data
  return e.sort((x, y) => (x.tipo === y.tipo ? 0 : x.tipo === 'rosso' ? -1 : 1) || x.data.localeCompare(y.data))
}
// le scadenze già passate si leggono come "oggi", non come una data vecchia
function etichettaData(e: Evento) { return gg(e.data) <= 0 ? 'oggi' : ggmm(e.data) }
function RigaEvento({ e, ultima }: { e: Evento, ultima: boolean }) {
  const col = e.tipo === 'rosso' ? C.rosso : C.ambra
  const colData = e.tipo === 'rosso' ? C.rossoTesto : C.testo
  if (XL()) return <VStack spacing={0}>
    <HStack spacing={10} frame={{ maxWidth: 'infinity', minHeight: 44, maxHeight: 44 }}>
      <Text font={13} fontWeight="bold" foregroundStyle={colData} monospacedDigit frame={{ width: 40, alignment: 'leading' }} lineLimit={1} minScaleFactor={0.8}>{etichettaData(e)}</Text>
      <Circle fill={col} frame={{ width: 7, height: 7 }} />
      <VStack alignment="leading" spacing={2}>
        <Text font={14} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.85}>{e.nome}</Text>
        <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1} minScaleFactor={0.75}>{e.dettaglio}</Text>
      </VStack>
      <Spacer />
    </HStack>
    {ultima ? null : <Linea />}
  </VStack>
  return <VStack spacing={0}>
    <HStack spacing={8} frame={{ maxWidth: 'infinity', minHeight: 27, maxHeight: 27 }}>
      <Text font={12.5} fontWeight="bold" foregroundStyle={colData} monospacedDigit frame={{ width: 38, alignment: 'leading' }} lineLimit={1} minScaleFactor={0.8}>{etichettaData(e)}</Text>
      <Circle fill={col} frame={{ width: 7, height: 7 }} />
      <Text font={13} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.85}>{e.nome}</Text>
      <Spacer />
      <Text font={11} foregroundStyle={C.tenue} lineLimit={1} minScaleFactor={0.75}>{e.nota}</Text>
    </HStack>
    {ultima ? null : <Linea />}
  </VStack>
}
// riga in fondo: cosa è sotto scorta ma già in arrivo (nessuna azione)
function GiaInArrivo({ s, fino }: { s: DatiScorte, fino: string }) {
  const l = (s.giaInArrivo || []).filter(a => a && a.nome && a.quando && !isNaN(gg(a.quando)) && a.quando <= fino)
  if (!l.length) return null
  return <HStack spacing={6} alignment="top" modifiers={fondo(C.riquadro, 10, { top: 6, bottom: 6, leading: 10, trailing: 10 }, { maxWidth: 'infinity', alignment: 'leading' })}>
    <Circle fill={C.blu} frame={{ width: 6, height: 6 }} padding={{ top: 4 }} />
    <Text font={11} foregroundStyle={C.tenue} lineLimit={XL() ? 2 : 1} minScaleFactor={0.8}>
      {'Già in arrivo: ' + l.map(a => `${a.nome} ${ggmm(a.quando as string)}`).join(' · ')}
    </Text>
    <Spacer />
  </HStack>
}
function Legenda({ s }: { s: DatiScorte }) {
  const giorniDati = s.controllo ? -gg(s.controllo) : 99
  const vecchi = giorniDati > 5 // i controlli sono il lunedì e il mercoledì
  const punto = (col: any, t: string) => <HStack spacing={3}><Circle fill={col} frame={{ width: 6, height: 6 }} /><Text font={10.5} foregroundStyle={C.tenue}>{t}</Text></HStack>
  return <HStack spacing={10}>
    {punto(C.rosso, 'da fare ora')}{punto(C.ambra, 'a breve')}
    <Spacer />
    {s.controllo ? <Text font={10.5} fontWeight={vecchi ? 'semibold' : 'regular'} foregroundStyle={vecchi ? C.rossoTesto : C.tenue}>{`controllo del ${ggmm(s.controllo)}`}</Text> : null}
  </HStack>
}
function PaginaScorte({ s }: { s: DatiScorte | null }) {
  if (!s) return <Vuoto testo="Dati delle scorte non disponibili" />
  const giorni = leggiGiorni()
  const tutti = eventi(s)
  const fin = new Date(); fin.setHours(0, 0, 0, 0); fin.setDate(fin.getDate() + giorni)
  const limite = `${fin.getFullYear()}-${String(fin.getMonth() + 1).padStart(2, '0')}-${String(fin.getDate()).padStart(2, '0')}`
  const dentro = tutti.filter(e => e.data <= limite) // anche quelli già scaduti
  // righe che stanno nel widget senza tagliare niente: grande 6 da 27 punti, pagina intera 6 da 44
  const MAX = 6
  const righe = dentro.slice(0, MAX)
  const dopo = tutti.length - dentro.length
  const barra = <Barra voci={[7, 14, 30].map(n => ({ testo: `${n} giorni`, sel: giorni === n, intent: CambiaGiorni({ giorni: String(n) }) }))} />
  const altri = [dentro.length > righe.length ? `+${dentro.length - righe.length} in questo periodo` : '', dopo > 0 ? `${dopo} più avanti` : ''].filter(Boolean).join(' · ')
  return <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    {barra}
    <VStack spacing={0} padding={{ top: 9, bottom: 2 }}>
      <Titoletto testo={`DA FARE FINO AL ${ggmm(limite)}`} destra={altri || (dentro.length === 1 ? '1 cosa' : `${dentro.length} cose`)} />
    </VStack>
    {righe.length
      ? righe.map((e, i) => <RigaEvento e={e} ultima={i === righe.length - 1} />)
      : <HStack spacing={6} frame={{ minHeight: 34, maxHeight: 34 }}>
          <Circle fill={C.verde} frame={{ width: 8, height: 8 }} />
          <Text font={13.5} fontWeight="semibold" foregroundStyle={C.testo}>{`Niente da fare nei prossimi ${giorni} giorni`}</Text>
        </HStack>}
    <Spacer />
    <GiaInArrivo s={s} fino={limite} />
    <VStack spacing={0} padding={{ top: 6 }}><Legenda s={s} /></VStack>
  </VStack>
}

function Vuoto({ testo }: { testo: string }) {
  return <VStack alignment="leading" spacing={4} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }} padding={{ top: 12 }}>
    <Text font={14} fontWeight="semibold" foregroundStyle={C.testo}>{testo}</Text>
    <Text font={12} foregroundStyle={C.tenue}>Tocca il widget per aprire il pannello</Text>
  </VStack>
}

// ---------- articoli del Radar (Home e Ordini) ----------
const mille = (n?: number | null) => n == null ? '' : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
const finisce = (a: Articolo) => [a.r, a.b].filter(Boolean).sort()[0] as string | undefined
const nArr = (d: Dati) => (d.scorte?.dash?.arrivi || [])
function pillola(a: Articolo) {
  const n = gg(a.e)
  const testo = a.k === 's' ? 'Sollecita' : a.k === 'a' ? 'Anticipa' : n <= 0 ? 'Subito' : `entro ${ggmm(a.e)}`
  return n <= 3 ? { testo, fondo: C.koFondo, col: C.koTesto } : n <= 14 ? { testo, fondo: C.waFondo, col: C.ambra } : { testo, fondo: C.okFondo, col: C.tenue }
}
function RigaArticolo({ a, ultima, alto = 42 }: { a: Articolo, ultima: boolean, alto?: number }) {
  const p = pillola(a), f = finisce(a)
  return <Button buttonStyle="plain" intent={ApriArticolo({ codice: a.c })}>
    <VStack spacing={0}>
      <HStack spacing={8} frame={{ maxWidth: 'infinity', minHeight: alto - 3, maxHeight: alto - 3 }}>
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <Text font={13.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{a.n}</Text>
          <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1}>{[f ? `finisce il ${ggmm(f)}` : '', a.g != null ? `${mille(a.g)} ${a.u || ''} in casa` : ''].filter(Boolean).join(' · ')}</Text>
        </VStack>
        <Text font={11.5} fontWeight="bold" foregroundStyle={p.col} lineLimit={1} modifiers={fondo(p.fondo, 11, { top: 4, bottom: 4, leading: 9, trailing: 9 })}>{p.testo}</Text>
      </HStack>
      <Tempo data={f} colore={p.fondo === C.koFondo ? C.koFondo : p.col === C.ambra ? C.ambra : C.azzurro} />
    </VStack>
  </Button>
}
// linea sottile sotto la riga: quanto manca alla fine, su otto settimane
function Tempo({ data, colore }: { data?: string, colore: any }) {
  const n = data ? Math.max(1, Math.min(56, gg(data))) : 0
  return <HStack spacing={0} modifiers={fondo(C.linea, 1.5, 0, { maxWidth: 'infinity', minHeight: 3, maxHeight: 3, alignment: 'leading' })}>
    <RoundedRectangle cornerRadius={1.5} fill={colore} frame={{ width: Math.max(4, Math.round(n / 56 * 312)), height: 3 }} />
    <Spacer />
  </HStack>
}
// colonne: mesi passati pieni, mesi a budget più chiari
const breve = (n: number) => n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',').replace(',0', '')}k` : String(n)
function Colonne({ storico, budget, dal, alto }: { storico: number[], budget: number[], dal?: string, alto: number }) {
  const v = [...storico, ...budget], max = Math.max(1, ...v), m0 = pd(dal || new Date().toISOString()).getMonth() - storico.length + 1
  return <HStack spacing={4} alignment="bottom" frame={{ maxWidth: 'infinity', minHeight: alto + 32, maxHeight: alto + 32 }}>
    {v.map((x, i) => <VStack spacing={3} frame={{ maxWidth: 'infinity' }}>
      <Text font={10} fontWeight="medium" foregroundStyle={i < storico.length ? C.testo : C.tenue} lineLimit={1} minScaleFactor={0.7} monospacedDigit>{breve(x)}</Text>
      <RoundedRectangle cornerRadius={4} fill={i < storico.length ? C.azzurro : '#3E5C95'} frame={{ width: 20, height: Math.max(3, Math.round(x / max * alto)) }} />
      <Text font={10.5} foregroundStyle={i === storico.length - 1 ? C.testo : C.tenue} lineLimit={1}>{MESI[(m0 + i + 24) % 12]}</Text>
    </VStack>)}
  </HStack>
}
function Chiave({ colore, testo }: { colore: any, testo: string }) {
  return <HStack spacing={4}><Circle fill={colore} frame={{ width: 7, height: 7 }} /><Text font={11} foregroundStyle={C.tenue}>{testo}</Text></HStack>
}
// in fondo alle liste lunghe: ‹ 1–8 di 20 ›
function Pagine({ da, per, tot }: { da: number, per: number, tot: number }) {
  if (tot <= per) return null
  return <HStack spacing={6}>
    {da > 0 ? <TastoPiccolo testo="‹" intent={Scorri({ da: String(Math.max(0, da - per)) })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 32 }}> </Text>}
    <Spacer />
    <Text font={12} foregroundStyle={C.tenue} monospacedDigit>{`${da + 1}–${Math.min(tot, da + per)} di ${tot}`}</Text>
    <Spacer />
    {da + per < tot ? <TastoPiccolo testo="›" intent={Scorri({ da: String(da + per) })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 32 }}> </Text>}
  </HStack>
}

// ---------- Home ----------
const GIORNI = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato']
const MESI_L = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
function Casella({ pagina, icona, n, etichetta, colore }: { pagina: Pagina, icona: string, n: string, etichetta: string, colore: any }) {
  return <Button buttonStyle="plain" intent={CambiaPagina({ pagina })}>
    <VStack alignment="leading" spacing={0} modifiers={fondo(C.riquadro, 14, { top: 7, bottom: 8, leading: 11, trailing: 9 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <HStack spacing={0} alignment="top">
        <Numero n={n} etichetta={etichetta} colore={colore} />
        <Spacer />
        <Image systemName={icona} font={13} foregroundStyle={C.tenue} frame={{ width: 20, height: 18 }} />
      </HStack>
    </VStack>
  </Button>
}
const inPorto = (c?: DatiContainer | null) => (c?.arrivi || []).filter(a => gg(a.eta) <= 0)
function numeri(d: Dati) {
  const art = d.scorte?.dash?.articoli
  const ord = art ? art.filter(a => gg(a.e) <= 3).length : d.scorte?.daOrdinare
  const arr = nArr(d).filter(a => gg(a.d) >= 0 && gg(a.d) <= 14).length
  return { ord, cont: inPorto(d.container).length, arr }
}
function Caselle({ d }: { d: Dati }) {
  const { ord, cont, arr } = numeri(d)
  return <HStack spacing={7}>
    <Casella pagina="o" icona="cart" n={ord == null ? '–' : String(ord)} etichetta="da decidere" colore={ord ? C.rossoTesto : C.testo} />
    <Casella pagina="c" icona="shippingbox" n={d.container ? String(cont) : '–'} etichetta="in porto" colore={cont ? C.bluTesto : C.testo} />
    <Casella pagina="a" icona="truck.box" n={d.scorte?.dash ? String(arr) : '–'} etichetta="in arrivo" colore={C.testo} />
  </HStack>
}
function StrisciaContainer({ c }: { c: DatiContainer | null }) {
  if (!c) return null
  const m = messaggio(c)
  return <Button buttonStyle="plain" intent={CambiaPagina({ pagina: 'c' })}>
    <HStack spacing={10} modifiers={fondo(m.stato === 'urgente' ? C.rosso : m.stato === 'todo' ? C.tastoSel : C.riquadro, 14, { top: 7, bottom: 7, leading: 12, trailing: 12 }, { maxWidth: 'infinity' })}>
      <Image systemName="shippingbox" font={16} foregroundStyle="white" />
      <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        <Text font={13.5} fontWeight="semibold" foregroundStyle="white" lineLimit={1} minScaleFactor={0.8}>{m.titolo}</Text>
        {m.azione ? <Text font={11.5} foregroundStyle="white" opacity={0.85} lineLimit={1} minScaleFactor={0.8}>{m.azione}</Text> : null}
      </VStack>
      <Image systemName="chevron.right" font={11} foregroundStyle="white" />
    </HStack>
  </Button>
}
function datiDel(d: Dati) {
  const g = d.scorte?.dash?.dati || d.scorte?.controllo
  return g ? { t: `dati del ${ggmm(g)}`, vecchi: -gg(g) > 5 } : { t: '', vecchi: false }
}
// prossimi cinque giorni di lavoro: quante consegne, container e scadenze
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
function Settimana({ d }: { d: Dati }) {
  const giorni: string[] = [], x = new Date()
  while (giorni.length < 5) { if (x.getDay() % 6 !== 0) giorni.push(iso(x)); x.setDate(x.getDate() + 1) }
  const dash = d.scorte?.dash
  return <Button buttonStyle="plain" intent={CambiaPagina({ pagina: 'a' })}>
    <HStack spacing={5}>
      {giorni.map((g, i) => {
        const cons = nArr(d).filter(a => a.d === g).length + (d.container?.arrivi || []).filter(a => a.eta === g).length, scad = (dash?.scad || []).filter(a => a.d === g).length
        const oggi = gg(g) === 0
        return <VStack spacing={2} modifiers={fondo(oggi ? C.tastoSel : C.riquadro, 12, { top: 6, bottom: 7 }, { maxWidth: 'infinity' })}>
          <Text font={10.5} foregroundStyle={oggi ? '#DCE9FF' : C.tenue}>{GIORNI[pd(g).getDay()].slice(0, 3).toLowerCase()}</Text>
          <Text font={16} fontWeight="bold" foregroundStyle={C.testo} monospacedDigit>{String(pd(g).getDate())}</Text>
          <HStack spacing={3} frame={{ height: 7 }}>
            {Array.from({ length: Math.min(3, cons) }).map(() => <Circle fill={C.azzurro} frame={{ width: 6, height: 6 }} />)}
            {Array.from({ length: Math.min(2, scad) }).map(() => <Circle fill={C.ambra} frame={{ width: 6, height: 6 }} />)}
          </HStack>
        </VStack>
      })}
    </HStack>
  </Button>
}
function saluto() { const h = new Date().getHours(); return h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera' }
// dove porta una cosa da fare
function doveVa(t: string) { return /arrivo/i.test(t) ? CambiaPagina({ pagina: 'a' }) : /^(ordina|anticipa)/i.test(t) ? CambiaPagina({ pagina: 'o' }) : CambiaAnalisi({ scheda: 'scadenze' }) }
function Home({ d }: { d: Dati }) {
  const xl = XL(), dash = d.scorte?.dash, o = new Date(), dd = datiDel(d)
  const fare = (dash?.fare || []).slice(0, 2), art = (dash?.articoli || []).slice(0, 3)
  return <VStack alignment="leading" spacing={xl ? 6 : 8} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <Text font={19} fontWeight="bold" foregroundStyle={C.testo} lineLimit={1}>{`${saluto()} Filippo`}</Text>
      <HStack spacing={6}>
        <Text font={12} foregroundStyle={C.tenue} lineLimit={1}>{`${GIORNI[o.getDay()]} ${o.getDate()} ${MESI_L[o.getMonth()]}`}</Text>
        <Spacer />
        <Text font={12} foregroundStyle={dd.vecchi ? C.rossoTesto : C.tenue} lineLimit={1}>{dd.t}</Text>
      </HStack>
    </VStack>
    <Caselle d={d} />
    {xl ? <Settimana d={d} /> : null}
    {xl ? <StrisciaContainer c={d.container} /> : null}
    {xl && fare.length ? <VStack alignment="leading" spacing={6} modifiers={fondo(C.riquadro, 14, { top: 9, bottom: 9, leading: 12, trailing: 10 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <Text font={12} fontWeight="semibold" foregroundStyle={C.azzurro}>Da fare prima di tutto</Text>
      {fare.map((x, i) => <Button buttonStyle="plain" intent={doveVa(x.t)}>
        <HStack spacing={9} frame={{ maxWidth: 'infinity' }}>
          <Text font={11.5} fontWeight="bold" foregroundStyle={C.sfondo} modifiers={fondo('#FFFFFF', 10, 0, { width: 20, height: 20 })}>{String(i + 1)}</Text>
          <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
            <Text font={13} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.85}>{x.t}</Text>
            {x.s ? <Text font={11} foregroundStyle={C.tenue} lineLimit={1}>{x.s}</Text> : null}
          </VStack>
          <Image systemName="chevron.right" font={10} foregroundStyle={C.tenue} />
        </HStack>
      </Button>)}
    </VStack> : null}
    <VStack alignment="leading" spacing={3}>
      <Text font={12} fontWeight="semibold" foregroundStyle={C.azzurro}>Cosa finisce prima</Text>
      {art.length ? art.map(a => <RigaArticolo a={a} ultima alto={xl ? 36 : 37} />)
        : <Text font={13} foregroundStyle={C.tenue} padding={{ top: 6 }}>{dash ? 'Niente a rischio nei prossimi 45 giorni' : 'Radar in arrivo con il prossimo aggiornamento dei dati'}</Text>}
    </VStack>
    <Spacer />
  </VStack>
}

// ---------- Ordini ----------
function Barretta({ etichetta, data, colore }: { etichetta: string, data?: string | null, colore: any }) {
  const n = data ? Math.max(0, Math.min(84, gg(data))) : 0
  return <VStack alignment="leading" spacing={5}>
    <HStack spacing={6}>
      <Text font={12.5} foregroundStyle={C.tenue}>{etichetta}</Text>
      <Spacer />
      <Text font={13.5} fontWeight="bold" foregroundStyle={data ? C.testo : C.tenue} monospacedDigit>{data ? `${giornoMese(data)} · ${gg(data) > 0 ? `tra ${gg(data)} gg` : 'finito'}` : 'non affidabile'}</Text>
    </HStack>
    <HStack spacing={0} modifiers={fondo(C.linea, 3, 0, { maxWidth: 'infinity', minHeight: 6, maxHeight: 6, alignment: 'leading' })}>
      <RoundedRectangle cornerRadius={3} fill={colore} frame={{ width: Math.max(4, Math.round(n / 84 * 284)), height: 6 }} />
      <Spacer />
    </HStack>
  </VStack>
}
function SchedaArticolo({ a, l, arrivi, dal }: { a: Articolo, l: Articolo[], arrivi: Consegna[], dal?: string }) {
  const i = l.findIndex(x => x.c === a.c), prima = i > 0 ? l[i - 1].c : '', dopo = i >= 0 && i < l.length - 1 ? l[i + 1].c : ''
  const n = gg(a.e), rosso = n <= 3
  const cosa = a.k === 's' ? 'Sollecita la consegna' : a.k === 'a' ? "Anticipa l'arrivo" : n < 0 ? 'Ordina subito' : n === 0 ? 'Ordina oggi' : `Ordina entro il ${giornoMese(a.e)}`
  const perche = a.k === 's' ? (n > 0 ? `serve entro il ${giornoMese(a.e)}` : 'è già tardi') : a.k === 'a' && a.x ? `arriva il ${giornoMese(a.x)}, dopo la fine` : n < 0 ? `andava ordinato il ${giornoMese(a.e)}` : n > 0 ? `mancano ${n} giorni` : ''
  const suoi = arrivi.filter(x => x.n === a.n).slice(0, 2)
  return <VStack alignment="leading" spacing={XL() ? 9 : 8} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <HStack spacing={6}>
      <TastoPiccolo testo="‹ Lista" intent={ApriArticolo({ codice: '' })} largo />
      <Spacer />
      <Text font={12} fontWeight="semibold" foregroundStyle={C.tenue}>{i >= 0 ? `${i + 1} di ${l.length}` : ''}</Text>
      <Spacer />
      {prima ? <TastoPiccolo testo="↑" intent={ApriArticolo({ codice: prima })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 32 }}> </Text>}
      {dopo ? <TastoPiccolo testo="↓" intent={ApriArticolo({ codice: dopo })} /> : <Text font={13} foregroundStyle={C.tenue} frame={{ width: 32 }}> </Text>}
    </HStack>
    <VStack alignment="leading" spacing={3}>
      <Text font={19} fontWeight="bold" foregroundStyle={C.testo} lineLimit={XL() ? 2 : 1} minScaleFactor={0.7}>{a.n}</Text>
      <Text font={13} foregroundStyle={C.tenue} lineLimit={1}>{[a.f, a.g != null ? `${mille(a.g)} ${a.u || ''} in casa` : ''].filter(Boolean).join(' · ')}</Text>
    </VStack>
    <VStack alignment="leading" spacing={1} modifiers={fondo(rosso ? C.rosso : C.tastoSel, 14, { top: 10, bottom: 11, leading: 13, trailing: 12 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <Text font={17} fontWeight="bold" foregroundStyle="white" lineLimit={1}>{cosa}</Text>
      {perche ? <Text font={12.5} foregroundStyle="white" opacity={0.9} lineLimit={1}>{perche}</Text> : null}
    </VStack>
    <VStack alignment="leading" spacing={XL() ? 10 : 7} modifiers={fondo(C.riquadro, 14, { top: 11, bottom: 13, leading: 13, trailing: 13 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <Barretta etichetta="Finisce al ritmo di adesso" data={a.r} colore={C.azzurro} />
      <Barretta etichetta="Finisce a budget" data={a.b} colore="#FFFFFF" />
    </VStack>
    {XL() && a.h && a.h.some(x => x > 0) ? <VStack alignment="leading" spacing={6} modifiers={fondo(C.riquadro, 14, { top: 10, bottom: 10, leading: 13, trailing: 13 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <HStack spacing={10}>
        <Text font={12.5} fontWeight="semibold" foregroundStyle={C.testo}>{`Al mese, in ${a.u || ''}`}</Text><Spacer />
        <Chiave colore={C.azzurro} testo="consumato" /><Chiave colore="#3E5C95" testo="a budget" />
      </HStack>
      <Colonne storico={a.h} budget={a.p || []} dal={dal} alto={62} />
    </VStack> : null}
    {XL() ? <VStack alignment="leading" spacing={3}>
      <Text font={12} fontWeight="semibold" foregroundStyle={C.azzurro}>Già ordinato</Text>
      {suoi.length ? suoi.map(x => <Text font={13} foregroundStyle={gg(x.d) < 0 ? C.rossoTesto : C.testo} lineLimit={1}>{`${mille(x.q)} ${x.u || ''} · ${gg(x.d) < 0 ? 'attesi il' : 'arrivano il'} ${giornoMese(x.d)}`}</Text>)
        : <Text font={13} foregroundStyle={C.tenue}>Nessuna consegna in arrivo</Text>}
    </VStack> : null}
    <Spacer />
  </VStack>
}
function PaginaOrdini({ d }: { d: Dati }) {
  const dash = d.scorte?.dash
  if (!dash) return <PaginaScorte s={d.scorte} /> // dati nel formato vecchio
  const gr = leggiGruppo(), tutti = (dash.articoli || []).filter(a => gr === 'tutti' || a.t === gr), giorni = leggiGiorni(), l = tutti.filter(a => gg(a.e) <= giorni)
  const cod = leggiArticolo(), a = cod ? (dash.articoli || []).find(x => x.c === cod) : undefined
  if (a) return <SchedaArticolo a={a} l={l.includes(a) ? l : dash.articoli || []} arrivi={nArr(d)} dal={dash.dati} />
  const per = XL() ? 7 : 4, da = leggiDa() < l.length ? leggiDa() : 0, righe = l.slice(da, da + per), dd = datiDel(d)
  return <VStack alignment="leading" spacing={9} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <Barra voci={[7, 14, 30].map(n => ({ testo: `${n} giorni`, n: String(tutti.filter(x => gg(x.e) <= n).length), sel: giorni === n, intent: CambiaGiorni({ giorni: String(n) }) }))} />
    {XL() ? <Barra voci={([['tutti', 'Tutti'], ['m', 'Materie prime'], ['i', 'Imballi']] as [string, string][]).map(([k, t]) => ({ testo: t, sel: gr === k, intent: CambiaGruppo({ gruppo: k }) }))} /> : null}
    <Titoletto testo="Da ordinare o sollecitare" destra={dd.t} destraRossa={dd.vecchi} />
    <VStack spacing={0}>
      {righe.length ? righe.map((x, i) => <RigaArticolo a={x} ultima={i === righe.length - 1} alto={XL() ? 45 : 40} />)
        : <Text font={13.5} foregroundStyle={C.testo}>{`Niente da ordinare nei prossimi ${giorni} giorni`}</Text>}
    </VStack>
    <Spacer />
    <Pagine da={da} per={per} tot={l.length} />
  </VStack>
}

// ---------- Arrivi (merce non in container) ----------
function RigaArrivo({ a, ultima }: { a: Consegna, ultima: boolean }) {
  const tardi = gg(a.d) < 0, ko = tardi || ['da sollecitare', 'senza conferma', 'in ritardo'].includes(a.s || ''), ok = !tardi && a.s === 'confermato'
  const alto = XL() ? 44 : 40
  return <VStack spacing={0}>
    <HStack spacing={9} frame={{ maxWidth: 'infinity', minHeight: alto - 1, maxHeight: alto - 1 }}>
      <Text font={13} fontWeight="bold" foregroundStyle={tardi ? C.rossoTesto : C.testo} frame={{ width: 46, alignment: 'leading' }} lineLimit={1}>{giornoMese(a.d)}</Text>
      <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        <Text font={13.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{a.n}</Text>
        <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1}>{[a.q ? `${mille(a.q)} ${a.u || ''}`.trim() : '', a.f].filter(Boolean).join(' · ')}</Text>
      </VStack>
      <Text font={11.5} fontWeight="semibold" foregroundStyle={ko ? C.rossoTesto : ok ? C.verde : C.ambra} lineLimit={1}>{tardi ? `da ${-gg(a.d)} gg` : a.s || 'previsto'}</Text>
    </HStack>
    {ultima ? null : <Linea />}
  </VStack>
}
function PaginaArrivi({ d }: { d: Dati }) {
  if (!d.scorte?.dash) return <Vuoto testo="Arrivi disponibili dal prossimo aggiornamento dei dati" />
  const t = nArr(d), sc = leggiSchedaArrivi(), dd = datiDel(d)
  const L = { ritardo: t.filter(a => gg(a.d) < 0), sette: t.filter(a => gg(a.d) >= 0 && gg(a.d) <= 14), dopo: t.filter(a => gg(a.d) > 14) }
  const l = L[sc], per = XL() ? 8 : 4, da = leggiDa() < l.length ? leggiDa() : 0, righe = l.slice(da, da + per)
  return <VStack alignment="leading" spacing={9} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <Barra voci={[
      { testo: 'In ritardo', n: String(L.ritardo.length), colore: L.ritardo.length ? C.rossoTesto : C.tenue, sel: sc === 'ritardo', intent: CambiaArrivi({ scheda: 'ritardo' }) },
      { testo: '14 giorni', n: String(L.sette.length), sel: sc === 'sette', intent: CambiaArrivi({ scheda: 'sette' }) },
      { testo: 'Più avanti', n: String(L.dopo.length), sel: sc === 'dopo', intent: CambiaArrivi({ scheda: 'dopo' }) },
    ]} />
    <Titoletto testo={sc === 'ritardo' ? 'Data passata, non ancora caricati' : 'Consegne, container esclusi'} destra={dd.t} destraRossa={dd.vecchi} />
    <VStack spacing={0}>
      {righe.length ? righe.map((x, i) => <RigaArrivo a={x} ultima={i === righe.length - 1} />)
        : <Text font={13.5} foregroundStyle={C.testo}>{sc === 'ritardo' ? 'Nessuna consegna in ritardo' : 'Nessuna consegna prevista'}</Text>}
    </VStack>
    <Spacer />
    <Pagine da={da} per={per} tot={l.length} />
  </VStack>
}

// ---------- Analisi ----------
function PaginaAnalisi({ d }: { d: Dati }) {
  const dash = d.scorte?.dash, A = dash?.ana, sc = leggiAnalisi(), dd = datiDel(d), xl = XL()
  if (!dash || !A) return <Vuoto testo="Analisi disponibili dal prossimo aggiornamento dei dati" />
  const voci = ([['consumi', 'Consumi'], ['budget', 'Budget'], ['scadenze', 'Scadenze']] as [string, string][]).map(([k, t]) => ({ testo: t, sel: sc === k, intent: CambiaAnalisi({ scheda: k }) }))
  let corpo: any = null
  if (sc === 'consumi' && A.kg) {
    const k = A.kg, pc = k.b > 0 ? Math.round((k.c / k.b - 1) * 100) : 0, max = Math.max(1, ...(A.top || []).map(x => Math.max(x.c, x.b)))
    corpo = <VStack alignment="leading" spacing={10} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <HStack spacing={12} modifiers={fondo(C.riquadro, 14, { top: 10, bottom: 10, leading: 13, trailing: 13 }, { maxWidth: 'infinity' })}>
        <Text font={30} fontWeight="bold" foregroundStyle={pc > 3 ? C.ambra : pc < -3 ? C.azzurro : C.verde} monospacedDigit lineLimit={1}>{`${pc > 0 ? '+' : pc < 0 ? '−' : ''}${Math.abs(pc)}%`}</Text>
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <Text font={13.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>materie prime sul budget</Text>
          <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1} minScaleFactor={0.8}>{`3 mesi: ${mille(k.c)} kg, a budget ${mille(k.b)}`}</Text>
        </VStack>
      </HStack>
      {xl ? <VStack alignment="leading" spacing={6} modifiers={fondo(C.riquadro, 14, { top: 10, bottom: 10, leading: 13, trailing: 13 }, { maxWidth: 'infinity', alignment: 'leading' })}>
        <HStack spacing={10}><Text font={12.5} fontWeight="semibold" foregroundStyle={C.testo}>Al mese, in kg</Text><Spacer /><Chiave colore={C.azzurro} testo="consumato" /><Chiave colore="#3E5C95" testo="a budget" /></HStack>
        <Colonne storico={k.h} budget={k.p} dal={dash.dati} alto={58} />
      </VStack> : null}
      <VStack alignment="leading" spacing={xl ? 8 : 6} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        {(A.top || []).slice(0, xl ? 6 : 4).map(x => {
          const p = x.b > 0 ? Math.round((x.c / x.b - 1) * 100) : null
          return <VStack alignment="leading" spacing={3} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
            <HStack spacing={6}>
              <Text font={12.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{x.n}</Text><Spacer />
              <Text font={12.5} fontWeight="bold" foregroundStyle={p == null ? C.tenue : p > 10 ? C.ambra : p < -10 ? C.azzurro : C.testo} monospacedDigit>{p == null ? '' : `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}%`}</Text>
            </HStack>
            <HStack spacing={0} modifiers={fondo(C.linea, 3, 0, { maxWidth: 'infinity', minHeight: 6, maxHeight: 6, alignment: 'leading' })}>
              <RoundedRectangle cornerRadius={3} fill={C.azzurro} frame={{ width: Math.max(4, Math.round(x.c / max * 312)), height: 6 }} /><Spacer />
            </HStack>
          </VStack>
        })}
      </VStack>
    </VStack>
  } else if (sc === 'budget') {
    const l = (A.camb || []).slice(0, xl ? 8 : 5)
    corpo = <VStack alignment="leading" spacing={7} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <Titoletto testo="Budget ritoccato in una settimana" destra={dd.t} destraRossa={dd.vecchi} />
      {l.length ? l.map(x => <HStack spacing={10} modifiers={fondo(C.riquadro, 12, { leading: 12, trailing: 12 }, { maxWidth: 'infinity', minHeight: xl ? 44 : 36, maxHeight: xl ? 44 : 36 })}>
        <Image systemName={x.p > 0 ? 'arrow.up.right' : 'arrow.down.right'} font={13} fontWeight="bold" foregroundStyle={x.p > 0 ? C.ambra : C.azzurro} />
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <Text font={13} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{x.n}</Text>
          {xl ? <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1}>{`da ${mille(x.da)} a ${mille(x.a)} ${x.u || ''}`}</Text> : null}
        </VStack>
        <Text font={14} fontWeight="bold" foregroundStyle={x.p > 0 ? C.ambra : C.azzurro} monospacedDigit>{!x.da ? 'nuovo' : x.p > 300 ? 'molto di più' : `${x.p > 0 ? '+' : '−'}${Math.abs(x.p)}%`}</Text>
      </HStack>) : <Text font={13.5} foregroundStyle={C.testo}>Nessun cambiamento importante</Text>}
    </VStack>
  } else {
    const l = (dash.scad || []).slice(0, xl ? 8 : 5)
    corpo = <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <Titoletto testo="Contratti e offerte, 30 giorni" destra={l.length ? '' : dd.t} />
      {l.length ? l.map((x, i) => { const n = gg(x.d); return <VStack spacing={0}>
        <HStack spacing={9} frame={{ maxWidth: 'infinity', minHeight: 47, maxHeight: 47 }}>
          <Text font={13} fontWeight="bold" foregroundStyle={n < 0 ? C.rossoTesto : C.testo} frame={{ width: 46, alignment: 'leading' }} lineLimit={1}>{giornoMese(x.d)}</Text>
          <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
            <Text font={13.5} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{x.t}</Text>
            <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1}>{x.s || ''}</Text>
          </VStack>
          <Text font={11.5} fontWeight="semibold" foregroundStyle={n < 0 ? C.rossoTesto : n <= 7 ? C.ambra : C.tenue} lineLimit={1}>{n < 0 ? 'scaduta' : n === 0 ? 'oggi' : `tra ${n} gg`}</Text>
        </HStack>
        {i === l.length - 1 ? null : <Linea />}
      </VStack> }) : <Text font={13.5} foregroundStyle={C.testo} padding={{ top: 8 }}>Nessuna scadenza vicina</Text>}
    </VStack>
  }
  return <VStack alignment="leading" spacing={10} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <Barra voci={voci} />
    {corpo}
    <Spacer />
  </VStack>
}

// ---------- tasti in basso ----------
function Menu({ d, pagina }: { d: Dati, pagina: Pagina }) {
  const { ord, cont } = numeri(d)
  return <HStack spacing={3} modifiers={fondo(C.tasto, 16, 3, { maxWidth: 'infinity' })}>
    {PAGINE.map(([k, nome, icona]) => {
      const sel = pagina === k, n = k === 'o' ? ord : k === 'c' ? cont : 0
      return <Button buttonStyle="plain" intent={CambiaPagina({ pagina: k })}>
        <VStack spacing={2} modifiers={fondo(sel ? C.tastoSel : C.tasto, 13, 0, { maxWidth: 'infinity', minHeight: 42, maxHeight: 42 })}>
          <HStack spacing={3} frame={{ height: 18 }}>
            <Image systemName={icona} font={14} foregroundStyle={sel ? C.testo : C.tenue} />
            {n ? <Text font={10.5} fontWeight="bold" foregroundStyle={k === 'o' ? C.rossoTesto : C.bluTesto} monospacedDigit>{String(n)}</Text> : null}
          </HStack>
          <Text font={11} fontWeight={sel ? 'bold' : 'medium'} foregroundStyle={sel ? C.testo : C.tenue} lineLimit={1} minScaleFactor={0.8}>{nome}</Text>
        </VStack>
      </Button>
    })}
  </HStack>
}

// ---------- formati piccolo e medio (versione ridotta) ----------
function Piccolo({ d }: { d: Dati }) {
  const { ord, cont } = numeri(d), a = (d.scorte?.dash?.articoli || [])[0], f = a && finisce(a)
  return <VStack alignment="leading" spacing={7} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <HStack spacing={18}>
      <Numero n={ord == null ? '–' : String(ord)} etichetta="da decidere" colore={ord ? C.rossoTesto : C.testo} />
      <Numero n={String(cont)} etichetta="in porto" colore={cont ? C.bluTesto : C.testo} />
    </HStack>
    <Spacer />
    {a ? <VStack alignment="leading" spacing={1}>
      <Text font={13} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={2}>{a.n}</Text>
      <Text font={11.5} foregroundStyle={C.tenue} lineLimit={1}>{f ? `finisce il ${ggmm(f)}` : ''}</Text>
    </VStack> : null}
  </VStack>
}
function Medio({ d }: { d: Dati }) {
  const a = (d.scorte?.dash?.articoli || [])[0]
  return <VStack alignment="leading" spacing={8} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <Caselle d={d} />
    {a ? <RigaArticolo a={a} ultima /> : <StrisciaContainer c={d.container} />}
    <Spacer />
  </VStack>
}

// ---------- disegno ----------
async function disegna() {
  const d = await carica()
  const pagina = leggiPagina()
  const fam = Widget.family
  let corpo: any
  if (!d) corpo = <Vuoto testo={urlDati() ? 'Dati non disponibili: controlla la connessione' : "Manca l'indirizzo dei dati"} />
  else if (fam === 'systemSmall') corpo = <Piccolo d={d} />
  else if (fam === 'systemMedium') corpo = <Medio d={d} />
  else corpo = <VStack alignment="leading" spacing={10} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    {pagina === 'o' ? <PaginaOrdini d={d} /> : pagina === 'c' ? <PaginaContainer c={d.container} /> : pagina === 'a' ? <PaginaArrivi d={d} /> : pagina === 'n' ? <PaginaAnalisi d={d} /> : <Home d={d} />}
    <Menu d={d} pagina={pagina} />
  </VStack>

  Widget.present(
    <VStack widgetBackground={C.sfondo} widgetURL={APRI_PANNELLO} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'top' }}>
      <VStack padding={14} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'top' }}>
        {corpo}
      </VStack>
    </VStack>,
    { policy: 'after', date: new Date(Date.now() + 30 * 60 * 1000) } as any
  )
}

// se qualcosa va storto, l'errore si vede sul widget invece di un riquadro vuoto
async function main() {
  try { await disegna() } catch (e) {
    Widget.present(
      <VStack widgetBackground={C.sfondo} padding={14} spacing={4} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
        <Text font={12} fontWeight="bold" foregroundStyle={C.rosso}>Acquisti: errore</Text>
        <Text font={10} foregroundStyle={C.tenue}>{String(e)}</Text>
      </VStack>,
      { policy: 'after', date: new Date(Date.now() + 5 * 60 * 1000) } as any
    )
  }
}

main()
