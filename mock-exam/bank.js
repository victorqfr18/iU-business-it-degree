// Question bank for the DLBCSDSJCL01 mock exam. Every template makes a slightly different question each time.
// tests/run.mjs compiles and runs the Java in here, so the marked answers are checked against real Java.

export function random(seed) {               // same seed, same exam
  let a = seed >>> 0;
  const next = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const r = {
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: list => list[Math.floor(next() * list.length)],
    shuffle: list => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; },
    some: (list, n) => r.shuffle(list).slice(0, n),
  };
  return r;
}

const WORDS = ['java', 'stream', 'object', 'string', 'buffer', 'reader', 'method', 'letter', 'planet', 'garden', 'window', 'silver'];
const NAMES = ['Ana', 'Ben', 'Cara', 'Dan', 'Eva', 'Finn', 'Gina', 'Hugo'];
const P = 'What does this print?';
const cap = s => s[0].toUpperCase() + s.slice(1);

/* ------------------------------------------------------------------ multiple choice
   { q, code, decl, right, wrong: [...], why, java }   java: 'prints' (checked by running), 'breaks' (must not compile) or nothing */
export const MC = [
  /* Unit 1: programming style */
  { id: 'override-typo', unit: 1, topic: '@Override', make: r => { const c = r.pick(['Student', 'Product', 'Book', 'Order']); return {
    q: 'What happens when you compile this class?', decl: `class ${c} {\n    int id;\n\n    @Override\n    public boolean equals(${c} other) {\n        return id == other.id;\n    }\n}`, java: 'breaks',
    right: 'Compile error: the method does not override anything', wrong: ['It compiles and overrides equals() from Object', 'It compiles, but gives a deprecation warning', 'It compiles, but throws an exception when called'],
    why: `equals() in Object takes an Object. With a ${c} parameter this is an overload, and @Override makes the compiler catch it.` }; } },
  { id: 'annotation-job', unit: 1, topic: 'Annotations', make: r => { const all = { '@Override': 'The compiler checks that the method really overrides one from a superclass', '@Deprecated': 'It marks something as outdated, so using it gives a warning', '@SuppressWarnings': 'It tells the compiler not to show certain warnings' }; const a = r.pick(Object.keys(all)); return {
    q: `What does \`${a}\` do?`, right: all[a], wrong: [...Object.values(all).filter(x => x !== all[a]), 'It makes the method run faster at runtime'], why: `${a}: ${all[a][0].toLowerCase() + all[a].slice(1)}.` }; } },
  { id: 'javadoc-tag', unit: 1, topic: 'Javadoc', make: r => { const all = { '@param': 'describes one parameter of a method', '@return': 'describes the value a method gives back', '@throws': 'describes an exception a method can throw', '@author': 'names who wrote the class' }; const t = r.pick(Object.keys(all)); return {
    q: `Which Javadoc tag ${all[t]}?`, right: t, wrong: Object.keys(all).filter(x => x !== t), why: `${t} ${all[t]}.` }; } },
  { id: 'javadoc-start', unit: 1, topic: 'Javadoc', make: () => ({ q: 'Which comment is picked up by the Javadoc tool?', right: '/** Adds two numbers. */', wrong: ['/* Adds two numbers. */', '// Adds two numbers.', '/// Adds two numbers.'], why: 'A Javadoc comment starts with /** (two stars). With one star it is an ordinary comment.' }) },
  { id: 'naming', unit: 1, topic: 'Naming conventions', make: r => { const [what, right, wrong, rule] = r.pick([
    ['a constant', 'MAX_SIZE', ['maxSize', 'MaxSize', 'max_size'], 'Constants are written in capitals with underscores.'],
    ['a class', 'OrderItem', ['orderItem', 'ORDER_ITEM', 'order_item'], 'Classes use UpperCamelCase.'],
    ['a method', 'getTotal', ['GetTotal', 'GET_TOTAL', 'get_total'], 'Methods use lowerCamelCase.'],
    ['a package', 'com.shop.orders', ['Com.Shop.Orders', 'COM.SHOP.ORDERS', 'com.shop.OrdersPackage'], 'Packages are all lowercase.']]); return { q: `Which name follows the Java conventions for ${what}?`, right, wrong, why: rule }; } },
  { id: 'overload-override', unit: 1, topic: 'Override and overload', make: r => { const over = r.pick([true, false]); return {
    q: over ? 'A subclass has a method with the same name and the same parameters as one in its superclass. What is that called?' : 'A class has two methods with the same name but different parameters. What is that called?',
    right: over ? 'Overriding' : 'Overloading', wrong: [over ? 'Overloading' : 'Overriding', 'Cloning', 'Casting'], why: 'Override: same signature in a subclass, and it replaces the behaviour. Overload: same name, different parameters.' }; } },

  /* Unit 2: working with objects */
  { id: 'eq-strings', unit: 2, topic: '== and equals()', make: r => { const w = r.pick(WORDS); return { q: P, java: 'prints',
    code: `String a = new String("${w}");\nString b = new String("${w}");\nSystem.out.println((a == b) + " " + a.equals(b));`, right: 'false true', wrong: ['true true', 'false false', 'true false'], why: '== asks whether it is the same object. equals() asks whether the content is the same.' }; } },
  { id: 'eq-same-ref', unit: 2, topic: '== and equals()', make: r => { const w = r.pick(WORDS); return { q: P, java: 'prints',
    code: `String a = new String("${w}");\nString b = a;\nString c = new String("${w}");\nSystem.out.println((a == b) + " " + (a == c));`, right: 'true false', wrong: ['true true', 'false false', 'false true'], why: 'b = a copies the reference, so both point to one object. c is a second object.' }; } },
  { id: 'eq-missing', unit: 2, topic: 'equals()', make: r => { const n = r.int(2, 9); return { q: P, java: 'prints', decl: 'class Box {\n    int size;\n    Box(int size) { this.size = size; }\n}',
    code: `Box a = new Box(${n});\nBox b = new Box(${n});\nSystem.out.println(a.equals(b));`, right: 'false', wrong: ['true', 'Compile error', String(n)], why: 'Box does not override equals(), so it uses the one from Object, which compares references like ==.' }; } },
  { id: 'contract', unit: 2, topic: 'The equals() contract', make: r => { const all = { Reflexive: 'x.equals(x) returns false', Symmetric: 'x.equals(y) is true, but y.equals(x) is false', Transitive: 'x.equals(y) and y.equals(z) are true, but x.equals(z) is false', Consistent: 'x.equals(y) gives true, then false, though nothing changed' }; const k = r.pick(Object.keys(all)); return {
    q: `${all[k]}. Which requirement of equals() is broken?`, right: k, wrong: Object.keys(all).filter(x => x !== k), why: 'The five: reflexive, symmetric, transitive, consistent, and x.equals(null) is false.' }; } },
  { id: 'hash-rule', unit: 2, topic: 'hashCode()', make: r => r.pick([
    { q: 'a.equals(b) is true. What must be true of their hash codes?', right: 'They must be the same', wrong: ['They must be different', 'They can be anything', 'They must both be 0'], why: 'Equal objects must have equal hash codes.' },
    { q: 'Two objects have the same hash code. What do you know about equals()?', right: 'Nothing for certain: they may or may not be equal', wrong: ['They are equal', 'They are not equal', 'They are the same object'], why: 'The rule only goes one way: equal objects have equal hash codes, not the reverse.' },
    { q: 'You override equals(). Which other method should you override with it?', right: 'hashCode()', wrong: ['clone()', 'toString()', 'finalize()'], why: 'Without a matching hashCode(), a HashSet or HashMap cannot find equal objects.' }]) },
  { id: 'compare-strings', unit: 2, topic: 'compareTo()', make: r => { const i = r.int(0, 5), d = r.int(1, 6), up = r.pick([true, false]); const x = 'abcdefghijklm'[i], y = 'abcdefghijklm'[i + d]; const [a, b] = up ? [x, y] : [y, x], v = up ? -d : d; return { q: P, java: 'prints',
    code: `System.out.println("${a}".compareTo("${b}"));`, right: String(v), wrong: [String(-v), '0', up ? 'true' : 'false'], why: `Negative means the first one sorts earlier. "${x}" comes before "${y}", ${d} letter${d > 1 ? 's' : ''} apart.` }; } },
  { id: 'compare-sign', unit: 2, topic: 'compareTo()', make: r => { const n = r.pick([-5, -2, 3, 8]); return { q: `\`a.compareTo(b)\` returns ${n}. What does that tell you?`, right: n < 0 ? 'a comes before b' : 'a comes after b', wrong: [n < 0 ? 'a comes after b' : 'a comes before b', 'a and b are equal', `a and b differ in ${Math.abs(n)} fields`], why: 'Only the sign matters: negative is before, zero is equal, positive is after.' }; } },
  { id: 'shallow', unit: 2, topic: 'clone()', make: r => { const [a, b, c] = r.some([1, 2, 3, 4, 5, 6, 7, 8, 9], 3); return { q: P, java: 'prints', decl: 'class Team implements Cloneable {\n    int[] scores;\n    Team(int[] s) { scores = s; }\n    public Team clone() throws CloneNotSupportedException {\n        return (Team) super.clone();\n    }\n}',
    code: `Team t1 = new Team(new int[]{${a}, ${b}});\nTeam t2 = t1.clone();\nt2.scores[0] = ${c};\nSystem.out.println(t1.scores[0]);`, right: String(c), wrong: [String(a), String(b), '0'], why: 'super.clone() is shallow. It copies the reference, so both teams share one array.' }; } },
  { id: 'clone-marker', unit: 2, topic: 'clone()', make: () => ({ q: 'A class overrides clone() and calls super.clone(), but does not implement Cloneable. What happens when clone() is called?', right: 'CloneNotSupportedException', wrong: ['It returns null', 'It returns a deep copy', 'NullPointerException'], why: 'Cloneable has no methods. It only marks that copying is allowed, and Object.clone() checks for it.' }) },
  { id: 'tostring', unit: 2, topic: 'toString()', make: () => ({ q: 'A class does not override toString(). What do you see when you print one of its objects?', right: 'The class name, an @ and a hexadecimal number', wrong: ['All field names and values', 'null', 'An empty line'], why: 'Object.toString() returns the class name, @ and the hash code in hexadecimal.' }) },

  /* Unit 3: packages and libraries */
  { id: 'auto-import', unit: 3, topic: 'Imports', make: r => { const right = r.pick(['String', 'Math', 'Integer', 'System']); return { q: 'Which class can you use without an import?', right, wrong: r.some(['ArrayList', 'File', 'SimpleDateFormat', 'Date', 'Scanner', 'HashMap'], 3), why: `${right} is in java.lang, the only package that is imported automatically.` }; } },
  { id: 'which-package', unit: 3, topic: 'Library structure', make: r => { const all = { ArrayList: 'java.util', HashMap: 'java.util', GregorianCalendar: 'java.util', Date: 'java.util', Iterator: 'java.util', File: 'java.io', BufferedReader: 'java.io', FileWriter: 'java.io', SimpleDateFormat: 'java.text', Math: 'java.lang', StringBuffer: 'java.lang' }; const c = r.pick(Object.keys(all)); return { q: `Which package is \`${c}\` in?`, right: all[c], wrong: ['java.util', 'java.io', 'java.text', 'java.lang'].filter(p => p !== all[c]), pkg: [c, all[c]], why: `${all[c]}.${c}. Collections and calendar: java.util. Files and streams: java.io. Formatting: java.text.` }; } },
  { id: 'file-order', unit: 3, topic: 'Imports', make: () => ({ q: 'In which order do these appear in a Java source file?', right: 'package, import, class', wrong: ['import, package, class', 'class, import, package', 'package, class, import'], why: 'The package line is always first, then the imports, then the class.' }) },
  { id: 'wildcard', unit: 3, topic: 'Imports', make: () => ({ q: 'What does `import java.util.*;` do?', right: 'Makes the classes in java.util available, but not those in its subpackages', wrong: ['Makes java.util and all its subpackages available', 'Copies all of java.util into your program', 'Makes every class in the Java Class Library available'], why: 'The star covers one package only. java.util.function, for example, needs its own import.' }) },
  { id: 'classpath', unit: 3, topic: 'Classpath', make: () => ({ q: 'What is the classpath for?', right: 'It tells Java where to look for classes and libraries', wrong: ['It lists the methods of a class', 'It sets where the program saves its files', 'It decides the order in which classes run'], why: 'The compiler and the JVM search the classpath for .class files and .jar libraries.' }) },

  /* Unit 4: data structures */
  { id: 'map-dup', unit: 4, topic: 'Map', make: r => { const [a, b] = r.some(NAMES, 2), [x, y, z] = r.some([3, 4, 5, 6, 7, 8, 9], 3); return { q: P, java: 'prints', code: `Map<String, Integer> m = new HashMap<>();\nm.put("${a}", ${x});\nm.put("${b}", ${y});\nm.put("${a}", ${z});\nSystem.out.println(m.size() + " " + m.get("${a}"));`, right: `2 ${z}`, wrong: [`3 ${z}`, `2 ${x}`, `3 ${x}`], why: 'Keys are unique. The second put() with the same key replaces the value, and the size stays 2.' }; } },
  { id: 'map-missing', unit: 4, topic: 'Map', make: r => { const [a, b] = r.some(NAMES, 2); return { q: P, java: 'prints', code: `Map<String, Integer> m = new HashMap<>();\nm.put("${a}", ${r.int(1, 9)});\nSystem.out.println(m.get("${b}"));`, right: 'null', wrong: ['0', 'An exception is thrown', '-1'], why: 'get() returns null for a key that is not there.' }; } },
  { id: 'treemap', unit: 4, topic: 'Map', make: r => { const k = r.some([1, 2, 3, 4, 5, 6, 7, 8, 9], 3), s = [...k].sort(); const [x, y, z] = r.some(NAMES, 3); const m = { [k[0]]: x, [k[1]]: y, [k[2]]: z }; const f = o => `{${o.map(i => `${i}=${m[i]}`).join(', ')}}`; return { q: P, java: 'prints', code: `TreeMap<Integer, String> t = new TreeMap<>();\nt.put(${k[0]}, "${x}");\nt.put(${k[1]}, "${y}");\nt.put(${k[2]}, "${z}");\nSystem.out.println(t);`, right: f(s), wrong: [f([...s].reverse()), `[${s.map(i => m[i]).join(', ')}]`, f([s[1], s[0], s[2]])], why: 'A TreeMap keeps its keys sorted, whatever order you add them in.' }; } },
  { id: 'set-dup', unit: 4, topic: 'Set', make: r => { const [a, b] = r.some(NAMES, 2); return { q: P, java: 'prints', code: `Set<String> s = new HashSet<>();\ns.add("${a}");\ns.add("${b}");\nboolean added = s.add("${a}");\nSystem.out.println(added + " " + s.size());`, right: 'false 2', wrong: ['true 3', 'true 2', 'false 3'], why: 'A Set refuses duplicates: add() returns false and the size does not change.' }; } },
  { id: 'treeset', unit: 4, topic: 'Set', make: r => { const n = r.some([1, 2, 3, 4, 5, 6, 7, 8, 9], 3), s = [...n].sort(), all = [...n, n[0]]; const f = l => `[${l.join(', ')}]`; return { q: P, java: 'prints', code: `TreeSet<Integer> t = new TreeSet<>();\n${all.map(x => `t.add(${x});`).join(' ')}\nSystem.out.println(t);`, right: f(s), wrong: [f(all), f([...s].reverse()), f([...all].sort())], why: 'A TreeSet sorts its elements and drops duplicates.' }; } },
  { id: 'wrapper', unit: 4, topic: 'Generics and wrapper classes', make: r => { const [p, w] = r.pick([['int', 'Integer'], ['double', 'Double'], ['char', 'Character'], ['boolean', 'Boolean']]), c = r.pick(['ArrayList', 'LinkedList', 'HashSet']); return { q: 'Which line compiles?', right: `${c}<${w}> x = new ${c}<>();`, wrong: [`${c}<${p}> x = new ${c}<>();`, `${c}<${p}> x = new ${c}<${w}>();`, `${c} x<${w}> = new ${c}();`], lines: true, why: `Collections hold objects only, so ${p} has to be written as its wrapper class, ${w}.` }; } },
  { id: 'remove-index', unit: 4, topic: 'List', make: r => { const [a, b, c] = r.some([10, 20, 30, 40, 50], 3); return { q: P, java: 'prints', code: `List<Integer> l = new ArrayList<>();\nl.add(${a}); l.add(${b}); l.add(${c});\nl.remove(1);\nSystem.out.println(l);`, right: `[${a}, ${c}]`, wrong: [`[${b}, ${c}]`, `[${a}, ${b}, ${c}]`, `[${a}, ${b}]`], why: 'remove(1) with an int removes the element at index 1, the second one.' }; } },
  { id: 'add-index', unit: 4, topic: 'List', make: r => { const [a, b, c] = r.some(NAMES, 3); return { q: P, java: 'prints', code: `List<String> l = new ArrayList<>();\nl.add("${a}");\nl.add("${b}");\nl.add(1, "${c}");\nSystem.out.println(l);`, right: `[${a}, ${c}, ${b}]`, wrong: [`[${a}, ${b}, ${c}]`, `[${c}, ${a}, ${b}]`, `[${a}, ${c}]`], why: 'add(1, …) inserts at index 1 and moves the rest along. Nothing is replaced.' }; } },
  { id: 'array-bounds', unit: 4, topic: 'Arrays', make: r => { const n = r.int(3, 8); return { q: `\`int[] a = new int[${n}];\` What happens with \`a[${n}] = 1;\`?`, right: 'ArrayIndexOutOfBoundsException at runtime', wrong: ['It sets the last element', 'The array grows by one', 'Compile error'], why: `The indexes run from 0 to ${n - 1}. The compiler does not check them, so it fails at runtime.` }; } },
  { id: 'array-default', unit: 4, topic: 'Arrays', make: r => { const [t, v, bad] = r.pick([['int', '0', 'null'], ['String', 'null', '0'], ['boolean', 'false', 'null'], ['double', '0.0', 'null']]), n = r.int(2, 6); return { q: P, java: 'prints', code: `${t}[] a = new ${t}[${n}];\nSystem.out.println(a[0] + " " + a.length);`, right: `${v} ${n}`, wrong: [`${bad} ${n}`, `${v} ${n - 1}`, 'Compile error'], why: `A new ${t} array is filled with ${v}. length is a field, so it has no brackets.` }; } },
  { id: 'stack', unit: 4, topic: 'Stack', make: r => { const [a, b, c] = r.some(['A', 'B', 'C', 'D', 'E'], 3), twice = r.pick([true, false]); return { q: P, java: 'prints', code: `Stack<String> s = new Stack<>();\ns.push("${a}"); s.push("${b}"); s.push("${c}");\ns.pop();${twice ? '\ns.pop();' : ''}\nSystem.out.println(s.peek() + s.size());`, right: twice ? `${a}1` : `${b}2`, wrong: twice ? [`${c}1`, `${b}1`, `${a}0`] : [`${c}2`, `${a}2`, `${b}1`], why: 'Last in, first out. pop() removes the top, peek() only looks at it.' }; } },
  { id: 'queue', unit: 4, topic: 'Queue', make: r => { const [a, b, c] = r.some(['A', 'B', 'C', 'D', 'E'], 3); return { q: P, java: 'prints', code: `Queue<String> q = new LinkedList<>();\nq.offer("${a}"); q.offer("${b}"); q.offer("${c}");\nq.poll();\nSystem.out.println(q.peek() + q.size());`, right: `${b}2`, wrong: [`${c}2`, `${a}3`, `${a}2`], why: 'First in, first out. poll() takes the oldest one, so the second is now at the front.' }; } },
  { id: 'list-speed', unit: 4, topic: 'ArrayList and LinkedList', make: r => r.pick([
    { q: 'You read elements by index thousands of times and rarely add any. Which list fits best?', right: 'ArrayList', wrong: ['LinkedList', 'Both are equally fast', 'Neither has get(index)'], why: 'An ArrayList jumps straight to an index. A LinkedList has to walk there.' },
    { q: 'You keep adding and removing at the front of a long list. Which fits best?', right: 'LinkedList', wrong: ['ArrayList', 'Both are equally fast', 'Neither allows it'], why: 'A LinkedList only changes the links at the front. An ArrayList has to move every element.' }]) },
  { id: 'choose', unit: 4, topic: 'Choosing a collection', make: r => { const [need, right, wrong, why] = r.pick([
    ['store each e-mail address only once, in any order', 'HashSet', ['ArrayList', 'HashMap', 'Stack'], 'A Set holds each element once.'],
    ['find a customer’s name by their number', 'HashMap', ['HashSet', 'LinkedList', 'TreeSet'], 'A Map finds a value by its key.'],
    ['keep numbers sorted and without duplicates', 'TreeSet', ['HashSet', 'ArrayList', 'Stack'], 'A TreeSet sorts and drops duplicates.'],
    ['undo the most recent action first', 'Stack', ['Queue', 'HashSet', 'TreeMap'], 'Last in, first out.']]); return { q: `You need to ${need}. Which collection fits best?`, right, wrong, why }; } },
  { id: 'iterator-remove', unit: 4, topic: 'Iterator', make: () => ({ q: 'You call `list.remove(x)` inside a for-each loop over the same list. What usually happens?', right: 'ConcurrentModificationException', wrong: ['Every match is removed safely', 'Compile error', 'NullPointerException'], why: 'Changing the list behind the iterator’s back breaks the loop. Use an Iterator and call it.remove().' }) },

  /* Unit 5: strings and calendar */
  { id: 'immutable', unit: 5, topic: 'Strings don’t change', make: r => { const w = r.pick(WORDS), l = w[r.int(1, 3)], [call, would] = r.pick([[`replace('${l}', '#')`, w.replaceAll(l, '#')], ['toUpperCase()', w.toUpperCase()], ['concat("!")', w + '!'], ['substring(2)', w.slice(2)]]); return { q: P, java: 'prints', code: `String s = "${w}";\ns.${call};\nSystem.out.println(s);`, right: w, wrong: [would, 'null', 'Compile error'], why: `The method returns a new String, and here nobody keeps it. To change s: s = s.${call};` }; } },
  { id: 'reassigned', unit: 5, topic: 'Strings don’t change', make: r => { const w = r.pick(WORDS), U = w.toUpperCase(); return { q: P, java: 'prints', code: `String s = "${w}";\ns = s.toUpperCase();\ns.concat("!");\nSystem.out.println(s);`, right: U, wrong: [U + '!', w, w + '!'], why: 'The first result is assigned back to s. The second is thrown away.' }; } },
  { id: 'substring', unit: 5, topic: 'String methods', make: r => { const w = r.pick(WORDS.slice(1)), a = r.int(0, 2), b = r.int(a + 2, w.length - 1); return { q: P, java: 'prints', code: `System.out.println("${w}".substring(${a}, ${b}));`, right: w.slice(a, b), wrong: [w.slice(a, b + 1), w.slice(a + 1, b), w.slice(a + 1, b + 1)], why: `It starts at index ${a} and stops before index ${b}.` }; } },
  { id: 'charat', unit: 5, topic: 'String methods', make: r => { const w = r.pick(['planet', 'garden', 'object', 'silver', 'stream', 'method']), i = r.int(1, 4); return { q: P, java: 'prints', code: `String s = "${w}";\nSystem.out.println(s.charAt(${i}) + " " + s.indexOf("${w[i]}"));`, right: `${w[i]} ${i}`, wrong: [`${w[i - 1]} ${i}`, `${w[i]} ${i + 1}`, `${w[i + 1]} ${i}`], why: 'Both count from 0.' }; } },
  { id: 'split', unit: 5, topic: 'split()', make: r => { const n = r.some(NAMES, 4), i = r.int(1, 2), sep = r.pick([',', ';', '-']); return { q: P, java: 'prints', code: `String[] p = "${n.join(sep)}".split("${sep}");\nSystem.out.println(p.length + " " + p[${i}]);`, right: `4 ${n[i]}`, wrong: [`4 ${n[i - 1]}`, `3 ${n[i]}`, `3 ${n[i - 1]}`], why: 'split() gives an array of the four parts. Arrays count from 0.' }; } },
  { id: 'buffer', unit: 5, topic: 'StringBuffer', make: r => { const w = r.pick(WORDS).slice(0, 4), x = r.pick(['x', 'z', '1']), rev = r.pick([true, false]), done = w + x, back = [...done].reverse().join(''); return { q: P, java: 'prints', code: `StringBuffer sb = new StringBuffer("${w}");\nsb.append("${x}");\n${rev ? 'sb.reverse();\n' : ''}System.out.println(sb);`, right: rev ? back : done, wrong: rev ? [done, w, [...w].reverse().join('') + x] : [w, x + w, back], why: 'A StringBuffer changes itself, so nothing has to be assigned back. That is the difference from String.' }; } },
  { id: 'buffer-insert', unit: 5, topic: 'StringBuffer', make: r => { const w = r.pick(WORDS), i = r.int(1, 3); return { q: P, java: 'prints', code: `StringBuffer sb = new StringBuffer("${w}");\nsb.insert(${i}, "-");\nSystem.out.println(sb);`, right: w.slice(0, i) + '-' + w.slice(i), wrong: [w.slice(0, i - 1) + '-' + w.slice(i - 1), w.slice(0, i) + '-' + w.slice(i + 1), w.slice(0, i + 1) + '-' + w.slice(i + 1)], why: `insert(${i}, …) puts the text before the character at index ${i}.` }; } },
  { id: 'cal-month', unit: 5, topic: 'GregorianCalendar', make: r => { const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], m = r.int(1, 10), d = r.int(2, 28); return { q: 'Which date is this?', code: `new GregorianCalendar(2026, ${m}, ${d})`, cal: [m, d, names[m]], right: `${d} ${names[m]} 2026`, wrong: [`${d} ${names[m - 1]} 2026`, `${d} ${names[m + 1]} 2026`, `${d - 1} ${names[m]} 2026`], why: `Months count from 0, so ${m} is ${names[m]}. Days count from 1 as usual.` }; } },
  { id: 'cal-get', unit: 5, topic: 'GregorianCalendar', make: r => { const m = r.int(1, 9), d = r.int(13, 28); return { q: P, java: 'prints', code: `GregorianCalendar c = new GregorianCalendar(2026, ${m}, ${d});\nSystem.out.println(c.get(Calendar.DAY_OF_MONTH) + "." + c.get(Calendar.MONTH));`, right: `${d}.${m}`, wrong: [`${d}.${m + 1}`, `${d - 1}.${m}`, `${m}.${d}`], why: 'get(Calendar.MONTH) also counts from 0. Add 1 when you want to show it.' }; } },
  { id: 'cal-add', unit: 5, topic: 'GregorianCalendar', make: r => { const [m, last] = r.pick([[0, 31], [2, 31], [3, 30], [4, 31], [5, 30], [7, 31]]), n = r.int(2, 5); return { q: P, java: 'prints', code: `GregorianCalendar c = new GregorianCalendar(2026, ${m}, ${last});\nc.add(Calendar.DAY_OF_MONTH, ${n});\nSystem.out.println(c.get(Calendar.DAY_OF_MONTH) + " " + c.get(Calendar.MONTH));`, right: `${n} ${m + 1}`, wrong: [`${last + n} ${m}`, `${n} ${m}`, `${n} ${m + 2}`], why: 'add() rolls over into the next month. The month is still counted from 0.' }; } },
  { id: 'sdf', unit: 5, topic: 'SimpleDateFormat', make: r => { const m = r.int(1, 8), d = r.int(13, 28), bad = r.pick([true, false]), M = String(m + 1).padStart(2, '0'), m0 = String(m).padStart(2, '0'); return { q: P, java: 'prints', code: `Date date = new GregorianCalendar(2026, ${m}, ${d}).getTime();\nSimpleDateFormat f = new SimpleDateFormat("dd.${bad ? 'mm' : 'MM'}.yyyy");\nSystem.out.println(f.format(date));`, right: bad ? `${d}.00.2026` : `${d}.${M}.2026`, wrong: [bad ? `${d}.${M}.2026` : `${d}.00.2026`, `${d}.${m0}.2026`, `2026.${M}.${d}`], why: bad ? 'Small mm means minutes, and the time here is 00:00. Months need capital MM.' : 'Capital MM is the month, written the normal way: 01 to 12.' }; } },
  { id: 'valueof', unit: 5, topic: 'String.valueOf()', make: r => { const a = r.int(2, 9), b = r.int(2, 9); return { q: P, java: 'prints', code: `String s = String.valueOf(${a}) + String.valueOf(${b});\nSystem.out.println(s);`, right: `${a}${b}`, wrong: [String(a + b), `${a} ${b}`, 'Compile error'], why: 'valueOf() turns each number into text, and + joins text.' }; } },
  { id: 'plus-order', unit: 5, topic: 'Joining strings', make: r => { const [a, b, c] = [r.int(1, 4), r.int(1, 4), r.int(5, 9)], first = r.pick([true, false]); return { q: P, java: 'prints', code: first ? `System.out.println(${a} + ${b} + "${c}");` : `System.out.println("${c}" + ${a} + ${b});`, right: first ? `${a + b}${c}` : `${c}${a}${b}`, wrong: first ? [`${a}${b}${c}`, String(a + b + c), `${a}${b + c}`] : [`${c}${a + b}`, String(a + b + c), `${c + a}${b}`], why: 'Java works from left to right. From the first String on, + joins instead of adding.' }; } },

  /* Unit 6: files and streams */
  { id: 'reader-or-stream', unit: 6, topic: 'Readers and streams', make: r => { const [need, right, others, why] = r.pick([
    ['read a photo (.jpg)', 'FileInputStream', ['FileReader', 'FileWriter', 'FileOutputStream'], 'Pictures are bytes, so use a stream.'],
    ['read a text file', 'FileReader', ['FileInputStream', 'FileWriter', 'FileOutputStream'], 'Text is characters, so use a Reader.'],
    ['write a text file', 'FileWriter', ['FileReader', 'FileOutputStream', 'FileInputStream'], 'Text is characters, so use a Writer.'],
    ['save a sound file you downloaded', 'FileOutputStream', ['FileWriter', 'FileInputStream', 'FileReader'], 'Sound is bytes, so use a stream.']]); return { q: `You want to ${need}. Which class is meant for that?`, right, wrong: others, why: why + ' Reader and Writer: characters. InputStream and OutputStream: bytes.' }; } },
  { id: 'end-of-file', unit: 6, topic: 'Reading files', make: r => r.pick([
    { q: 'What does readLine() of a BufferedReader return at the end of the file?', right: 'null', wrong: ['-1', 'An empty String', 'It throws an EOFException'], why: 'readLine() returns null. read() is the one that returns -1.' },
    { q: 'What does read() of a FileInputStream return at the end of the file?', right: '-1', wrong: ['0', 'null', 'It throws an EOFException'], why: 'read() returns -1. readLine() is the one that returns null.' }]) },
  { id: 'file-object', unit: 6, topic: 'File', make: r => { const n = r.pick(['data', 'notes', 'report']) + r.int(100, 999); return { q: `There is no file called ${n}.txt. ${P}`, java: 'prints', code: `File f = new File("${n}.txt");\nSystem.out.println(f.exists());`, right: 'false', wrong: ['true', 'FileNotFoundException', 'null'], why: 'A File object is only a path. createNewFile() is what makes the file.' }; } },
  { id: 'file-method', unit: 6, topic: 'File', make: r => { const all = { 'mkdir()': 'creates a folder', 'length()': 'gives the size in bytes', 'isDirectory()': 'tells you whether it is a folder', 'exists()': 'tells you whether it is there at all', 'delete()': 'removes the file' }; const k = r.pick(Object.keys(all)); return { q: `Which method of File ${all[k]}?`, right: k, wrong: r.some(Object.keys(all).filter(x => x !== k), 3), why: `${k} ${all[k]}.` }; } },
  { id: 'append', unit: 6, topic: 'Writing files', make: () => ({ q: 'What does the `true` do in `new FileWriter("log.txt", true)`?', right: 'New text is added at the end of the file', wrong: ['The file is overwritten without asking', 'The file is created if it is missing', 'The file is closed automatically'], why: 'The second argument is append. Without it, the old content is lost.' }) },
  { id: 'checked', unit: 6, topic: 'Reading files', make: () => ({ q: 'You use a FileReader without try/catch and without throws. What happens?', right: 'Compile error', wrong: ['It runs, unless the file is missing', 'It runs, with a warning', 'NullPointerException at runtime'], why: 'Its constructor can throw FileNotFoundException, a checked exception. The compiler makes you deal with it.' }) },
  { id: 'buffered', unit: 6, topic: 'Reading files', make: () => ({ q: 'Why put a FileReader inside a BufferedReader?', right: 'It reads in larger blocks and adds readLine()', wrong: ['It can read pictures as well', 'It means you no longer need to handle IOException', 'It sorts the lines'], why: 'The buffer means fewer trips to the disk, and readLine() gives you a whole line.' }) },
];

/* ------------------------------------------------------------------ written questions, 7 points each
   parts: { pts, label, ok: regex | function | null }   null means only you can judge it.
   slips: [pattern, comment] are the red-pen notes for typical mistakes.
   Patterns look at the code after tidy(): no comments, single spaces, no spaces around symbols. */
export const tidy = code => String(code).replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ').replace(/\s+/g, ' ').replace(/ ?([^\w\s"']) ?/g, '$1').replace(/>(?=[A-Za-z_])/g, '> ').trim();
const PRIMITIVE = [/<(?:\w+,)?(int|double|char|boolean|long|float|short|byte)\b/, m => `<${m[1]}> can’t go in a collection. Use the wrapper class: ${{ int: 'Integer', char: 'Character' }[m[1]] ?? cap(m[1])}.`];
const lower = s => s[0].toLowerCase() + s.slice(1);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const CLASSES = [['Student', 'id', 'name'], ['Product', 'number', 'title'], ['Book', 'pages', 'title'], ['Employee', 'staffNumber', 'surname'], ['Car', 'year', 'model'], ['City', 'population', 'name']];

export const WRITTEN = [
  { id: 'w-equals', unit: 2, topic: 'Writing equals()', family: 'objects', make: r => { const [C, n, s] = r.pick(CLASSES); return {
    q: `The class ${C} has two fields: \`int ${n}\` and \`String ${s}\`. Two ${C} objects are equal when both fields match. Write the equals() method.`,
    model: `@Override\npublic boolean equals(Object obj) {\n    if (this == obj) return true;\n    if (obj == null || getClass() != obj.getClass()) return false;\n    ${C} other = (${C}) obj;\n    return ${n} == other.${n} && ${s}.equals(other.${s});\n}`,
    wrap: m => `class ${C} { int ${n}; String ${s}; ${C}(int a, String b) { ${n} = a; ${s} = b; } ${m} }`, use: `System.out.print(new ${C}(1, new String("a")).equals(new ${C}(1, new String("a"))) + " " + new ${C}(1, "a").equals(new ${C}(2, "a")) + " " + new ${C}(1, "a").equals(null) + " " + new ${C}(1, "a").equals("a"));`, prints: 'true false false false',
    parts: [
      { pts: 1, label: 'public boolean equals', ok: /public boolean equals\(/ },
      { pts: 1, label: 'The parameter is an Object', ok: /boolean equals\((?:final )?Object \w+\)/ },
      { pts: 1, label: 'Returns true for the same object', ok: /this==\w+|\w+==this/ },
      { pts: 1, label: 'Handles null and other classes', ok: /getClass\(\)!=\w+\.getClass\(\)|\w+\.getClass\(\)!=(this\.)?getClass\(\)|getClass\(\)==|instanceof/ },
      { pts: 1, label: `Casts to ${C}`, ok: new RegExp(`\\(${C}\\)|instanceof ${C} \\w+`) },
      { pts: 1, label: `Compares ${n} with ==`, ok: new RegExp(`\\b${n}==\\w+\\.(?:${n}|get${cap(n)}\\(\\))|\\w+\\.${n}==(?:this\\.)?${n}\\b|\\b${n}!=\\w+\\.${n}|Integer\\.compare\\(`) },
      { pts: 1, label: `Compares ${s} with equals()`, ok: new RegExp(`${s}\\.equals\\(|Objects\\.equals\\(`) }],
    slips: [[new RegExp(`equals\\(${C} `), () => `equals(${C} …) is an overload. The parameter must be Object, or it never overrides anything.`], [new RegExp(`\\b${s}==|\\.${s}==`), () => `${s} is a String. == compares references, so use equals().`]],
    bad: [[`public boolean equals(${C} o) { return ${n} == o.${n} && ${s} == o.${s}; }`, 3]] }; } },

  { id: 'w-compareto', unit: 2, topic: 'Writing compareTo()', family: 'objects', make: r => { const [C, n, s] = r.pick(CLASSES), text = r.pick([true, false]), f = text ? s : n; return {
    q: `Objects of the class ${C} should be sorted by \`${text ? 'String' : 'int'} ${f}\`, ${text ? 'from A to Z' : 'smallest first'}. Write the class with this one field and the method that makes sorting possible.`,
    model: `public class ${C} implements Comparable<${C}> {\n    private ${text ? 'String' : 'int'} ${f};\n\n    @Override\n    public int compareTo(${C} other) {\n        return ${text ? `${f}.compareTo(other.${f})` : `Integer.compare(${f}, other.${f})`};\n    }\n}`,
    whole: C, parts: [
      { pts: 2, label: `implements Comparable<${C}>`, ok: new RegExp(`class ${C} implements Comparable<${C}>`) },
      { pts: 1, label: 'public int compareTo', ok: /public int compareTo\(/ },
      { pts: 1, label: `The parameter is a ${C}`, ok: new RegExp(`compareTo\\((?:final )?${C} \\w+\\)`) },
      { pts: 1, label: `Declares the field ${f}`, ok: new RegExp(`${text ? 'String' : 'int'} ${f}\\b[;=]`) },
      { pts: 2, label: text ? `Compares with ${f}.compareTo(…)` : 'Returns negative, zero or positive, in the right order', ok: text ? new RegExp(`(?:^|[^\\w.])(?:this\\.)?${f}\\.compareTo(?:IgnoreCase)?\\(\\w+\\.${f}\\)`) : t => new RegExp(`Integer\\.compare\\((?:this\\.)?${f},\\w+\\.${f}\\)|return(?: |\\()(?:this\\.)?${f}-\\w+\\.${f}`).test(t) || (new RegExp(`(?:[^.\\w]|this\\.)${f}<\\w+\\.${f}\\)\\{?return ?-`).test(t) && /return 1/.test(t) && /return 0/.test(t)) }],
    slips: [[/implements Comparable(?!<)/, () => `Write the type too: Comparable<${C}>. Without it, the parameter has to be Object.`], [/implements Comparator/, () => 'Comparator is a separate class that compares two others. A class that sorts itself implements Comparable.'], [/boolean compareTo/, () => 'compareTo() returns an int, not a boolean.']],
    bad: [[`public class ${C} implements Comparable { ${text ? 'String' : 'int'} ${f}; public boolean compareTo(${C} o) { return ${f} == o.${f}; } }`, 2]] }; } },

  { id: 'w-clone', unit: 2, topic: 'Writing clone()', family: 'objects', make: r => { const [C, n, s] = r.pick(CLASSES); return {
    q: `Write the class ${C} with the fields \`int ${n}\` and \`String ${s}\` so that its objects can be copied with clone().`,
    model: `public class ${C} implements Cloneable {\n    private int ${n};\n    private String ${s};\n\n    @Override\n    public Object clone() throws CloneNotSupportedException {\n        return super.clone();\n    }\n}`,
    whole: C, parts: [
      { pts: 2, label: 'implements Cloneable', ok: /implements (?:\w+,)?Cloneable/ },
      { pts: 1, label: 'Declares both fields', ok: t => new RegExp(`int ${n};`).test(t) && new RegExp(`String ${s};`).test(t) },
      { pts: 1, label: 'public … clone() with no parameters', ok: new RegExp(`public (?:Object|${C}) clone\\(\\)`) },
      { pts: 2, label: 'Calls super.clone()', ok: /super\.clone\(\)/ },
      { pts: 1, label: 'Deals with CloneNotSupportedException', ok: /throws CloneNotSupportedException|catch\((?:final )?(?:CloneNotSupportedException|Exception) / }],
    slips: [[/implements Clonable/, () => 'It’s spelled Cloneable, with an e.'], [/clone\(\w/, () => 'clone() takes no parameters. The object copies itself.'], [/return this;/, () => 'return this gives back the same object, not a copy.']],
    bad: [[`public class ${C} implements Clonable { int ${n}; String ${s}; public ${C} clone() { return this; } }`, 2]] }; } },

  { id: 'w-five', unit: 2, topic: 'The five equals() requirements', family: 'objects', make: () => ({
    q: 'Name the five requirements that every equals() method has to meet, and explain each one in a few words.', prose: true,
    model: 'Reflexive: x.equals(x) is true.\nSymmetric: if x.equals(y) is true, y.equals(x) is true.\nTransitive: if x.equals(y) and y.equals(z) are true, x.equals(z) is true.\nConsistent: repeated calls give the same result while nothing changes.\nNull: x.equals(null) is false.',
    parts: [['Reflexive', /reflexiv/i], ['Symmetric', /symm?etri/i], ['Transitive', /transiti/i], ['Consistent', /consisten/i], ['x.equals(null) is false', /null/i]].map(([label, ok]) => ({ pts: 1, label, ok })).concat({ pts: 2, label: 'Each one is explained correctly', ok: null }),
    slips: [[/commutativ/i, () => 'The word the exam wants is symmetric.']], bad: [['reflexive, symmetric, commutative', 2]] }) },

  { id: 'w-tostring', unit: 2, topic: 'toString() and Javadoc', family: 'style', make: r => { const [C, n, s] = r.pick(CLASSES); return {
    q: `The class ${C} has the fields \`int ${n}\` and \`String ${s}\`. Write its toString() method, so that printing an object shows both values. Put a Javadoc comment above it that describes the return value.`,
    model: `/**\n * Describes this object as text.\n * @return both values in one line\n */\n@Override\npublic String toString() {\n    return "${C}: " + ${n} + ", " + ${s};\n}`,
    wrap: m => `class ${C} { int ${n} = 7; String ${s} = "x"; ${m} }`, use: `System.out.print(new ${C}());`, prints: `${C}: 7, x`, raw: true,
    parts: [
      { pts: 1, label: 'The comment starts with /**', ok: /\/\*\*(?!\/)/, raw: true }, { pts: 1, label: 'Uses @return with a description', ok: /@return +\w+/, raw: true },
      { pts: 1, label: '@Override', ok: /@Override/ }, { pts: 2, label: 'public String toString() with no parameters', ok: /public String toString\(\)/ },
      { pts: 1, label: 'Returns a String (doesn’t print it)', ok: t => /return ?[^;]/.test(t) && !/System\.out/.test(t) }, { pts: 1, label: 'Uses both fields', ok: t => { const body = t.split('toString()')[1] ?? ''; return new RegExp(`\\b${n}\\b`).test(body) && new RegExp(`\\b${s}\\b`).test(body); } }],
    slips: [[/System\.out/, () => 'toString() should return the text. Whoever calls it decides whether to print.'], [/void toString/, () => 'toString() returns a String, so it can’t be void.'], [/tostring\(|ToString\(/, () => 'Java is case-sensitive: toString().']],
    bad: [[`/* prints */ public void toString() { System.out.println(${n} + ${s}); }`, 1]] }; } },

  { id: 'w-overload', unit: 1, topic: 'Override and overload', family: 'style', make: r => { const m = r.pick(['print', 'add', 'describe']); return {
    q: `Explain the difference between overriding and overloading, and show each with a short code example. Use a method called ${m}().`, prose: true,
    model: `Overriding: a subclass replaces a method it inherited. Same name, same parameters.\nOverloading: several methods share a name but have different parameters.\n\nclass Base {\n    void ${m}(int a) { }\n    void ${m}(String a) { }    // overload\n}\nclass Child extends Base {\n    @Override\n    void ${m}(int a) { }       // override\n}`,
    parts: [{ pts: 2, label: 'Overriding: same signature, in a subclass', ok: null }, { pts: 2, label: 'Overloading: same name, different parameters', ok: null },
      { pts: 1, label: 'Example: a subclass with extends', ok: /class \w+ extends \w+/ }, { pts: 1, label: 'Example: @Override on the right method', ok: /@Override/ },
      { pts: 1, label: `Example: two versions of ${m}() with different parameters`, ok: t => new Set([...t.matchAll(new RegExp(`\\b${m}\\(([^)]*)\\)\\{`, 'g'))].map(x => x[1].split(',').map(p => p.trim().split(' ').slice(0, -1).join(' ')).join())).size > 1 }],
    slips: [], bad: [[`class A { void ${m}(int a) {} void ${m}(int b) {} }`, 0]] }; } },

  { id: 'w-date', unit: 5, topic: 'Date and SimpleDateFormat', family: 'strings', make: r => { const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], m = r.int(1, 10), d = r.int(13, 28), y = r.int(2025, 2028), [pat, shown] = r.pick([['dd.MM.yyyy', `${d}.${String(m + 1).padStart(2, '0')}.${y}`], ['yyyy-MM-dd', `${y}-${String(m + 1).padStart(2, '0')}-${d}`], ['dd/MM/yyyy', `${d}/${String(m + 1).padStart(2, '0')}/${y}`]]); return {
    q: `Create a Date object for ${d} ${names[m]} ${y} using GregorianCalendar. Then print it as ${shown} with SimpleDateFormat.`,
    model: `GregorianCalendar cal = new GregorianCalendar(${y}, ${m}, ${d});\nDate date = cal.getTime();\nSimpleDateFormat f = new SimpleDateFormat("${pat}");\nSystem.out.println(f.format(date));`, prints: shown,
    parts: [
      { pts: 1, label: 'new GregorianCalendar(year, month, day)', ok: new RegExp(`new GregorianCalendar\\(${y},[^,]+,${d}\\)`) },
      { pts: 2, label: `The month is ${m}, because January is 0`, ok: new RegExp(`GregorianCalendar\\(${y},(?:${m}|(?:Gregorian)?Calendar\\.${names[m].toUpperCase()}|${m + 1}-1),`) },
      { pts: 2, label: 'Gets a Date object with getTime()', ok: /Date \w+=[^;]*\.getTime\(\)/ },
      { pts: 1, label: `The pattern is "${pat}"`, ok: new RegExp(`new SimpleDateFormat\\("${esc(pat).replace(/\//g, '\\/')}"`) },
      { pts: 1, label: 'Prints the result of format()', ok: /\.format\(/ }],
    slips: [[new RegExp(`GregorianCalendar\\(${y},0?${m + 1},`), () => `Month ${m + 1} is ${names[m + 1] ?? 'next January'}. Months count from 0, so ${names[m]} is ${m}.`], [/String \w+=[^;]*getTime\(\)|String \w+=new GregorianCalendar/, () => 'The question asks for a Date object, not a String.'], [/SimpleDateFormat\("[^"]*mm/, () => 'Small mm means minutes. The month is MM.'], [/SimpleDateFormat\("[^"]*(YYYY|DD)/, () => 'Capital DD is the day of the year and YYYY is a week-based year. Use dd and yyyy.']],
    bad: [[`String date = "${shown}"; System.out.println(date);`, 0], [`GregorianCalendar c = new GregorianCalendar(${y}, ${m + 1}, ${d}); Date x = c.getTime(); System.out.println(new SimpleDateFormat("dd.mm.yyyy").format(x));`, 4]] }; } },

  { id: 'w-fix', unit: 5, topic: 'Strings don’t change', family: 'strings', make: r => { const w = r.pick(WORDS), l = w[r.int(1, 3)], n = r.int(11, 99), want = w.replaceAll(l, l.toUpperCase()) + n; return {
    q: `This code should print ${want}, but it prints ${w}${n}. Correct it, convert the number with the String class, and explain in one sentence what was wrong.`, code: `String s = "${w}";\nint n = ${n};\ns.replace('${l}', '${l.toUpperCase()}');\nSystem.out.println(s + n);`,
    model: `String s = "${w}";\nint n = ${n};\ns = s.replace('${l}', '${l.toUpperCase()}');\nString number = String.valueOf(n);\nSystem.out.println(s + number);\n// A String can't change: replace() returns a new one, which has to be assigned.`, prints: want,
    parts: [{ pts: 3, label: 'Assigns the result: s = s.replace(…)', ok: /\w+=s\.replace(?:All)?\(/ }, { pts: 2, label: 'String.valueOf(n)', ok: /String\.valueOf\(/ }, { pts: 2, label: 'Explains that a String can’t change, and replace() returns a new one', ok: null }],
    slips: [[/(?:^|;)s\.replace\(/, () => 'The new String is still thrown away. Write s = s.replace(…).'], [/\(String\) ?n|\(String\)/, () => 'You can’t cast an int to a String. Use String.valueOf(n).']],
    bad: [[`s.replace('${l}', 'X'); String t = (String) n;`, 0]] }; } },

  { id: 'w-declare', unit: 4, topic: 'Declaring collections', family: 'collections', make: r => { const [a, b] = r.some(NAMES, 2), id = r.int(100, 999); return {
    q: `Declare and create:\n(a) a TreeSet called numbers for whole numbers,\n(b) a LinkedList called prices for decimal numbers,\n(c) a HashMap called staff that finds a name by a whole number.\nThen add ${b} to staff with the number ${id}.`,
    model: `TreeSet<Integer> numbers = new TreeSet<>();\nLinkedList<Double> prices = new LinkedList<>();\nHashMap<Integer, String> staff = new HashMap<>();\nstaff.put(${id}, "${b}");`,
    use: `System.out.print(numbers.size() + " " + prices.size() + " " + staff);`, prints: `0 0 {${id}=${b}}`,
    parts: [
      { pts: 2, label: 'TreeSet<Integer> numbers', ok: /(?:TreeSet|SortedSet|Set)<Integer> numbers=new TreeSet<(?:Integer)?>\(\)/ },
      { pts: 2, label: 'LinkedList<Double> prices', ok: /(?:Linked)?List<Double> prices=new LinkedList<(?:Double)?>\(\)/ },
      { pts: 2, label: 'HashMap<Integer, String> staff', ok: /(?:Hash)?Map<Integer,String> staff=new HashMap<(?:Integer,String)?>\(\)/ },
      { pts: 1, label: `staff.put(${id}, "${b}")`, ok: new RegExp(`staff\\.put\\(${id},"${b}"\\)`) }],
    slips: [PRIMITIVE, [/<String,Integer> staff/, () => 'The key comes first. You look people up by number, so it’s <Integer, String>.'], [/staff\.add\(/, () => 'A Map uses put(key, value), not add().']],
    bad: [[`TreeSet<int> numbers = new TreeSet<int>(); LinkedList<double> prices = new LinkedList<>(); HashMap<Integer, String> staff = new HashMap<>(); staff.add(${id}, "${b}");`, 2]] }; } },

  { id: 'w-iterator', unit: 4, topic: 'Iterator', family: 'collections', make: r => { const n = r.pick([5, 10, 18, 50]); return {
    q: `The list \`List<Integer> values\` is already filled. Use an Iterator to remove every number smaller than ${n}.`,
    model: `Iterator<Integer> it = values.iterator();\nwhile (it.hasNext()) {\n    int value = it.next();\n    if (value < ${n}) {\n        it.remove();\n    }\n}`,
    before: `List<Integer> values = new ArrayList<>(Arrays.asList(1, ${n}, 2, 60, 3));`, use: 'System.out.print(values);', prints: `[${n}, 60]`,
    parts: [{ pts: 2, label: 'Iterator<Integer> from values.iterator()', ok: /Iterator<Integer> \w+=values\.iterator\(\)/ }, { pts: 1, label: 'Loops while hasNext()', ok: /(?:while|for)\([^{]*\.hasNext\(\)/ }, { pts: 1, label: 'Calls next() once per round', ok: t => (t.match(/\.next\(\)/g) ?? []).length === 1 }, { pts: 1, label: `Checks for less than ${n}`, ok: new RegExp(`<${n}\\b|${n}>|<=${n - 1}\\b`) }, { pts: 2, label: 'Removes with the iterator’s remove()', ok: t => { const it = t.match(/Iterator(?:<\w+>)? (\w+)=/)?.[1]; return !!it && t.includes(`${it}.remove()`); } }],
    slips: [[/values\.remove\(/, () => 'values.remove() during the loop causes a ConcurrentModificationException. Use it.remove().'], [t => (t.match(/\.next\(\)/g) ?? []).length > 1, () => 'Every next() moves on by one. Store it in a variable and use that.'], PRIMITIVE],
    bad: [[`Iterator<Integer> it = values.iterator(); while (it.hasNext()) { if (it.next() < ${n}) values.remove(it.next()); }`, 4]] }; } },

  { id: 'w-count', unit: 4, topic: 'Map', family: 'collections', make: r => { const w = r.some(['red', 'blue', 'green', 'gold'], 2), text = `${w[0]} ${w[1]} ${w[0]}`; return {
    q: `Count how often each word appears in \`String text = "${text}";\`. Store the result in a TreeMap from word to count, then print the map.`,
    model: `TreeMap<String, Integer> counts = new TreeMap<>();\nfor (String word : text.split(" ")) {\n    if (counts.containsKey(word)) {\n        counts.put(word, counts.get(word) + 1);\n    } else {\n        counts.put(word, 1);\n    }\n}\nSystem.out.println(counts);`,
    before: `String text = "${text}";`, prints: `{${[...w].sort().map(x => `${x}=${x === w[0] ? 2 : 1}`).join(', ')}}`,
    parts: [{ pts: 2, label: 'TreeMap<String, Integer>', ok: /Map<String,Integer> \w+=new TreeMap<(?:String,Integer)?>\(\)/ }, { pts: 1, label: 'Splits the text at the spaces', ok: /\.split\(" "\)|\.split\("\\\\s\+?"\)/ }, { pts: 1, label: 'Loops over the words', ok: /for\(|while\(/ }, { pts: 2, label: 'Adds 1 to the old count, and starts new words at 1', ok: t => (/\.get\(\w+(?:\[\w\])?\)\+1/.test(t) && /,1\)/.test(t)) || /getOrDefault\([^)]*,0\)\+1/.test(t) || /\.merge\([^)]*,1,/.test(t) }, { pts: 1, label: 'Prints the map', ok: /System\.out\.println?\(/ }],
    slips: [PRIMITIVE, [/\.add\(/, () => 'A Map uses put(key, value), not add().'], [/<Integer,String>/, () => 'The word is the key, so it’s <String, Integer>.']],
    bad: [[`TreeMap<String, int> c = new TreeMap<>(); for (String x : text.split(" ")) c.add(x, 1); System.out.println(c);`, 3]] }; } },

  { id: 'w-stack', unit: 4, topic: 'Stack', family: 'collections', make: r => { const w = r.pick(WORDS); return {
    q: `Print the word in \`String word = "${w}";\` backwards. Use a Stack of characters.`,
    model: `Stack<Character> stack = new Stack<>();\nfor (int i = 0; i < word.length(); i++) {\n    stack.push(word.charAt(i));\n}\nwhile (!stack.isEmpty()) {\n    System.out.print(stack.pop());\n}`,
    before: `String word = "${w}";`, prints: [...w].reverse().join(''),
    parts: [{ pts: 2, label: 'Stack<Character>', ok: /Stack<Character> \w+=new Stack<(?:Character)?>\(\)/ }, { pts: 1, label: 'Loops over every character', ok: /\w+<word\.length\(\)|:word\.toCharArray\(\)/ }, { pts: 1, label: 'Pushes each one', ok: /\.push\(/ }, { pts: 1, label: 'Loops until the stack is empty', ok: /while\(!\w+\.(?:isEmpty|empty)\(\)|\.size\(\)(?:>|!=)0/ }, { pts: 2, label: 'Takes them off with pop() and prints them', ok: t => /\.pop\(\)/.test(t) && /System\.out\.print/.test(t) }],
    slips: [PRIMITIVE, [/<=word\.length\(\)/, () => 'The last index is length() - 1, so use <.'], [/word\.length(?!\()/, () => 'A String has a method: length(). Only arrays have length without brackets.'], [/word\[/, () => 'A String isn’t an array. Use word.charAt(i).']],
    bad: [['Stack<char> s = new Stack<>(); for (int i = 0; i <= word.length; i++) s.push(word[i]);', 1]] }; } },

  { id: 'w-read', unit: 6, topic: 'Reading a text file', family: 'files', make: r => { const f = r.pick(['notes', 'orders', 'names']) + '.txt'; return {
    q: `Read the text file ${f} line by line and print each line. Deal with possible errors, and make sure the file is closed.`,
    model: `try (BufferedReader reader = new BufferedReader(new FileReader("${f}"))) {\n    String line;\n    while ((line = reader.readLine()) != null) {\n        System.out.println(line);\n    }\n} catch (IOException e) {\n    System.out.println("Could not read the file: " + e.getMessage());\n}`,
    file: [f, 'one\ntwo'], prints: 'one\ntwo',
    parts: [{ pts: 2, label: `new BufferedReader(new FileReader("${f}"))`, ok: new RegExp(`new BufferedReader\\(new FileReader\\((?:"${esc(f)}"|\\w+|new File\\("${esc(f)}"\\))`) }, { pts: 2, label: 'Reads until readLine() returns null', ok: t => /\w+=\w+\.readLine\(\)\)!=null/.test(t) || (/while\(\w+!=null\)/.test(t) && (t.match(/\.readLine\(\)/g) ?? []).length > 1) }, { pts: 1, label: 'Prints each line', ok: /System\.out\.print/ }, { pts: 1, label: 'Handles IOException', ok: /catch\((?:final )?(?:IO)?Exception \w+\)|throws IOException/ }, { pts: 1, label: 'Closes the file', ok: /try\(|\.close\(\)/ }],
    slips: [[t => (t.match(/\.readLine\(\)/g) ?? []).length > 1 && /readLine\(\)!=null/.test(t), () => 'Every readLine() reads another line, so half of them get lost. Store it in a variable first.'], [/readLine\(\)\)?!=-1/, () => 'readLine() ends with null. -1 belongs to read().'], [/InputStream/, () => 'Streams read bytes. For text, use a Reader.']],
    bad: [[`BufferedReader r = new BufferedReader(new FileReader("${f}")); while (r.readLine() != null) System.out.println(r.readLine());`, 3]] }; } },

  { id: 'w-write', unit: 6, topic: 'Writing a text file', family: 'files', make: r => { const f = r.pick(['out', 'result', 'list']) + '.txt'; return {
    q: `The list \`List<String> names\` is already filled. Write each name on its own line to the file ${f}. Deal with possible errors, and make sure the file is closed.`,
    model: `try (FileWriter writer = new FileWriter("${f}")) {\n    for (String name : names) {\n        writer.write(name + "\\n");\n    }\n} catch (IOException e) {\n    System.out.println("Could not write the file: " + e.getMessage());\n}`,
    before: 'List<String> names = Arrays.asList("Ana", "Ben");', reads: f, prints: 'Ana\nBen',
    parts: [{ pts: 2, label: `Opens a FileWriter for "${f}"`, ok: new RegExp(`new FileWriter\\((?:"${esc(f)}"|\\w+|new File\\("${esc(f)}"\\))`) }, { pts: 1, label: 'Loops over names', ok: /for\(String \w+:names\)|<names\.size\(\)|names\.iterator\(\)/ }, { pts: 1, label: 'Writes each name', ok: /\.(?:write|append|println)\(/ }, { pts: 1, label: 'Starts a new line each time', ok: /\\n|newLine\(\)|lineSeparator\(\)|\.println\(\w+(?:\.\w+\(\w*\))?\)/ }, { pts: 1, label: 'Handles IOException', ok: /catch\((?:final )?(?:IO)?Exception \w+\)|throws IOException/ }, { pts: 1, label: 'Closes the file', ok: /try\(|\.close\(\)/ }],
    slips: [[/new FileReader/, () => 'A FileReader reads. To write, use a FileWriter.'], [/names\.length/, () => 'A List has size(). Only arrays have length.'], [/OutputStream/, () => 'Streams write bytes. For text, use a Writer.']],
    bad: [[`FileReader w = new FileReader("${f}"); for (int i = 0; i < names.length; i++) w.write(names.get(i));`, 1]] }; } },

  { id: 'w-copy', unit: 6, topic: 'Copying with streams', family: 'files', make: r => { const f = r.pick(['photo', 'logo', 'map']); return {
    q: `Copy the picture ${f}.jpg to copy.jpg, one byte at a time. Deal with possible errors, and make sure both files are closed.`,
    model: `try (FileInputStream in = new FileInputStream("${f}.jpg");\n     FileOutputStream out = new FileOutputStream("copy.jpg")) {\n    int b;\n    while ((b = in.read()) != -1) {\n        out.write(b);\n    }\n} catch (IOException e) {\n    System.out.println("Copying failed: " + e.getMessage());\n}`,
    file: [`${f}.jpg`, 'JPG'], reads: 'copy.jpg', prints: 'JPG',
    parts: [{ pts: 1, label: `FileInputStream for "${f}.jpg"`, ok: new RegExp(`new FileInputStream\\("${f}\\.jpg"\\)`) }, { pts: 1, label: 'FileOutputStream for "copy.jpg"', ok: /new FileOutputStream\("copy\.jpg"\)/ }, { pts: 2, label: 'Reads until read() returns -1', ok: /\w+=\w+\.read\(\)\)!=-1|\w+=\w+\.read\(\)\)>-1|\w+=\w+\.read\(\)\)>=0/ }, { pts: 1, label: 'Writes the byte it just read', ok: /\.write\(\w+\)/ }, { pts: 1, label: 'Handles IOException', ok: /catch\((?:final )?(?:IO)?Exception \w+\)|throws IOException/ }, { pts: 1, label: 'Closes both files', ok: t => /try\([^{]*;[^{]*\)\{/.test(t) || (t.match(/\.close\(\)/g) ?? []).length > 1 }],
    slips: [[/FileReader|FileWriter/, () => 'Reader and Writer are for text and can damage a picture. Use streams for bytes.'], [/read\(\)\)?!=null/, () => 'read() ends with -1. null belongs to readLine().'], [/byte \w+[;=][^}]*read\(\)/, () => 'read() returns an int, so that it can also return -1.']],
    bad: [[`FileReader in = new FileReader("${f}.jpg"); FileWriter out = new FileWriter("copy.jpg"); int b; while ((b = in.read()) != null) out.write(b);`, 1]] }; } },
];

/* ------------------------------------------------------------------ putting a paper together */
export const MC_POINTS = 3, WRITTEN_POINTS = 7, SPREAD = { 1: 2, 2: 3, 3: 1, 4: 4, 5: 3, 6: 2 };

export function makeMc(t, r) {
  const m = t.make(r), wrong = [...new Set(m.wrong)].filter(x => x !== m.right).slice(0, 3), choices = r.shuffle([m.right, ...wrong]);
  return { kind: 'mc', id: t.id, unit: t.unit, topic: t.topic, pts: MC_POINTS, ...m, choices, answer: choices.indexOf(m.right) };
}
export const makeWritten = (t, r) => ({ kind: 'written', id: t.id, unit: t.unit, topic: t.topic, pts: WRITTEN_POINTS, ...t.make(r) });

// mode: 'full' (15 + 5) or 'written' (5). weak: written ids to bring back first.
export function makePaper(seed, mode = 'full', weak = []) {
  const r = random(seed), mc = [], families = ['objects', 'collections', 'strings', 'files'];
  if (mode === 'full') for (const [u, n] of Object.entries(SPREAD)) mc.push(...r.some(MC.filter(t => t.unit === +u), n).map(t => makeMc(t, r)));
  const chosen = [], take = t => { if (t && !chosen.includes(t) && chosen.length < 5) chosen.push(t); };
  // One from each family, and a fifth from anywhere, with weak ones first
  const best = list => { const l = r.shuffle(list), w = l.filter(t => weak.includes(t.id)); return w[0] ?? l[0]; };
  for (const f of families) take(best(WRITTEN.filter(t => t.family === f)));
  take(best(WRITTEN.filter(t => !chosen.includes(t) && (t.family === 'objects' || t.family === 'style' || t.family === 'collections'))));
  return { seed, mode, questions: [...mc, ...chosen.sort((a, b) => a.unit - b.unit).map(t => makeWritten(t, r))] };
}

export function mark(q, answer) {
  const raw = String(answer ?? ''), text = tidy(raw);
  const test = p => p.ok === null ? null : !raw.trim() ? false : typeof p.ok === 'function' ? !!p.ok(text) : p.ok.test(p.raw ? raw : q.prose && /class/.test(String(p.ok)) ? text : q.prose ? raw : text);
  const parts = q.parts.map(p => ({ pts: p.pts, label: p.label, ok: test(p) }));
  const notes = !raw.trim() ? [] : q.slips.flatMap(([find, say]) => { const m = typeof find === 'function' ? (find(text) ? [text] : null) : text.match(find) ?? (q.prose ? raw.match(find) : null); return m ? [say(m)] : []; });
  return { parts, notes, points: parts.reduce((s, p) => s + (p.ok ? p.pts : 0), 0) };
}
