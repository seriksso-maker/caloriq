// Er maten ren? Vurderer bearbeiding (NOVA), tilsetninger og næring ut fra opplysningene i Open Food Facts.
// Mangler noe, skal svaret være «vet ikke», aldri en gjetning

export const NOVA = { 1: 'Råvare eller lite bearbeidet', 2: 'Ingrediens til matlaging', 3: 'Bearbeidet', 4: 'Ultrabearbeidet' };

// Norske navn på tilsetningsstoffene som er vanligst i basen. Resten vises med bare E-nummer
const NAVN = Object.fromEntries(`100 kurkumin|101 riboflavin|102 tartrazin|104 kinolingult|110 paraoransje|120 karmin|122 azorubin|123 amarant|124 nykockin|127 erytrosin|129 allurarød|131 patentblått|132 indigotin|133 briljantblått|140 klorofyll|141 kobberklorofyll|150 karamellfarge|150a karamellfarge|150b karamellfarge|150c karamellfarge|150d karamellfarge|151 briljantsvart|153 vegetabilsk kull|155 brun HT|160 karotenoider|160a karoten|160b annatto|160c paprikaekstrakt|160d lykopen|160e apokarotenal|161b lutein|162 betanin|163 antocyaner|170 kalsiumkarbonat|171 titandioksid|172 jernoksid|173 aluminium|175 gull
200 sorbinsyre|202 kaliumsorbat|203 kalsiumsorbat|210 benzosyre|211 natriumbenzoat|212 kaliumbenzoat|220 svoveldioksid|221 natriumsulfitt|222 natriumhydrogensulfitt|223 natriumdisulfitt|224 kaliumdisulfitt|234 nisin|235 natamycin|249 kaliumnitritt|250 natriumnitritt|251 natriumnitrat|252 kaliumnitrat|260 eddiksyre|261 kaliumacetat|262 natriumacetat|263 kalsiumacetat|270 melkesyre|280 propionsyre|281 natriumpropionat|282 kalsiumpropionat|290 karbondioksid|296 eplesyre|297 fumarsyre
300 askorbinsyre|301 natriumaskorbat|302 kalsiumaskorbat|304 askorbylpalmitat|306 tokoferoler|307 alfa-tokoferol|308 gamma-tokoferol|309 delta-tokoferol|310 propylgallat|315 erytorbinsyre|316 natriumerytorbat|319 TBHQ|320 BHA|321 BHT|322 lecitin|325 natriumlaktat|326 kaliumlaktat|327 kalsiumlaktat|330 sitronsyre|331 natriumsitrat|332 kaliumsitrat|333 kalsiumsitrat|334 vinsyre|336 kaliumtartrat|338 fosforsyre|339 natriumfosfat|340 kaliumfosfat|341 kalsiumfosfat|343 magnesiumfosfat|385 kalsiumdinatrium-EDTA|392 rosmarinekstrakt
400 alginsyre|401 natriumalginat|404 kalsiumalginat|405 propylenglykolalginat|406 agar|407 karragenan|407a bearbeidet Eucheuma-tang|410 johannesbrødkjernemel|412 guarkjernemel|413 tragant|414 gummi arabicum|415 xantangummi|416 karayagummi|417 taragummi|418 gellangummi|420 sorbitol|421 mannitol|422 glyserol|428 gelatin|432 polysorbat 20|433 polysorbat 80|435 polysorbat 60|440 pektin|442 ammoniumfosfatider|444 sukroseacetatisobutyrat|445 glyserolestere av trekolofonium|450 difosfater|451 trifosfater|452 polyfosfater|460 cellulose|461 metylcellulose|463 hydroksypropylcellulose|464 hydroksypropylmetylcellulose|466 cellulosegummi|470 salter av fettsyrer|470a salter av fettsyrer|470b magnesiumsalter av fettsyrer|471 mono- og diglyserider|472 estere av mono- og diglyserider|472a eddiksyreestere av mono- og diglyserider|472b melkesyreestere av mono- og diglyserider|472c sitronsyreestere av mono- og diglyserider|472e diacetylvinsyreestere av mono- og diglyserider|473 sukroseestere av fettsyrer|475 polyglyserolestere av fettsyrer|476 polyglyserolpolyrisinoleat|477 propylenglykolestere av fettsyrer|481 natriumstearoyllaktylat|482 kalsiumstearoyllaktylat|491 sorbitanmonostearat|492 sorbitantristearat
500 natriumkarbonat|501 kaliumkarbonat|503 ammoniumkarbonat|504 magnesiumkarbonat|507 saltsyre|508 kaliumklorid|509 kalsiumklorid|511 magnesiumklorid|516 kalsiumsulfat|524 natriumhydroksid|525 kaliumhydroksid|526 kalsiumhydroksid|535 natriumferrocyanid|536 kaliumferrocyanid|541 natriumaluminiumfosfat|551 silisiumdioksid|552 kalsiumsilikat|553b talkum|570 fettsyrer|572 magnesiumstearat|575 glukonodeltalakton|576 natriumglukonat|579 jernglukonat|585 jernlaktat|620 glutaminsyre|621 natriumglutamat|627 dinatriumguanylat|631 dinatriuminosinat|635 dinatriumribonukleotider|640 glysin
900 dimetylpolysiloksan|901 bivoks|903 karnaubavoks|904 skjellakk|920 cystein|938 argon|941 nitrogen|942 lystgass|950 acesulfam K|951 aspartam|952 syklamat|953 isomalt|954 sakkarin|955 sukralose|957 taumatin|959 neohesperidin DC|960 steviolglykosider|960a steviolglykosider|961 neotam|962 aspartam-acesulfamsalt|965 maltitol|966 laktitol|967 xylitol|968 erytritol|969 advantam
1100 amylase|1101 protease|1103 invertase|1105 lysozym|1200 polydekstrose|1400 dekstrin|14xx modifisert stivelse|1404 oksidert stivelse|1412 modifisert stivelse|1413 modifisert stivelse|1414 modifisert stivelse|1420 modifisert stivelse|1422 modifisert stivelse|1440 modifisert stivelse|1442 modifisert stivelse|1450 modifisert stivelse|1451 modifisert stivelse|1505 trietylsitrat|1510 etanol|1518 triacetin|1520 propylenglykol`
  .split(/[|\n]/).map(l => [l.slice(0, l.indexOf(' ')).trim(), l.slice(l.indexOf(' ') + 1)]));

// Basen fører ofte samme stoff to ganger, som e322 og e322i, eller e150 og e150c
export function tilsetninger(merker) {
  const nr = new Set(), andre = new Set();
  for (const m of merker) {
    const kode = String(m).replace(/^[a-z]{2}:/, ''), t = kode.match(/^e(14xx|\d{3,4}[a-h]?)[ivx]*$/);
    if (t) nr.add(t[1]); else if (kode) andre.add(kode.replace(/-/g, ' '));
  }
  const alle = [...nr].filter(k => !(/^\d+$/.test(k) && [...nr].some(a => a !== k && a.slice(0, -1) === k && /[a-h]$/.test(a)))
    && !(k === '14xx' && [...nr].some(a => /^14[0-5]\d$/.test(a) && a !== '1400')));
  return [...alle.sort((a, b) => parseInt(a) - parseInt(b) || (a < b ? -1 : 1)).map(k => ({ nr: k === '14xx' ? '' : 'E' + k, navn: NAVN[k] ?? '' })), ...[...andre].map(navn => ({ nr: '', navn }))];
}

// Grensene for lavt og høyt per 100 g, og per 100 ml for drikke, er fra britiske helsemyndigheters trafikklys (2013)
const GRENSER = [
  ['Sukker', 'sugars_100g', [5, 22.5], [2.5, 11.25]],
  ['Salt', 'salt_100g', [.3, 1.5], [.3, .75]],
  ['Mettet fett', 'saturated-fat_100g', [1.5, 5], [.75, 2.5]],
];
export const NIVA = ['Lavt', 'Middels', 'Høyt'];

const tall = v => { const x = typeof v === 'string' && v.trim() ? Number(v) : v; return typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 100 ? x : null; };
function erDrikke(p) {
  const k = Array.isArray(p.categories_tags) ? p.categories_tags : [], ml = /^(ml|cl|dl|l)$/i.test(p.product_quantity_unit || '');
  if (ml) return !k.some(x => /fats|oils|condiments|sauces|desserts|creams|vinegars|syrups|soups/.test(x));
  return !p.product_quantity_unit && k.includes('en:beverages');
}

// svar: 'ja', 'delvis', 'nei' eller 'vetikke'. Sukker, salt og fett vises for seg og påvirker ikke svaret
export function vurder(p) {
  const g = Number(p.nova_group), nova = NOVA[g] ? g : null;
  const antall = Number(p.ingredients_n) || 0, ukjente = Math.min(antall, Number(p.unknown_ingredients_n) || 0);
  // Uten ingredienser mangler additives_n. Da er en tom liste «vet ikke», ikke «ingen»
  const funnet = tilsetninger(Array.isArray(p.additives_tags) ? p.additives_tags : []);
  // Kjenner basen igjen under halvparten av ingrediensene, sier det ingenting at den ikke fant noen
  const tilsatt = funnet.length || (antall && p.additives_n != null && ukjente * 2 < antall) ? funnet : null;
  const drikke = erDrikke(p), u = p.nutriments || {};
  const naering = GRENSER.map(([navn, felt, mat, drikk]) => {
    const mengde = tall(u[felt]), [lav, hoy] = drikke ? drikk : mat;
    return { navn, mengde, niva: mengde == null ? null : mengde <= lav ? 0 : mengde <= hoy ? 1 : 2 };
  });
  const svar = nova === 4 ? 'nei' : nova === 3 || (nova && tilsatt?.length) ? 'delvis'
    : nova && tilsatt && !ukjente ? 'ja' : 'vetikke';
  return { svar, nova, tilsatt, antall, ukjente, naering, drikke };
}
