// Calcolo al volo: prezzo al kg con il ghiaccio, in € o $, trasformato in € al kg senza ghiaccio.
// I tasti cambiano i valori dal widget; toccando un valore si apre Scripting con la tastiera.
import { Widget, VStack, HStack, Text, Spacer, Button, Link, RoundedRectangle, gradient, modifiers } from 'scripting'
import { Campo, Valori, apri, valori, conto, cambioSalvato, num, perc, ggmm } from './comune'
import { Passo, ScegliGlassatura, ScegliValuta, CambioDashboard } from './app_intents'

// colori della Dashboard, sempre chiari
const sfuma = (colors: any[], startPoint: any = 'topLeading', endPoint: any = 'bottomTrailing') => gradient('linear', { colors, startPoint, endPoint } as any)
const C: any = {
  sfondo: sfuma(['#BBD7F8', '#F0F6FF', '#DCE7FC'], 'topTrailing', 'bottomLeading'),
  eroe: sfuma(['#26358C', '#3152B8', '#4F83D2']), // il testo sopra e' sempre bianco
  riquadro: '#FFFFFF', tasto: '#DFE9FB', sel: '#26358C', selTesto: '#FFFFFF',
  testo: '#141C49', tenue: '#4F5D86', azzurro: '#2747B5', rosso: '#B3281F',
}
const PIENO = { maxWidth: 'infinity', maxHeight: 'infinity' }

// Fondo arrotondato: con modifiers() l'ordine è sicuro (prima il margine, poi la misura, poi il fondo)
function fondo(colore: any, raggio: number, margine: any, misura?: any) {
  const m = modifiers().padding(margine)
  if (misura) m.frame(misura)
  return m.background(<RoundedRectangle cornerRadius={raggio} fill={colore} />)
}

function Tasto({ testo, intent, acceso, font = 13, misura }: { testo: string, intent: any, acceso?: boolean, font?: number, misura: any }) {
  return <Button buttonStyle="plain" intent={intent}>
    <Text font={font} fontWeight="semibold" foregroundStyle={acceso ? C.selTesto : C.sel} lineLimit={1}
      modifiers={fondo(acceso ? C.sel : C.tasto, 10, 0, misura)}>{testo}</Text>
  </Button>
}
function Valute({ v }: { v: Valori }) {
  return <HStack spacing={3}>
    {['€', '$'].map(x => <Tasto testo={x} intent={ScegliValuta({ valuta: x })} acceso={v.valuta === x} misura={{ width: 34, height: 25 }} />)}
  </HStack>
}
function Valore({ testo, unita, campo, font, alto }: { testo: string, unita?: string, campo: Campo, font: number, alto: number }) {
  return <Link url={apri(campo)}>
    <HStack spacing={4} frame={{ maxWidth: 'infinity', minHeight: alto, maxHeight: alto, alignment: 'center' }}>
      <Text font={font} fontWeight="bold" foregroundStyle={C.testo} monospacedDigit lineLimit={1} minScaleFactor={0.7}>{testo}</Text>
      {unita ? <Text font={13} foregroundStyle={C.tenue} lineLimit={1}>{unita}</Text> : null}
    </HStack>
  </Link>
}

function Grande({ v }: { v: Valori }) {
  const { lordo, netto } = conto(v), salvato = cambioSalvato(), t4 = { width: 44, height: 36 }
  return <VStack alignment="leading" spacing={8} frame={{ ...PIENO, alignment: 'topLeading' } as any}>
    <VStack alignment="leading" spacing={1} modifiers={fondo(C.eroe, 18, { top: 11, bottom: 12, leading: 14, trailing: 12 }, { maxWidth: 'infinity', alignment: 'leading' })}>
      <Text font={12.5} foregroundStyle="#FFFFFF">Prezzo senza il ghiaccio</Text>
      <HStack alignment="lastTextBaseline" spacing={6}>
        <Text font={40} fontWeight="bold" foregroundStyle="#FFFFFF" monospacedDigit lineLimit={1} minScaleFactor={0.6}>{`${num(netto, 2)} €`}</Text>
        <Text font={12.5} foregroundStyle="#FFFFFF">al kg netto</Text>
      </HStack>
      <Text font={12.5} foregroundStyle="#FFFFFF" lineLimit={1} minScaleFactor={0.8}>{`Con il ghiaccio ${num(lordo, 2)} €. Su 100 kg, ${perc(100 - v.glassatura)} di prodotto`}</Text>
    </VStack>
    <VStack spacing={5} modifiers={fondo(C.riquadro, 16, { top: 8, bottom: 9, leading: 10, trailing: 10 }, { maxWidth: 'infinity' })}>
      <HStack spacing={6}>
        <Text font={13} foregroundStyle={C.tenue}>Prezzo dell'offerta</Text>
        <Spacer />
        <Valute v={v} />
      </HStack>
      <HStack spacing={5}>
        <Tasto testo="−0,10" intent={Passo({ campo: 'p', di: -0.1 })} misura={t4} />
        <Tasto testo="−0,01" intent={Passo({ campo: 'p', di: -0.01 })} misura={t4} />
        <Valore testo={num(v.prezzo, 2)} unita={`${v.valuta}/kg`} campo="p" font={21} alto={36} />
        <Tasto testo="+0,01" intent={Passo({ campo: 'p', di: 0.01 })} misura={t4} />
        <Tasto testo="+0,10" intent={Passo({ campo: 'p', di: 0.1 })} misura={t4} />
      </HStack>
    </VStack>
    <VStack spacing={6} modifiers={fondo(C.riquadro, 16, { top: 8, bottom: 9, leading: 10, trailing: 10 }, { maxWidth: 'infinity' })}>
      <HStack spacing={6}>
        <Text font={13} foregroundStyle={C.tenue}>Glassatura</Text>
        <Text font={13} fontWeight="bold" foregroundStyle={C.testo}>{`${perc(v.glassatura)}%`}</Text>
        <Spacer />
        <Link url={apri('g')}><Text font={13} fontWeight="semibold" foregroundStyle={C.azzurro} padding={{ vertical: 4 }}>Altro valore</Text></Link>
      </HStack>
      <HStack spacing={4}>
        {[0, 5, 10, 15, 20, 25, 30].map(g => <Tasto testo={String(g)} intent={ScegliGlassatura({ g })} acceso={g === v.glassatura} misura={{ maxWidth: 'infinity', minHeight: 34, maxHeight: 34 }} />)}
      </HStack>
    </VStack>
    <HStack spacing={6} padding={{ horizontal: 4 }}>
      {v.valuta === '€' ? <Text font={13} foregroundStyle={C.tenue}>Prezzo in euro, il cambio non serve</Text>
        : <Link url={apri('c')}><Text font={13} fontWeight="semibold" foregroundStyle={C.testo}>{`1 € = ${num(v.cambio, 3)} $`}</Text></Link>}
      <Spacer />
      {v.valuta === '€' ? null : v.mio
        ? <Button buttonStyle="plain" intent={CambioDashboard({ si: true })}><Text font={13} fontWeight="semibold" foregroundStyle={C.azzurro} lineLimit={1}>{`Torna a ${num(salvato.v, 3)}`}</Text></Button>
        : <Text font={13} foregroundStyle={C.tenue}>{`cambio del ${ggmm(salvato.q)}`}</Text>}
    </HStack>
    <Spacer minLength={0} />
  </VStack>
}

function notaCambio(v: Valori) {
  return v.valuta === '€' ? 'prezzo in euro' : `cambio ${num(v.cambio, 3)}`
}
function Riquadro({ v }: { v: Valori }) {
  return <VStack alignment="leading" spacing={0} modifiers={fondo(C.eroe, 18, 12, { ...PIENO, alignment: 'topLeading' })}>
    <Text font={11.5} foregroundStyle="#FFFFFF">Senza ghiaccio</Text>
    <Spacer minLength={2} />
    <Text font={33} fontWeight="bold" foregroundStyle="#FFFFFF" monospacedDigit lineLimit={1} minScaleFactor={0.6}>{num(conto(v).netto, 2)}</Text>
    <Text font={11.5} foregroundStyle="#FFFFFF">€ al kg netto</Text>
    <Spacer minLength={2} />
    <Text font={11.5} foregroundStyle="#FFFFFF" lineLimit={1} minScaleFactor={0.8}>{notaCambio(v)}</Text>
    <Text font={11.5} foregroundStyle="#FFFFFF" lineLimit={1}>{v.valuta === '€' ? ' ' : v.mio ? 'scritto da te' : `del ${ggmm(cambioSalvato().q)}`}</Text>
  </VStack>
}
function Medio({ v }: { v: Valori }) {
  const t = { width: 42, height: 30 }, carta = fondo(C.riquadro, 14, { top: 5, bottom: 5, leading: 8, trailing: 8 }, { ...PIENO, alignment: 'center' })
  return <HStack spacing={8} frame={PIENO as any}>
    <VStack frame={{ width: 122, maxHeight: 'infinity' } as any}><Riquadro v={v} /></VStack>
    <VStack spacing={7} frame={PIENO as any}>
      <VStack spacing={3} modifiers={carta}>
        <HStack spacing={4}><Text font={11.5} foregroundStyle={C.tenue}>Prezzo al kg</Text><Spacer /><Valute v={v} /></HStack>
        <HStack spacing={5}>
          <Tasto testo="−" font={19} intent={Passo({ campo: 'p', di: -0.1 })} misura={t} />
          <Valore testo={num(v.prezzo, 2)} campo="p" font={18} alto={30} />
          <Tasto testo="+" font={19} intent={Passo({ campo: 'p', di: 0.1 })} misura={t} />
        </HStack>
      </VStack>
      <VStack spacing={3} modifiers={fondo(C.riquadro, 14, { top: 5, bottom: 5, leading: 8, trailing: 8 }, { ...PIENO, alignment: 'center' })}>
        <HStack spacing={4}><Text font={11.5} foregroundStyle={C.tenue}>Glassatura</Text><Spacer /></HStack>
        <HStack spacing={5}>
          <Tasto testo="−" font={19} intent={Passo({ campo: 'g', di: -5 })} misura={t} />
          <Valore testo={`${perc(v.glassatura)}%`} campo="g" font={18} alto={30} />
          <Tasto testo="+" font={19} intent={Passo({ campo: 'g', di: 5 })} misura={t} />
        </HStack>
      </VStack>
    </VStack>
  </HStack>
}
// nel formato piccolo non c'è posto per i tasti: si vede il risultato e toccandolo si apre Scripting
const Piccolo = ({ v }: { v: Valori }) => <Riquadro v={v} />

function disegna() {
  const v = valori(), fam = Widget.family
  Widget.present(
    <VStack widgetBackground={C.sfondo} widgetURL={apri('p')} frame={{ ...PIENO, alignment: 'top' } as any}>
      <VStack padding={fam === 'systemSmall' || fam === 'systemMedium' ? 12 : 14} frame={{ ...PIENO, alignment: 'top' } as any}>
        {fam === 'systemSmall' ? <Piccolo v={v} /> : fam === 'systemMedium' ? <Medio v={v} /> : <Grande v={v} />}
      </VStack>
    </VStack>,
    { policy: 'after', date: new Date(Date.now() + 60 * 60 * 1000) } as any // riprende il cambio nuovo da Acquisti
  )
}

// se qualcosa va storto, l'errore si vede sul widget invece di un riquadro vuoto
try { disegna() } catch (e) {
  Widget.present(
    <VStack widgetBackground={C.sfondo} padding={14} spacing={4} frame={{ ...PIENO, alignment: 'topLeading' } as any}>
      <Text font={12} fontWeight="bold" foregroundStyle={C.rosso}>Calcolo: errore</Text>
      <Text font={10} foregroundStyle={C.tenue}>{String(e)}</Text>
    </VStack>
  )
}
