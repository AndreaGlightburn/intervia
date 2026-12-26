# Audit P0 — 26/12/2026 (Intervia 3.2.1 → 3.3.0, api 2.3.0 → 2.3.1)

## Architettura rilevata
- App: un solo `index.html` (JS senza framework) su GitHub Pages + `sw.js`. Report PDF (jsPDF + autotable), Excel (ExcelJS), CSV generati nel browser dai dati grezzi.
- Server: `server/api.php` (PHP 8, SQLite in `cache/`), su Aruba. Raccolta `a=collect` chiamata da cron-job.org ogni 10 min. Chiavi per persona (gestori/lettori/cron).
- Tabelle: `recs` (registrazioni), `obs` (un movimento per riga, PK rec_id+day+train+station_id+kind, upsert che non sovrascrive i definitivi), `cov` (letture per giorno, buco massimo).
- Test: `tests/` (Node: unit su funzioni estratte da index.html, smoke jsdom, dati STIE) + harness PHP locale.
- Non esistono AGENTS.md né uno schema "corse/eventi/log acquisizioni": il modello è movimento-centrico.

## Difetti trovati
1. **Doppioni dopo mezzanotte e date fuori periodo (es. 28/11 con periodo dal 29/11).** Nella finalizzazione di una registrazione di stazione la riga dall'andamento del treno prendeva il giorno di *partenza del treno* (`day_of($d)`), non quello del passaggio: un treno partito prima di mezzanotte e passato dopo creava una seconda riga col giorno precedente, mentre la riga del tabellone veniva chiusa dopo 6 ore con l'ultima previsione. Effetto: movimento contato due volte, una data fuori periodo, una delle due con dato da tabellone. **Corretto** in api 2.3.1 (la riga finale usa il giorno della riga del tabellone) e, per lo storico, nell'app (`recNormalize`: dedup per orario previsto, giorno ricalcolato in Europe/Rome, filtro sul periodo). Nessuna migrazione distruttiva sul DB.
2. **PDF da ~27 MB**: i grafici erano inseriti come PNG senza compressione. Con la compressione 'FAST' di jsPDF, sulla stessa fixture: stazione 26,97 MB → 0,56 MB; treno 11,16 MB → 0,22 MB. Testo selezionabile invariato.
3. **Previsioni del tabellone contate come ritardo reale**: un movimento chiuso dopo 6 ore senza andamento teneva l'ultima previsione del tabellone ed entrava nella puntualità. Ora è "Uc" (fuori dalla puntualità, mostrato a parte).
4. Copertura: un giorno di raccolta oltre la fine (la raccolta prosegue un giorno per chiudere i definitivi) poteva aggiungere una riga di copertura fuori periodo: ora `cov_mark` registra solo i giorni del periodo.

## 4/12/2026
Il picco di soppressioni coincide con lo sciopero nazionale del trasporto ferroviario dalle 21:00 del 3/12 alle 21:00 del 4/12 (avviso RFI del 3/12/2026, Gruppo FS, Italo, Trenord). Coincidenza documentata, **non** attribuzione causale verificata sui singoli treni: va registrata come evento (funzione "eventi" prevista in P2) senza toglierla dal dato integrale.

## Lacune rispetto alla specifica (dati non presenti nella fonte attuale)
- **A — movimenti attesi da orario indipendente**: non acquisiti (servirebbe un GTFS/orario ufficiale Trenord/RFI). Puntualità su A, intervallo prudenziale e copertura su A = N/D.
- Identificatore stabile di corsa, versioni/revisioni di orario, data di esercizio separata nelle registrazioni di stazione: non presenti; si usa la chiave composta del §1 di SPEC.md.
- Percorso programmato per filtrare "destinazioni raggiungibili" (direttrice pendolare): il tabellone dà solo origine e destinazione finale; servirebbe l'andamento (fermate) salvato per ogni movimento o un orario indipendente. Non usare la destinazione finale come direttrice.
- Ritardo in secondi: la fonte dà minuti.
- Log tecnico delle acquisizioni (tempi di risposta, record per poll): c'è solo `cov` + `last_err`.

## Rischi
- ViaggiaTreno non ufficiale: formati e disponibilità possono cambiare; nessuna richiesta aggiuntiva introdotta.
- Cambio di definizione (Uc) → la puntualità tradizionale 3.3.0 può differire leggermente dai PDF ≤ 3.2.1 (documentato nel report, "Metodo e limiti").
- Regressione sui due report reali (sez. 9.2 della specifica) **non ancora eseguita**: servono i CSV grezzi delle due registrazioni (Albairate-Vermezzo e Milano Centrale) scaricati dall'app.
