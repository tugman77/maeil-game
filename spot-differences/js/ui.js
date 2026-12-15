(() => {
  const M = MaeilGame, G = SpotDifferences, A = SpotArt, ID = 'spot-differences';
  const $ = id => document.getElementById(id);
  const KEY = { game: `maeil-game.${ID}.game.v1`, stats: `maeil-game.${ID}.stats.v1` };
  const quadrants = ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래'];
  let game = null, paused = false, finished = false, zoom = false, quadrant = 0, picker;
  const label = s => s.daily ? `${M.dateLabel(s.daily)} 오늘의 도전` : G.DIFFICULTIES[s.difficulty].label;
  const loadGame = () => { const s = M.read(KEY.game); return G.isValid(s) && !G.isDone(s) ? s : null; };
  const stats = () => { const s = M.read(KEY.stats); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; };
  const validRecord = r => r && Number.isSafeInteger(r.played) && r.played > 0 && Number.isInteger(r.hints) && r.hints >= 0 && r.hints <= 7;
  const message = text => { $('game-status').textContent = text; };
  const save = () => { if (game && !finished && !G.isDone(game)) M.write(KEY.game, game); };
  function screen(id) {
    ['start-screen', 'game-screen', 'result-screen', 'stats-screen'].forEach(k => { $(k).hidden = k !== id; });
    window.scrollTo(0, 0);
  }
  function renderStart() {
    const saved = loadGame(), day = M.todayKey(); paused = false;
    picker.refresh();
    picker.setDaily(`${M.dateLabel(day)} · 같은 그림 · 5곳 찾기`, M.dailyDone(ID, day));
    $('continue-wrap').hidden = !saved;
    $('start-screen').classList.toggle('has-continue', !!saved);
    if (saved) $('continue-info').textContent = `${label(saved)} · ${saved.found.length}/${saved.changes.length}곳 찾음`;
    screen('start-screen');
  }
  function start(s) {
    game = s; paused = false; finished = false; zoom = false; quadrant = 0;
    $('pause-overlay').hidden = true; M.markPlayed(ID); screen('game-screen');
    message('모양이나 개수가 다른 물체를 어느 쪽에서든 눌러 보세요.'); render(); save();
  }
  function startDaily() {
    const day = M.todayKey(), saved = loadGame();
    start(saved?.daily === day ? saved : G.create('normal', { daily: day }));
  }
  function visibleCells() {
    if (!zoom) return Array.from({ length: 8 }, (_, i) => i);
    const first = Math.floor(quadrant / 2) * 4 + quadrant % 2 * 2;
    return [first, first + 1];
  }
  function focusCell(index, side = 'a') {
    const pos = visibleCells().indexOf(index);
    if (pos >= 0) $(`targets-${side}`).children[pos].focus({ preventScroll: true });
  }
  function render() {
    $('play-area').inert = paused;
    $('game-label').textContent = `${label(game)} · 시간 제한 없음`;
    $('scene-name').textContent = A.scenes[game.scene].name;
    $('progress').textContent = `${game.found.length} / ${game.changes.length}곳`;
    $('undo-btn').disabled = paused || !game.found.length;
    $('hint-btn').disabled = paused || game.changes.every(i => game.found.includes(i) || game.hinted.includes(i));
    $('zoom-btn').disabled = paused; $('zoom-btn').setAttribute('aria-pressed', String(zoom));
    $('zoom-btn').textContent = zoom ? '전체 그림' : '그림 확대';
    $('zoom-options').hidden = !zoom;
    $('zoom-choices').replaceChildren(...quadrants.map((text, q) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
      b.setAttribute('aria-pressed', String(q === quadrant)); b.disabled = paused;
      b.addEventListener('click', () => { if (paused || finished) return; quadrant = q; render(); $('zoom-choices').children[q].focus(); }); return b;
    }));
    const view = zoom ? `${quadrant % 2 * 160} ${Math.floor(quadrant / 2) * 100} 160 100` : '0 0 320 200';
    for (const side of ['a', 'b']) {
      $(`picture-${side}`).classList.toggle('zoomed', zoom);
      $(`art-${side}`).innerHTML = A.render(game.scene, side === 'b' ? game.changes : [], view);
      $(`targets-${side}`).replaceChildren(...visibleCells().map(index => {
        const b = document.createElement('button'), order = game.found.indexOf(index);
        const hinted = game.hinted.includes(index) && order < 0;
        b.type = 'button'; b.className = `target${order >= 0 ? ' found' : hinted ? ' hinted' : ''}`;
        b.dataset.cell = String(index); b.disabled = paused;
        b.setAttribute('aria-label', `${side === 'a' ? '기준' : '비교'} 그림 ${Math.floor(index / 4) + 1}행 ${index % 4 + 1}열, ${order >= 0 ? `${order + 1}번째 찾음: ${A.scenes[game.scene].descriptions[index]}` : hinted ? '힌트 구역, 살펴보기' : '살펴보기'}`);
        b.setAttribute('aria-pressed', String(order >= 0));
        if (order >= 0) { const mark = document.createElement('span'); mark.className = 'mark'; mark.textContent = String(order + 1); mark.setAttribute('aria-hidden', 'true'); b.append(mark); }
        b.addEventListener('click', () => choose(index, side)); return b;
      }));
    }
    $('hint-info').textContent = `힌트 ${game.hints}회 · 점선은 힌트, 원과 번호는 찾은 곳이에요.`;
  }
  function choose(index, side) {
    if (paused || finished) return;
    const result = G.select(game, index);
    message(result === 'found' ? `찾았어요! ${A.scenes[game.scene].descriptions[index]}.` : result === 'repeated' ? '이미 찾은 곳이에요. 다른 곳을 살펴보세요.' : '이 물체는 같아요. 다른 물체를 비교해 보세요. 잘못 눌러도 괜찮아요.');
    if (result === 'found') MaeilFx.play('match');
    if (G.isDone(game)) { finish(); return; }
    render(); save(); focusCell(index, side);
  }
  function pause() {
    if (!game || finished || paused || $('game-screen').hidden) return;
    paused = true; save(); render(); $('pause-overlay').hidden = false; $('resume-btn').focus();
  }
  function resume() { paused = false; $('pause-overlay').hidden = true; render(); $('pause-btn').focus(); }
  function finish() {
    if (finished) return; finished = true;
    try { localStorage.removeItem(KEY.game); } catch {}
    const all = stats(), key = game.daily ? 'daily' : game.difficulty, old = all[key];
    const best = !validRecord(old) || game.hints < old.hints;
    all[key] = G.record(old, game); M.write(KEY.stats, all);
    if (game.daily) M.recordDaily(ID, game.daily);
    M.setSummary(ID, `${label(game)} 최고 · 힌트 ${all[key].hints}회`);
    $('result-sub').textContent = `${label(game)} · ${A.scenes[game.scene].name}`;
    $('result-score').textContent = `${game.changes.length}곳 모두 찾음`;
    $('result-detail').textContent = `이번 판 힌트 ${game.hints}회 · 시간 제한 없음`;
    $('result-best').textContent = `${best ? '새 최고 기록' : '내 최고'} · 힌트 ${all[key].hints}회`;
    $('result-picture').innerHTML = A.render(game.scene, game.changes);
    $('review-list').replaceChildren(...game.found.map(i => { const li = document.createElement('li'); li.textContent = A.scenes[game.scene].descriptions[i]; return li; }));
    $('again-btn').textContent = game.daily ? '오늘의 도전 다시' : '새 그림 찾기';
    screen('result-screen'); MaeilFx.celebrate({ isBest: best, won: true }); $('again-btn').focus();
  }
  function renderStats() {
    const all = stats();
    $('stats-list').replaceChildren(...[...Object.entries(G.DIFFICULTIES).map(([k,v]) => [k,v.label]), ['daily','오늘의 도전']].map(([k, text]) => {
      const card = document.createElement('article'), h = document.createElement('h2'), p = document.createElement('p');
      h.textContent = text; p.textContent = validRecord(all[k]) ? `${all[k].played}판 완료 · 최고 힌트 ${all[k].hints}회` : '아직 완료한 판이 없어요.';
      card.append(h, p); return card;
    })); screen('stats-screen'); $('stats-home-btn').focus();
  }
  M.bindSettingButtons();
  picker = MaeilStart.setup({ id: ID, defaultKey: 'normal', difficulties: Object.entries(G.DIFFICULTIES).map(([key,v]) => ({ key, ...v })), bestText: key => validRecord(stats()[key]) ? `내 최고 · 힌트 ${stats()[key].hints}회` : '내 속도로, 한 곳씩 찾아보세요', onStart: key => start(G.create(key)), onDaily: startDaily });
  $('continue-btn').addEventListener('click', () => { const s = loadGame(); s ? start(s) : renderStart(); });
  $('home-btn').addEventListener('click', () => { save(); renderStart(); });
  $('pause-btn').addEventListener('click', pause); $('resume-btn').addEventListener('click', resume);
  $('hint-btn').addEventListener('click', () => {
    if (paused || finished) return; const i = G.hint(game); if (i < 0) return;
    if (zoom) quadrant = Math.floor(i / 4) * 2 + Math.floor(i % 4 / 2);
    message(`${Math.floor(i / 4) + 1}행 ${i % 4 + 1}열 물체 주변을 점선으로 표시했어요. 두 그림을 비교해 보세요.`);
    render(); save(); focusCell(i);
  });
  $('undo-btn').addEventListener('click', () => {
    if (paused || finished || !game.found.length) return; const i = game.found[game.found.length - 1];
    if (!G.undo(game)) return;
    if (zoom) quadrant = Math.floor(i / 4) * 2 + Math.floor(i % 4 / 2);
    message('마지막 찾기 표시를 되돌렸어요. 힌트 사용 기록은 유지돼요.'); render(); save(); focusCell(i);
  });
  $('zoom-btn').addEventListener('click', () => { if (paused || finished) return; zoom = !zoom; render(); message(zoom ? '확대할 구역을 고르면 두 그림이 함께 커져요.' : '전체 그림으로 돌아왔어요.'); $('zoom-btn').focus(); });
  $('again-btn').addEventListener('click', () => game.daily ? startDaily() : start(G.create(game.difficulty)));
  $('result-home-btn').addEventListener('click', renderStart); $('stats-home-btn').addEventListener('click', renderStart); $('stats-btn').addEventListener('click', renderStats);
  $('share-btn').addEventListener('click', () => M.share({ title: '틀린 그림 찾기 — 매일게임', text: G.shareText(game), url: M.pageUrl(`${ID}/`) + (game.daily ? '#daily' : '') }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && game && !finished && !$('game-screen').hidden) { e.preventDefault(); paused ? resume() : pause(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', pause); window.addEventListener('pageshow', e => { if (e.persisted) pause(); });
  renderStart(); MaeilStart.handleDailyLink(startDaily); M.registerOffline('../');
})();
