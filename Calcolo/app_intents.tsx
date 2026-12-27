// Tasti del widget. I parametri sono sempre oggetti con un valore: Passo({ campo: "p", di: 0.1 })
import { AppIntentManager, AppIntentProtocol } from 'scripting'
import { Campo, valori, salva, salvaValuta, togliCambio, pausa, ricaricaWidget } from './comune'

async function ridisegna() {
  await pausa(500) // la memoria condivisa scrive in background
  ricaricaWidget()
}

// alza o abbassa prezzo o glassatura
export const Passo = AppIntentManager.register({
  name: 'Passo',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ campo, di }: { campo: Campo, di: number }) => {
    const v = valori()
    salva(campo, (campo === 'p' ? v.prezzo : v.glassatura) + di)
    await ridisegna()
  }
})

// glassatura scelta tra quelle pronte
export const ScegliGlassatura = AppIntentManager.register({
  name: 'ScegliGlassatura',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ g }: { g: number }) => { salva('g', g); await ridisegna() }
})

// prezzo dell'offerta in euro o in dollari
export const ScegliValuta = AppIntentManager.register({
  name: 'ScegliValuta',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ valuta }: { valuta: string }) => { salvaValuta(valuta); await ridisegna() }
})

// rimette il cambio della Dashboard al posto di quello scritto a mano
export const CambioDashboard = AppIntentManager.register({
  name: 'CambioDashboard',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ si }: { si: boolean }) => { if (si) togliCambio(); await ridisegna() }
})
