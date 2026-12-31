// widget.tsx – Calendario: ora, data, meteo, impegni e pulsanti
// Senza parametro (medio, grande, pagina intera): grafica 3.0, chiara: ora molto grande, un colore per ogni giorno, icona e colore secondo il tipo di impegno.
//   Riquadro pieno (pagina intera) = prossimo impegno; tocca un giorno per i suoi impegni, un impegno per il dettaglio, il meteo per le previsioni.
// Grande e pagina intera con parametro: 7 Foglio di calendario (chiaro), 10 Anello della giornata (scuro)
// Parametro, vecchi disegni: medio 1 Ora gigante, 3 Striscia; grande 4 Cruscotto, 5 Settimana, 6 il grande fino alla 1.5.1
import {
  VStack, HStack, ZStack, Text, Image, Spacer, DateLabel, Button, Link, Gauge,
  RoundedRectangle, Rectangle, Circle, Widget, gradient, modifiers,
} from 'scripting'
import {
  GIORNI, GG, G1, MESI, MM, NOME_SCRIPT, inizioGiorno, hhmm, leggiStato,
  eventiTra, prossimi, promemoria, meteo, salvaQuanti, precipitazione, chiave, type Ev, type Meteo, type Prom,
} from './comune'
import { CambiaGiorno, CambiaEvento, ScegliGiorno, Completa, CambiaSettimana, CambiaVista, ScegliGiornoMeteo, ApriRiquadro, PaginaImpegni } from './app_intents'

// Colori di sistema: si leggono bene sia sullo sfondo sfocato sia in chiaro/scuro
const C = {
  testo: 'label', tenue: 'secondaryLabel', debole: 'tertiaryLabel',
  riquadro: 'tertiarySystemFill', pista: 'quaternarySystemFill', rosso: 'systemRed', linea: 'separator',
} as const

const ora = new Date()
const mezzanotte = inizioGiorno(ora)

// ---------- misure ----------
function misure() {
  const fam = Widget.family
  const base: any = { systemSmall: [170, 170], systemMedium: [364, 170], systemLarge: [364, 382] }
  const [maxW, maxH] = base[fam] || [364, 382]
  const sz: any = Widget.displaySize || {}
  let w = sz.width || maxW, h = sz.height || maxH
  if (w > maxW * 1.5) { const k = w / maxW > 2.5 ? 3 : 2; w = w / k; h = h / k }
  return { w: Math.min(w, maxW), h: Math.min(h, maxH) }
}

// ---------- pezzi ----------
// Ora viva: un timer che parte da mezzanotte mostra l'ora esatta e va avanti da solo
// Tra le 00:00 e le 00:59 l'iPhone scrive il timer senza l'ora ("18:41" = 18 min e 41 s):
// in quella fascia scriviamo noi "0:" davanti, così si legge 0:18:41.
const notte = ora.getHours() === 0
// Tra 00:00 e 00:09 il timer è "M:SS" (una sola cifra per i minuti): davanti scriviamo "0:0"
const notte1 = notte && ora.getMinutes() < 10
const PREFISSO = notte1 ? '0:0' : '0:'
function Ora({ size }: { size: number }) {
  const t = <DateLabel date={mezzanotte} style="timer" font={size} fontWeight="bold" monospacedDigit
    foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.5} />
  if (!notte) return t
  return <HStack spacing={0}>
    <Text font={size} fontWeight="bold" monospacedDigit foregroundStyle={C.testo} lineLimit={1} minScaleFactor={0.5}>{PREFISSO}</Text>
    {t}
  </HStack>
}


// Ore e minuti grandi, secondi sotto. L'ora che va avanti da sola è un unico testo "12:09:41":
// lo mostro due volte e lo "ritaglio", una volta tenendo solo ore e minuti, una volta solo i secondi.
// Mostra solo un pezzo del timer che parte da mezzanotte: l'inizio (HH:MM) o la fine (SS).
// Larghezze in proporzione alla dimensione del carattere: "HH:MM" misura circa 2,74 volte, una cifra circa 0,62.
// Si lascia un piccolo margine dopo l'ultima cifra: lì i ":" dei secondi sono ancora vuoti.
const ORAMIN = 2.85, CIFRA = 0.62 // misurate sull'iPhone
function Ritaglio({ size, inizio, colore, peso, alto = 1.2 }: { size: number, inizio: boolean, colore: string, peso: string, alto?: number }) {
  // Tra le 00:00 e le 00:59 il timer è "MM:SS": all'inizio ci sono solo i minuti (2 cifre), l'ora "0:" la scrive OraESecondi
  const larghezza = !inizio ? size * 2 * CIFRA + 1 : notte ? size * (notte1 ? 1 : 2) * CIFRA + 1 : size * (ORAMIN - (ora.getHours() < 10 ? CIFRA : 0))
  // Sulla Home il timer occupa uno spazio molto più largo delle cifre e si mette al centro:
  // gli diamo noi una larghezza fissa e lo allineamo a sinistra (ore) o a destra (secondi), poi ritagliamo.
  const al = inizio ? 'leading' : 'trailing'
  return <HStack frame={{ width: larghezza, height: size * alto, alignment: al }} clipped>
    <DateLabel date={mezzanotte} style="timer" font={size} fontWeight={peso as any} monospacedDigit
      foregroundStyle={colore} lineLimit={1} multilineTextAlignment={al}
      frame={{ width: size * 5, alignment: al }} />
  </HStack>
}
function OraESecondi({ size, sec }: { size: number, sec: number }) {
  return <VStack alignment="leading" spacing={0}>
    {notte
      ? <HStack spacing={0}>
          <Text font={size} fontWeight="bold" monospacedDigit foregroundStyle={C.testo} lineLimit={1}>{PREFISSO}</Text>
          <Ritaglio size={size} inizio colore={C.testo} peso="bold" />
        </HStack>
      : <Ritaglio size={size} inizio colore={C.testo} peso="bold" />}
    <HStack spacing={4} alignment="lastTextBaseline">
      <Ritaglio size={sec} inizio={false} colore={C.rosso} peso="semibold" />
      <Text font={sec * 0.6} fontWeight="semibold" foregroundStyle={C.tenue}>sec</Text>
    </HStack>
  </VStack>
}

function DataPiccola({ giorno = 0, lunga = true }: { giorno?: number, lunga?: boolean }) {
  const d = inizioGiorno(ora, giorno)
  const nome = giorno === 0 ? (lunga ? GIORNI[d.getDay()] : GG[d.getDay()]) : giorno === 1 ? 'Domani' : giorno === -1 ? 'Ieri' : (lunga ? GIORNI[d.getDay()] : GG[d.getDay()])
  return <HStack spacing={4}>
    <Text font={12} fontWeight="bold" foregroundStyle={C.rosso}>{nome.toUpperCase()}</Text>
    <Text font={12} fontWeight="semibold" foregroundStyle={C.tenue}>{`${d.getDate()} ${lunga ? MESI[d.getMonth()] : MM[d.getMonth()]}`}</Text>
  </HStack>
}
// L'app Orologio non si può aprire direttamente da un widget: passa da un Comando Rapido "Apri Orologio" (azione "Apri app" → Orologio)
const APRI_OROLOGIO = 'shortcuts://run-shortcut?name=' + encodeURIComponent('Apri Orologio')

function Tondo({ icona, rosso = false, size = 26, chiaro = false }: { icona: string, rosso?: boolean, size?: number, chiaro?: boolean }) {
  return <ZStack frame={{ width: size, height: size }}>
    <Circle fill={rosso ? C.rosso : chiaro ? 'systemBackground' : C.riquadro} frame={{ width: size, height: size }} />
    <Image systemName={icona} font={size * 0.46} fontWeight="bold" foregroundStyle={rosso ? 'white' : C.testo} />
  </ZStack>
}
function Pulsante({ icona, intent, rosso = false, size = 26, chiaro = false }: any) {
  return <Button buttonStyle="plain" intent={intent}><Tondo icona={icona} rosso={rosso} size={size} chiaro={chiaro} /></Button>
}
// "+" apre l'app con la scheda nuovo evento già sul giorno scelto
// 🔔 avvia il conto alla rovescia dell'impegno scelto (se non c'è, del prossimo)
function Segui({ size = 22, e = null }: { size?: number, e?: Ev | null }) {
  const extra = e && e.id ? `&id=${encodeURIComponent(e.id)}&inizio=${e.inizio}` : ''
  return <Link url={`scripting://run_single/${encodeURIComponent(NOME_SCRIPT)}?azione=segui${extra}`}>
    <Tondo icona="bell.badge" size={size} />
  </Link>
}
function Nuovo({ giorno = 0, size = 26 }: { giorno?: number, size?: number }) {
  return <Link url={`scripting://run/${encodeURIComponent(NOME_SCRIPT)}?azione=nuovo&giorno=${giorno}`}>
    <Tondo icona="plus" rosso size={size} />
  </Link>
}

function Barretta({ colore, alta = 26 }: { colore: string, alta?: number }) {
  return <RoundedRectangle fill={colore} cornerRadius={1.5} frame={{ width: 3, height: alta }} />
}

function quando(e: Ev) {
  const d = new Date(e.inizio)
  const diff = Math.round((inizioGiorno(d).getTime() - mezzanotte.getTime()) / 86400000)
  const g = diff === 0 ? '' : diff === 1 ? 'Domani ' : diff < 7 ? `${GG[d.getDay()]} ` : `${GG[d.getDay()]} ${d.getDate()} ` // oltre una settimana anche il giorno del mese
  if (e.tuttoIlGiorno) return g ? g + 'tutto il giorno' : 'Tutto il giorno'
  return g + hhmm(d)
}
// Apre il Calendario dell'iPhone sul giorno e sull'ora dell'impegno
// Apre proprio quell'impegno: Scripting lo cerca e mostra la sua scheda (se manca l'id, apre il Calendario su quel giorno)
function apriImpegno(e: Ev) {
  if (e.id) return `scripting://run_single/${encodeURIComponent(NOME_SCRIPT)}?azione=apri&id=${encodeURIComponent(e.id)}`
  return `calshow:${Math.floor(e.inizio / 1000 - 978307200)}`
}
function mancano(e: Ev) {
  const min = Math.max(0, Math.round((e.inizio - Date.now()) / 60000))
  if (e.inizio <= Date.now()) return 'In corso'
  const h = Math.floor(min / 60), m = min % 60
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m} min`
}

function RigaEvento({ e, larghezza, grande = false }: { e: Ev, larghezza: number, grande?: boolean }) {
  return <HStack spacing={8} frame={{ width: larghezza, alignment: 'leading' }}>
    <Barretta colore={e.colore} alta={grande ? 30 : 26} />
    <VStack alignment="leading" spacing={1}>
      <Text font={grande ? 14 : 13} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{e.titolo}</Text>
      <Text font={11} foregroundStyle={C.tenue} lineLimit={1}>{e.luogo ? `${quando(e)} · ${e.luogo}` : quando(e)}</Text>
    </VStack>
    <Spacer />
  </HStack>
}

function Nessuno({ testo = 'Nessun impegno' }) {
  return <Text font={12} foregroundStyle={C.tenue}>{testo}</Text>
}

function MeteoBreve({ m, size = 14 }: { m: Meteo | null, size?: number }) {
  if (!m) return <Spacer frame={{ width: 0 }} />
  return <HStack spacing={4}>
    <Image systemName={m.icona} font={size} foregroundStyle={C.testo} />
    <Text font={size} fontWeight="semibold" foregroundStyle={C.testo}>{`${m.temp}°`}</Text>
  </HStack>
}

// ---------- 1. Ora gigante (media) ----------
function OraGigante({ m, prossimo }: { m: Meteo | null, prossimo: Ev | null }) {
  return <VStack alignment="leading" spacing={2} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'leading' }}>
    <Spacer />
    <DataPiccola />
    <Ora size={66} />
    <HStack spacing={6} padding={{ top: 6 }}>
      <MeteoBreve m={m} size={13} />
      {m ? <Text font={13} foregroundStyle={C.debole}>·</Text> : null}
      {prossimo ? <HStack spacing={5}>
        <Circle fill={prossimo.colore} frame={{ width: 7, height: 7 }} />
        <Text font={13} fontWeight="semibold" foregroundStyle={C.testo}>{quando(prossimo)}</Text>
        <Text font={13} foregroundStyle={C.tenue} lineLimit={1}>{prossimo.titolo}</Text>
      </HStack> : <Text font={13} foregroundStyle={C.tenue}>Nessun impegno in vista</Text>}
    </HStack>
    <Spacer />
  </VStack>
}

const maiuscola = (t: string) => t ? t.charAt(0).toUpperCase() + t.slice(1) : t

// Emoji di Apple per il meteo (vista meteo): si capisce subito se piove, c'è sole, nuvole, neve o temporale
function emojiMeteo(nome: string): string {
  const n = nome || 'cloud'
  if (/bolt/.test(n)) return '⛈️'
  if (/snow|sleet|hail|flurr/.test(n)) return '🌨️'
  if (/sun\.rain|drizzle/.test(n)) return '🌦️'
  if (/rain/.test(n)) return '🌧️'
  if (/fog|haze|smoke|dust/.test(n)) return '🌫️'
  if (/tornado|hurricane/.test(n)) return '🌪️'
  if (/wind/.test(n)) return '💨'
  if (/cloud\.sun/.test(n)) return '⛅'
  if (/cloud\.moon/.test(n)) return '☁️'
  if (/moon/.test(n)) return '🌙'
  if (/sun/.test(n)) return '☀️'
  return '☁️'
}
// ---------- grafica 3.0 (medio, grande, pagina intera) ----------
const sfuma = (colors: string[], startPoint: string, endPoint: string) => gradient('linear', { colors, startPoint, endPoint } as any)
// Sempre chiari anche con l'iPhone in modalità scura (scelta di Filippo)
const N: any = {
  sfondo: sfuma(['#FFFFFF', '#FFFFFF', '#F6F7FB'], 'topTrailing', 'bottomLeading'),
  riquadro: '#F0F2F8', bianco: '#FFFFFF', testo: '#141C49', tenue: '#4F5D86', rosso: '#C9302C', scelto: '#6D3FD0',
}
// Fondo arrotondato: con modifiers() l'ordine è sicuro (prima il margine, poi la misura, poi il fondo)
function fondo(colore: any, raggio: number, margine: any, misura?: any) {
  const m = modifiers().padding(margine)
  if (misura) m.frame(misura)
  return m.background(<RoundedRectangle cornerRadius={raggio} fill={colore} />)
}
// f = forte (fondo pieno o testo), c = chiaro (fondo)
type Tinta = { f: string, c: string }
const T: Record<string, Tinta> = {
  arancio: { f: '#B4490A', c: '#FFE4CF' }, turchese: { f: '#0B7285', c: '#CFF0F3' }, viola: { f: '#6D3FD0', c: '#E9E0FF' }, verde: { f: '#1E7B45', c: '#D8F2DF' },
  rosso: { f: '#C9302C', c: '#FFDEDA' }, blu: { f: '#1F66CC', c: '#DBE8FF' }, rosa: { f: '#B8246A', c: '#FFDCEB' }, giallo: { f: '#8A5A00', c: '#FFEDB8' },
}
const COLORE_GIORNO = [T.viola, T.blu, T.turchese, T.verde, T.giallo, T.arancio, T.rosa] // da domenica a sabato
// Icona e colore si ricavano dalle parole del titolo: vale la prima riga che corrisponde
const TIPI: [RegExp, string, Tinta][] = [
  [/\b(chiamat|telefon|call\b|teams|video)/i, '📞', T.blu],
  [/\b(riunion|incontro|meeting)/i, '👥', T.viola],
  [/\b(scaric|container|consegn|arriv|ritir)/i, '🚚', T.arancio],
  [/\b(dentist|medic|visita med|ospedal|dottor|analisi)/i, '🩺', T.rosa],
  [/\b(capodann|san silvestro|natale|santo stefano|epifania|pasqu|ferragosto)/i, '🎉', T.rosso],
  [/\b(pesca|alici|pesce|polpo|surimi|cozze|gamber)/i, '🐟', T.turchese],
  [/\b(luce|gas|energia|sorgenia|bollett)/i, '💡', T.giallo],
  [/\b(contratt|disdett|listin|offert)/i, '📄', T.arancio],
  [/\b(ferie|vacanz|viaggio|volo)/i, '🌴', T.verde],
  [/\b(complean|festa|cena|pranzo)/i, '🎂', T.rosso],
  [/\b(visita|sopralluog|fiera)/i, '🤝', T.turchese],
  [/\b(scad|chiusur|pagament|inventari)/i, '📋', T.giallo],
]
// nessuna parola conosciuta: puntina, con un colore che dipende dal titolo (resta sempre lo stesso)
function tipo(e: Ev): { icona: string, t: Tinta } {
  const x = TIPI.find(([r]) => r.test(e.titolo))
  if (x) return { icona: x[1], t: x[2] }
  let n = 0
  for (const c of e.titolo) n = (n * 31 + c.charCodeAt(0)) % 997
  return { icona: '📌', t: [T.viola, T.blu, T.verde, T.rosa][n % 4] }
}
const GRANDE = Widget.family === 'systemLarge' // nel grande lo spazio è poco: righe e tasti un po' più bassi
const LARGO: any = { maxWidth: 'infinity', alignment: 'leading' }
const PIENO: any = { maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }

const scarto = (t: number) => Math.round((inizioGiorno(new Date(t)).getTime() - mezzanotte.getTime()) / 86400000) // giorni da oggi
const chi = (e: Ev) => `${e.id}|${e.inizio}` // un impegno che si ripete ha lo stesso id: serve anche l'inizio
const nelGiorno = (e: Ev, o: number) => e.inizio < inizioGiorno(ora, o + 1).getTime() && (e.fine > inizioGiorno(ora, o).getTime() || e.inizio >= inizioGiorno(ora, o).getTime())
function nomeGiorno(o: number) {
  const d = inizioGiorno(ora, o)
  return o === 0 ? 'Oggi' : o === 1 ? 'Domani' : o === -1 ? 'Ieri' : `${GIORNI[d.getDay()]} ${d.getDate()}`
}
const giornoMese = (d: Date) => `${d.getDate()} ${MM[d.getMonth()].toLowerCase()}`
const orario = (e: Ev) => e.tuttoIlGiorno ? 'tutto il giorno' : `${hhmm(new Date(e.inizio))}–${hhmm(new Date(e.fine))}`

function OraNuova({ size, sec }: { size: number, sec: number }) {
  return <Link url={APRI_OROLOGIO}>
    <HStack spacing={3} alignment="lastTextBaseline">
      {notte ? <Text font={size} fontWeight="bold" monospacedDigit foregroundStyle={N.testo} lineLimit={1} frame={{ height: size * 0.94 }}>{PREFISSO}</Text> : null}
      <Ritaglio size={size} inizio colore={N.testo} peso="bold" alto={0.94} />
      <Ritaglio size={sec} inizio={false} colore={N.rosso} peso="bold" />
    </HStack>
  </Link>
}
function Cima({ m, vista, forma }: { m: Meteo | null, vista: string, forma: string }) {
  const su = vista === 'meteo', colore = su ? N.testo : T.blu.f // premuto = scuro
  const conTocco = (x: any) => m ? <Button buttonStyle="plain" intent={CambiaVista({ vista: su ? 'cal' : 'meteo' })}>{x}</Button>
    : <Link url={`scripting://run_single/${encodeURIComponent(NOME_SCRIPT)}?azione=meteo`}>{x}</Link>
  if (forma === 'medio') return <HStack spacing={8}>
    <OraNuova size={40} sec={15} />
    <Spacer minLength={0} />
    <Text font={12.5} fontWeight="bold" foregroundStyle={N.rosso} lineLimit={1}>{`${GG[ora.getDay()]} ${giornoMese(ora)}`}</Text>
    {conTocco(<HStack spacing={5} modifiers={fondo(colore, 13, { horizontal: 11, vertical: 4 })}>
      <Text font={16}>{emojiMeteo(m ? m.icona : 'cloud.sun')}</Text>
      <Text font={m ? 16 : 12.5} fontWeight="bold" foregroundStyle={N.bianco} lineLimit={1}>{m ? `${m.temp}°` : 'Attiva'}</Text>
    </HStack>)}
  </HStack>
  // riquadro del meteo alto come data e ora insieme
  return <HStack spacing={7} frame={{ maxWidth: 'infinity', minHeight: 90, maxHeight: 90 }}>
    <VStack alignment="leading" spacing={3} frame={LARGO}>
      <Text font={15} fontWeight="bold" foregroundStyle={N.rosso} lineLimit={1} minScaleFactor={0.8}>{`${GIORNI[ora.getDay()]} ${ora.getDate()} ${MESI[ora.getMonth()].toLowerCase()}`}</Text>
      <OraNuova size={70} sec={23} />
    </VStack>
    {conTocco(<VStack spacing={1} modifiers={fondo(colore, 20, 0, { width: 76, height: 90 })}>
      <Text font={27}>{emojiMeteo(m ? m.icona : 'cloud.sun')}</Text>
      <Text font={m ? 23 : 14} fontWeight="bold" foregroundStyle={N.bianco} lineLimit={1}>{m ? `${m.temp}°` : 'Attiva'}</Text>
      <Text font={m ? 11.5 : 14} fontWeight={m ? 'medium' : 'bold'} foregroundStyle={N.bianco} lineLimit={1}>{m ? `${m.max}° / ${m.min}°` : 'meteo'}</Text>
    </VStack>)}
  </HStack>
}
// i sette giorni, con un puntino per ogni impegno (al massimo quattro)
function Giorni({ da0, sel, conta }: { da0: number, sel: number, conta: Record<number, number> }) {
  return <HStack spacing={5}>
    {[0, 1, 2, 3, 4, 5, 6].map(k => {
      const o = da0 + k, d = inizioGiorno(ora, o), su = o === sel, t = COLORE_GIORNO[d.getDay()]
      return <Button buttonStyle="plain" intent={ScegliGiorno({ offset: o })}>
        <VStack spacing={1} modifiers={fondo(su ? t.f : t.c, 12, 0, { maxWidth: 'infinity', minHeight: 44, maxHeight: 44 })}>
          <Text font={10.5} fontWeight="semibold" foregroundStyle={su ? N.bianco : t.f} lineLimit={1}>{GG[d.getDay()]}</Text>
          <Text font={16} fontWeight="bold" foregroundStyle={su ? N.bianco : t.f} lineLimit={1}>{String(d.getDate())}</Text>
          <HStack spacing={2.5} frame={{ height: 5 }}>
            {Array.from({ length: Math.min(4, conta[o] || 0) }, () => <Circle fill={su ? N.bianco : t.f} frame={{ width: 5, height: 5 }} />)}
          </HStack>
        </VStack>
      </Button>
    })}
  </HStack>
}
type Campo = [string, string]
function Campi({ campi, colore, tenue }: { campi: Campo[], colore: any, tenue: any }) {
  return <HStack spacing={16}>
    {campi.filter(c => c[1]).map(([e, v], i) => <VStack alignment="leading" spacing={0} layoutPriority={i === 0 ? 1 : 0}>
      <Text font={11} foregroundStyle={tenue} lineLimit={1}>{e}</Text>
      <Text font={13} fontWeight="bold" foregroundStyle={colore} lineLimit={1} minScaleFactor={0.75}>{v}</Text>
    </VStack>)}
    <Spacer minLength={0} />
  </HStack>
}
function linkSegui(e: Ev) {
  return `scripting://run_single/${encodeURIComponent(NOME_SCRIPT)}?azione=segui${e.id ? `&id=${encodeURIComponent(e.id)}&inizio=${e.inizio}` : ''}`
}
// riquadro pieno, nel colore dell'impegno: il prossimo impegno. Se è oggi il tempo che manca scorre da solo
function EroeImpegno({ e }: { e: Ev }) {
  const g = scarto(e.inizio), scorre = !e.tuttoIlGiorno && g === 0 && e.inizio > Date.now(), { icona, t } = tipo(e)
  const sopra = scorre ? 'Prossimo impegno, tra' : e.inizio <= Date.now() ? (e.tuttoIlGiorno ? 'Oggi' : 'In corso adesso') : `Prossimo impegno, ${g === 0 ? 'oggi' : g === 1 ? 'domani' : `tra ${g} giorni`}`
  return <VStack alignment="leading" spacing={2} modifiers={fondo(t.f, 18, { top: 9, bottom: 9, leading: 14, trailing: 14 }, LARGO)}>
    <HStack spacing={4}>
      <Text font={12.5} fontWeight="semibold" foregroundStyle={N.bianco} lineLimit={1}>{sopra}</Text>
      {scorre ? <DateLabel date={new Date(e.inizio)} style="relative" font={12.5} fontWeight="semibold" foregroundStyle={N.bianco} lineLimit={1} multilineTextAlignment="leading" /> : null}
      <Spacer minLength={0} />
    </HStack>
    <Text font={18} fontWeight="bold" foregroundStyle={N.bianco} lineLimit={1} minScaleFactor={0.75}>{`${icona} ${maiuscola(e.titolo)}`}</Text>
    <HStack spacing={12} alignment="bottom" padding={{ top: 1 }}>
      <Campi campi={[['Quando', `${g > 0 ? `${GG[new Date(e.inizio).getDay()]} ${new Date(e.inizio).getDate()}, ` : ''}${orario(e)}`], ['Dove', e.luogo]]} colore={N.bianco} tenue={N.bianco} />
      {e.inizio > Date.now() ? <Link url={linkSegui(e)}>
        <Text font={13} fontWeight="bold" foregroundStyle={t.f} lineLimit={1} modifiers={fondo(N.bianco, 16, { horizontal: 14 }, { height: 32 })}>Segui</Text>
      </Link> : null}
    </HStack>
  </VStack>
}
// casella con l'ora; se l'impegno è di un altro giorno sotto c'è la data
function Casella({ e, giorno, bassa }: { e: Ev, giorno: number, bassa: boolean }) {
  const d = new Date(e.inizio), tutto = e.tuttoIlGiorno || scarto(e.inizio) < giorno, altro = scarto(e.inizio) > giorno
  const sotto = bassa ? '' : tutto ? 'il giorno' : altro ? `${GG[d.getDay()].toLowerCase()} ${d.getDate()}` : ''
  return <VStack spacing={0} modifiers={fondo(N.bianco, bassa ? 7 : 10, 0, { width: 48, height: bassa ? (GRANDE ? 19 : 21) : 34 })}>
    <Text font={bassa ? 12 : 14} fontWeight="bold" foregroundStyle={tipo(e).t.f} monospacedDigit lineLimit={1}>{tutto ? 'Tutto' : hhmm(d)}</Text>
    {sotto ? <Text font={10} fontWeight="medium" foregroundStyle={tipo(e).t.f} lineLimit={1}>{sotto}</Text> : null}
  </VStack>
}
function Pillola({ testo, t }: { testo: string, t: Tinta }) {
  return <Text font={12.5} fontWeight="bold" foregroundStyle={N.bianco} lineLimit={1} modifiers={fondo(t.f, 15, { horizontal: 13 }, { height: GRANDE ? 25 : 29 })}>{testo}</Text>
}
// un impegno: tocco = si apre il dettaglio e gli altri si stringono al solo titolo
function CartaImpegno({ e, giorno, aperto, stretto }: { e: Ev, giorno: number, aperto: boolean, stretto: boolean }) {
  const g = scarto(e.inizio), { icona, t } = tipo(e)
  if (aperto) return <VStack alignment="leading" spacing={GRANDE ? 4 : 6} modifiers={fondo(t.c, 15, { top: GRANDE ? 5 : 7, bottom: GRANDE ? 6 : 9, leading: 6, trailing: 12 }, LARGO)}>
    <Button buttonStyle="plain" intent={ApriRiquadro({ quale: chi(e) })}>
      <HStack spacing={10} alignment="top" contentShape="rect" frame={LARGO}>
        <Casella e={e} giorno={giorno} bassa={false} />
        <VStack alignment="leading" spacing={3} frame={LARGO}>
          <Text font={13.5} fontWeight="semibold" foregroundStyle={N.testo} lineLimit={GRANDE ? 1 : 2} minScaleFactor={0.85}>{maiuscola(e.titolo)}</Text>
          <Campi campi={[['Quando', `${nomeGiorno(g)}, ${orario(e)}`], ['Dove', e.luogo]]} colore={N.testo} tenue={N.tenue} />
        </VStack>
      </HStack>
    </Button>
    <HStack spacing={7} padding={{ leading: 58 }}>
      {e.inizio > Date.now() ? <Link url={linkSegui(e)}><Pillola t={t} testo="Segui" /></Link> : null}
      <Link url={apriImpegno(e)}><Pillola t={t} testo="Apri scheda" /></Link>
      <Spacer minLength={0} />
    </HStack>
  </VStack>
  const h = stretto ? (GRANDE ? 23 : 27) : 41
  const ultimo = new Date(e.fine - 60000), piuGiorni = scarto(ultimo.getTime()) > g
  const sotto = [e.tuttoIlGiorno ? (piuGiorni ? `fino al ${giornoMese(ultimo)}` : g > giorno ? nomeGiorno(g) : '') : `fino alle ${hhmm(new Date(e.fine))}`, e.luogo].filter(Boolean).join(', ') || nomeGiorno(g)
  return <Button buttonStyle="plain" intent={ApriRiquadro({ quale: chi(e) })}>
    <HStack spacing={10} modifiers={fondo(t.c, stretto ? 11 : 15, { leading: 6, trailing: 12 }, { maxWidth: 'infinity', minHeight: h, maxHeight: h, alignment: 'leading' })}>
      <Casella e={e} giorno={giorno} bassa={stretto} />
      <Text font={stretto ? 14 : 19}>{icona}</Text>
      <VStack alignment="leading" spacing={1} frame={LARGO}>
        <Text font={13.5} fontWeight="semibold" foregroundStyle={N.testo} lineLimit={1}>{maiuscola(e.titolo)}</Text>
        {stretto ? null : <Text font={11.5} foregroundStyle={N.tenue} lineLimit={1}>{sotto}</Text>}
      </VStack>
    </HStack>
  </Button>
}
function Vuoto({ testo }: { testo: string }) {
  return <HStack modifiers={fondo(N.riquadro, 15, { horizontal: 14 }, { maxWidth: 'infinity', minHeight: 41, maxHeight: 41, alignment: 'leading' })}>
    <Text font={13.5} fontWeight="semibold" foregroundStyle={N.testo} lineLimit={1}>{testo}</Text><Spacer minLength={0} />
  </HStack>
}
// fascia con le ore: oggi = adesso e le prossime cinque, un altro giorno = sei ore della giornata
function OreMeteo({ m, sg, titolo = true }: { m: Meteo, sg: number, titolo?: boolean }) {
  const d = inizioGiorno(ora, sg), tutte = (m.orarie || {})[chiave(d)] || [], g = (m.giorni || []).find(x => x.k === chiave(d))
  const ore: any[] = sg === 0 ? [{ h: 'Ora', t: m.temp, icona: m.icona, p: 0 }, ...(m.prossime || []).slice(0, 5)]
    : [6, 9, 12, 15, 18, 21].map(h => tutte.find(o => o.h === h)).filter(Boolean)
  const pg = (sg === 0 ? (m.prossime || []) : tutte.filter(o => o.h >= 6)).find(o => precipitazione(o.cond) || (o.p || 0) >= 0.5)
  return <VStack alignment="leading" spacing={titolo ? 7 : 0} modifiers={fondo(T.turchese.f, 18, { vertical: titolo ? 10 : 8, horizontal: 12 }, LARGO)}>
    {titolo ? <HStack spacing={6}>
      <Text font={13} fontWeight="bold" foregroundStyle={N.bianco} lineLimit={1}>{sg === 0 ? ['Oggi', m.testo.toLowerCase()].filter(Boolean).join(', ') : `${nomeGiorno(sg)}${g ? `, max ${g.max}° min ${g.min}°` : ''}`}</Text>
      <Spacer minLength={0} />
      {pg ? <Text font={12} fontWeight="semibold" foregroundStyle={N.bianco} lineLimit={1}>{`${precipitazione(pg.cond) || 'pioggia'} dalle ${pg.h}`}</Text> : null}
    </HStack> : null}
    {ore.length ? <HStack spacing={0}>
      {ore.map(o => <VStack spacing={2} frame={{ maxWidth: 'infinity' }}>
        <Text font={12} foregroundStyle={N.bianco} lineLimit={1}>{String(o.h)}</Text>
        <Text font={22}>{emojiMeteo(o.icona)}</Text>
        <Text font={15} fontWeight="bold" foregroundStyle={N.bianco} lineLimit={1}>{`${o.t}°`}</Text>
        {titolo ? <Text font={11} foregroundStyle={N.bianco} lineLimit={1}>{(o.p || 0) >= 0.1 ? `${Math.round(o.p * 100)}%` : ' '}</Text> : null}
      </VStack>)}
    </HStack> : <Text font={12} foregroundStyle={N.bianco}>Previsioni orarie non ancora disponibili</Text>}
  </VStack>
}
function MeteoNuovo({ m, sg, intera }: { m: Meteo, sg: number, intera: boolean }) {
  const h = intera ? 42 : 27
  return <VStack alignment="leading" spacing={9} frame={LARGO}>
    <OreMeteo m={m} sg={sg} />
    <VStack spacing={intera ? 6 : 4}>
      {(intera ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3]).map(o => {
        const d = inizioGiorno(ora, o), g = (m.giorni || []).find(x => x.k === chiave(d)), su = o === sg, p = g ? g.p || 0 : 0
        const col = su ? N.bianco : N.testo, ten = su ? N.bianco : N.tenue
        return <Button buttonStyle="plain" intent={ScegliGiornoMeteo({ offset: o })}>
          <HStack spacing={10} modifiers={fondo(su ? N.scelto : COLORE_GIORNO[d.getDay()].c, intera ? 15 : 11, { horizontal: 13 }, { maxWidth: 'infinity', minHeight: h, maxHeight: h })}>
            <Text font={13} fontWeight="semibold" foregroundStyle={col} lineLimit={1} frame={{ width: 66, alignment: 'leading' }}>{o < 2 ? nomeGiorno(o) : `${GG[d.getDay()]} ${d.getDate()}`}</Text>
            <Text font={intera ? 20 : 16}>{g ? emojiMeteo(g.icona) : ' '}</Text>
            <Text font={12} foregroundStyle={su ? N.bianco : T.blu.f} lineLimit={1}>{g && p >= 0.1 ? `${/snow|sleet/.test(g.icona) ? 'neve' : 'pioggia'} ${Math.round(p * 100)}%` : ''}</Text>
            <Spacer minLength={0} />
            <Text font={13.5} fontWeight="bold" foregroundStyle={col} lineLimit={1}>{g ? `${g.max}°` : '–'}</Text>
            <Text font={13} foregroundStyle={ten} lineLimit={1}>{g ? `${g.min}°` : ''}</Text>
          </HStack>
        </Button>
      })}
    </VStack>
  </VStack>
}
function Freccia({ delta }: { delta: number }) {
  return <Button buttonStyle="plain" intent={CambiaSettimana({ delta })}>
    <Image systemName={delta < 0 ? 'chevron.left' : 'chevron.right'} font={12} fontWeight="bold" foregroundStyle={N.testo} modifiers={fondo(N.riquadro, 14, 0, { width: 38, height: 28 })} />
  </Button>
}

// Sceglie quali impegni mostrare: finché ci stanno, riquadri interi (normale); se sono di più, righe con ora e titolo (strette);
// se non bastano nemmeno quelle, pagine con il tasto "Altri" in fondo. Con un impegno aperto servono due righe in meno.
function scegli(l: Ev[], normale: number, strette: number, aperto: string, pag: number) {
  const i = l.findIndex(e => chi(e) === aperto)
  if (l.length <= normale) return { vis: l, stretti: i >= 0, tasto: null }
  if (i >= 0) { const n = Math.max(1, strette - 2), da = Math.max(0, Math.min(i - 1, l.length - n)); return { vis: l.slice(da, da + n), stretti: true, tasto: null } }
  if (l.length <= strette) return { vis: l, stretti: true, tasto: null }
  const per = strette - 1, p = Math.min(pag, Math.ceil(l.length / per) - 1), resto = l.length - (p + 1) * per
  return { vis: l.slice(p * per, (p + 1) * per), stretti: true, tasto: resto > 0 ? { testo: resto === 1 ? 'Un altro impegno  ›' : `Altri ${resto} impegni  ›`, pagina: p + 1 } : { testo: '‹  Torna ai primi', pagina: 0 } }
}
function TastoAltri({ testo, pagina }: { testo: string, pagina: number }) {
  return <Button buttonStyle="plain" intent={PaginaImpegni({ pagina })}>
    <HStack modifiers={fondo(N.riquadro, 11, 0, { maxWidth: 'infinity', minHeight: GRANDE ? 23 : 27, maxHeight: GRANDE ? 23 : 27 })}>
      <Text font={12.5} fontWeight="bold" foregroundStyle={N.testo} lineLimit={1}>{testo}</Text>
    </HStack>
  </Button>
}

type PN = { m: Meteo | null, vista: string, sg: number, vicini: Ev[], aperto: string, pag: number }
// medio: gli impegni di oggi, o i prossimi due se oggi ce ne sono meno; quello aperto prende tutto lo spazio
function MedioNuovo({ m, vista, vicini, aperto, pag }: PN) {
  const oggi = vicini.filter(e => nelGiorno(e, 0)), l = oggi.length > 2 ? oggi : vicini.slice(0, 2)
  const a = l.find(e => chi(e) === aperto), { vis, stretti, tasto } = scegli(l, 2, 3, '', pag)
  return <VStack alignment="leading" spacing={7} frame={PIENO}>
    <Cima m={m} vista={vista} forma="medio" />
    {vista === 'meteo' && m ? <OreMeteo m={m} sg={0} titolo={false} />
      : a ? <CartaImpegno e={a} giorno={0} aperto stretto={false} />
      : vis.length ? <VStack spacing={6}>
          {vis.map(e => <CartaImpegno e={e} giorno={0} aperto={false} stretto={stretti} />)}
          {tasto ? <TastoAltri testo={tasto.testo} pagina={tasto.pagina} /> : null}
        </VStack>
      : <Vuoto testo="Nessun impegno in vista" />}
    <Spacer minLength={0} />
  </VStack>
}
function GrandeNuovo({ m, vista, sg, vicini, aperto, pag, tutti, da0, sel, intera }: PN & { tutti: Ev[], da0: number, sel: number, intera: boolean }) {
  const cima = <Cima m={m} vista={vista} forma={intera ? 'intera' : 'grande'} />
  if (vista === 'meteo' && m) return <VStack alignment="leading" spacing={9} frame={PIENO}>
    {cima}<MeteoNuovo m={m} sg={Math.max(0, Math.min(intera ? 5 : 3, sg))} intera={intera} /><Spacer minLength={0} />
  </VStack>
  const conta: Record<number, number> = {}
  for (let o = da0; o < da0 + 7; o++) conta[o] = tutti.filter(e => nelGiorno(e, o)).length
  // riquadro pieno solo su oggi: il primo impegno con un orario di oggi, altrimenti il primo in arrivo
  const eroe = intera && sel === 0 ? vicini.find(e => !e.tuttoIlGiorno && nelGiorno(e, 0)) || vicini.find(e => e.inizio > Date.now()) || vicini[0] || null : null
  const diverso = (e: Ev) => !eroe || chi(e) !== chi(eroe)
  const per = intera ? (eroe ? 4 : 5) : 3
  const delGiorno = tutti.filter(e => nelGiorno(e, sel) && (sel !== 0 || e.fine > Date.now()) && diverso(e)) // oggi: solo quelli non ancora finiti
  const { vis: mio, stretti: fitti, tasto } = scegli(delGiorno, per, intera ? (eroe ? 6 : 9) : 5, aperto, pag)
  const dopo = inizioGiorno(ora, sel + 1).getTime()
  const poi = vicini.filter(e => e.inizio >= dopo && diverso(e)).slice(0, Math.max(0, per - delGiorno.length - (intera && aperto && vicini.some(e => chi(e) === aperto) ? 1 : 0)))
  const stretti = fitti || poi.some(e => chi(e) === aperto)
  const titolo = (t: string) => intera ? <Text font={12.5} fontWeight="semibold" foregroundStyle={N.testo} lineLimit={1}>{t}</Text> : null
  const gruppo = (t: string, l: Ev[], altro: any = null) => <VStack alignment="leading" spacing={!intera && stretti ? 4 : 6} frame={LARGO}>
    {titolo(t)}
    {l.map(e => <CartaImpegno e={e} giorno={sel} aperto={chi(e) === aperto} stretto={stretti} />)}
    {altro}
  </VStack>
  const oggiEroe = !!eroe && nelGiorno(eroe, 0)
  return <VStack alignment="leading" spacing={intera ? 6 : 7} frame={PIENO}>
    {cima}
    <Giorni da0={da0} sel={sel} conta={conta} />
    {eroe ? <EroeImpegno e={eroe} /> : null}
    {mio.length ? gruppo(delGiorno.length <= per ? (oggiEroe ? 'Poi, oggi' : nomeGiorno(sel)) : oggiEroe ? `Poi, altri ${delGiorno.length} oggi` : `${nomeGiorno(sel)}, ${delGiorno.length} impegni`, mio, tasto ? <TastoAltri testo={tasto.testo} pagina={tasto.pagina} /> : null) : oggiEroe ? null : <Vuoto testo={`${nomeGiorno(sel)}: niente${sel === 0 && tutti.some(e => nelGiorno(e, 0)) ? ' altro' : ''} in programma`} />}
    {poi.length ? gruppo('Nei prossimi giorni', poi) : null}
    <Spacer minLength={0} />
    <HStack spacing={8}>
      <Freccia delta={-1} /><Freccia delta={1} />
      <Text font={12} foregroundStyle={N.tenue} lineLimit={1}>{`${giornoMese(inizioGiorno(ora, da0))} – ${giornoMese(inizioGiorno(ora, da0 + 6))}`}</Text>
      <Spacer minLength={0} />
      <Link url={`scripting://run/${encodeURIComponent(NOME_SCRIPT)}?azione=nuovo&giorno=${sel}`}>
        <Text font={12.5} fontWeight="bold" foregroundStyle={N.bianco} lineLimit={1} modifiers={fondo(N.rosso, 14, { horizontal: 13 }, { height: 28 })}>+ Nuovo</Text>
      </Link>
    </HStack>
  </VStack>
}

// ---------- 7. Foglio di calendario e 10. Anello della giornata (3.1.0) ----------
type Colori = { sfondo: string, carta: string, testo: string, tenue: string, rosso: string, punto: string, acqua: string, tasto: string }
const FOGLIO: Colori = { sfondo: '#EDEDF0', carta: '#FFFFFF', testo: '#1C1C1E', tenue: '#5C5C62', rosso: '#C42B22', punto: '#0B6FD6', acqua: '#0B5CB8', tasto: '#DCDCE1' }
const ANELLO: Colori = { sfondo: '#111917', carta: '#1E2A26', testo: '#FFFFFF', tenue: '#C3CFCA', rosso: '#FF7A70', punto: '#64B5FF', acqua: '#9CCEFF', tasto: '#33433D' }
const ROSSO = '#D9342B', BLU = '#0B5CB8'
const RIGA: any = { maxWidth: 'infinity', alignment: 'leading' }

type Dati = { m: Meteo | null, vista: string, sg: number, vicini: Ev[], tutti: Ev[], da0: number, sel: number, pag: number, intera: boolean, bassa: boolean, alta: number } // bassa = iPhone con il widget grande più piccolo

function Orario({ size, sec, c, sotto = false }: { size: number, sec: number, c: Colori, sotto?: boolean }) {
  const ore = <HStack spacing={0}>
    {notte ? <Text font={size} fontWeight="bold" monospacedDigit foregroundStyle={c.testo} lineLimit={1}>{PREFISSO}</Text> : null}
    <Ritaglio size={size} inizio colore={c.testo} peso="bold" alto={1.1} />
  </HStack>
  const secondi = <Ritaglio size={sec} inizio={false} colore={c.rosso} peso="semibold" />
  return <Link url={APRI_OROLOGIO}>
    {sotto ? <VStack spacing={0}>{ore}{secondi}</VStack> : <HStack spacing={3} alignment="lastTextBaseline">{ore}{secondi}</HStack>}
  </Link>
}
function TastoTondo({ icona, colore, tinta, largo = 34, alto = 34, corpo = 14 }: { icona: string, colore: string, tinta: string, largo?: number, alto?: number, corpo?: number }) {
  return <Image systemName={icona} font={corpo} fontWeight="bold" foregroundStyle={tinta} modifiers={fondo(colore, alto / 2, 0, { width: largo, height: alto })} />
}
const linkNuovo = (sel: number) => `scripting://run/${encodeURIComponent(NOME_SCRIPT)}?azione=nuovo&giorno=${sel}`
// tocco sul meteo: previsioni e ritorno; senza posizione, il tasto che lo attiva
function ToccoMeteo({ m, vista, children }: any) {
  return m ? <Button buttonStyle="plain" intent={CambiaVista({ vista: vista === 'meteo' ? 'cal' : 'meteo' })}>{children}</Button>
    : <Link url={`scripting://run_single/${encodeURIComponent(NOME_SCRIPT)}?azione=meteo`}>{children}</Link>
}
function TornaCalendario({ c }: { c: Colori }) {
  return <Button buttonStyle="plain" intent={CambiaVista({ vista: 'cal' })}><TastoTondo icona="calendar" colore={c.tasto} tinta={c.testo} largo={44} alto={30} /></Button>
}
// i sette giorni con le frecce della settimana; il puntino segna i giorni con impegni
function Striscetta({ da0, sel, tutti, c }: { da0: number, sel: number, tutti: Ev[], c: Colori }) {
  const freccia = (delta: number) => <Button buttonStyle="plain" intent={CambiaSettimana({ delta })}>
    <Image systemName={delta < 0 ? 'chevron.left' : 'chevron.right'} font={13} fontWeight="semibold" foregroundStyle={c.tenue} contentShape="rect" frame={{ width: 22, height: 44 }} />
  </Button>
  return <HStack spacing={1}>
    {freccia(-1)}
    {[0, 1, 2, 3, 4, 5, 6].map(k => {
      const o = da0 + k, d = inizioGiorno(ora, o), su = o === sel, pieno = tutti.some(e => nelGiorno(e, o))
      return <Button buttonStyle="plain" intent={ScegliGiorno({ offset: o })}>
        <VStack spacing={1} contentShape="rect" modifiers={fondo(su ? ROSSO : 'clear', 12, 0, { maxWidth: 'infinity', minHeight: 45, maxHeight: 45 })}>
          <Text font={11} fontWeight="semibold" foregroundStyle={su ? '#FFFFFF' : c.tenue}>{G1[d.getDay()]}</Text>
          <Text font={16} fontWeight="bold" foregroundStyle={su ? '#FFFFFF' : o === 0 ? c.rosso : c.testo}>{String(d.getDate())}</Text>
          <Circle fill={pieno ? (su ? '#FFFFFF' : c.punto) : 'clear'} frame={{ width: 5, height: 5 }} />
        </VStack>
      </Button>
    })}
    {freccia(1)}
  </HStack>
}
// Impegni del giorno scelto (oggi: solo quelli non finiti) e, se avanza posto, i prossimi. Se sono troppi si gira pagina.
function elenco({ tutti, vicini, sel, pag }: Dati, per: number) {
  const mio = tutti.filter(e => nelGiorno(e, sel) && (sel !== 0 || e.fine > Date.now()))
  const dopo = inizioGiorno(ora, sel + 1).getTime(), pagine = Math.max(1, Math.ceil(mio.length / per)), p = Math.min(pag, pagine - 1)
  const righe = mio.length > per ? mio.slice(p * per, (p + 1) * per) : [...mio, ...vicini.filter(e => e.inizio >= dopo)].slice(0, per)
  return { quanti: mio.length, righe, altra: pagine > 1 ? { testo: `${p + 1}/${pagine}  ›`, pagina: (p + 1) % pagine } : null }
}
// il giorno si scrive solo quando non è quello scelto
function quandoNel(e: Ev, sel: number) {
  if (!nelGiorno(e, sel)) return e.tuttoIlGiorno ? quando(e).replace(/ ?tutto il giorno$/i, '') : quando(e) // in un altro giorno basta il giorno
  if (e.tuttoIlGiorno) return 'Tutto il giorno'
  if (scarto(e.inizio) === sel) return hhmm(new Date(e.inizio))
  return scarto(e.fine) === sel ? `fino alle ${hhmm(new Date(e.fine))}` : 'Tutto il giorno' // iniziato in un giorno precedente
}
// a pagina intera: quante righe ci stanno sotto la parte fissa
function righeIntera(fisso: number, riga: number, riserva: number) {
  const z: any = Widget.displaySize || {}
  let a = z.height || 0
  if ((z.width || 0) > 364 * 1.5) a = a / (z.width / 364 > 2.5 ? 3 : 2)
  return a > 500 ? Math.max(5, Math.min(14, Math.floor((a - 28 - fisso) / riga))) : riserva
}
const conteggio = (n: number) => n ? `${n} ${n === 1 ? 'impegno' : 'impegni'}` : 'libero'
function AltraPagina({ altra, c }: { altra: { testo: string, pagina: number } | null, c: Colori }) {
  if (!altra) return null as any
  return <Button buttonStyle="plain" intent={PaginaImpegni({ pagina: altra.pagina })}>
    <Text font={12.5} fontWeight="bold" foregroundStyle={c.testo} lineLimit={1} modifiers={fondo(c.tasto, 13, { horizontal: 10 }, { height: 26 })}>{altra.testo}</Text>
  </Button>
}
function RigaSemplice({ e, sel, c, alta, campana }: { e: Ev, sel: number, c: Colori, alta: number, campana: boolean }) {
  return <HStack spacing={8} frame={{ maxWidth: 'infinity', minHeight: alta, maxHeight: alta }}>
    <Link url={apriImpegno(e)}>
      <HStack spacing={9} contentShape="rect" frame={RIGA}>
        <Circle fill={e.colore} frame={{ width: 9, height: 9 }} />
        <Text font={14} fontWeight="semibold" foregroundStyle={c.testo} lineLimit={1} frame={RIGA}>{maiuscola(e.titolo)}</Text>
        <Text font={13} fontWeight="semibold" foregroundStyle={c.tenue} monospacedDigit lineLimit={1}>{quandoNel(e, sel)}</Text>
      </HStack>
    </Link>
    {campana && !e.tuttoIlGiorno && e.inizio > Date.now() ? <Link url={linkSegui(e)}><TastoTondo icona="bell" colore={c.tasto} tinta={c.testo} largo={28} alto={28} corpo={12} /></Link> : null}
  </HStack>
}
// previsioni: sei ore e sei giorni da toccare
function OreSemplici({ m, sg, c }: { m: Meteo, sg: number, c: Colori }) {
  const tutte = (m.orarie || {})[chiave(inizioGiorno(ora, sg))] || []
  const ore: any[] = sg === 0 ? [{ h: 'Ora', t: m.temp, icona: m.icona, p: 0 }, ...(m.prossime || []).slice(0, 5)]
    : [6, 9, 12, 15, 18, 21].map(h => tutte.find(o => o.h === h)).filter(Boolean)
  if (!ore.length) return <Text font={12} foregroundStyle={c.tenue} frame={{ height: 76 }}>Previsioni orarie non ancora disponibili</Text>
  return <HStack spacing={0}>
    {ore.map(o => <VStack spacing={1} frame={{ maxWidth: 'infinity' }}>
      <Text font={12} foregroundStyle={c.tenue} lineLimit={1}>{String(o.h)}</Text>
      <Text font={21}>{emojiMeteo(o.icona)}</Text>
      <Text font={15} fontWeight="semibold" foregroundStyle={c.testo} lineLimit={1}>{`${o.t}°`}</Text>
      <Text font={11} fontWeight="semibold" foregroundStyle={c.acqua} lineLimit={1}>{(o.p || 0) >= 0.1 ? `${Math.round(o.p * 100)}%` : ' '}</Text>
    </VStack>)}
  </HStack>
}
function SeiGiorni({ m, sg, c, alti }: { m: Meteo, sg: number, c: Colori, alti: number }) {
  return <HStack spacing={4}>
    {[0, 1, 2, 3, 4, 5].map(o => {
      const d = inizioGiorno(ora, o), g = (m.giorni || []).find(x => x.k === chiave(d)), su = o === sg
      return <Button buttonStyle="plain" intent={ScegliGiornoMeteo({ offset: o })}>
        <VStack spacing={1} modifiers={fondo(su ? BLU : c.carta, 13, 0, { maxWidth: 'infinity', minHeight: alti, maxHeight: alti })}>
          <Text font={12} fontWeight="bold" foregroundStyle={su ? '#FFFFFF' : c.testo} lineLimit={1}>{o === 0 ? 'Oggi' : GG[d.getDay()]}</Text>
          <Text font={20}>{g ? emojiMeteo(g.icona) : ' '}</Text>
          <Text font={12.5} fontWeight="semibold" foregroundStyle={su ? '#FFFFFF' : c.testo} lineLimit={1} minScaleFactor={0.8}>{g ? `${g.max}° ${g.min}°` : '–'}</Text>
        </VStack>
      </Button>
    })}
  </HStack>
}
function avvisoPioggia(m: Meteo, sg: number) {
  const l = sg === 0 ? m.prossime || [] : ((m.orarie || {})[chiave(inizioGiorno(ora, sg))] || []).filter(o => o.h >= 6)
  const x = l.find(o => precipitazione(o.cond) || (o.p || 0) >= 0.5)
  return x ? `☂ ${maiuscola(precipitazione(x.cond) || 'pioggia')} dalle ${x.h}` : 'Niente pioggia'
}

function Foglio(p: Dati) {
  const { m, vista, sg, tutti, da0, sel, intera, bassa } = p, c = FOGLIO, d = inizioGiorno(ora, sel), H = bassa ? 118 : 136, LF = bassa ? 116 : 128
  const { quanti, righe, altra } = elenco(p, intera ? righeIntera(250, 35, 8) : bassa && p.alta >= 362 ? 4 : 3) // sugli iPhone Pro (364 punti) c'è posto per una riga in più
  return <VStack alignment="leading" spacing={bassa ? 6 : 8} frame={PIENO}>
    <HStack spacing={12} frame={{ maxWidth: 'infinity', minHeight: H, maxHeight: H }}>
      {/* il foglietto: mostra il giorno scelto */}
      <ZStack alignment="top" frame={{ width: LF, height: H }}>
        <RoundedRectangle fill={ROSSO} cornerRadius={18} frame={{ width: LF, height: 60 }} />
        <VStack spacing={0} frame={{ width: LF, height: H }}>
          <Text font={13} fontWeight="bold" foregroundStyle="#FFFFFF" lineLimit={1} frame={{ width: LF, height: 28 }}>{GIORNI[d.getDay()].toUpperCase()}</Text>
          <ZStack alignment="top" frame={{ width: LF, height: H - 28 }}>
            <RoundedRectangle fill={c.carta} cornerRadius={18} frame={{ width: LF, height: H - 28 }} />
            <Rectangle fill={c.carta} frame={{ width: LF, height: 24 }} />
            <VStack spacing={0} frame={{ width: LF, height: H - 28 }}>
              <Text font={bassa ? 58 : 72} fontWeight="bold" foregroundStyle={c.testo} lineLimit={1} frame={{ height: H - 54 }}>{String(d.getDate())}</Text>
              <Text font={12.5} fontWeight="semibold" foregroundStyle={c.tenue} lineLimit={1} frame={{ height: 20 }}>{`${MESI[d.getMonth()].toLowerCase()} ${d.getFullYear()}`}</Text>
            </VStack>
          </ZStack>
        </VStack>
      </ZStack>
      <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', minHeight: H, maxHeight: H, alignment: 'leading' }}>
        <Orario size={bassa ? 46 : 52} sec={17} c={c} />
        <Spacer minLength={0} />
        <ToccoMeteo m={m} vista={vista}>
          <HStack spacing={7} modifiers={fondo('#D3E6FB', 16, { horizontal: 12 }, { maxWidth: 'infinity', minHeight: bassa ? 56 : 66, maxHeight: bassa ? 56 : 66 })}>
            <Text font={28}>{emojiMeteo(m ? m.icona : 'cloud.sun')}</Text>
            <Text font={m ? 28 : 14} fontWeight="semibold" foregroundStyle="#0E2F55" lineLimit={1}>{m ? `${m.temp}°` : 'Attiva meteo'}</Text>
            <Spacer minLength={0} />
            {m ? <VStack alignment="trailing" spacing={1}>
              <Text font={13} fontWeight="semibold" foregroundStyle="#0E2F55">{`↑${m.max}°`}</Text>
              <Text font={13} fontWeight="semibold" foregroundStyle="#0E2F55">{`↓${m.min}°`}</Text>
            </VStack> : null}
          </HStack>
        </ToccoMeteo>
      </VStack>
    </HStack>
    {vista === 'meteo' && m ? <VStack alignment="leading" spacing={bassa ? 5 : 8} frame={RIGA}>
      <HStack spacing={8} frame={{ height: 30 }}>
        <Text font={15} fontWeight="bold" foregroundStyle={c.testo} lineLimit={1}>{nomeGiorno(sg)}</Text>
        <Spacer minLength={0} />
        <Text font={13} fontWeight="semibold" foregroundStyle={c.acqua} lineLimit={1}>{avvisoPioggia(m, sg)}</Text>
        <TornaCalendario c={{ ...c, tasto: c.carta }} />
      </HStack>
      <OreSemplici m={m} sg={sg} c={c} />
      <SeiGiorni m={m} sg={sg} c={c} alti={bassa ? 66 : 76} />
    </VStack> : <VStack alignment="leading" spacing={bassa ? 6 : 8} frame={RIGA}>
      <Striscetta da0={da0} sel={sel} tutti={tutti} c={c} />
      <VStack spacing={0} padding={{ horizontal: 4 }} frame={RIGA}>
        <HStack spacing={8} frame={{ height: 32 }}>
          <Text font={14} fontWeight="bold" foregroundStyle={c.testo} lineLimit={1}>{`${nomeGiorno(sel)} · ${sel === 0 && !quanti && tutti.some(e => nelGiorno(e, 0)) ? 'finito' : conteggio(quanti)}`}</Text>
          <Spacer minLength={0} />
          <AltraPagina altra={altra} c={c} />
          <Link url={linkNuovo(sel)}><TastoTondo icona="plus" colore={ROSSO} tinta="#FFFFFF" largo={48} alto={28} /></Link>
        </HStack>
        {righe.map(e => <VStack spacing={0}>
          <Rectangle fill="#D5D5DA" frame={{ maxWidth: 'infinity', minHeight: 1, maxHeight: 1 }} />
          <RigaSemplice e={e} sel={sel} c={c} alta={bassa ? 30 : 34} campana />
        </VStack>)}
        {righe.length ? null : <Text font={13} foregroundStyle={c.tenue} frame={RIGA}>Nessun impegno in vista</Text>}
      </VStack>
    </VStack>}
    <Spacer minLength={0} />
  </VStack>
}

// Un arco dell'anello: 24 ore in un giro, la mezzanotte in alto. Il cerchio di Scripting parte da destra (le 6), quindi si sposta di un quarto.
function Arco({ da, a, colore, lato, spesso }: { da: number, a: number, colore: string, lato: number, spesso: number }) {
  const x = ((da / 24 + 0.75) % 1), y = x + (a - da) / 24
  const st = { shapeStyle: colore, strokeStyle: { lineWidth: spesso, lineCap: 'butt' } } as any
  const f = { width: lato, height: lato }
  if (y <= 1) return <Circle trim={{ from: x, to: y }} stroke={st} frame={f} />
  return <ZStack frame={f}>
    <Circle trim={{ from: x, to: 1 }} stroke={st} frame={f} />
    <Circle trim={{ from: 0, to: y - 1 }} stroke={st} frame={f} />
  </ZStack>
}
function AnelloOre({ lato, tutti, sel, intera }: { lato: number, tutti: Ev[], sel: number, intera: boolean }) {
  const c = ANELLO, sp = 16, L = lato - 22, base = inizioGiorno(ora, sel).getTime(), adesso = ora.getHours() + ora.getMinutes() / 60
  const h = (t: number) => Math.max(0, Math.min(24, (t - base) / 3600000))
  const impegni = tutti.filter(e => !e.tuttoIlGiorno && nelGiorno(e, sel))
  const cifra = (t: string, al: string) => <Text font={11} fontWeight="semibold" foregroundStyle="#AEBBB6" frame={{ width: L - sp - 8, height: L - sp - 8, alignment: al as any }}>{t}</Text>
  return <ZStack frame={{ width: lato, height: lato }}>
    <Arco da={0} a={24} colore="#26332F" lato={L} spesso={sp} />
    {sel === 0 && adesso > 0 ? <Arco da={0} a={adesso} colore="#3F544D" lato={L} spesso={sp} /> : null}
    {impegni.map(e => { const da = Math.min(23.4, h(e.inizio)); return <Arco da={da} a={Math.max(da + 0.6, h(e.fine))} colore={e.colore} lato={L} spesso={sp} /> })}
    {sel === 0 ? <Arco da={Math.max(0, adesso - 0.08)} a={Math.max(0, adesso - 0.08) + 0.16} colore="#FFFFFF" lato={L} spesso={sp + 6} /> : null}
    {cifra('0', 'top')}{cifra('6', 'trailing')}{cifra('12', 'bottom')}{cifra('18', 'leading')}
    <Orario size={intera ? 42 : lato < 170 ? 26 : 32} sec={intera ? 18 : 15} c={c} sotto />
  </ZStack>
}
function Anello(p: Dati) {
  const { m, vista, sg, tutti, vicini, da0, sel, intera, bassa } = p, c = ANELLO, lato = intera ? 224 : bassa ? 160 : 186
  const { quanti, righe, altra } = elenco(p, intera ? righeIntera(330, 32, 6) : bassa && p.alta >= 362 ? 3 : 2)
  const prossimo = vicini.find(e => e.inizio > Date.now() && e.inizio >= inizioGiorno(ora, sel).getTime()) || null
  const prima = righe[0], corre = sel === 0 && !!prima && !prima.tuttoIlGiorno && prima.inizio > Date.now() && scarto(prima.inizio) === 0
  const meteoSu = vista === 'meteo' && !!m, verde = '#8BE8A4'
  return <VStack alignment="leading" spacing={bassa ? 6 : 8} frame={PIENO}>
    <HStack spacing={6} frame={{ maxWidth: 'infinity', minHeight: lato, maxHeight: lato }}>
      <AnelloOre lato={lato} tutti={tutti} sel={sel} intera={intera} />
      <VStack alignment="trailing" spacing={0} frame={{ maxWidth: 'infinity', minHeight: lato, maxHeight: lato, alignment: 'trailing' }}>
        <Text font={12.5} fontWeight="bold" foregroundStyle={c.rosso} lineLimit={1}>{GIORNI[ora.getDay()].toUpperCase()}</Text>
        <Text font={13} fontWeight="semibold" foregroundStyle={c.tenue} lineLimit={1}>{`${ora.getDate()} ${MESI[ora.getMonth()].toLowerCase()}`}</Text>
        <Spacer minLength={0} />
        <ToccoMeteo m={m} vista={vista}>
          <VStack alignment="trailing" spacing={1} contentShape="rect">
            <HStack spacing={5}>
              <Text font={29}>{emojiMeteo(m ? m.icona : 'cloud.sun')}</Text>
              {m ? <Text font={30} foregroundStyle={c.testo} lineLimit={1}>{`${m.temp}°`}</Text> : null}
            </HStack>
            <Text font={12} fontWeight="semibold" foregroundStyle={c.testo} lineLimit={1} minScaleFactor={0.8}>{m ? m.testo || ' ' : 'Attiva meteo'}</Text>
            {m ? <Text font={12} fontWeight="semibold" foregroundStyle={c.tenue} lineLimit={1}>{`↑${m.max}° ↓${m.min}°`}</Text> : null}
          </VStack>
        </ToccoMeteo>
        <Spacer minLength={0} />
        {meteoSu ? <TornaCalendario c={c} /> : <HStack spacing={8}>
          {prossimo ? <Link url={linkSegui(prossimo)}><TastoTondo icona="bell" colore={c.tasto} tinta={c.testo} /></Link> : null}
          <Link url={linkNuovo(sel)}><TastoTondo icona="plus" colore={ROSSO} tinta="#FFFFFF" largo={48} /></Link>
        </HStack>}
      </VStack>
    </HStack>
    {meteoSu && m ? <VStack spacing={bassa ? 4 : 8} frame={RIGA}>
      <OreSemplici m={m} sg={sg} c={c} />
      <SeiGiorni m={m} sg={sg} c={c} alti={intera ? 84 : 66} />
    </VStack> : <VStack alignment="leading" spacing={bassa ? 4 : 6} frame={RIGA}>
      <Striscetta da0={da0} sel={sel} tutti={tutti} c={c} />
      <VStack alignment="leading" spacing={0} padding={{ horizontal: 4 }} frame={RIGA}>
        <HStack spacing={4} frame={{ height: 26 }}>
          <Text font={13} fontWeight="bold" foregroundStyle={verde} lineLimit={1}>{corre ? 'Prossimo, tra' : quanti ? `${nomeGiorno(sel)} · ${conteggio(quanti)}` : prima ? `${nomeGiorno(sel)} niente${sel === 0 && tutti.some(e => nelGiorno(e, 0)) ? ' altro' : ''}, poi` : 'Nessun impegno in vista'}</Text>
          {corre ? <DateLabel date={new Date(prima.inizio)} style="relative" font={13} fontWeight="bold" foregroundStyle={verde} lineLimit={1} multilineTextAlignment="leading" /> : null}
          <Spacer minLength={0} />
          <AltraPagina altra={altra} c={c} />
        </HStack>
        {righe.map(e => <RigaSemplice e={e} sel={sel} c={c} alta={bassa ? 27 : 32} campana={false} />)}
      </VStack>
    </VStack>}
    <Spacer minLength={0} />
  </VStack>
}

// ---------- 6. Grande "A": ora e meteo in alto, 6 ore, 4 impegni, tasti in basso a destra ----------
function GrandeA({ m, lista, indice }: { m: Meteo | null, lista: Ev[], indice: number }) {
  const RIGA = 32, PER_PAGINA = 4
  const sel = Math.min(indice, Math.max(0, lista.length - 1))
  const inizioFin = Math.floor(sel / PER_PAGINA) * PER_PAGINA // pagine da 4: superato il quarto si gira pagina
  const finestra = lista.slice(inizioFin, inizioFin + PER_PAGINA)
  const colore = (lista[sel] && lista[sel].colore) || C.rosso
  const linea = <Rectangle fill={C.linea} frame={{ maxWidth: 'infinity', minHeight: 0.5, maxHeight: 0.5 }} />
  return <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    {/* in alto: data, ora e secondi a sinistra (tocco = Orologio), meteo adesso a destra (tocco = Meteo) */}
    <Link url={APRI_OROLOGIO}><DataPiccola lunga /></Link>
    <HStack alignment="top" spacing={8}>
      <Link url={APRI_OROLOGIO}>
        <OraESecondi size={54} sec={18} />
      </Link>
      <Spacer />
      {m ? <Link url="weather://"><HStack spacing={6} padding={{ top: 6 }}>
        <Image systemName={m.icona} font={22} symbolRenderingMode="multicolor" foregroundStyle={C.tenue} />
        <Text font={28} fontWeight="light" foregroundStyle={C.testo}>{`${m.temp}°`}</Text>
        <VStack alignment="leading" spacing={0}>
          <Text font={12} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{m.testo || ' '}</Text>
          <Text font={11} foregroundStyle={C.tenue} lineLimit={1}>{`↑${m.max}° ↓${m.min}°`}</Text>
        </VStack>
      </HStack></Link> : null}
    </HStack>
    {/* le prossime 6 ore */}
    {m && (m.prossime || []).length ? <Link url="weather://"><HStack spacing={0} padding={{ top: 6, bottom: 4 }}>
      {(m.prossime || []).slice(0, 6).map(o => <VStack spacing={1} frame={{ maxWidth: 'infinity' }}>
        <Text font={10} foregroundStyle={C.tenue}>{String(o.h)}</Text>
        <Image systemName={o.icona} font={15} symbolRenderingMode="multicolor" foregroundStyle={C.tenue} frame={{ height: 18 }} />
        <Text font={12} fontWeight="semibold" foregroundStyle={C.testo}>{`${o.t}°`}</Text>
        <Text font={8} fontWeight="semibold" foregroundStyle="systemBlue" lineLimit={1} minScaleFactor={0.7}>{precipitazione(o.cond) || ' '}</Text>
      </VStack>)}
    </HStack></Link> : null}
    {/* impegni */}
    <Text font={11} fontWeight="bold" foregroundStyle={colore} padding={{ top: 2, bottom: 3 }}>PROSSIMI</Text>
    {[0, 1, 2, 3].map(k => {
      const r = finestra[k]
      if (!r) return <VStack spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        {linea}
        <HStack frame={{ maxWidth: 'infinity', minHeight: RIGA, maxHeight: RIGA, alignment: 'leading' }}>
          {k === 0 && !lista.length ? <Text font={12} foregroundStyle={C.tenue}>Niente in vista</Text> : <Spacer />}
        </HStack>
      </VStack>
      const scelto = inizioFin + k === sel
      return <Link url={apriImpegno(r)}>
        <VStack spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          {linea}
          <HStack spacing={7} frame={{ maxWidth: 'infinity', minHeight: RIGA, maxHeight: RIGA, alignment: 'leading' }}>
            <RoundedRectangle fill={scelto ? r.colore : 'systemGray3'} cornerRadius={1.5} frame={{ width: 3, height: RIGA - 8 }} />
            <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
              <Text font={12} fontWeight={scelto ? 'bold' : 'medium'} foregroundStyle={C.testo} lineLimit={1}>{maiuscola(r.titolo)}</Text>
              <Text font={10} fontWeight={scelto ? 'semibold' : 'regular'} foregroundStyle={scelto ? r.colore : C.tenue} lineLimit={1}>{quando(r)}</Text>
            </VStack>
          </HStack>
        </VStack>
      </Link>
    })}
    <Spacer />
    <HStack spacing={7}>
      <Spacer />
      <Pulsante icona="chevron.up" intent={CambiaEvento({ delta: -1 })} size={22} />
      <Segui size={22} e={lista[sel] || null} />
      <Pulsante icona="chevron.down" intent={CambiaEvento({ delta: 1 })} size={22} />
    </HStack>
  </VStack>
}

// ---------- 3. Striscia della giornata (media) ----------
function Striscia({ m, lista, giorno, larghezza }: { m: Meteo | null, lista: Ev[], giorno: number, larghezza: number }) {
  const DA = 6, A = 22, W = larghezza
  const x = (t: number) => Math.max(0, Math.min(W, (t - DA) / (A - DA) * W))
  const base = inizioGiorno(ora, giorno).getTime()
  const ore = (ms: number) => (ms - base) / 3600000
  const blocchi = lista.filter(e => !e.tuttoIlGiorno)
  const adesso = ore(Date.now())
  const temp = (m?.ore || []).filter(o => [8, 11, 14, 17, 20].includes(o.h))
  return <VStack alignment="leading" spacing={6} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}>
    <HStack alignment="center">
      <Ora size={40} />
      <Spacer />
      <VStack alignment="trailing" spacing={4}>
        <DataPiccola giorno={giorno} lunga={false} />
        <HStack spacing={5}>
          <Pulsante icona="chevron.left" intent={CambiaGiorno({ delta: -1 })} size={22} />
          <Pulsante icona="chevron.right" intent={CambiaGiorno({ delta: 1 })} size={22} />
          <Nuovo giorno={giorno} size={22} />
        </HStack>
      </VStack>
    </HStack>
    <ZStack alignment="leading" frame={{ width: W, height: 20 }}>
      <RoundedRectangle fill={C.pista} cornerRadius={6} frame={{ width: W, height: 20 }} />
      {blocchi.map(e => {
        const a = x(ore(e.inizio)), b = x(ore(e.fine))
        return <RoundedRectangle fill={e.colore} cornerRadius={4} frame={{ width: Math.max(6, b - a), height: 14 }} padding={{ leading: a }} />
      })}
      {giorno === 0 && adesso > DA && adesso < A ? <RoundedRectangle fill={C.testo} cornerRadius={1} frame={{ width: 2, height: 20 }} padding={{ leading: x(adesso) }} /> : null}
    </ZStack>
    <HStack spacing={10}>
      {blocchi.length ? blocchi.slice(0, 2).map(e => <HStack spacing={4}>
        <RoundedRectangle fill={e.colore} cornerRadius={2} frame={{ width: 7, height: 7 }} />
        <Text font={10} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{`${hhmm(new Date(e.inizio))} ${e.titolo}`}</Text>
      </HStack>) : <Text font={10} foregroundStyle={C.tenue}>Nessun impegno</Text>}
    </HStack>
    {giorno === 0 && temp.length ? <HStack spacing={0} frame={{ width: W }}>
      {temp.map(o => <VStack spacing={1} frame={{ maxWidth: 'infinity' }}>
        <HStack spacing={2}><Image systemName={o.icona} font={11} foregroundStyle={C.testo} /><Text font={10} fontWeight="semibold" foregroundStyle={C.testo}>{`${o.t}°`}</Text></HStack>
        <Text font={9} foregroundStyle={C.tenue}>{`${o.h}:00`}</Text>
      </VStack>)}
    </HStack> : null}
  </VStack>
}

// ---------- 4. Cruscotto della giornata (grande) ----------
function Cruscotto({ m, lista, prom, giorno, larghezza }: { m: Meteo | null, lista: Ev[], prom: Prom[], giorno: number, larghezza: number }) {
  const ore = (m?.ore || []).filter(o => o.h >= 7 && o.h <= 20)
  const tmax = Math.max(...ore.map(o => o.t), 1), tmin = Math.min(...ore.map(o => o.t), 0)
  const bw = ore.length ? Math.floor((larghezza - (ore.length - 1) * 3) / ore.length) : 10
  return <VStack alignment="leading" spacing={8} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <HStack alignment="top">
      <VStack alignment="leading" spacing={0}>
        <DataPiccola />
        <Ora size={50} />
      </VStack>
      <Spacer />
      {m ? <VStack alignment="trailing" spacing={2}>
        <Image systemName={m.icona} font={26} foregroundStyle={C.testo} />
        <Text font={17} fontWeight="semibold" foregroundStyle={C.testo}>{`${m.temp}°`}</Text>
        <Text font={10} foregroundStyle={C.tenue}>{`${m.max}° / ${m.min}°`}</Text>
      </VStack> : null}
    </HStack>
    {ore.length ? <VStack alignment="leading" spacing={3}>
      <HStack alignment="bottom" spacing={3} frame={{ height: 42 }}>
        {ore.map(o => <VStack spacing={2}>
          <Text font={8} foregroundStyle={C.tenue}>{`${o.t}°`}</Text>
          <RoundedRectangle fill={o.h === ora.getHours() ? C.rosso : C.pista} cornerRadius={3}
            frame={{ width: bw, height: 8 + 22 * (o.t - tmin) / Math.max(1, tmax - tmin) }} />
        </VStack>)}
      </HStack>
      <HStack spacing={3}>{ore.map(o => <Text font={8} foregroundStyle={o.h === ora.getHours() ? C.rosso : C.debole} frame={{ width: bw }}>{o.h % 2 === 0 ? String(o.h) : ''}</Text>)}</HStack>
    </VStack> : null}
    <RoundedRectangle fill={C.linea} frame={{ width: larghezza, height: 1 }} />
    <HStack>
      <DataPiccola giorno={giorno} lunga={false} />
      <Spacer />
      <HStack spacing={6}>
        <Pulsante icona="chevron.left" intent={CambiaGiorno({ delta: -1 })} />
        <Pulsante icona="chevron.right" intent={CambiaGiorno({ delta: 1 })} />
        <Nuovo giorno={giorno} />
      </HStack>
    </HStack>
    <VStack alignment="leading" spacing={6}>
      {lista.length ? lista.slice(0, 3).map(e => <RigaEvento e={e} larghezza={larghezza} />) : <Nessuno />}
    </VStack>
    <Spacer />
    {prom.length ? <VStack alignment="leading" spacing={5}>
      <RoundedRectangle fill={C.linea} frame={{ width: larghezza, height: 1 }} />
      <HStack spacing={14}>
        {prom.slice(0, 2).map(p => <Button buttonStyle="plain" intent={Completa({ id: p.id })}>
          <HStack spacing={5}>
            <Image systemName={p.fatto ? 'checkmark.circle.fill' : 'circle'} font={15} foregroundStyle={p.fatto ? 'systemGreen' : C.tenue} />
            <Text font={12} foregroundStyle={C.testo} lineLimit={1}>{p.titolo}</Text>
          </HStack>
        </Button>)}
      </HStack>
    </VStack> : null}
  </VStack>
}

// ---------- 5. Settimana con meteo (grande) ----------
function Settimana({ m, giorni, sel, lista, larghezza }: { m: Meteo | null, giorni: Record<number, number>, sel: number, lista: Ev[], larghezza: number }) {
  const offs = [-2, -1, 0, 1, 2, 3, 4]
  const cw = Math.floor((larghezza - 6 * 3) / 7)
  const dSel = inizioGiorno(ora, sel)
  const titolo = sel === 0 ? 'Oggi' : sel === 1 ? 'Domani' : `${GIORNI[dSel.getDay()]} ${dSel.getDate()}`
  return <VStack alignment="leading" spacing={10} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <HStack alignment="bottom">
      <Ora size={52} />
      <Spacer />
      <VStack alignment="trailing" spacing={0}>
        <Text font={12} fontWeight="bold" foregroundStyle={C.rosso}>{GIORNI[ora.getDay()].toUpperCase()}</Text>
        <Text font={13} fontWeight="semibold" foregroundStyle={C.testo}>{`${ora.getDate()} ${MM[ora.getMonth()]}`}</Text>
      </VStack>
    </HStack>
    <HStack spacing={3}>
      {offs.map(o => {
        const d = inizioGiorno(ora, o)
        const md = (m?.giorni || []).find(g => g.k === `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`)
        const scelto = o === sel, oggi = o === 0
        const fg = scelto ? 'white' : C.testo
        return <Button buttonStyle="plain" intent={ScegliGiorno({ offset: o })}>
          <ZStack frame={{ width: cw, height: 70 }}>
            <RoundedRectangle fill={scelto ? C.rosso : (oggi ? C.riquadro : 'clear')} cornerRadius={12} />
            <VStack spacing={2}>
              <Text font={9} fontWeight="bold" foregroundStyle={scelto ? 'white' : (d.getDay() === 0 ? C.rosso : C.tenue)}>{G1[d.getDay()]}</Text>
              <Text font={16} fontWeight="bold" foregroundStyle={fg}>{String(d.getDate())}</Text>
              {md ? <Image systemName={md.icona} font={12} foregroundStyle={fg} /> : <Text font={12}> </Text>}
              <Text font={9} fontWeight="semibold" foregroundStyle={fg}>{md ? `${md.max}°` : ' '}</Text>
              {giorni[o] ? <Circle fill={scelto ? 'white' : C.tenue} frame={{ width: 4, height: 4 }} /> : <Circle fill="clear" frame={{ width: 4, height: 4 }} />}
            </VStack>
          </ZStack>
        </Button>
      })}
    </HStack>
    <HStack>
      <Text font={13} fontWeight="bold" foregroundStyle={C.testo}>{`${titolo} · ${lista.length ? lista.length + (lista.length === 1 ? ' impegno' : ' impegni') : 'libero'}`}</Text>
      <Spacer />
      <Nuovo giorno={sel} />
    </HStack>
    <VStack spacing={5}>
      {lista.slice(0, 3).map(e => <ZStack frame={{ width: larghezza, height: 40 }}>
        <RoundedRectangle fill={C.riquadro} cornerRadius={12} />
        <HStack spacing={10} padding={{ horizontal: 10 }}>
          <Text font={13} fontWeight="bold" monospacedDigit foregroundStyle={C.testo} frame={{ width: 44, alignment: 'leading' }}>{e.tuttoIlGiorno ? 'Tutto' : hhmm(new Date(e.inizio))}</Text>
          <Barretta colore={e.colore} alta={22} />
          <VStack alignment="leading" spacing={0}>
            <Text font={13} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{e.titolo}</Text>
            {e.luogo ? <Text font={10} foregroundStyle={C.tenue} lineLimit={1}>{e.luogo}</Text> : null}
          </VStack>
          <Spacer />
        </HStack>
      </ZStack>)}
    </VStack>
    <Spacer />
  </VStack>
}

// ---------- piccolo ----------
function Piccolo({ prossimo, m }: { prossimo: Ev | null, m: Meteo | null }) {
  return <VStack alignment="leading" spacing={2} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}>
    <HStack><DataPiccola lunga={false} /><Spacer /><MeteoBreve m={m} size={12} /></HStack>
    <Ora size={34} />
    <Spacer />
    {prossimo ? <HStack spacing={6}>
      <Barretta colore={prossimo.colore} alta={28} />
      <VStack alignment="leading" spacing={0}>
        <Text font={12} fontWeight="semibold" foregroundStyle={C.testo} lineLimit={1}>{prossimo.titolo}</Text>
        <Text font={11} foregroundStyle={C.tenue} lineLimit={1}>{`${quando(prossimo)} · ${mancano(prossimo)}`}</Text>
      </VStack>
    </HStack> : <Nessuno testo="Nessun impegno in vista" />}
  </VStack>
}

// ---------- schermata di blocco ----------
function Rettangolare({ prossimo }: { prossimo: Ev | null }) {
  if (!prossimo) return <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
    <Text font={13} fontWeight="semibold">{`${GIORNI[ora.getDay()]} ${ora.getDate()} ${MESI[ora.getMonth()]}`}</Text>
    <Text font={13}>Nessun impegno in vista</Text>
  </VStack>
  const futuro = prossimo.inizio > Date.now()
  return <VStack alignment="leading" spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
    <HStack spacing={3}>
      <Image systemName="calendar" font={11} widgetAccentable />
      <Text font={11} fontWeight="semibold" widgetAccentable>{futuro ? 'PROSSIMO · ' : 'IN CORSO · '}</Text>
      {futuro ? <DateLabel date={new Date(prossimo.inizio)} style="relative" font={11} fontWeight="semibold" lineLimit={1} /> : <Text font={11}>{hhmm(new Date(prossimo.inizio))}</Text>}
    </HStack>
    <Text font={15} fontWeight="bold" lineLimit={1}>{prossimo.titolo}</Text>
    <Text font={12} lineLimit={1}>{`${quando(prossimo)} – ${hhmm(new Date(prossimo.fine))}`}</Text>
  </VStack>
}
function Circolare() {
  return <ZStack>
    <Circle fill="rgba(255,255,255,0.18)" />
    <VStack spacing={0}>
      <Text font={10} fontWeight="bold" widgetAccentable>{MM[ora.getMonth()].toUpperCase()}</Text>
      <Text font={24} fontWeight="bold">{String(ora.getDate())}</Text>
    </VStack>
  </ZStack>
}

// ---------- avvio ----------
async function main() {
  try { await disegna() } catch (e) {
    Widget.present(<VStack padding={12}><Text font={12} fontWeight="bold" foregroundStyle="systemRed">Errore nel widget</Text><Text font={10}>{String(e)}</Text></VStack>)
  }
}

async function disegna() {
  const fam = Widget.family as string
  const { w, h } = misure()
  const L = w - 32
  const st = leggiStato()
  const p = parseInt(String(Widget.parameter || '').replace(/["'\s]/g, ''), 10)
  const intera = /ExtraLarge/i.test(fam || '') // pagina intera
  const scelto = p === 4 || p === 5 || p === 6 ? '' : 'anello' // proposte 7 e 10, anche a pagina intera
  const layout = intera ? 7 : fam === 'systemLarge' ? (p === 4 || p === 5 || p === 6 ? p : 7) // 7 = grafica 3.0 (predefinita)
    : fam === 'systemMedium' ? (p === 1 || p === 3 ? p : 2) : 0 // 2 = grafica 3.0 (predefinita)

  // iOS concede circa 40-70 aggiornamenti al giorno per widget: se li finiamo, a mezzanotte il widget resta fermo e il timer passa le 24 ore ("34:18").
  // Quindi: ogni 30 minuti dalle 6:30 alle 20, ogni ora la sera, di notte solo quando cambia il disegno dell'ora:
  // mezzanotte, 00:10 (i minuti passano a 2 cifre), l'una (l'iPhone torna a scrivere l'ora); poi 6:30 e 10:00 (l'ora passa a 2 cifre)
  const alle = (h: number, min = 0) => { const d = new Date(mezzanotte); d.setHours(h, min); return d }
  const mattina = alle(6, 30), sera = alle(20)
  const giro = ora < mattina ? mattina : new Date(ora.getTime() + (ora < sera ? 30 : 60) * 60000)
  const prossimaRicarica = [giro, inizioGiorno(ora, 1), alle(0, 10), alle(1), alle(10)].filter(d => d > ora).sort((x, y) => x.getTime() - y.getTime())[0]
  const ricaricaA = (extra: number[]) => ({ policy: 'after', date: new Date(Math.min(prossimaRicarica.getTime(), ...extra.filter(t => t > Date.now() + 60000))) } as any)
  let ricarica = ricaricaA([])

  if (fam === 'accessoryRectangular' || fam === 'accessoryInline') {
    const [prossimo] = await prossimi(1)
    if (fam === 'accessoryInline') {
      Widget.present(<Text>{prossimo ? `${hhmm(new Date(prossimo.inizio))} ${prossimo.titolo}` : `${GG[ora.getDay()]} ${ora.getDate()} ${MM[ora.getMonth()]}`}</Text>, ricarica)
    } else {
      Widget.present(<Rettangolare prossimo={prossimo || null} />, ricarica)
    }
    return
  }
  if (fam === 'accessoryCircular') { Widget.present(<Circolare />, ricarica); return }

  // le frecce scorrono fino a 30 impegni nei prossimi 60 giorni
  const [m, vicini] = await Promise.all([meteo(), prossimi(30, 60)])
  salvaQuanti(vicini.length)
  ricarica = ricaricaA(vicini.slice(0, 3).flatMap(e => [e.inizio, e.fine])) // si ridisegna anche quando un impegno inizia o finisce
  const prossimo = vicini[0] || null
  let corpo: any

  if (layout === 0) corpo = <Piccolo prossimo={prossimo} m={m} />
  else if (layout === 1) corpo = <OraGigante m={m} prossimo={prossimo} />
  else if (layout === 2) corpo = <MedioNuovo m={m} vista={st.vista || 'cal'} sg={0} vicini={vicini} aperto={st.aperto || ''} pag={st.pag || 0} />
  else if (layout === 3) {
    const l = await eventiTra(inizioGiorno(ora, st.giorno), inizioGiorno(ora, st.giorno + 1))
    corpo = <Striscia m={m} lista={l || []} giorno={st.giorno} larghezza={L} />
  } else if (layout === 4) {
    const [l, pr] = await Promise.all([eventiTra(inizioGiorno(ora, st.giorno), inizioGiorno(ora, st.giorno + 1)), promemoria(2)])
    corpo = <Cruscotto m={m} lista={l || []} prom={pr} giorno={st.giorno} larghezza={L} />
  } else if (layout === 6) {
    corpo = <GrandeA m={m} lista={vicini} indice={st.evento} />
  } else if (layout === 7) {
    // settimana mostrata (da oggi, a blocchi di 7 giorni) e giorno scelto dentro la settimana
    const da0 = (st.sett || 0) * 7
    const sel = st.sel >= da0 && st.sel < da0 + 7 ? st.sel : da0
    const tutti = await eventiTra(inizioGiorno(ora, da0), inizioGiorno(ora, da0 + 7)) || []
    if (scelto) {
      const dati: Dati = { m, vista: st.vista || 'cal', sg: Math.max(0, Math.min(5, st.giornoMeteo || 0)), vicini, tutti, da0, sel, pag: st.pag || 0, intera, bassa: !intera && h < 374, alta: h }
      corpo = scelto === 'foglio' ? <Foglio {...dati} /> : <Anello {...dati} />
    } else corpo = <GrandeNuovo m={m} vista={st.vista || 'cal'} sg={st.giornoMeteo || 0} vicini={vicini} aperto={st.aperto || ''} pag={st.pag || 0} tutti={tutti} da0={da0} sel={sel} intera={intera} />
  } else {
    const tutti = await eventiTra(inizioGiorno(ora, -2), inizioGiorno(ora, 5)) || []
    const giorni: Record<number, number> = {}
    for (const e of tutti) {
      const o = Math.round((inizioGiorno(new Date(e.inizio)).getTime() - mezzanotte.getTime()) / 86400000)
      giorni[o] = (giorni[o] || 0) + 1
    }
    const da = inizioGiorno(ora, st.sel).getTime(), a = inizioGiorno(ora, st.sel + 1).getTime()
    corpo = <Settimana m={m} giorni={giorni} sel={st.sel} lista={tutti.filter(e => e.inizio >= da && e.inizio < a)} larghezza={L} />
  }

  const nuova = layout === 2 || layout === 7
  // Un colore pieno in modalità scura viene sostituito con lo sfondo scuro di sistema: serve una sfumatura, e per sicurezza lo sfondo è disegnato anche dentro
  const base = layout === 7 && scelto ? (scelto === 'foglio' ? FOGLIO : ANELLO).sfondo : ''
  const tinta = base ? sfuma([base, base, scelto === 'foglio' ? '#E6E6EB' : '#0C1311'], 'topTrailing', 'bottomLeading') : null
  Widget.present(
    <VStack widgetBackground={tinta ? tinta : nuova ? N.sfondo : { light: '#FFFFFF', dark: '#1C1C1E' }} widgetURL={layout === 6 ? APRI_OROLOGIO : 'calshow://'} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}>
      {tinta ? <VStack modifiers={fondo(tinta, 0, 14, { maxWidth: 'infinity', maxHeight: 'infinity' })}>{corpo}</VStack>
        : <VStack padding={nuova ? 14 : 16} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}>
          {corpo}
        </VStack>}
    </VStack>,
    ricarica
  )
}

main()
