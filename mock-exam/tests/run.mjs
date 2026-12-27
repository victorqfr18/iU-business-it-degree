// node mock-exam/tests/run.mjs   Compiles and runs the Java behind every question. Needs a JDK (11 or newer).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MC, WRITTEN, random, makeMc, makeWritten, makePaper, mark, SPREAD } from '../bank.js';

const ROUNDS = 25, dir = mkdtempSync(join(tmpdir(), 'mock-')), env = { ...process.env };
delete env.JAVA_TOOL_OPTIONS; delete env._JAVA_OPTIONS;
const problems = [], fail = (...a) => problems.push(a.join(' '));
const IMPORTS = 'import java.util.*;\nimport java.io.*;\nimport java.text.*;\nimport java.nio.file.*;\n';
const jobs = [], breaks = [];
const inner = code => code.replace(/^(?:public )?class /gm, 'static class ');
const java = s => JSON.stringify(s);

for (const t of MC) for (let i = 0; i < ROUNDS; i++) {
  const q = makeMc(t, random(i * 7919 + 13)), at = `${t.id} #${i}`;
  if (q.choices.length !== 4) fail(at, 'has', q.choices.length, 'different choices:', q.choices.join(' | '));
  if (q.choices[q.answer] !== q.right) fail(at, 'marks the wrong choice');
  if (q.java === 'prints') jobs.push({ at, decl: q.decl, body: q.code, want: q.right });
  else if (q.java === 'breaks') { if (i < 4) breaks.push({ at, src: q.decl }); }
  else if (q.lines) { if (i < 6) { jobs.push({ at, body: q.right, want: '' }); for (const w of q.wrong) breaks.push({ at: `${at}: ${w}`, src: `class T { void m() { ${w} } }` }); } }
  else if (q.pkg) jobs.push({ at, body: `System.out.print(${q.pkg[0]}.class.getPackage().getName());`, want: q.right });
  else if (q.cal) jobs.push({ at, body: `System.out.print(new SimpleDateFormat("d MMMM yyyy", Locale.ENGLISH).format(${q.code}.getTime()));`, want: q.right });
}
for (const t of WRITTEN) for (let i = 0; i < ROUNDS; i++) {
  const q = makeWritten(t, random(i * 104729 + 5)), at = `${t.id} #${i}`;
  const total = q.parts.reduce((s, p) => s + p.pts, 0), own = q.parts.filter(p => p.ok === null).reduce((s, p) => s + p.pts, 0);
  if (total !== 7) fail(at, 'adds up to', total);
  const m = mark(q, q.model);
  if (m.points !== 7 - own) fail(at, 'model answer gets', m.points, 'of', 7 - own, JSON.stringify(m.parts.filter(p => p.ok === false)));
  if (m.notes.length) fail(at, 'model answer gets a red note:', m.notes.join(' / '));
  if (mark(q, '').points !== 0 || mark(q, '   \n').notes.length) fail(at, 'an empty answer gets points or notes');
  for (const [bad, most] of q.bad) { const b = mark(q, bad); if (b.points > most) fail(at, 'wrong answer gets', b.points, 'expected at most', most, JSON.stringify(b.parts.filter(p => p.ok).map(p => p.label))); }
  if (q.whole) jobs.push({ at, decl: q.model, body: '', want: '' });
  else if (q.prose) { if (/^class /m.test(q.model)) jobs.push({ at, decl: q.model.slice(q.model.search(/^class /m)), body: '', want: '' }); }
  else jobs.push({ at, decl: q.wrap?.(q.model), body: (q.file ? `Files.write(Paths.get(${java(q.file[0])}), ${java(q.file[1])}.getBytes());\n` : '') + (q.before ?? '') + '\n' + (q.wrap ? '' : q.model) + '\n' + (q.use ?? '') + (q.reads ? `\nSystem.out.print(new String(Files.readAllBytes(Paths.get(${java(q.reads)}))));` : ''), want: q.prints ?? '' });
}
// Working answers written another way must get full marks too
const other = [
  ['w-equals', q => { const C = q.model.match(/\((\w+)\) obj/)[1], [, n, s] = q.model.match(/return (\w+) == other\.\w+ && (\w+)/); return `public boolean equals(Object o){ if(o==this)return true; if(!(o instanceof ${C})) return false; ${C} x=(${C})o; return this.${n}==x.${n} && this.${s}.equals(x.${s}); }`; }],
  ['w-date', q => q.model.replace(/GregorianCalendar cal = (.*);\nDate date = cal/, 'Date date = $1')],
  ['w-read', q => `try { BufferedReader r = new BufferedReader(new FileReader(${java(q.file[0])})); String l = r.readLine(); while (l != null) { System.out.println(l); l = r.readLine(); } r.close(); } catch (IOException e) { e.printStackTrace(); }`],
  ['w-count', () => 'Map<String,Integer> c=new TreeMap<String,Integer>(); for(String w:text.split(" ")) c.put(w,c.getOrDefault(w,0)+1); System.out.println(c);'],
  ['w-stack', () => 'Stack<Character> s = new Stack<Character>(); for (char c : word.toCharArray()) s.push(c); while (!s.empty()) System.out.print(s.pop());'],
  ['w-write', q => `try { PrintWriter p = new PrintWriter(new FileWriter(${java(q.reads)})); for (int i = 0; i < names.size(); i++) p.println(names.get(i)); p.close(); } catch (IOException e) { }`],
];
for (const [id, make] of other) for (let i = 0; i < 6; i++) { const q = makeWritten(WRITTEN.find(t => t.id === id), random(i + 1)), a = make(q), m = mark(q, a); if (m.points !== 7 || m.notes.length) fail(id, 'another right answer gets', m.points, a, JSON.stringify(m.parts.filter(p => !p.ok)), m.notes.join()); if (!q.wrap) jobs.push({ at: id + ' other way', body: (q.file ? `Files.write(Paths.get(${java(q.file[0])}), ${java(q.file[1])}.getBytes());` : '') + (q.before ?? '') + a + (q.reads ? `System.out.print(new String(Files.readAllBytes(Paths.get(${java(q.reads)}))));` : ''), want: q.prints }); }

for (let s = 0; s < 400; s++) {
  const p = makePaper(s), mc = p.questions.filter(q => q.kind === 'mc'), w = p.questions.filter(q => q.kind === 'written');
  if (mc.length !== 15 || w.length !== 5 || new Set(p.questions.map(q => q.id)).size !== 20) fail('paper', s, mc.length, w.length);
  if (p.questions.reduce((n, q) => n + q.pts, 0) !== 80) fail('paper', s, 'is not worth 80');
  if (JSON.stringify(p) !== JSON.stringify(makePaper(s))) fail('paper', s, 'is not the same twice');
}
if (Object.values(SPREAD).reduce((a, b) => a + b) !== 15) fail('spread');

try {
  jobs.forEach((j, n) => { j.n = n; });
  const src = jobs.map(j => `class Q${j.n} {\n${j.decl ? inner(j.decl) : ''}\nstatic void run() throws Exception {\n${j.body}\n}\n}`).join('\n');
  const main = `public class Main { public static void main(String[] a) throws Exception { PrintStream real = System.out;\nObject[][] none = {};\nfor (int i = 0; i < ${jobs.length}; i++) { ByteArrayOutputStream b = new ByteArrayOutputStream(); System.setOut(new PrintStream(b)); String x = ""; try { java.lang.reflect.Method m = Class.forName("Q" + i).getDeclaredMethod("run"); m.setAccessible(true); m.invoke(null); } catch (java.lang.reflect.InvocationTargetException e) { x = "THROWS " + e.getCause(); } System.out.flush(); real.println(i + "\\t" + Base64.getEncoder().encodeToString((x + b.toString()).getBytes())); } } }`;
  writeFileSync(join(dir, 'Main.java'), IMPORTS + main + '\n' + src);
  execFileSync('javac', ['-Xlint:none', '-d', dir, join(dir, 'Main.java')], { env, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8 });
  const out = execFileSync('java', ['-cp', dir, 'Main'], { cwd: dir, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8 });
  let ran = 0;
  for (const l of out.trim().split('\n')) { const [n, b] = l.split('\t'), got = Buffer.from(b ?? '', 'base64').toString().trim(), j = jobs[n]; ran++; if (got !== j.want) fail(j.at, 'Java prints', java(got), 'but the answer is', java(j.want)); }
  if (ran !== jobs.length) fail('only', ran, 'of', jobs.length, 'ran');
  let refused = 0;
  const once = new Map(breaks.map(b => [b.src, b]));
  // all in one go would hide which line failed, so each gets its own file and javac lists the errors per file
  let n = 0; const files = [...once.values()].map(b => { const f = join(dir, `Bad${n++}.java`); writeFileSync(f, IMPORTS + b.src.replace(/^class \w+/, `class Bad${n - 1}`).replaceAll(/equals\(\w+ other\)/g, `equals(Bad${n - 1} other)`)); return [f, b]; });
  for (const [f, b] of files) { try { execFileSync('javac', ['-d', dir, f], { env, stdio: 'pipe' }); fail(b.at, 'compiles, but should not'); } catch { refused++; } }
  if (!problems.length) console.log(`${MC.length} multiple-choice and ${WRITTEN.length} written templates.\n${jobs.length} snippets compiled and ran in Java with the expected result. ${refused} wrong ones were refused by the compiler, as they should be.\n400 papers put together: all 15 + 5, 80 points.`);
} catch (e) { fail('Java:', String(e.stderr ?? e).slice(0, 3000)); } finally { rmSync(dir, { recursive: true, force: true }); }
const seen = new Set();
for (const p of problems.filter(p => { const k = p.split(' ')[0]; return !seen.has(k) && seen.add(k); })) console.error('FAILED:', p);
if (problems.length) { console.error(problems.length, 'problems'); process.exit(1); }
