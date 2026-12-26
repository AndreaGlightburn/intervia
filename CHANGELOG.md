# Changelog

## 3.3.0 — api 2.3.1 (26/12/2026) — Osservatorio, fase P0 + P1 (report)
- Motore KPI unico (`kpiEngine`, versione 1.0) con esiti C / Uc / S / U, N = C + S, puntualità tradizionale ed effettiva, soppressi e ritardi su N, ritardi gravi, p90/p95/p99 nearest rank, minuti totali, partenze in anticipo, N/D per denominatori zero, giudizio sul campione.
- Pulizia dati prima dei calcoli (`recNormalize`): doppioni dei treni passati dopo mezzanotte, giorno in ora italiana, periodo rispettato.
- PDF: cruscotto "Qualità del servizio" con numeratori/denominatori, barra al 100% degli esiti, fasce orarie [06-09, 07-09, 12-14, 17-20, notte], mappa ora × giorno della settimana, classifica treni per puntualità effettiva con segnale di ritardo cronico, **spiegazione di tutte le voci** e "Metodo e limiti"; grafici compressi (circa 48 volte più leggero).
- Excel: riepilogo con N, puntualità effettiva/tradizionale, p90; colonna "Esito"; nel foglio Legenda la spiegazione delle voci, le colonne del CSV e il metodo.
- CSV: colonne nuove in fondo (data ISO, istanti ISO UTC, ritardo non negativo, esito, sottotipo soppressione), protezione dalle formule sulle celle di testo.
- api 2.3.1: la riga definitiva di un movimento di stazione mantiene il giorno del passaggio (niente più doppioni dopo mezzanotte); copertura registrata solo nei giorni del periodo.
- Rollback: ricaricare `index.html`/`sw.js` della 3.2.1 e `api.php` 2.3.0; nessuna modifica di schema nel database.
