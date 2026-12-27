<p align="center">
  <img src="./src/img/tongue-logo.webp" alt="Tongue" width="300">
</p>

# Tongue · Tech News

**[Apri la demo su Netlify ↗](https://tongue-tech-news-lm.netlify.app/)**

Tongue raccoglie in un’unica pagina le ultime notizie pubblicate su Hacker News. Per ogni titolo puoi vedere la fonte, la data e l’ora di pubblicazione e il numero di commenti. Seleziona il titolo per leggere l’articolo oppure il fumetto per aprire la discussione su Hacker News.

Ho sviluppato l’applicazione per il **Project Work di JavaScript Advanced di start2impact**. L’obiettivo era rendere rapida la consultazione delle notizie tecnologiche da smartphone, lasciando al lettore la scelta di quando caricare altri contenuti.

## Come provarla

1. Apri la [demo](https://tongue-tech-news-lm.netlify.app/). L’app richiede le prime 10 notizie.
2. Scorri fino a **Stories displayed** e seleziona **Load more**. Le nuove notizie si aggiungono sotto le precedenti, senza ricaricare la pagina.
3. Apri una discussione dal contatore dei commenti. Il collegamento si apre in una nuova scheda e puoi tornare all’elenco senza perdere il punto di lettura.

L’interfaccia è in inglese per coerenza con i titoli, prevalentemente in inglese, che l’app conserva nella lingua originale. Per il pubblico italiano, le date seguono l’ordine giorno/mese/anno e gli orari il fuso `Europe/Rome`, con il passaggio automatico tra ora solare e legale.

## Tecnologie utilizzate

| Ambito | Strumenti e utilizzo |
| --- | --- |
| Interfaccia | HTML5 per la struttura, CSS per il layout responsive e JavaScript ES6+ per aggiornare la pagina. |
| Richieste e dati | Fetch API, `async/await` e `Promise.allSettled()` per caricare le notizie in parallelo. `Intl.DateTimeFormat` per date e orari. |
| Sviluppo e build | npm gestisce le dipendenze. Vite serve i moduli ES durante lo sviluppo e genera la build di produzione. |
| Verifiche | Vitest esegue i test, jsdom simula il DOM e V8 misura la copertura del codice. |
| Immagini | Sharp converte le immagini originali in WebP. |
| Versionamento e pubblicazione | Git e GitHub mantengono la cronologia del progetto. Netlify pubblica il sito. |

## Come funziona il caricamento

Ho scelto la **Fetch API** del browser perché per ottenere l’elenco e i dettagli delle notizie dalle [API ufficiali di Hacker News](https://github.com/HackerNews/API) bastano richieste GET con risposte JSON. Il modulo `api.js` controlla lo stato HTTP con `response.ok` e interrompe le richieste troppo lente con `AbortController`. Questo evita di aggiungere una libreria HTTP come Axios. L’app non richiede chiavi API né un server applicativo dedicato.

| Fase | Operazione |
| --- | --- |
| Apertura | Recupera da [newstories.json](https://hacker-news.firebaseio.com/v0/newstories.json) l’elenco ordinato degli identificativi e lo conserva in memoria. |
| Primo gruppo | Seleziona i primi 10 ID e richiede in parallelo i dettagli di ciascuno tramite `item/{id}.json`. [Esempio di risposta](https://hacker-news.firebaseio.com/v0/item/27933223.json) |
| Visualizzazione | Attende le risposte con `Promise.allSettled()` e mostra le notizie valide nell’ordine iniziale, anche se le risposte arrivano in ordine diverso. |
| Load more | Seleziona i 10 ID successivi dalla stessa lista. Finché il caricamento è in corso, ignora ulteriori richieste. Alla fine della lista nasconde il pulsante. |

Conservare la lista iniziale evita che le nuove pubblicazioni spostino i risultati mentre il lettore scorre la pagina. Per aggiornare l’elenco delle ultime notizie basta ricaricare la pagina.

### Se una richiesta fallisce

Ogni richiesta ha un limite di 10 secondi, gestito con `AbortController`. Se fallisce il recupero della lista o di tutti gli articoli di un gruppo, **Try again** permette di riprovare senza saltare quel gruppo.

Se alcune richieste falliscono, l’app mostra comunque le notizie valide. Il contatore distingue gli articoli visualizzati dalle richieste fallite e dai contenuti esclusi, come le notizie eliminate. Per questo un gruppo di 10 ID può produrre meno di 10 articoli.

## Struttura del codice

| Modulo | Responsabilità |
| --- | --- |
| [main.js](./src/js/main.js) | Avvia il primo caricamento, collega i pulsanti alle azioni e aggiorna i messaggi di stato. |
| [api.js](./src/js/api.js) | Esegue le richieste HTTP, controlla le risposte e gestisce i tempi di attesa. |
| [newsManager.js](./src/js/newsManager.js) | Conserva la lista degli ID, seleziona il gruppo successivo e impedisce caricamenti simultanei. |
| [newsFactory.js](./src/js/newsFactory.js) | Convalida i dati e crea un oggetto uniforme per ogni notizia, con data e collegamenti pronti per la visualizzazione. |
| [ui.js](./src/js/ui.js) | Crea gli elementi della pagina e aggiorna elenco, pulsanti e avvisi. |

### Design pattern utilizzato · Factory Function

Hacker News restituisce dati che possono variare da una notizia all’altra. Un articolo può avere un collegamento esterno, mentre una domanda della community può avere soltanto una pagina di discussione. Se ogni componente dell’interfaccia dovesse gestire questi casi, le regole per costruire i collegamenti sarebbero distribuite in più punti.

Ho quindi concentrato la creazione delle notizie nella **Factory Function** [`createNews(data)`](./src/js/newsFactory.js). La funzione controlla i dati ricevuti e restituisce un oggetto con una struttura uniforme oppure `null` se la notizia va esclusa.

| Dato ricevuto | Decisione della factory |
| --- | --- |
| Titolo con spazi iniziali o finali | Rimuove gli spazi e conserva il titolo originale. |
| URL assente o con protocollo diverso da HTTP e HTTPS | Usa come destinazione la discussione su Hacker News. |
| Numero di commenti assente | Imposta il conteggio a zero. |
| Data in secondi Unix | La converte in millisecondi e la formatta secondo il fuso orario di Roma. |
| Notizia eliminata, titolo vuoto o data non valida | Restituisce `null`. |

Per esempio, se la notizia con ID `101` non contiene un URL, la factory assegna a `url` il valore `https://news.ycombinator.com/item?id=101`. Il modulo `ui.js` può quindi usare sempre `news.url` per creare il collegamento del titolo.

Questa separazione permette di verificare le regole di creazione [nei test della factory](./tests/newsFactory.test.js) usando dati simulati, senza contattare Hacker News né creare una pagina HTML.

## Accessibilità e gestione dei contenuti

- L’[HTML](./index.html) include un collegamento per saltare direttamente alle notizie. Il [CSS](./src/css/style.css) rende visibile il focus da tastiera e rispetta la preferenza per le animazioni ridotte.
- I messaggi di stato e gli avvisi comunicano aggiornamenti ed errori anche a chi usa un lettore di schermo.
- L’app inserisce i titoli con `textContent` e accetta solo URL HTTP o HTTPS. Se un articolo non ha un indirizzo valido, il titolo rimanda alla discussione su Hacker News.
- I collegamenti esterni usano `rel="noopener noreferrer"`.

## Avvio in locale

Servono Git, Node.js e npm. Il progetto è stato provato con Node.js 24. Per caricare le notizie è necessaria una connessione a Internet.

```bash
git clone https://github.com/Pendrhagon/tongue-tech-news.git
cd tongue-tech-news
npm ci
npm run dev
```

Apri nel browser l’indirizzo locale indicato da Vite.

| Comando | Risultato |
| --- | --- |
| `npm test` | Esegue i [test automatici](./tests) con Vitest. |
| `npm run coverage` | Misura la copertura dei moduli JavaScript con V8. |
| `npm run build` | Genera la versione di produzione nella cartella `dist`. |
| `npm run preview` | Avvia l’anteprima locale dopo la build. |

### Controlli durante lo sviluppo

In Visual Studio Code, **Prettier** uniforma la formattazione e **SonarQube for IDE** (già SonarLint) segnala possibili problemi tramite l’analisi statica del codice. Entrambe le estensioni sono facoltative. I comandi npm per test, copertura e build funzionano anche senza di esse.

## Verifiche e pubblicazione

**Test automatici.** Nella verifica della versione inglese sono passati 145 test distribuiti in 5 file. La copertura misurata sui moduli `src/js/**/*.js` è del 100% per istruzioni, rami, funzioni e righe. I test includono risposte non valide, errori di rete, caricamenti successivi e aggiornamenti del DOM con jsdom.

**Prove responsive con Chrome DevTools.** Ho utilizzato la modalità dispositivo di Chrome DevTools per simulare schermi da smartphone (320 × 700 e 390 × 802 pixel) e tablet (768 × 1024 e 1024 × 768 pixel). Ho controllato la leggibilità dei titoli, la disposizione dei link ai commenti e la posizione del pulsante **Load more** alle diverse larghezze.

**Prove manuali.** Ho verificato il passaggio da 10 a 20 notizie nell’anteprima locale in inglese. Su uno smartphone Redmi 13 ho controllato anche la leggibilità del footer della versione precedente in presenza del badge di Netlify.

**Prestazioni.** Lo [script di ottimizzazione](./scripts/optimize-images.js) usa Sharp per convertire logo e immagine di apertura da PNG a WebP. Il browser riceve subito l’indicazione di precaricare l’immagine di apertura con priorità alta.

| Lighthouse Mobile | Prestazioni | Accessibilità | Best practice | SEO |
| --- | ---: | ---: | ---: | ---: |
| Demo in inglese su Netlify · 27 dicembre 2026 | 96 | 100 | 100 | 100 |

Ho eseguito la prova sulla [demo pubblica](https://tongue-tech-news-lm.netlify.app/) in Chrome in incognito, con Lighthouse in modalità Navigation e profilo Mobile. Il primo contenuto è apparso dopo 1,0 s (FCP) e il contenuto più grande visibile dopo 2,8 s (LCP). Lo Speed Index è stato di 1,1 s, il tempo totale di blocco (TBT) di 40 ms e il Cumulative Layout Shift (CLS) di 0,021. I valori si riferiscono a una singola prova di laboratorio e possono variare tra esecuzioni.

**Distribuzione.** Netlify è collegato al ramo `main` di GitHub. A ogni push esegue `npm run build` e pubblica il contenuto di `dist` se la build riesce.

## Limiti e sviluppi possibili

La lista riflette le pubblicazioni di Hacker News senza filtri editoriali. Può quindi includere anche promozioni o argomenti lontani dalla tecnologia. Un possibile sviluppo è offrire filtri facoltativi per fonte o parola chiave, mantenendo disponibile l’elenco originale.

---

**[Leonardo Mallozzi](https://github.com/Pendrhagon)** · Progettazione e sviluppo
