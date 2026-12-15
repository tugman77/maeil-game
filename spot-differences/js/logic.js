const SpotDifferences = (() => {
  const M = typeof MaeilGame !== 'undefined' ? MaeilGame : require('../../common/core.js');
  const DIFFICULTIES = {
    easy: { label: '쉬움', count: 3, detail: '다른 곳 3개 · 시간 제한 없이 천천히' },
    normal: { label: '보통', count: 5, detail: '다른 곳 5개 · 한 곳씩 비교해 보세요' },
    hard: { label: '어려움', count: 7, detail: '다른 곳 7개 · 확대해서 꼼꼼히 살펴요' },
  };
  function validDate(day) {
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const d = new Date(`${day}T00:00:00Z`);
    return Number.isFinite(+d) && d.toISOString().slice(0, 10) === day;
  }
  function puzzle(difficulty, seed, daily) {
    const random = daily ? M.dailyRandom('spot-differences', daily) : M.createSeededRandom(seed);
    const scene = Math.floor(random() * 3), ids = Array.from({ length: 8 }, (_, i) => i);
    for (let i = 7; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    return { scene, changes: ids.slice(0, DIFFICULTIES[difficulty].count).sort((a, b) => a - b) };
  }
  function create(difficulty = 'normal', { seed, daily = null } = {}) {
    if (!Object.hasOwn(DIFFICULTIES, difficulty)) throw Error('알 수 없는 난이도');
    if (daily !== null && !validDate(daily)) throw Error('잘못된 날짜');
    if (daily) difficulty = 'normal';
    seed = daily ? `daily:${daily}` : String(seed ?? `${Date.now()}:${Math.random()}`);
    return { version: 1, difficulty, seed, daily, ...puzzle(difficulty, seed, daily), found: [], hinted: [], hints: 0 };
  }
  const isDone = s => s.found.length === s.changes.length;
  function select(s, index) {
    if (isDone(s)) return 'finished';
    if (!Number.isInteger(index) || index < 0 || index > 7) return 'invalid';
    if (s.found.includes(index)) return 'repeated';
    if (!s.changes.includes(index)) return 'miss';
    s.found.push(index); return 'found';
  }
  function hint(s) {
    if (isDone(s)) return -1;
    const index = s.changes.find(i => !s.found.includes(i) && !s.hinted.includes(i));
    if (index === undefined) return -1;
    s.hinted.push(index); s.hints++; return index;
  }
  function undo(s) {
    if (!s.found.length || isDone(s)) return false;
    s.found.pop(); return true;
  }
  function isValid(s) {
    if (!s || s.version !== 1 || typeof s.difficulty !== 'string' || !Object.hasOwn(DIFFICULTIES, s.difficulty) || typeof s.seed !== 'string' || !s.seed.length || s.seed.length > 200) return false;
    if (s.daily !== null && (!validDate(s.daily) || s.difficulty !== 'normal' || s.seed !== `daily:${s.daily}`)) return false;
    const p = puzzle(s.difficulty, s.seed, s.daily);
    if (s.scene !== p.scene || JSON.stringify(s.changes) !== JSON.stringify(p.changes)) return false;
    const subset = a => Array.isArray(a) && a.length <= p.changes.length && new Set(a).size === a.length && a.every(i => Number.isInteger(i) && p.changes.includes(i));
    return subset(s.found) && subset(s.hinted) && Number.isInteger(s.hints) && s.hints === s.hinted.length;
  }
  function record(old, s) {
    const valid = old && Number.isSafeInteger(old.played) && old.played > 0 && Number.isInteger(old.hints) && old.hints >= 0 && old.hints <= DIFFICULTIES[s.difficulty].count;
    return { played: valid ? old.played + 1 : 1, hints: valid ? Math.min(old.hints, s.hints) : s.hints };
  }
  const shareText = s => `틀린 그림 찾기 · ${s.daily ? s.daily + ' 오늘의 도전' : DIFFICULTIES[s.difficulty].label}\n${s.found.length}/${s.changes.length}곳 찾음 · 힌트 ${s.hints}회\n시간 제한 없이 차근차근 찾았어요.`;
  return { DIFFICULTIES, create, isDone, select, hint, undo, isValid, record, shareText };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SpotDifferences;
