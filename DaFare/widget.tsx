// Widget "Da fare" 2.1 – lista aggiornata dai riepiloghi del mattino e della sera
// Una lista sola, come i Promemoria: cerchio e titolo, più voci possibile insieme, le urgenti in cima col cerchio rosso.
// Se le voci sono poche c'è posto anche per il dettaglio sotto al titolo.
// Tocca una voce per aprire il dettaglio dentro il widget, ritoccala per chiuderlo. Il cerchio la segna come fatta.
// I riquadri in alto sono filtri: ritoccali per tornare a tutte. Colori sempre chiari, anche con l'iPhone in modalità scura.
import { VStack, HStack, Text, Image, Spacer, Button, Widget, RoundedRectangle, gradient, modifiers } from 'scripting'
import { SegnaFatto, CambiaVista, CambiaPagina, ApriVoce } from './app_intents'
import { carica, fatti, pulisci, daInviare, inviaFatti, ordina, tipo, gruppoDi, GRUPPI, urlDati, vista, pagina, aperta, aperto, APRI_LISTA, Dati, Voce } from './comune'

const sfuma = (colors: string[], startPoint: string, endPoint: string) => gradient('linear', { colors, startPoint, endPoint } as any)
const C: any = {
  sfondo: sfuma(['#BBD7F8', '#F0F6FF', '#DCE7FC'], 'topTrailing', 'bottomLeading'),
  riquadro: '#FFFFFF', blu: '#26358C', bianco: '#FFFFFF',
  testo: '#141C49', secondario: '#4F5D86', terziario: '#4F5D86', spento: '#9FB0D0',
  vuota: '#C9D9F4', rosso: '#B3281F', verde: '#086A4A', spunta: '#1F9E70', linea: '#E3EAF7',
}
// colore del cerchio, per gruppo
const CERCHIO: any = { urgenti: '#D8382E', ordinare: '#F0A51F', fare: '#4B86EA', seguire: '#8A99BC' }

// Fondo arrotondato: con modifiers() l'ordine è sicuro (prima il margine, poi la misura, poi il fondo)
function fondo(colore: any, raggio: number, margine: any, misura?: any) {
  const m = modifiers().padding(margine)
  if (misura) m.frame(misura)
  return m.background(<RoundedRectangle cornerRadius={raggio} fill={colore} />)
}

type Riga = { v: Voce, fatta: boolean }

// prepara tutto: conti, gruppi, elenco filtrato e pagina.
// strette = voci che ci stanno col solo titolo; larghe = voci che ci stanno anche col dettaglio; vicine = voci accanto a quella aperta
function prepara(d: Dati, filtro: string, strette: number, larghe: number, vicine: number) {
  pulisci(d)
  const f = fatti()
  const tutte = ordina(d.voci || [])
  const aperte = tutte.filter(v => !f[v.id]), chiuse = tutte.filter(v => f[v.id])
  const dentro = (v: Voce) => filtro === 'tutte' || gruppoDi(v) === filtro
  const elenco: Riga[] = filtro === 'fatte'
    ? chiuse.map(v => ({ v, fatta: true }))
    : [...aperte.filter(dentro).map(v => ({ v, fatta: false })), ...chiuse.filter(dentro).map(v => ({ v, fatta: true }))]
  const pagine = Math.max(1, Math.ceil(elenco.length / strette))
  const p = Math.min(pagina(), pagine - 1)
  let vis = elenco.slice(p * strette, (p + 1) * strette)
  const id = aperta(), i = vis.findIndex(r => r.v.id === id)   // voce aperta, solo se è in questa pagina
  if (i >= 0) { const n = vicine + 1, da = Math.max(0, Math.min(i - Math.floor(vicine / 2), vis.length - n)); vis = vis.slice(da, da + n) }
  return { tutte, aperte, chiuse, filtro, pagine, p, vis, ap: i >= 0 ? id : '', larga: i < 0 && elenco.length <= larghe }
}
type S = ReturnType<typeof prepara>

// ---------- pezzi ----------
// barra a tacche: una tacca per voce, verde quando è fatta
function Barra({ fatte, totale }: { fatte: number, totale: number }) {
  const n = Math.max(1, totale)
  return <HStack spacing={n > 20 ? 1.5 : 2.5}>
    {Array.from({ length: n }, (_, i) =>
      <RoundedRectangle cornerRadius={2} fill={i < fatte ? C.spunta : C.vuota} frame={{ maxWidth: 'infinity', height: 6 }} />)}
  </HStack>
}

function Freccia({ verso, s }: { verso: number, s: S }) {
  const attiva = verso < 0 ? s.p > 0 : s.p < s.pagine - 1
  const icona = <Image systemName={verso < 0 ? 'chevron.left' : 'chevron.right'} font={12} fontWeight="bold"
    foregroundStyle={attiva ? C.blu : C.spento} modifiers={fondo(C.riquadro, 13, 0, { width: 34, height: 24 })} />
  return attiva ? <Button buttonStyle="plain" intent={CambiaPagina({ pagina: s.p + verso })}>{icona}</Button> : icona
}

function Testa({ s, d }: { s: S, d: Dati }) {
  return <HStack spacing={8} frame={{ height: 24 }}>
    <Text font={18} fontWeight="bold" foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.8}>{d.fonte === 'sera' ? 'Da fare domani' : 'Da fare oggi'}</Text>
    <Spacer minLength={0} />
    <Text font={12} foregroundStyle={C.secondario} lineLimit={1}>{`${s.chiuse.length} di ${s.tutte.length} fatte`}</Text>
    {s.pagine > 1 ? <HStack spacing={5}>
      <Freccia verso={-1} s={s} />
      <Text font={12} fontWeight="bold" foregroundStyle={C.blu} monospacedDigit lineLimit={1}>{`${s.p + 1}/${s.pagine}`}</Text>
      <Freccia verso={1} s={s} />
    </HStack> : null}
  </HStack>
}

// filtri: numero grande e nome sotto
function Filtro({ k, nome, n, colore, scelto }: { k: string, nome: string, n: number, colore: any, scelto: boolean }) {
  return <Button buttonStyle="plain" intent={CambiaVista({ vista: k })}>
    <VStack spacing={0} modifiers={fondo(scelto ? C.blu : C.riquadro, 13, { horizontal: 2 }, { maxWidth: 'infinity', minHeight: 41, maxHeight: 41 })}>
      <Text font={16} fontWeight="bold" foregroundStyle={scelto ? C.bianco : colore} monospacedDigit lineLimit={1}>{String(n)}</Text>
      <Text font={10.5} fontWeight="semibold" foregroundStyle={scelto ? C.bianco : C.secondario} lineLimit={1} minScaleFactor={0.7}>{nome}</Text>
    </VStack>
  </Button>
}
function Filtri({ s }: { s: S }) {
  return <HStack spacing={5}>
    {GRUPPI.map(g => {
      const n = s.aperte.filter(v => gruppoDi(v) === g.k).length
      return <Filtro k={g.k} nome={g.nome} n={n} colore={g.k === 'urgenti' && n ? C.rosso : C.testo} scelto={s.filtro === g.k} />
    })}
    <Filtro k="fatte" nome="Fatte" n={s.chiuse.length} colore={C.verde} scelto={s.filtro === 'fatte'} />
  </HStack>
}

// dati della voce aperta, ognuno con la sua etichetta
function Campi({ v }: { v: Voce }) {
  const da = aperto(v.da)
  const campi = [['Tipo', tipo(v).nome], ['In lista', da === 'nuovo' ? 'da oggi' : da]].filter(c => c[1])
  return <HStack spacing={12} padding={{ top: 3 }}>
    {campi.map(([e, t]) => <HStack spacing={4}>
      <Text font={11} foregroundStyle={C.secondario} lineLimit={1} minScaleFactor={0.8}>{e}</Text>
      <Text font={11} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.8}>{t}</Text>
    </HStack>)}
    <Spacer minLength={0} />
  </HStack>
}

// una voce: il cerchio la segna come fatta, il titolo apre il dettaglio.
// righe = quante righe di titolo e di dettaglio mostrare quando è aperta
type Misure = { alta: number, larga: number, righe: [number, number], campi: boolean }
function RigaVoce({ r, apri, larga, m }: { r: Riga, apri: boolean, larga: boolean, m: Misure }) {
  const { v, fatta } = r
  const h = larga ? m.larga : m.alta
  return <HStack spacing={2} alignment={apri ? 'top' : 'center'} padding={{ trailing: 12, vertical: apri ? 4 : 0 }}
    frame={apri ? { maxWidth: 'infinity', alignment: 'leading' } : { maxWidth: 'infinity', minHeight: h, maxHeight: h, alignment: 'leading' }}>
    <Button buttonStyle="plain" intent={SegnaFatto({ id: v.id })}>
      <Image systemName={fatta ? 'checkmark.circle.fill' : 'circle'} font={larga ? 21 : 18} contentShape="rect"
        foregroundStyle={fatta ? C.spunta : CERCHIO[gruppoDi(v)]} frame={{ width: 40, height: apri ? 24 : h }} />
    </Button>
    <Button buttonStyle="plain" intent={ApriVoce({ id: v.id })}>
      <VStack alignment="leading" spacing={apri ? 3 : 1} contentShape="rect" padding={{ top: apri ? 3 : 0 }}
        frame={apri ? { maxWidth: 'infinity', alignment: 'leading' } : { maxWidth: 'infinity', minHeight: h, maxHeight: h, alignment: 'leading' }}>
        {fatta
          ? <Text font={13.5} foregroundStyle={C.secondario} strikethrough="systemGray" lineLimit={apri ? m.righe[0] : 1}>{v.testo}</Text>
          : <Text font={13.5} fontWeight={apri ? 'bold' : 'medium'} foregroundStyle={C.testo} lineLimit={apri ? m.righe[0] : 1}>{v.testo}</Text>}
        {apri || larga ? <Text font={apri ? 12.5 : 11.5} foregroundStyle={C.secondario} lineLimit={apri ? m.righe[1] : 1}>{v.dettaglio || (apri ? 'Nessun altro dettaglio' : tipo(v).nome)}</Text> : null}
        {apri && m.campi ? <Campi v={v} /> : null}
      </VStack>
    </Button>
  </HStack>
}

// la lista: un foglio bianco unico, con una linea sottile fra una voce e l'altra
function Foglio({ s, m }: { s: S, m: Misure }) {
  if (!s.vis.length) return <Vuoto s={s} />
  return <VStack spacing={0} modifiers={fondo(C.riquadro, 15, { vertical: 3 }, { maxWidth: 'infinity' })}>
    {s.vis.map((r, i) => <VStack spacing={0}>
      {i ? <HStack spacing={0} padding={{ leading: 42 }}><RoundedRectangle cornerRadius={0} fill={C.linea} frame={{ maxWidth: 'infinity', height: 1 }} /></HStack> : null}
      <RigaVoce r={r} apri={r.v.id === s.ap} larga={s.larga} m={m} />
    </VStack>)}
  </VStack>
}

function Vuoto({ s }: { s: S }) {
  const testo = s.filtro === 'fatte' ? 'Nessuna voce spuntata' : s.tutte.length ? 'Tutto fatto qui' : 'Niente da fare'
  return <HStack spacing={8} modifiers={fondo(C.riquadro, 15, { horizontal: 14 }, { maxWidth: 'infinity', minHeight: 46, maxHeight: 46, alignment: 'leading' })}>
    <Image systemName={s.filtro === 'fatte' ? 'circle.dashed' : 'checkmark.circle.fill'} font={18} foregroundStyle={s.filtro === 'fatte' ? C.spento : C.spunta} />
    <Text font={13.5} fontWeight="semibold" foregroundStyle={C.testo}>{testo}</Text>
    <Spacer minLength={0} />
  </HStack>
}

// ---------- misure ----------
const PIENO: any = { maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }

function Piccolo({ d }: { d: Dati }) {
  const s = prepara(d, 'tutte', 1, 0, 0)
  const prima = s.aperte[0]
  return <VStack alignment="leading" spacing={6} frame={PIENO}>
    <HStack alignment="lastTextBaseline" spacing={4}>
      <Text font={28} fontWeight="bold" foregroundStyle={C.testo} monospacedDigit>{String(s.aperte.length)}</Text>
      <Text font={13} fontWeight="semibold" foregroundStyle={C.secondario} lineLimit={1}>da fare</Text>
    </HStack>
    <Barra fatte={s.chiuse.length} totale={s.tutte.length} />
    <Spacer minLength={0} />
    {prima
      ? <Text font={13} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={3}>{prima.testo}</Text>
      : <Text font={13} fontWeight="semibold" foregroundStyle={C.verde}>{s.tutte.length ? 'Tutto fatto' : 'Niente da fare'}</Text>}
  </VStack>
}

// medio: quattro voci, senza filtri; la voce aperta prende tutto lo spazio
function Medio({ d }: { d: Dati }) {
  const s = prepara(d, 'tutte', 4, 2, 0)
  return <VStack alignment="leading" spacing={5} frame={PIENO}>
    <Testa s={s} d={d} />
    <Foglio s={s} m={{ alta: 23, larga: 45, righe: [2, 3], campi: false }} />
    <Spacer minLength={0} />
  </VStack>
}

// grande (9 voci) e pagina intera (15 voci)
function Lista({ d, intera }: { d: Dati, intera: boolean }) {
  const s = intera ? prepara(d, vista(), 15, 9, 8) : prepara(d, vista(), 9, 5, 4)
  return <VStack alignment="leading" spacing={7} frame={PIENO}>
    <Testa s={s} d={d} />
    {intera ? <Barra fatte={s.chiuse.length} totale={s.tutte.length} /> : null}
    <Filtri s={s} />
    <Foglio s={s} m={intera ? { alta: 27, larga: 44, righe: [3, 6], campi: true } : { alta: 26, larga: 46, righe: [2, 4], campi: true }} />
    <Spacer minLength={0} />
  </VStack>
}

function Messaggio({ titolo, testo }: { titolo: string, testo: string }) {
  return <VStack alignment="leading" spacing={4} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <HStack spacing={5}>
      <Image systemName="checklist" font={13} foregroundStyle={C.blu} />
      <Text font={13} fontWeight="semibold" foregroundStyle={C.blu}>Da fare</Text>
    </HStack>
    <Spacer />
    <Text font={15} fontWeight="semibold" foregroundStyle={C.testo}>{titolo}</Text>
    <Text font={12} foregroundStyle={C.terziario}>{testo}</Text>
  </VStack>
}

async function disegna() {
  const d = await carica()
  if (daInviare()) await inviaFatti()   // riprova l'invio delle fatte rimasto indietro
  let corpo
  if (!d) corpo = urlDati()
    ? <Messaggio titolo="Dati non disponibili" testo="Controlla la connessione" />
    : <Messaggio titolo="Manca l'indirizzo" testo="Tocca il widget e salva l'indirizzo dei dati" />
  else {
    const fam = Widget.family
    corpo = fam === 'systemSmall' ? <Piccolo d={d} />
      : fam === 'systemMedium' ? <Medio d={d} />
      : <Lista d={d} intera={/ExtraLarge/i.test(String(fam || ''))} />
  }
  Widget.present(
    <VStack widgetBackground={C.sfondo} widgetURL={APRI_LISTA} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}>
      <VStack padding={14} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}>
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
      <VStack widgetBackground={C.sfondo} padding={12} spacing={4} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
        <Text font={12} fontWeight="bold" foregroundStyle={C.rosso}>Da fare: errore</Text>
        <Text font={10} foregroundStyle={C.secondario}>{String(e)}</Text>
      </VStack>,
      { policy: 'after', date: new Date(Date.now() + 5 * 60 * 1000) } as any
    )
  }
}

main()
