// Our own line drawings of equipment, for machines without a photo. Picked by name, then by kind.
const D = {
  rower: '<path d="M8 72h80M14 72l8-10M80 72l-6-10"/><circle cx="22" cy="48" r="14"/><path d="M22 34v28M8 48h28"/><path d="M36 60h50"/><rect x="58" y="50" width="16" height="8" rx="3"/><path d="M34 44h26M60 38v12"/>',
  skierg: '<path d="M28 86h40M48 86V20"/><circle cx="48" cy="22" r="13"/><path d="M41 34l-9 26M55 34l9 26M26 60h12M58 60h12"/><rect x="42" y="44" width="12" height="10" rx="2"/>',
  bike: '<circle cx="26" cy="62" r="17"/><circle cx="26" cy="62" r="4"/><path d="M26 62l26-4 10-26M52 58L40 30M34 30h13M56 32h14M52 58l9 14M56 72h10M14 84h64M66 58v26"/>',
  treadmill: '<path d="M10 76h62l12-8H22zM72 72l6-46M78 26H62M66 44h10"/><circle cx="20" cy="84" r="3"/><circle cx="68" cy="84" r="3"/>',
  sled: '<path d="M12 78h66q8 0 8-8"/><path d="M30 78V24M62 78V24M24 24h12M56 24h12"/><rect x="36" y="62" width="20" height="8" rx="2"/><rect x="38" y="52" width="16" height="8" rx="2"/><path d="M46 52V40"/>',
  ball: '<circle cx="48" cy="54" r="27"/><path d="M22 48q26 14 52 0M48 27q-12 27 0 54M48 27q12 27 0 54"/><path d="M34 14h28"/>',
  sandbag: '<path d="M18 40h60q8 14 0 32H18q-8-18 0-32z"/><path d="M32 40q0-14 10-14h12q10 0 10 14M18 50h60M18 62h60"/>',
  kettlebell: '<path d="M34 40q-8-24 14-24t14 24"/><path d="M34 40q-16 10-14 26 2 14 10 16h36q8-2 10-16 2-16-14-26z"/><path d="M40 60h16"/>',
  dumbbell: '<path d="M34 48h28"/><rect x="24" y="28" width="10" height="40" rx="3"/><rect x="62" y="28" width="10" height="40" rx="3"/><rect x="14" y="36" width="10" height="24" rx="3"/><rect x="72" y="36" width="10" height="24" rx="3"/>',
  rack: '<path d="M24 88V12M72 88V12M24 12h48M14 88h20M62 88h20"/><path d="M6 36h84"/><rect x="8" y="22" width="7" height="28" rx="2"/><rect x="81" y="22" width="7" height="28" rx="2"/><path d="M24 62h12M60 62h12"/>',
  bench: '<path d="M14 58h36M50 58l28-30"/><path d="M14 50h34l25-27M22 58v26M56 54v30M14 84h52"/>',
  legpress: '<path d="M12 84h72M16 66l16 12M12 70l10-26M22 44l8 4"/><path d="M34 84L82 32"/><path d="M52 34l24 22"/><circle cx="72" cy="28" r="12"/><circle cx="72" cy="28" r="3"/>',
  legcurl: '<path d="M14 86h66M30 86V58M16 58h32M20 58L12 24M48 58v28"/><circle cx="50" cy="56" r="5"/><path d="M50 56l22 14"/><circle cx="76" cy="72" r="7"/><rect x="66" y="20" width="16" height="32" rx="2"/><path d="M66 30h16M66 40h16"/>',
  press: '<path d="M14 86h68M30 86V62M20 62h26M24 62V24"/><rect x="18" y="22" width="9" height="36" rx="3"/><path d="M34 16h36v18M70 34L48 44M42 40v12"/><circle cx="74" cy="44" r="12"/><circle cx="74" cy="44" r="3"/>',
  shoulder: '<path d="M14 88h68M48 88V68M34 68h28"/><rect x="42" y="36" width="12" height="28" rx="3"/><path d="M24 88V22M72 88V22M24 22l12 8M72 22l-12 8M30 30h12M54 30h12"/><circle cx="16" cy="24" r="8"/><circle cx="80" cy="24" r="8"/>',
  pulldown: '<path d="M20 88V10h50M12 88h66M50 10v18M30 34q20-12 40 0M40 70h28M54 70v18M44 58h18"/><rect x="14" y="40" width="12" height="32" rx="2"/>',
  cablerow: '<path d="M8 82h80M16 82V20h12v62"/><rect x="16" y="38" width="12" height="26" rx="2"/><path d="M28 60h26M54 52v16M44 72h40M50 72v10M78 72v10M34 70v12"/>',
  cable: '<path d="M16 88V10h64v78M8 88h18M70 88h18"/><path d="M22 26l18 28M74 26L56 54M36 58l8-6M52 52l8 6"/><rect x="12" y="50" width="8" height="26" rx="2"/><rect x="76" y="50" width="8" height="26" rx="2"/>',
  mat: '<path d="M10 70h58q14 0 14-12t-12-12-10 9 8 7"/><path d="M10 70V58h50"/><path d="M20 38l10-14 10 14M50 38l10-14 10 14"/>',
};
const NAMES = [['skierg', /ski/i], ['rower', /row(er|ing)\b/i], ['bike', /bike|cycle|spin/i], ['treadmill', /tread|\brun/i], ['sled', /sled|turf|astro/i], ['ball', /ball/i], ['sandbag', /sandbag|carry/i], ['kettlebell', /kettle/i],
  ['dumbbell', /dumb/i], ['rack', /rack|squat|platform|smith/i], ['bench', /bench/i], ['legpress', /leg press|hack/i], ['legcurl', /leg|calf|abduct|adduct|hip/i], ['shoulder', /shoulder/i], ['press', /press|fly|dip/i], ['pulldown', /pull|lat\b/i], ['cablerow', /row/i], ['cable', /cable|cross/i], ['mat', /mat|floor|stretch|pilates/i]];
const KIND = { cable: 'cable', 'free weights': 'dumbbell', 'bench or rack': 'rack', cardio: 'treadmill', 'floor area': 'mat' };
export const drawing = m => `<svg viewBox="0 0 96 96" aria-hidden="true">${D[NAMES.find(([, r]) => r.test(m?.name ?? ''))?.[0] ?? KIND[m?.kind] ?? 'press']}</svg>`;
