// source/*.json → data/{level}/{n}.json + data/manifest.json + data/search.json
// 사용법: node scripts/build.mjs                       전체 빌드 (data/ 다시 씀)
//         node scripts/build.mjs --check source/a.json  검사만: 지정한 파일의 형식 오류와
//                                                       다른 파일과의 중복만 보여주고 data/ 는 안 건드림
// 형식 오류가 하나라도 있으면 data/ 를 건드리지 않고 실패한다. 중복은 먼저 나온 것만 남기고 알려준다.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'source');
const OUT = path.join(ROOT, 'data');
const LEVELS = ['beginner', 'intermediate', 'advanced'];
const CHUNK = 500;
const argv = process.argv.slice(2);
const CHECK = argv[0] === '--check';
const targets = new Set(argv.slice(1).map(f => path.basename(f)));
const mine = file => !CHECK || targets.size === 0 || targets.has(file);
const TEXT_FIELDS = ['expression', 'type', 'context', 'meaning_ko', 'meaning_en', 'note'];

const errors = [];
const dupes = [];
const seen = new Map();      // 정규화한 표현 → 처음 나온 곳 { file, where }
const ids = new Map();       // id → 정규화한 표현
const byLevel = Object.fromEntries(LEVELS.map(l => [l, []]));
const byCategory = {};

const normalize = s => s.toLowerCase()
  .replace(/[‘’`]/g, "'").replace(/[“”]/g, '"')
  .replace(/[.!?…,]+$/g, '').replace(/\s+/g, ' ').trim();

// FNV-1a: 같은 표현은 빌드를 다시 해도 같은 id
function hashId(s) {
  let h = 0x811c9dc5;
  for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

function check(e, where) {
  const bad = msg => errors.push(`${where}: ${msg}`);
  if (!e || typeof e !== 'object') return bad('객체가 아님'), false;
  if (!LEVELS.includes(e.level)) bad(`level 이 이상함: ${e.level}`);
  for (const f of TEXT_FIELDS) {
    if (typeof e[f] !== 'string' || !e[f].trim()) bad(`${f} 가 비어 있음`);
    else if (/[<>]/.test(e[f])) bad(`${f} 에 꺾쇠(<, >)가 있음`);
  }
  if (!Array.isArray(e.examples) || e.examples.length < 1 || e.examples.length > 3) {
    bad('examples 는 1~3개');
  } else {
    e.examples.forEach((x, i) => {
      if (typeof x?.en !== 'string' || typeof x?.ko !== 'string' || !x.en.trim() || !x.ko.trim()) return bad(`examples[${i}] 에 en/ko 가 없음`);
      if (!/<b>[^<]+<\/b>/.test(x.en)) bad(`examples[${i}].en 에 <b>…</b> 강조가 없음`);
      if (/<(?!\/?b>)/.test(x.en)) bad(`examples[${i}].en 에 <b> 말고 다른 태그가 있음`);
      if (/[<>]/.test(x.ko)) bad(`examples[${i}].ko 에 꺾쇠가 있음`);
    });
  }
  const extra = Object.keys(e).filter(k => ![...TEXT_FIELDS, 'level', 'examples'].includes(k));
  if (extra.length) bad(`모르는 필드: ${extra.join(', ')}`);
  return true;
}

const files = fs.readdirSync(SRC).filter(f => f.endsWith('.json')).sort();
for (const file of files) {
  let list;
  try { list = JSON.parse(fs.readFileSync(path.join(SRC, file), 'utf8')); }
  catch (err) { errors.push(`${file}: JSON 파싱 실패 (${err.message})`); continue; }
  if (!Array.isArray(list)) { errors.push(`${file}: 배열이 아님`); continue; }
  const category = file.split('-')[0];

  list.forEach((e, i) => {
    const where = `${file}[${i}] ${e?.expression ?? ''}`;
    const before = errors.length;
    check(e, where);
    if (errors.length > before) { if (!mine(file)) errors.length = before; return; }

    const key = normalize(e.expression);
    const first = seen.get(key);
    if (first) {
      if (mine(file) || mine(first.file)) dupes.push(`${where}  (먼저 나온 곳: ${first.where})`);
      return;
    }
    seen.set(key, { file, where });

    const id = hashId(key);
    if (ids.has(id)) { errors.push(`${where}: id 충돌 (${ids.get(id)})`); return; }
    ids.set(id, key);

    const { level, ...rest } = e;
    byLevel[level].push({ id, ...rest });
    byCategory[category] ??= Object.fromEntries(LEVELS.map(l => [l, 0]));
    byCategory[category][level]++;
  });
}

if (dupes.length) {
  console.log(`\n중복 ${dupes.length}개 (빼고 진행):`);
  dupes.slice(0, 50).forEach(d => console.log('  ' + d));
  if (dupes.length > 50) console.log(`  … 외 ${dupes.length - 50}개`);
}
if (errors.length) {
  console.error(`\n형식 오류 ${errors.length}개, data/ 는 바꾸지 않았습니다:`);
  errors.slice(0, 100).forEach(e => console.error('  ' + e));
  process.exit(1);
}
if (CHECK) {
  console.log(`\n검사 통과: 형식 오류 없음${dupes.length ? `, 중복 ${dupes.length}개는 위 목록 참고` : ', 중복 없음'}`);
  process.exit(0);
}

// 고정 시드로 섞기: 한 조각에 같은 분류만 몰리지 않게, 빌드 결과는 매번 같게
function rng(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

fs.rmSync(OUT, { recursive: true, force: true });
const manifest = { chunkSize: CHUNK, total: 0, levels: {} };
const search = {};         // 난이도별 [id, 표현, 뜻], 조각과 같은 순서 (조각 번호 = 순번 / CHUNK)
LEVELS.forEach((lv, li) => {
  const list = byLevel[lv];
  const rand = rng(20261213 + li);
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  fs.mkdirSync(path.join(OUT, lv), { recursive: true });
  const chunks = Math.ceil(list.length / CHUNK);
  for (let n = 0; n < chunks; n++) {
    fs.writeFileSync(path.join(OUT, lv, `${n}.json`), JSON.stringify(list.slice(n * CHUNK, (n + 1) * CHUNK)));
  }
  manifest.levels[lv] = { chunks, count: list.length };
  manifest.total += list.length;
  search[lv] = list.map(e => [e.id, e.expression, e.meaning_ko]);
});
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
fs.writeFileSync(path.join(OUT, 'search.json'), JSON.stringify(search));

const pad = (s, n) => String(s).padStart(n);
console.log(`\n원본 파일 ${files.length}개 → 표현 ${manifest.total}개`);
console.log(`${'분류'.padEnd(10)}${pad('초급', 8)}${pad('중급', 8)}${pad('고급', 8)}`);
for (const [c, v] of Object.entries(byCategory).sort()) {
  console.log(`${c.padEnd(12)}${pad(v.beginner, 8)}${pad(v.intermediate, 8)}${pad(v.advanced, 8)}`);
}
console.log(`${'합계'.padEnd(10)}${LEVELS.map(l => pad(manifest.levels[l].count, 8)).join('')}`);
