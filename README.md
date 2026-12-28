# scripting-widget

Script per l'app [Scripting](https://apps.apple.com/app/id6479691128) (iPhone e Mac). Una cartella per ogni script:

- `Diario/` – widget del Diario Alimentare (cibo, corpo, cuore, movimento), pasti in Apple Salute, Live Activity "Prossimo pasto", pulsante nel Centro di Controllo
- `Calendario/` – ora con i secondi, meteo, settimana e impegni, sempre chiaro: ora molto grande, un colore per ogni giorno, icona e colore secondo il tipo di impegno (toccalo per il dettaglio), previsioni toccando il riquadro del meteo. Formati medio, grande e pagina intera; con il parametro 1, 3 (medio) e 4, 5, 6 (grande) i disegni di prima. Schermata di blocco, Live Activity "Prossimo impegno", pulsante nel Centro di Controllo
- `DaFare/` – widget delle cose da fare, in una lista sola con le urgenti in cima (tocca una voce per leggere il dettaglio dentro il widget) e filtri per tipo. Colori della Dashboard, sempre chiari. Formati piccolo, medio, grande e pagina intera. Le voci spuntate vanno nel file `todo-fatti.json` del gist (serve un token GitHub "Gists" salvato dal pannello), così il riepilogo non le ripropone
- `Acquisti/` – mini Dashboard acquisti con cinque pagine e tasti in basso: Home, Ordini (materie prime e imballi in ordine di urgenza, scheda dell'articolo con grafico), Arrivi (merce e container, con la scheda del container), Scadenze (contratti, offerte, bandi, disdette), Analisi (consumi e budget). Cambio euro dollaro nella Home. Colori della Dashboard, sempre chiari. Formati piccolo, medio, grande e pagina intera
- `Calcolo/` – prezzo al kg di un prodotto glassato, in euro o in dollari, trasformato in euro al kg senza il ghiaccio. Tasti per prezzo, glassatura e valuta; toccando un valore si scrive il numero preciso. Il cambio è quello che il widget Acquisti ha già sul telefono. Formati piccolo, medio e grande

Gli indirizzi dei dati non sono nel codice: si inseriscono una volta dal pannello di ogni script (tocca ▶).

`pacchetti/` – Acquisti, DaFare, Calendario e Calcolo pronti da importare in Scripting (da rifare a ogni nuova versione).
