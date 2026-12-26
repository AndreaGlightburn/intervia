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

## Regressione sul report reale di Albairate-Vermezzo (26/12/2026, sez. 9.2)
Su PDF 3.3.0 e CSV dello stesso pomeriggio (periodo 29/11/2026–26/02/2027, raccolta in corso):
- Movimenti definitivi 5.410 e soppressi 278 — **coincidono** con il PDF 3.2.1 della specifica. Puntualità tradizionale 91,2% (4.645/5.095), effettiva 86,5% (4.645/5.373), media 2,2 min, mediana 1, p90 5, oltre 15 min 100 — coincidono con la tabella della sez. 1.
- 2 doppioni tolti (treni dopo mezzanotte); nessuna data 28/11 nei dati; 4/12: 120 soppressi su 278 (coincide).
- Partenze 07:00–09:00: 366 definitive, 19 soppressi (coincide); puntualità sui circolati misurati 71,1% (243/342) contro il 71,5% stimato, effettiva 67,3% (243/361) contro 67,8%: la differenza viene dai 5 movimenti con esito ignoto (U), che la stima della specifica contava fra i circolati.
- Filtro testuale "destinazione Milano" nelle partenze 07–09: 181 movimenti (coincide), 11 soppressi contro 13 stimati; filtro non affidabile come direttrice, da sostituire (vedi lacune).
- Il CSV di Milano Centrale non è ancora stato fornito.
- Correzione emersa: il conteggio dei movimenti provvisori nel PDF era calcolato sui soli definitivi (sempre 0); corretto in 3.3.1.

## Regressione sul report reale di Milano Centrale (26/12/2026)
- Definitivi 17.560 (17.553 nel PDF della specifica, raccolta proseguita), soppressi 229 (coincide), puntualità tradizionale 73,8% (12.750/17.276), effettiva 72,8% (12.750/17.505), media 5,5, mediana 3, p90 12 — coincidono con la sez. 1.
- Oltre 15 min: 1.157 contro 1.165: differenza dovuta ai 29 doppioni tolti (treni dopo mezzanotte) e ai 10 movimenti ora classificati Uc (solo previsione del tabellone).
- 4/12: 143 soppressi su 229 (62,4%, coincide). Nessuna data fuori periodo, nessun doppione residuo.
- **Difetto trovato**: 937 movimenti con categoria vuota (soprattutto Frecciarossa: 9588, 9552, 9612…), perché l'andamento del treno, che per questi treni non ha categoria, sovrascriveva con un testo vuoto quella letta dal tabellone. Effetto solo sulle etichette (e su eventuali confronti per categoria), non su conteggi o ritardi. Corretto in api 2.3.2 (testo vuoto non sovrascrive) e nell'app 3.3.2 (categoria vuota riempita con la più frequente dello stesso numero di treno nel periodo).
- Osservazione da non interpretare come causa: i movimenti che avevano perso la categoria sono quasi tutti in ritardo (5,7% puntuali), quindi il difetto colpiva soprattutto treni finalizzati dall'andamento dopo un ritardo; un confronto per categoria fatto prima della correzione sarebbe stato distorto.
