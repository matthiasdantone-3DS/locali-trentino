# Locali Trentino

Sito online: https://locali-trentino-ox33xs.freebuff.site — sito di controllo del progetto.

Sistema per trovare bar, ristoranti e locali della provincia di Trento senza sito web (o con un sito datato), preparare una demo del nuovo sito, inviare l'email solo dopo l'approvazione di Matthias e, se il locale risponde sì, consegnare sito definitivo, file, spiegazione e video demo.

- Sito di controllo (online): https://locali-trentino-ox33xs.freebuff.site
- Anteprima: https://locali-trentino-ox33xs-preview.freebuff.site

## Come funziona

1. **Trova locali**: i dati arrivano da OpenStreetMap (Overpass API), solo fonti pubbliche e gratuite. Nome, indirizzo, comune, telefono ed email sono quelli pubblicati su OSM. Il pulsante "Cerca nuovi locali" interroga la provincia di Trento e controlla i siti esistenti (HTTPS, viewport per telefono, anno di copyright, sito in costruzione, tecnologia vecchia). Il database online è già caricato con 212 locali da OpenStreetMap; il pulsante ne aggiunge altri.
2. **Demo**: ogni locale ha una demo pubblica a `/demo/<slug>` con nome, segnaposto per la foto, menu/servizi, orari, indirizzo con mappa e contatti. La demo mostra anche la **carta fedeltà**: nome del locale, colore, caselle dei timbri (esempio: 3 timbri su 10), premio e QR verso `/tessera/<slug>`. Menu, testi e orari non presenti in OSM sono segnati come **esempio**.
3. **Approvazione**: il pannello è protetto da accesso Freebuff. Il primo account che entra diventa proprietario (Matthias). Da `/locali/<slug>` si vedono la demo e il testo dell'email; l'invio parte solo dopo il clic su "Approva e invia email".
4. **Invio email**: l'email parte con mittente `Matthias Dantone <dantonematthias@icloud.com>` tramite Brevo (API HTTP, funziona nel cloud). Serve una API key di Brevo e verificare l'indirizzo iCloud come mittente.
5. **Risposta sì**: Matthias segna "Ha detto sì". Il sistema rende disponibile il sito definitivo a `/sito/<slug>`, lo ZIP con `index.html` e `spiegazione.txt`, la spiegazione semplice e il video demo (registrazione animata generata nel browser).
6. **Tessera fedeltà**: per ogni locale si può creare una tessera fedeltà digitale con timbri, nome, iniziali e colore del locale. Nella demo c'è la carta fedeltà visibile (con il prezzo mensile impostato nel pannello) e nell'email di proposta c'è la riga con il prezzo. L'email elenca anche i servizi che il sito include (sito veloce da telefono con menu, orari, contatti, mappa, pulsante per chiamare e per le indicazioni, tessera fedeltà) e chiede al locale cosa si potrebbe aggiungere al suo sito.

## Tessera fedeltà digitale

- **Creazione nel pannello**: nella scheda di ogni locale c'è la sezione «Tessera fedeltà digitale» con il pulsante «Crea tessera fedeltà». Si scelgono numero di timbri (1–30, esempio 10), premio finale (esempio «Caffè gratis») e colore del locale. Il pannello mostra l'anteprima e il link da mostrare al locale.
- **Pagina pubblica del cliente**: `/tessera/<slug>` è la tessera da aprire sul telefono. Mostra nome del locale, iniziali, colore, caselle dei timbri e il QR con il link alla tessera. Non serve l'accesso per vederla.
- **Timbro a ogni visita**: il titolare apre la stessa pagina con il proprio accesso Freebuff (lo stesso del pannello) e preme «Aggiungi timbro». Quando i timbri sono completi compare il premio e si può azzerare la tessera per iniziare un nuovo giro. Le funzioni che cambiano i timbri sono protette dall'accesso del pannello e dalla stessa origine.
- **Prezzo mensile**: si imposta dalla home del pannello, nella sezione «Prezzo mensile tessera fedeltà». Il valore iniziale è `29 €/mese` ed è di esempio: Matthias lo cambia quando vuole. Il prezzo compare nella demo del locale e nel testo dell'email di proposta.
- **Apple Wallet**: il pass nativo per Apple Wallet (file `.pkpass`) non si può generare senza i certificati Apple. Serve un account **Apple Developer Program** (a pagamento), un Pass Type ID con certificato e chiave privata, il certificato WWDR di Apple e le immagini del pass. Finché questi certificati non sono collegati, la tessera è una pagina web con QR, che si apre sul telefono. Per aggiungere il pass nativo in futuro serviranno i certificati come segreti di Sites e una rotta dedicata.

## Cosa serve da Matthias (una volta sola)

### 1. Collegare l'invio email (Brevo, gratis)

Senza questo passaggio il pannello funziona, ma l'invio email dà un messaggio chiaro di errore.

1. Creare un account gratuito su https://www.brevo.com (piano free, 300 email al giorno).
2. In Brevo → **Senders & IP / Mittenti** aggiungere e verificare `dantonematthias@icloud.com` (arriva una email di conferma su iCloud).
3. In Brevo → **SMTP & API / API Keys** creare una nuova API key.
4. In Freebuff, nella sezione **Sites → Secrets** del sito, aggiungere il segreto `BREVO_API_KEY` con quella chiave.
5. Facoltativo: `MAIL_FROM` (se manca si usa `dantonematthias@icloud.com`).

La chiave non va mai scritta nel codice o nella repository.

### 2. Prendere possesso del pannello

Aprire https://locali-trentino-ox33xs.freebuff.site e fare clic su **Accedi con Freebuff** con il proprio account. Il primo account che entra diventa il proprietario del pannello.

## Sicurezza

- Pannello e API sono protetti da Sign in with Freebuff; solo il primo account (Matthias) può scrivere.
- Le richieste che cambiano dati richiedono la stessa origine.
- La chiave Brevo sta solo nei Secrets di Sites.
- `.dev.vars` (solo per test locale) e le cartelle di build non sono versionate.

## Sviluppo locale

```bash
npm install
npm run dev
```

Per il test locale del pannello si può creare `.dev.vars` (non versionato) con `APP_ORIGIN=http://localhost:3000`, `ALLOW_LOCAL_ADMIN=1`, `FREEBUFF_CLIENT_ID=...`. Il bypass funziona solo su host locali o di anteprima della VM, mai in produzione.

## Struttura

- `app/page.tsx`, `app/Dashboard.tsx`: elenco locali, filtri, ricerca OpenStreetMap.
- `app/locali/[slug]/`: scheda locale, demo, approvazione, risposta, consegna, tessera fedeltà (`LoyaltyPanel.tsx`).
- `app/locali/[slug]/VideoDemo.tsx`: genera il video demo (canvas + MediaRecorder).
- `app/tessera/[slug]/`: pagina pubblica della tessera fedeltà con QR e timbri; per il titolare mostra i pulsanti per aggiungere o azzerare i timbri.
- `app/demo/[slug]/route.ts`, `app/sito/[slug]/route.ts`: demo pubblica e sito definitivo.
- `app/api/`: ricerca (`discover`), invio (`approve`), risposta (`reply`), ZIP (`download`), dati video (`video-data`), tessera fedeltà (`venues/<slug>/loyalty`, `venues/<slug>/loyalty/stamp`) e prezzo mensile (`settings/loyalty`).
- `app/LoyaltyPriceForm.tsx`: imposta il prezzo mensile della tessera dalla home del pannello.
- `lib/siteHtml.ts`, `lib/venueContent.ts`: template del sito e contenuti di esempio.
- `lib/loyalty.ts`: tessera fedeltà, iniziali, colore, prezzo mensile e QR (`qrcode-generator`).
- `lib/letter.ts`: testo email e invio con Brevo.
- `lib/overpass.ts`: ricerca su OpenStreetMap e controllo siti datati.
- `lib/db.ts`, `lib/admin.ts`: database D1 e proprietà del pannello.
- `lib/zip.ts`: creazione ZIP senza dipendenze.
- `data/venues.seed.json`: locali iniziali da OpenStreetMap. Il database online è già caricato con 212 locali reali della provincia (30 con sito datato, 93 con email pubblica); il pulsante "Cerca nuovi locali" ne aggiunge altri. Per rigenerare il file: `npm run seed`.

Licenza dati: © autori OpenStreetMap, ODbL.
