# Fonti dei dati di Intervia

Inventario dei servizi esterni usati, con condizioni d'uso, limiti e rischi.
**Ultima verifica delle condizioni: 28/11/2026.** Ricontrollare almeno ogni sei mesi e prima di una diffusione pubblica.

Intervia è un progetto personale, gratuito, senza pubblicità né account. Nessuna fonte è aggirata (niente quote superate, niente blocchi elusi).

| Fonte | Usata per | Chi la chiama | Condizioni (sintesi) | Rischio |
|---|---|---|---|---|
| **Transitous** — api.transitous.org | percorsi, tabelloni, corse, ricerca fermate | app (browser) | Servizio di volontari per app libere, "best effort", può essere sospeso a chiunque. Richiede un **link visibile a https://transitous.org/sources/** e il rispetto delle attribuzioni delle fonti (OpenStreetMap). Per un uso pesante: contattarli. Registra IP e richieste nei log. Pagine: https://transitous.org/api/ · https://transitous.org/privacy | Medio: dipendenza principale, nessuna garanzia. |
| **Photon** (komoot) — photon.komoot.io | ricerca indirizzi e vie | app | API pubblica dichiarata **solo per demo e test**, senza garanzie di disponibilità; uso intenso rallentato. Riserva: ricerca di Transitous. Pagina: https://photon.komoot.io | Medio-alto: può smettere o limitare. Alternativa futura: istanza propria o altro geocoder. |
| **OpenStreetMap — tile** — tile.openstreetmap.org | mappa per scegliere un punto | app | Policy delle tile: URL ufficiale https, Referer valido (il browser lo invia), attribuzione visibile, niente uso massiccio o scaricamento in blocco. Consigliato il link "fixthemap". https://operations.osmfoundation.org/policies/tiles/ | Basso con l'uso attuale (mappa aperta solo su richiesta). |
| **Overpass API** — overpass-api.de, kumi.systems, private.coffee | elenchi linee di una città | app e api.php | Indicazione pubblica: per un uso regolare, circa 100 richieste e 10 MB al giorno per applicazione. api.php tiene in cache le risposte fino a 180 giorni. https://wiki.openstreetmap.org/wiki/Overpass_API | Basso-medio: rispettare la cache, non aggiungere chiamate periodiche. |
| **ViaggiaTreno** (RFI/Trenitalia) — viaggiatreno.it | tabelloni treni, ritardi, andamento treno, registrazioni ritardi | api.php | Interfaccia **non ufficiale e non documentata** per terzi; nessuna condizione pubblicata per l'uso da app esterne. Può cambiare formato senza preavviso. | **Alto**: è la fonte più fragile e la raccolta la interroga regolarmente. Tenere basso il carico (cache 50–120 s, massimo 30 registrazioni, una raccolta ogni 10 minuti). |
| **RFI — Infomobilità** — rfi.it | avvisi di circolazione | api.php | Pagine pubbliche lette e riassunte; nessuna API ufficiale. | Medio: cambi di pagina rompono la lettura. |
| **MIT — scioperi** — scioperi.mit.gov.it | calendario scioperi | api.php | Pubblicazione istituzionale consultabile; nessuna API ufficiale. | Medio: come sopra. |
| **unpkg** (CDN npm) | Leaflet 1.9.4; jsPDF 2.5.2, jspdf-autotable 3.8.4, ExcelJS 4.4.0 (solo quando si scarica un report) | app | Librerie open source. Caricate con **firma di integrità (SRI)**: se il file cambiasse, il browser lo rifiuta. | Basso. |

## Attribuzioni mostrate nell'app
Informazioni → Fonti dei dati: Transitous (con link alle fonti), OpenStreetMap (ODbL, con link per segnalare errori), Leaflet, ViaggiaTreno, RFI, MIT. Ogni dato dei tabelloni indica se è programmato, in tempo reale o non ancora disponibile.

## Regole del progetto
- Non mostrare mai dati stimati come reali: "programmato", "non ancora partito", "≈ stimato", "ultimo dato del tabellone" restano visibili.
- Non aumentare la frequenza della raccolta sotto i 10 minuti né il numero massimo di registrazioni senza rivalutare il carico su ViaggiaTreno.
- I risultati delle registrazioni non sono statistiche ufficiali: valgono per il periodo e le stazioni o i treni registrati, con la copertura indicata nel report.

## Bus urbani di Busto Arsizio (STIE) — aggiunto in 3.1.0 (29/11/2026)
- **Fonte:** file KML delle linee urbane (V201–V205, V211) dalla pagina Open Data dell'Agenzia TPL Como, Lecco e Varese: https://www.tplcomoleccovarese.it/atpcolc/zf/index.php/servizi-aggiuntivi/index/index/idtesto/131 (file caricati a mano da Andrea, la pagina non è raggiungibile in automatico).
- **Contenuto:** percorsi e fermate (con codice). **Niente orari.** Convertiti in `data/stie-busto.json` con `tools/kml_stie.py`.
- **Licenza:** da verificare sulla pagina dell'Agenzia (non letta direttamente); citata come fonte nell'app (Info e pagina fermata).
- **Orari:** non disponibili in formato aperto. Esiste un dataset NeTEx STIE (con orari) sul Punto di Accesso Nazionale MIT/CCISS (asset 132021), licenza non indicata: possibile fonte futura. BustoBus (app.bustobus.it) NON si usa senza consenso dell'autore; si mette solo il link agli orari ufficiali STIE.
