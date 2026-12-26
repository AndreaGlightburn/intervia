# Intervia — definizioni vincolanti dell'osservatorio ritardi

Versione motore KPI: **1.0** (Intervia 3.3.0, api 2.3.1). Fonte della specifica: "INTERVIA — Specifica tecnica per l'osservatorio delle prestazioni ferroviarie" v1.0 del 26/12/2026.
Il calcolo è in un solo punto: `kpiEngine()` in `index.html`. PDF, Excel, CSV e app lo usano tutti; nessuna formula è duplicata.

## 1. Universo e chiavi
- **Movimento** = arrivo o partenza di un treno in una stazione. Arrivo e partenza dello stesso treno sono due movimenti distinti (non doppioni). I report di stazione contano movimenti, non corse.
- **Chiave di un movimento**: (registrazione, numero treno, codice stazione, tipo, orario previsto). Il numero del treno da solo non identifica una corsa.
- **Giorno**: stazioni = data civile (Europe/Rome) dell'orario previsto nella stazione; treni = giorno di partenza dall'origine (data di esercizio). Gli istanti sono salvati in millisecondi UTC.
- Prima di ogni calcolo `recNormalize()` toglie i doppioni della stessa chiave (tiene: definitivo > soppressione > orario reale > ritardo dichiarato > tabellone) e i movimenti fuori dal periodo `[inizio, fine]` della registrazione.

## 2. Esiti
| Codice | Esito | Regola (`outcome()`) |
|---|---|---|
| P | provvisorio | `final = 0` — escluso da ogni calcolo |
| S | soppresso confermato | `final = 1` e `cancelled = 1` (totale, parziale con effetto sulla fermata, fermata soppressa; sottotipo in `note`) |
| U | esito ignoto | `final = 1`, non soppresso, `delay` nullo |
| Uc | circolato, ritardo non confermato | `final = 1`, `delay` noto ma `src = tabellone` (solo ultima previsione) |
| C | circolato, ritardo valido | `final = 1`, `delay` noto, `src` = `reale` (orario reale letto) o `stima` (ritardo finale dichiarato) |

Gerarchia delle fonti del ritardo: orario reale − previsto > ritardo finale dichiarato > ignoto. L'ultima previsione del tabellone non è un orario reale.
"Assenza di rilevazione" non equivale a soppresso; un provvisorio non equivale a ritardo zero.

## 3. Grandezze e KPI
- C, Uc, S, U come sopra; **N = C + S**; **A** (attesi da orario indipendente) = **non disponibile** con la fonte attuale → i denominatori sono "movimenti rilevati con esito noto".
- Ritardo firmato = reale − previsto (minuti interi, granularità della fonte). Per le statistiche si usa max(0, ritardo). Le partenze in anticipo sono contate a parte.
- P(t) = movimenti in C con ritardo ≤ t; L(t) = movimenti in C con ritardo > t. Soglia predefinita t = 5; soglie disponibili 1, 3, 5, 10, 15, 30, 60.

| KPI | Formula |
|---|---|
| Puntualità tradizionale | P(5)/C |
| Puntualità effettiva | P(5)/N |
| Soppressi su N | S/N |
| In ritardo su N | L(5)/N |
| Circolazione su N | C/N |
| Ritardi gravi | L(15)/C |
| Disponibilità del servizio | (C+Uc)/(C+Uc+S) |

Identità: P(5) + L(5) + S = N. Denominatore zero → **N/D** (mai 0% o 100%). Ogni percentuale nei report mostra numeratore/denominatore.
Statistiche su C: media, mediana, p90/p95/p99 con **nearest rank** (valori ordinati, indice ceil(p·n), base 1), massimo, minuti totali (somma sui movimenti, non minuti dei passeggeri), oltre 5/15/30/60.
Aggregazioni: sempre sommando numeratori e denominatori, mai media di percentuali.

## 4. Campione, fasce, calendario
- Campione su N: < 5 insufficiente (non classificato), 5–19 preliminare, ≥ 20 informativo. Le righe piccole restano visibili, in grigio.
- Fasce orarie sull'orario previsto, intervalli semichiusi [inizio, fine) in ora italiana: 06–09, 07–09, 12–14, 17–20, notte 21–06.
- Ritardo cronico: C ≥ 10 e almeno metà dei C oltre 5 minuti.
- Tipi di giorno: feriale / sabato / domenica-festivo secondo il calendario italiano (`dayType`, Pasqua e Pasquetta calcolate).

## 5. Copertura
Copertura tecnica per giorno: regolare se nessun intervallo fra due letture supera 40 minuti (`COV_GAP`), altrimenti con interruzioni; assente se nessuna lettura. Si conta solo nei giorni del periodo.

## 6. Limiti dichiarati
Fonte ViaggiaTreno non ufficiale; report = elaborazione indipendente, non certificata. Nessuna causa è attribuita ai ritardi. Un treno soppresso che non compare mai sul tabellone non può essere contato.
