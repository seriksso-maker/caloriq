# CALORIQ

**Smartere valg. Bedre vaner**

Norsk app for matinntak og målvekt. Skann strekkoden, søk eller skriv inn maten, og følg vekta mot målet.
Ingen konto og ingen server. Alt du loggfører ligger på telefonen.

## Legg den på telefonen

1. Lag et offentlig repo på GitHub, f.eks. `caloriq`, og legg alle filene rett i rota.
2. **Settings → Pages → Deploy from a branch → `main` / `(root)`**.
3. Åpne `https://<bruker>.github.io/caloriq/` på telefonen.
4. Android: **⋮ → Legg til på startskjermen**. iPhone: **Del → Legg til på Hjem-skjerm**.

Kameraet krever https, og det gir GitHub Pages. Repoet inneholder bare selve appen, aldri dine tall.

## Kjør og test på Mac

    python3 -m http.server 8080     # http://localhost:8080
    node --test                     # utregning, strekkoder og sikkerhetskopi

## Filer

| Fil | Innhold |
| --- | --- |
| `js/app.js` | Skjermer og knapper |
| `js/beregn.js` | Dagsmål, tempo, måldato, vekttrend |
| `js/mat.js` | Matvaresøk, strekkoder, Open Food Facts |
| `js/renhet.js` | «Er maten ren?»: bearbeiding, tilsetninger og næringsnivå |
| `js/rapport.js` | Ukesrapporten: vekt, midje, bryst, mat og trening |
| `js/paaminnelse.js` | Påminnelse om ukas måling og om sikkerhetskopi |
| `kalender/` | Kalenderfiler for iPhone, laget av `verktoy/lag-kalender.js` |
| `js/trening.js` | Aktiviteter, anslått forbruk og uker |
| `js/skann.js` | Kamera og strekkodeleser |
| `js/lager.js` | Lagring, brukere og sikkerhetskopi |
| `data/matvarer.json` | 2118 matvarer, laget av `verktoy/lag-matvarer.py` |
| `sw.js` | Gjør at appen virker uten nett |

## Slik regnes dagsmålet

- Forbruk: Mifflin-St Jeor × aktivitetsfaktor. Et anslag, som kan bomme med noen hundre kcal.
- Underskudd: 7700 kcal per kilo, fordelt på uka.
- Trening: (MET − 1) × vekt × timer. Trekkes fra det som er spist den dagen.
- Grenser: aldri under 1500 kcal (menn) eller 1200 kcal (kvinner), aldri raskere enn 1 % av kroppsvekta i uka, og ingen målvekt under KMI 18,5. Bare for voksne.

## Slik regnes ukesrapporten

- Vekt, midje og bryst: snittet av målingene i uka, mot den siste uka før som har en måling.
- Mat: snitt av dagene som har loggført mat, etter at treningen er trukket fra. Dagen i dag er ikke med før den er over.
- Dagsmålet: regnet av vekta den uka og innstillingene du har nå.

## Slik svarer «Er maten ren?»

- Bearbeiding: NOVA 1–4 fra Open Food Facts. 4 gir nei, 3 gir delvis.
- 1 og 2 gir ja bare når ingredienslista er kjent og uten tilsetninger. Med tilsetninger blir det delvis.
- Mangler ingredienser eller NOVA, eller kjenner ikke basen igjen alle ingrediensene, blir svaret «vet ikke».
- Sukker, salt og mettet fett vises for seg og påvirker ikke svaret. Grensene er fra [britiske myndigheter](https://www.food.gov.uk/sites/default/files/media/document/fop-guidance_0.pdf).

## Veien videre

- [ ] Juster dagsmålet etter faktisk vektutvikling når det finnes 3–4 uker med data
- [ ] Egne retter: sett sammen flere varer til én middag
- [ ] Favoritter øverst i søket
- [x] Ukentlig påminnelse om måling, via telefonens kalender
- [x] Påminnelse i appen når det er lenge siden siste sikkerhetskopi
- [ ] Varsler rett fra appen (krever Android-app eller server)
- [ ] Android-app (APK) med Capacitor
- [ ] Bedre dekning av norske varer, f.eks. via Kassalapp (krever egen nøkkel)
- [x] Treningsøkter lagt inn for hånd, med ukemål
- [ ] Styrkeøvelser med sett og kilo
- [ ] Skritt og trening fra Health Connect (krever Android-app)

## Kilder og lisenser

- [Matvaretabellen 2026](https://www.matvaretabellen.no), Mattilsynet, CC BY 4.0. Utdrag, avrundet.
- [Open Food Facts](https://world.openfoodfacts.org), ODbL.
- [2024 Adult Compendium of Physical Activities](https://pacompendium.com): MET-verdier for trening.
- ZXing (`lib/zxing.min.js`), MIT. Onest og Manrope, SIL Open Font License.
