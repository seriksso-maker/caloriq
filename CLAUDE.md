# CALORIQ: regler for videre utvikling

- Ren HTML, CSS og JavaScript-moduler. Ingen byggesteg. Alle tekster på norsk bokmål, korte og direkte.
- Data ligger i `localStorage`, én nøkkel per bruker (se `js/lager.js`): `matvekt` for den første, `matvekt-<id>` for resten. `caloriq-brukere` har navnene og hvem som er aktiv. Mens en ny bruker fylles ut (`venter`), lagres ingenting. Endres formen, må gamle data konverteres. Nøkkelen er fra da appen het Matvekt og skal ikke byttes, ellers forsvinner loggen.
- Navnet skrives CALORIQ med store bokstaver. Slagordet er «Smartere valg. Bedre vaner».
- Loggrader har egne tall for kcal, protein, karbo og fett. Rettes en vare senere, endres ikke gamle dager.
- Treningsøkter ligger i `trening` per dag. Forbruket er et anslag ut over hvile og trekkes fra det som er spist den dagen (`dagsregnskap()`). Aktivitetsnivået gjelder derfor hverdagen uten trening. `profil.utenTrening` sier at nivået er lagret etter den endringen.
- Ukemålet (`ukemal`) er enten minutter eller økter, eller `null`. Uker går fra mandag til søndag.
- Midjemål ligger i `midjer` (`{ d, cm }`), ved siden av `vekter`. Ukesrapporten (`js/rapport.js`) regner snitt bare av dager med loggført mat, og aldri av dagen i dag.
- Sikkerhetsgrensene i `js/beregn.js` (golv, 1 % i uka, KMI 18,5, 18 år) skal ikke fjernes.
- All tekst fra brukeren og Open Food Facts går gjennom `esc()` før den settes inn i HTML.
- Open Food Facts tåler 10 søk i minuttet: søk bare på knappetrykk, aldri mens brukeren skriver.
- Valgt kamera ligger i `caloriq-kamera`, utenfor kopien.
- Appen har to stiler, Bento (grunnstil) og Luft (`[data-stil=luft]` nederst i `app.css`). Brukeren velger under Innstillinger (`visMal()`). Valget ligger i `caloriq-stil`, utenfor kopien. Test nye skjermer i begge.
- Ny fil i appen: legg den i `FILER` i `sw.js`.
- Versjonsnummeret står bare i `versjon.js`. Øk det ved hver ny utgave, ellers får ikke telefonene den nye.
- Oppstartsbildet ligger i `index.html` og står i 2 sekunder.
- Kjør `node --test` før du leverer. Test på 360 px bredde, lyst og mørkt.
- «Er maten ren?» (`js/renhet.js`) loggfører aldri av seg selv. Mangler opplysninger, er svaret «vet ikke», aldri en gjetning.
- Byttes appikonet, må filene i `ikoner/` få nytt navn. Chrome på Android henter ikke et nytt ikon fra en adresse den alt kjenner.
