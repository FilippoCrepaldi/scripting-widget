// Calcolo: qui si scrivono i numeri precisi (si apre toccando un valore nel widget, o con ▶)
import { Navigation, NavigationStack, List, Section, Text, Button, TextField, HStack, Spacer, Picker, Script, Widget, useState } from 'scripting'
import { Campo, Valuta, valori, conto, salva, salvaValuta, togliCambio, cambioSalvato, valido, daTesto, num, perc, ggmm, pausa, ricaricaWidget } from './comune'

function Pannello({ campo }: { campo: Campo | null }) {
  const dismiss = Navigation.useDismiss()
  const v0 = valori(), salvato = cambioSalvato()
  const [valuta, setValuta] = useState<Valuta>(v0.valuta)
  // il valore toccato parte vuoto, pronto da scrivere: se resta vuoto rimane quello di prima
  const [p, setP] = useState(campo === 'p' ? '' : num(v0.prezzo, 2))
  const [g, setG] = useState(campo === 'g' ? '' : perc(v0.glassatura))
  const [c, setC] = useState(campo === 'c' ? '' : num(v0.cambio, 3))

  const nP = p.trim() ? daTesto(p) : v0.prezzo, nG = g.trim() ? daTesto(g) : v0.glassatura, nC = c.trim() ? daTesto(c) : v0.cambio
  const buoni = valido('p', nP) && valido('g', nG) && (valuta === '€' || valido('c', nC))
  const r = buoni ? conto({ valuta, prezzo: nP, glassatura: nG, cambio: nC, mio: false }) : null

  const conferma = async () => {
    if (!buoni) return
    salvaValuta(valuta); salva('p', nP); salva('g', nG)
    if (valuta === '$') { if (Math.abs(nC - salvato.v) < 0.0005) togliCambio(); else salva('c', nC) }
    await pausa(300)
    ricaricaWidget()
    dismiss()
  }

  return <NavigationStack>
    <List navigationTitle="Calcolo al volo" toolbar={{
      cancellationAction: <Button title="Annulla" action={dismiss} />,
      confirmationAction: <Button title="Conferma" action={conferma} disabled={!buoni} />,
    }}>
      <Section footer={<Text>{r ? `Con il ghiaccio ${num(r.lordo, 2)} € al kg. Dazio e trasporto non sono compresi.` : 'Controlla i numeri: glassatura da 0 a 90, cambio da 0,5 a 2.'}</Text>}>
        <HStack>
          <Text>Senza ghiaccio</Text>
          <Spacer />
          <Text font="title2" fontWeight="bold">{r ? `${num(r.netto, 2)} € al kg` : '–'}</Text>
        </HStack>
      </Section>
      <Section header={<Text>Prezzo dell'offerta al kg</Text>}>
        <Picker title="Valuta" pickerStyle="segmented" value={valuta} onChanged={(x: string) => setValuta(x === '€' ? '€' : '$')}>
          <Text tag="€">€</Text>
          <Text tag="$">$</Text>
        </Picker>
        <TextField title="Prezzo" prompt={num(v0.prezzo, 2)} value={p} onChanged={setP} keyboardType="decimalPad" autofocus={campo === 'p'} />
      </Section>
      <Section header={<Text>Glassatura %</Text>}>
        <TextField title="Glassatura" prompt={perc(v0.glassatura)} value={g} onChanged={setG} keyboardType="decimalPad" autofocus={campo === 'g'} />
      </Section>
      {valuta === '$' ? <Section header={<Text>Dollari per 1 euro</Text>} footer={<Text>{`Ultimo salvato dalla Dashboard: ${num(salvato.v, 3)} del ${ggmm(salvato.q)}`}</Text>}>
        <TextField title="Cambio" prompt={num(v0.cambio, 3)} value={c} onChanged={setC} keyboardType="decimalPad" autofocus={campo === 'c'} />
        <Button title="Usa quello della Dashboard" action={() => setC(num(salvato.v, 3))} />
      </Section> : null}
      <Section header={<Text>Widget</Text>}>
        <Button title="Anteprima grande" action={async () => { await Widget.preview({ family: 'systemLarge' } as any) }} />
        <Button title="Anteprima medio" action={async () => { await Widget.preview({ family: 'systemMedium' } as any) }} />
      </Section>
    </List>
  </NavigationStack>
}

async function main() {
  const q = String((Script as any).queryParameters?.campo || '')
  await Navigation.present(<Pannello campo={q === 'p' || q === 'g' || q === 'c' ? q : null} />)
  Script.exit()
}

main()
