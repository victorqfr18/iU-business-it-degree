// Food: everyday foods, the product list, and everything that needs no page around it.
//
// A food     { id, n: name, b: brand, c, f, p, x: fibre (null when nobody knows), k: kcal, u: [name of one piece, grams], q: grams in a pack, ml: true }
//            all numbers are for 100 g. id is 'b:' the list below, 'o:' a barcode, 'm:' typed in by hand
// An entry   a food with g: the grams eaten, and t: when. It keeps its own copy of the numbers, so the past never changes

// USDA FoodData Central, SR Legacy (public domain). Name | other words | one piece and its grams | carbs | fat | protein | fibre | kcal
// Carbs are without the fibre, the way labels in Europe count them. Weights of a piece are typical ones
const val = v => v === '' || v == null ? null : +v;
export const BASICS = `
Egg|eggs|egg 50|0.7|9.5|12.6|0|143
Boiled egg|hard egg|egg 50|1.1|10.6|12.6|0|155
Fried egg||egg 46|0.8|14.8|13.6|0|196
Scrambled eggs||egg 61|1.6|11|10|0|149
Egg white||white 33|0.7|0.2|10.9|0|52
Chicken breast, raw|fillet|breast 170|0|2.6|22.5|0|120
Chicken breast, cooked|roast fillet grilled|breast 120|0|3.6|31|0|165
Chicken thigh, raw||thigh 100|0|4.1|19.7|0|121
Chicken thigh, cooked|roast|thigh 75|0|8.2|24.8|0|179
Roast chicken with skin|whole||0|13.6|27.3|0|239
Turkey breast, cooked|roast||0|2.1|30.1|0|147
Turkey mince, raw|ground||0|7.7|19.7|0|148
Beef mince 5% fat, raw|lean ground 95||0|5|21.4|0|137
Beef mince 10% fat, raw|ground 90||0|10|20|0|176
Beef mince 20% fat, raw|ground 80||0|20|17.2|0|254
Beef mince 5% fat, cooked|lean ground 95||0|7.6|29.2|0|193
Sirloin steak, cooked|beef grilled|steak 200|0|5.8|29.4|0|178
Pork loin, cooked|chop lean|chop 140|0|8|28.6|0|194
Pork tenderloin, cooked|fillet||0|3.5|26.2|0|143
Lamb mince, raw|ground||0|23.4|16.6|0|282
Bacon, cooked|rashers fried|rasher 12|1.4|43.3|35.7|0|548
Ham, sliced|deli|slice 28|2.3|8.8|16.6|1.3|164
Salmon, raw|fish fillet|fillet 130|0|13.4|20.4|0|208
Salmon, cooked|fish fillet|fillet 110|0|12.4|22.1|0|206
Smoked salmon|fish|slice 25|0|4.3|18.3|0|117
Tuna in water, drained|tin can fish brine|tin 102|0|1|19.4|0|86
Tuna in oil, drained|tin can fish|tin 102|0|8.2|29.1|0|198
Cod, raw|white fish fillet|fillet 140|0|0.7|17.8|0|82
Cod, cooked|white fish fillet baked|fillet 120|0|0.9|22.8|0|105
Haddock, cooked|white fish fillet|fillet 120|0|0.6|20|0|90
Mackerel, raw|fish||0|13.9|18.6|0|205
Sardines in oil, drained|tin can fish|tin 92|0|11.5|24.6|0|208
Prawns, cooked|shrimp||0.2|0.3|24|0|99
Tofu, firm|soy||0.5|8.7|17.3|2.3|144
Tempeh|soy||7.6|10.8|20.3||192
Lentils, cooked|||12.2|0.4|9|7.9|116
Lentils, dry|||52.7|1.1|24.6|10.7|352
Chickpeas, cooked|tin can garbanzo||19.8|2.6|8.9|7.6|164
Kidney beans, cooked|tin can red||15.4|0.5|8.7|7.4|127
Black beans, cooked|tin can||15|0.5|8.9|8.7|132
Baked beans|tin can heinz|tin 415|17|0.4|4.8|4.1|94
Peas, cooked|green||10.1|0.2|5.4|5.5|84
Hummus||tbsp 15|9.5|17.8|7.8|5.5|237
White rice, cooked|boiled basmati||27.8|0.3|2.7|0.4|130
White rice, dry|raw uncooked basmati||78.7|0.7|7.1|1.3|365
Brown rice, cooked|wholegrain||24|1|2.7|1.6|123
Brown rice, dry|raw uncooked wholegrain||72.7|3.2|7.5|3.6|367
Pasta, cooked|spaghetti penne||29.1|0.9|5.8|1.8|158
Pasta, dry|raw uncooked spaghetti penne||71.5|1.5|13|3.2|371
Wholewheat pasta, cooked|brown spaghetti||26.2|1.7|6|3.9|149
Egg noodles, cooked|||24|2.1|4.5|1.2|138
Rice noodles, cooked|||23|0.2|1.8|1|108
Oats, dry|porridge oatmeal flakes|bowl 40|57.6|6.5|13.2|10.1|379
Porridge made with water|oats oatmeal|bowl 250|10.3|1.5|2.5|1.7|71
Granola|muesli cereal|bowl 50|45|24.3|13.7|8.9|489
Corn flakes|cereal|bowl 30|85.3|0.9|5.9|2.7|384
Couscous, cooked|||21.8|0.2|3.8|1.4|112
Couscous, dry|||72.4|0.6|12.8|5|376
Quinoa, cooked|||18.5|1.9|4.4|2.8|120
Quinoa, dry|||57.2|6.1|14.1|7|368
Bulgur, cooked|||14.1|0.2|3.1|4.5|83
Potatoes, boiled||potato 150|18.2|0.1|1.7|1.8|86
Potato, baked|jacket|potato 180|19|0.1|2.5|2.2|93
Potatoes, raw||potato 170|15.4|0.1|2.1|2.1|77
Mashed potato|||15.3|4.2|1.9|1.5|113
Chips, oven or frozen|french fries wedges||23.6|5.5|2.8|2|158
Sweet potato, baked||potato 130|17.4|0.2|2|3.3|90
Sweet potato, raw||potato 130|17.1|0.1|1.6|3|86
White bread|toast|slice 38|34.7|2.2|10.7|9.2|238
Wholemeal bread|brown whole wheat toast|slice 40|36.7|3.5|12.5|6|252
Sourdough bread|french baguette toast|slice 50|49.7|2.4|10.8|2.2|272
Rye bread||slice 32|42.5|3.3|8.5|5.8|259
Pitta bread|pita|pitta 60|53.5|1.2|9.1|2.2|275
Flour tortilla|wrap|wrap 50|45.9|8|8.2|3.5|306
Bagel||bagel 98|50.8|1.3|10.6|1.6|264
Croissant||croissant 57|43.2|21|8.2|2.6|406
Rice cakes||cake 9|77.3|2.8|8.2|4.2|387
Flour, white|||73.6|1|10.3|2.7|364
Apple|fruit|apple 180|11.4|0.2|0.3|2.4|52
Banana|fruit|banana 118|20.2|0.3|1.1|2.6|89
Orange|fruit|orange 140|9.4|0.1|0.9|2.4|47
Mandarin|clementine tangerine fruit|mandarin 80|11.5|0.3|0.8|1.8|53
Strawberries|fruit berries||5.7|0.3|0.7|2|32
Blueberries|fruit berries||12.1|0.3|0.7|2.4|57
Raspberries|fruit berries||5.4|0.7|1.2|6.5|52
Blackberries|fruit||10.7|0.4|1.2|5|64
Grapes|fruit||17.2|0.2|0.7|0.9|69
Pear|fruit|pear 178|12.1|0.1|0.4|3.1|57
Kiwi|fruit|kiwi 70|11.7|0.5|1.1|3|61
Mango|fruit||13.4|0.4|0.8|1.6|60
Pineapple|fruit||11.7|0.1|0.5|1.4|50
Watermelon|fruit||7.2|0.2|0.6|0.4|30
Melon|cantaloupe fruit||7.3|0.2|0.8|0.9|34
Peach|nectarine fruit|peach 150|8|0.3|0.9|1.5|39
Plum|fruit|plum 66|10|0.3|0.7|1.4|46
Cherries|fruit||13.9|0.2|1.1|2.1|63
Grapefruit|fruit|grapefruit 240|9.1|0.1|0.8|1.6|42
Avocado|fruit|avocado 150|1.8|14.7|2|6.7|160
Dates|medjool fruit dried|date 24|68.3|0.2|1.8|6.7|277
Raisins|sultanas dried fruit|handful 30|74.8|0.3|3.3|4.5|299
Broccoli, cooked|vegetable||3.9|0.4|2.4|3.3|35
Broccoli, raw|vegetable||4|0.4|2.8|2.6|34
Cauliflower, cooked|vegetable||1.8|0.5|1.8|2.3|23
Spinach|vegetable salad||1.4|0.4|2.9|2.2|23
Kale|vegetable||0.3|1.5|2.9|4.1|35
Carrots|vegetable|carrot 61|6.8|0.2|0.9|2.8|41
Onion|vegetable|onion 110|7.6|0.1|1.1|1.7|40
Tomato|vegetable salad|tomato 123|2.7|0.2|0.9|1.2|18
Tinned tomatoes|chopped canned can|tin 400|1.6|0.3|0.8|1.9|16
Tomato sauce|pasta passata puree||3.8|0.3|1.2|1.5|24
Red pepper|bell vegetable|pepper 119|3.9|0.3|1|2.1|26
Green pepper|bell vegetable|pepper 119|2.9|0.2|0.9|1.7|20
Cucumber|vegetable salad||3.1|0.1|0.7|0.5|15
Lettuce|salad leaves||1.2|0.3|1.2|2.1|17
Mushrooms|vegetable||2.3|0.3|3.1|1|22
Courgette|zucchini vegetable|courgette 196|2.1|0.3|1.2|1|17
Cabbage|vegetable||3.3|0.1|1.3|2.5|25
Brussels sprouts, cooked|vegetable||4.5|0.5|2.6|2.6|36
Asparagus, cooked|vegetable||2.1|0.2|2.4|2|22
Green beans, cooked|vegetable||4.7|0.3|1.9|3.2|35
Sweetcorn|corn vegetable||18.6|1.5|3.4|2.4|96
Beetroot, cooked|vegetable||8|0.2|1.7|2|44
Aubergine, cooked|eggplant vegetable||6.2|0.2|0.8|2.5|35
Celery|vegetable||1.4|0.2|0.7|1.6|14
Garlic|vegetable|clove 3|31|0.5|6.4|2.1|149
Whole milk|full fat|glass 250|4.8|3.3|3.2|0|61
Semi-skimmed milk|low fat light 2%|glass 250|4.8|2|3.3|0|50
Skimmed milk|fat free slim|glass 250|4.9|0.2|3.4|0|35
Greek yoghurt 0%|yogurt fat free|pot 170|3.6|0.4|10.2|0|59
Greek yoghurt, full fat|yogurt whole|pot 170|4|5|9|0|97
Natural yoghurt|yogurt plain|pot 125|4.7|3.3|3.5|0|61
Cheddar|cheese|slice 25|3.4|33.3|22.9|0|403
Mozzarella|cheese|ball 125|2.4|22.1|22.2|0|299
Feta|cheese||3.9|21.5|14.2|0|265
Parmesan|cheese|tbsp 5|3.2|25|35.8|0|392
Cottage cheese|||3.4|4.3|11.1|0|98
Cream cheese|philadelphia|tbsp 15|5.5|34.4|6.2|0|350
Butter||tsp 5|0.1|81.1|0.9|0|717
Olive oil||tbsp 14|0|100|0|0|884
Rapeseed oil|canola vegetable|tbsp 14|0|100|0|0|884
Sunflower oil|vegetable|tbsp 14|0|100|0|0|884
Coconut oil||tbsp 14|0|99.1|0|0|892
Cream|double heavy whipping|tbsp 15|2.8|36.1|2.8|0|340
Almonds|nuts|handful 30|9.1|49.9|21.2|12.5|579
Walnuts|nuts|handful 30|7|65.2|15.2|6.7|654
Cashews|nuts|handful 30|26.9|43.9|18.2|3.3|553
Hazelnuts|nuts|handful 30|7|60.8|15|9.7|628
Pistachios|nuts|handful 30|16.6|45.3|20.2|10.6|560
Peanuts|nuts|handful 30|12.9|49.7|24.4|8.4|587
Peanut butter||tbsp 16|17.3|51.4|22.2|5|598
Chia seeds||tbsp 12|7.7|30.7|16.5|34.4|486
Flaxseed|linseed|tbsp 10|1.6|42.2|18.3|27.3|534
Sunflower seeds||tbsp 10|11.4|51.5|20.8|8.6|584
Pumpkin seeds||tbsp 10|4.7|49.1|30.2|6|559
Honey||tbsp 21|82.2|0|0.3|0.2|304
Sugar||tsp 4|100|0|0|0|387
Jam|marmalade|tbsp 20|67.8|0.1|0.4|1.1|278
Maple syrup||tbsp 20|67|0.1|0|0|260
Mayonnaise|mayo|tbsp 14|0.6|74.9|1|0|680
Ketchup|tomato sauce|tbsp 17|27.1|0.1|1|0.3|101
Mustard||tsp 5|1.8|3.3|3.7|4|60
Soy sauce||tbsp 16|4.1|0.6|8.1|0.8|53
Dark chocolate 70%||square 10|35|42.6|7.8|10.9|598
Milk chocolate||square 7|56|29.7|7.7|3.4|535
Ice cream, vanilla||scoop 66|22.9|11|3.5|0.7|207
Whey protein powder|shake|scoop 30|3.2|1.6|78.1|3.1|352
Coffee, black||cup 240|0|0|0.1|0|1
Tea, black||cup 240|0.3|0|0|0|1
Orange juice||glass 200|10.2|0.2|0.7|0.2|45
Apple juice||glass 200|11.1|0.1|0.1|0.2|46
Cola|coke fizzy|can 330|10.6|0|0|0|41
Beer|lager|pint 568|3.6|0|0.5|0|43
Red wine||glass 150|2.6|0|0.1|0|85
White wine||glass 150|2.6|0|0.1|0|82
Crisps|potato|bag 25|50.7|34|6.4|3.1|532
Popcorn||bag 20|63.3|4.5|12.9|14.5|387
Pizza, cheese|margherita|slice 107|26.8|12.3|10.4|2.2|268
Olives||olive 4|4.4|10.9|0.8|1.6|116
Soya milk, unsweetened|soy|glass 250|5.7|1.8|3.3|0.6|54
Almond milk, unsweetened||glass 250|1.1|1|0.4|0.2|15
`.trim().split('\n').map(l => { const [n, aka, u, ...v] = l.split('|'), [c, f, p, x, k] = v.map(val), at = u.lastIndexOf(' '); return { id: `b:${n}`, n, aka, c, f, p, x, k, ...(u ? { u: [u.slice(0, at), +u.slice(at + 1)] } : {}) }; });

/* ---------- adding up ---------- */
export const KEYS = ['c', 'f', 'p', 'x'], NAMES = { c: 'Carbs', f: 'Fat', p: 'Protein', x: 'Fibre' };
const fine = v => typeof v === 'number' && Number.isFinite(v) && v >= 0, str = v => typeof v === 'string' && v.trim() !== '';
// What was eaten that day. Anything that isn't a food is left out, so one bad entry can't break the page
export const eaten = d => (Array.isArray(d?.food) ? d.food : []).filter(e => str(e?.id) && str(e.n) && fine(e.g) && e.g > 0).map(e => ({ id: e.id, n: e.n, ...(str(e.b) ? { b: e.b } : {}), c: fine(e.c) ? e.c : 0, f: fine(e.f) ? e.f : 0, p: fine(e.p) ? e.p : 0, x: fine(e.x) ? e.x : null, k: fine(e.k) ? e.k : 0, ...(Array.isArray(e.u) && str(e.u[0]) && e.u[1] > 0 ? { u: [e.u[0], +e.u[1]] } : {}), ...(fine(e.q) && e.q ? { q: e.q } : {}), ...(e.ml === true ? { ml: true } : {}), g: e.g, ...(fine(e.t) ? { t: e.t } : {}) }));
export const part = (e, k) => (e[k] ?? 0) * e.g / 100;
export function total(list) { const t = { k: 0, unknown: list.filter(e => e.x == null).length }; for (const k of KEYS) t[k] = 0; for (const e of list) for (const k of [...KEYS, 'k']) t[k] += part(e, k); return t; }
export const energy = f => 4 * (f.c ?? 0) + 9 * (f.f ?? 0) + 4 * (f.p ?? 0) + 2 * (f.x ?? 0);
// Anyone can type into the product database. This catches numbers that can't be right
export function odd(f) {
  const e = energy(f); if (f.c + f.f + f.p + (f.x ?? 0) > 106 || f.k > 905) return true;
  return e > f.k * 1.3 + 25 || (f.k > e * 1.3 + 25 && !/beer|wine|whisk|vodka|gin\b|rum\b|cider|alcohol|liqueur|lager|stout|ale\b/i.test(f.n));
}
const r = Math.round, r1 = v => r(v * 10) / 10, r2 = v => r(v * 100) / 100;
export const gram = v => v > 0 && v < 9.95 ? r1(v) : r(v);
export const kcal = v => r(v).toLocaleString('en-IE');
const many = (w, n) => n <= 1 || /^t(bsp|sp)$/.test(w) ? w : w + (/(s|ch|ato)$/.test(w) ? 'es' : 's');
// "2 eggs, 100 g", "whole pack, 400 g" or "150 g"
export function amount(e) {
  const g = `${r1(e.g)} ${e.ml ? 'ml' : 'g'}`, n = e.u && r2(e.g / e.u[1]); if (n && n * 4 % 1 === 0 && n <= 20) return `${n} ${many(e.u[0], n)}, ${g}`; return e.q && Math.abs(e.g - e.q) < .5 ? `whole pack, ${g}` : g;
}
export const sum = t => `${kcal(t.k)} kcal, carbs ${r(t.c)} g, fat ${r(t.f)} g, protein ${r(t.p)} g, fibre ${r(t.x)} g${t.unknown ? ` (fibre not known for ${t.unknown})` : ''}`;

/* ---------- how much ---------- */
// The ways to count a food, and the one to start with: the last amount, else one piece, else 100 g
export const measures = f => [...(f.u ? [[`${f.u[0]}, ${r1(f.u[1])} ${f.ml ? 'ml' : 'g'}`, f.u[1]]] : []), ...(f.q ? [[`whole pack, ${r1(f.q)} ${f.ml ? 'ml' : 'g'}`, f.q]] : []), [f.ml ? 'ml' : 'grams', 1]];
export function begin(f) { const m = measures(f), g = f.last ?? f.u?.[1] ?? 100; for (let i = 0; i < m.length - 1; i++) { const n = r2(g / m[i][1]); if (n >= .25 && n * 4 % 1 === 0) return { n: String(n), m: i }; } return { n: String(r1(g)), m: m.length - 1 }; }
export function step(n, by, size) { if (size !== 1) { const s = n < 1 || n === 1 && by < 0 ? .25 : .5; return Math.max(.25, r2(n + by * s)); } const s = n < 20 || n === 20 && by < 0 ? 1 : n < 50 || n === 50 && by < 0 ? 5 : 10; return Math.max(1, r1(n + by * s)); }

/* ---------- what you eat ---------- */
// Every food in the log, newest version of its numbers, with the last amount
export function known(days) { const m = new Map(); for (const d of Object.keys(days).sort()) for (const { g, t, ...f } of eaten(days[d])) { m.delete(f.id); m.set(f.id, { ...f, last: g }); } return m; }
// What you're likely to have now: often, lately, around this time of day, and not yet today
export function usual(days, date, hour) {
  const m = known(days), score = new Map(), had = new Set(eaten(days[date]).map(e => e.id)), ds = Object.keys(days).filter(d => eaten(days[d]).length).sort().reverse().slice(0, 45);
  ds.forEach((d, i) => { for (const e of eaten(days[d])) { const h = e.t ? new Date(e.t).getHours() : null, far = h === null ? 12 : Math.min(Math.abs(h - hour), 24 - Math.abs(h - hour)); score.set(e.id, (score.get(e.id) ?? 0) + Math.exp(-i / 12) * (far <= 2 ? 3 : 1)); } });
  return [...score].map(([id, s]) => [id, had.has(id) ? s * .1 : s]).sort((a, b) => b[1] - a[1]).map(([id]) => m.get(id));
}

/* ---------- the product list ---------- */
// products.txt, one a line: barcode | name | brand | carbs | fat | protein | fibre | kcal | one piece | grams in a pack | shop, m for a drink, x for not sold here
export const SHOPS = { L: 'Lidl', A: 'Aldi', D: 'Dunnes Stores', S: 'SuperValu', T: 'Tesco', M: 'M&S', C: 'Centra' };
const plain = t => String(t ?? '').toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/yogh?urts?/g, 'yoghurt').replace(/fiber/g, 'fibre').replace(/[^a-z0-9]+/g, ' ').trim();
const one = w => w.length > 3 ? w.replace(/(?<=[^s])s$/, '') : w;
const words = t => plain(t).split(' ').filter(Boolean).map(one);
export function product(line) {
  const [code, n, b, c, f, p, x, k, u, q, flag = ''] = line.split('|'), m = u?.match(/^([\d.]+)(.*)$/);
  return { id: `o:${code}`, n, ...(b ? { b } : flag[0] in SHOPS ? { b: SHOPS[flag[0]] } : {}), c: +c, f: +f, p: +p, x: val(x), k: +k, ...(m ? { u: [m[2] || 'serving', +m[1]] } : {}), ...(q ? { q: +q } : {}), ...(flag.includes('m') ? { ml: true } : {}) };
}
// Lines stay text until they're shown, and what a search looks at is made once
export function stock(text) { const lines = text.split('\n').filter(Boolean); return { text: '\n' + text, lines, look: lines.map(l => { const [, n, b, , , , , , , , flag = ''] = l.split('|'); return ` ${plain(n)}  ${plain(b)} ${flag[0] in SHOPS ? plain(SHOPS[flag[0]]) : ''}`; }) }; }
const shopOf = l => { const c = l[l.lastIndexOf('|') + 1]; return c in SHOPS && l.split('|').length === 11 ? c : ''; }, brandOf = l => l.split('|', 3)[2];
// The brands of a shop, those sold in Ireland and the UK apart from the rest
export function brands(all, shop) {
  const m = new Map(); for (const l of all.lines) if (shopOf(l) === shop) { const b = brandOf(l), x = m.get(b) ?? [b, 0, 0]; if (!b) continue; x[1]++; if (!l.endsWith('x')) x[2]++; m.set(b, x); }
  const l = [...m.values()].filter(x => x[1] > 2).sort((a, b) => a[0].localeCompare(b[0], 'en')); return [l.filter(x => x[2] > 1), l.filter(x => x[2] < 2)];
}
// Each word has to start a word of the product. Those sold here come first, then whole words in the name, then names that start with what was typed, then what's scanned most
export function find(all, text, { shop = '', brand = '' } = {}) {
  const q = words(text), out = Array.from({ length: 10 }, () => []); if (!q.length && !shop) return [];
  const w = q.map(x => ' ' + x), whole = q.map(x => new RegExp(` ${x}s? `));
  for (let i = 0; i < all.lines.length; i++) { const s = all.look[i]; if (!w.every(x => s.includes(x))) continue; const l = all.lines[i]; if (shop && shopOf(l) !== shop || brand && brandOf(l) !== brand) continue; const name = s.slice(0, s.indexOf('  ') + 1), inName = w.every(x => name.includes(x)); out[(l.endsWith('x') ? 5 : 0) + (!inName ? 4 : (whole.every(x => x.test(name)) ? 0 : 2) + (!w.length || s.startsWith(w[0]) ? 0 : 1))].push(l); }
  return out.flat();
}
// Your own foods first, then everyday ones
export function search(days, text) {
  const q = words(text); if (!q.length) return []; const mine = [...known(days).values()].reverse().map(f => ({ ...f, aka: BASICS.find(b => b.id === f.id)?.aka })), have = new Set(mine.map(f => f.id)), out = [];
  [...mine, ...BASICS.filter(f => !have.has(f.id))].forEach((f, i) => { const name = words(f.n), l = [...name, ...words(f.b), ...words(f.aka)]; if (q.every(w => l.some(a => a.startsWith(w)))) out.push([(have.has(f.id) ? 0 : 10) + (name[0]?.startsWith(q[0]) ? 0 : name.some(n => n.startsWith(q[0])) ? 2 : 4), i, f]); });
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 12).map(([, , { aka, ...f }]) => f);
}
export const isCode = t => /^\d{8}$|^\d{12,14}$/.test(t);
const bare = c => String(c).replace(/^0+/, '');
// Your own version of a product comes before the list: it keeps what you corrected
export function byCode(days, all, code) {
  const c = bare(code), mine = [...known(days).values()].find(f => f.id.startsWith('o:') && bare(f.id.slice(2)) === c); if (mine) return mine;
  const at = all?.text.search(new RegExp(`\\n0*${c}\\|`)) ?? -1; return at < 0 ? null : product(all.text.slice(at + 1, all.text.indexOf('\n', at + 1)));
}

/* ---------- Open Food Facts, for what isn't in the list ---------- */
const API = 'https://world.openfoodfacts.org', FIELDS = 'code,product_name,brands,nutriments,serving_quantity,product_quantity,product_quantity_unit', num = v => { const n = typeof v === 'string' ? parseFloat(v) : v; return fine(n) ? r1(n) : null; };
// Without carbs, fat or protein it isn't a food yet: short says so
export function fromNet(p) {
  const v = p?.nutriments ?? {}, code = String(p?.code ?? ''); if (!isCode(code)) return null; const c = num(v.carbohydrates_100g), f = num(v.fat_100g), pr = num(v.proteins_100g), s = num(p.serving_quantity), q = num(p.product_quantity);
  const o = { id: `o:${code}`, n: String(p.product_name ?? '').trim().slice(0, 80), c, f, p: pr, x: num(v.fiber_100g) }, b = String(p.brands ?? '').split(',')[0].trim().slice(0, 40); if (b) o.b = b; if (s && s < 2000 && s !== 100) o.u = ['serving', s]; if (q && q >= 15 && q <= 1500 && q !== s && q !== 100) o.q = q; if (/^(ml|cl|l)$/i.test(p.product_quantity_unit ?? '')) o.ml = true;
  if (!o.n || [c, f, pr].includes(null)) return { ...o, short: true }; o.k = num(v['energy-kcal_100g']) ?? num((num(v['energy-kj_100g'] ?? v.energy_100g) ?? NaN) / 4.184) ?? r(energy(o)); return o;
}
async function once(path) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
  try { const a = await fetch(API + path, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (a.status === 404) return null; if (!a.ok) throw new Error(a.status === 429 || a.status === 503 ? 'busy' : 'off'); return await a.json(); } catch (e) { throw new Error(e.message === 'busy' ? 'busy' : 'off'); } finally { clearTimeout(timer); }
}
// It's often busy for a moment, so it gets two more tries
async function get(path) { for (const wait of [1500, 4000, 0]) try { return await once(path); } catch (e) { if (e.message !== 'busy' || !wait) throw e; await new Promise(ok => setTimeout(ok, wait)); } }
export async function netCode(code) { const d = await get(`/api/v2/product/${code}?fields=${FIELDS}`); return d?.product ? fromNet({ ...d.product, code }) : null; }
export async function netFind(text) {
  const d = await get(`/cgi/search.pl?${new URLSearchParams({ search_terms: text, search_simple: 1, action: 'process', json: 1, page_size: 40, sort_by: 'unique_scans_n', fields: FIELDS })}`);
  return (d?.products ?? []).map(fromNet).filter(f => f && !f.short && !odd(f)).slice(0, 25);
}
