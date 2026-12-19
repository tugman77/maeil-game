const test=require('node:test');
const assert=require('node:assert/strict');
const dom=require('./helpers/game-dom');
const G=require('../crossword/js/logic');
const GAME='maeil-game.crossword.game.v1',STATS='maeil-game.crossword.stats.v1';
const browser=opts=>dom('crossword',{scripts:['crossword/js/puzzles.js'],...opts});
function submit(b,j,word){b.element('clue-list').children[j].fire('click');b.element('word-input').value=word;b.element('word-form').fire('submit');}
function complete(b,s){const p=G.getPuzzle(s);for(let j=0;j<p.entries.length;j++)submit(b,j,p.entries[j].answer);}
function sameValues(a,b){assert.deepEqual(a.values,b.values);}
test('기본 보통 시작·큰 글자 보기·가로세로 선택·번호와 단서 연결',()=>{
  const b=browser();b.click('start-btn');const s=b.get(GAME),p=G.getPuzzle(s);assert.equal(s.difficulty,'normal');assert.equal(b.element('board').children.length,p.rows*p.cols);assert.equal(b.element('clue-list').children.length,5);assert.equal(b.element('letter-choices').children.length,8);
  const i=p.entries[0].cells.find(i=>p.entries.filter(e=>e.cells.includes(i)).length===2);b.element('board').children[i].fire('click');const first=b.element('clue-heading').textContent;b.element('board').children[i].fire('click');assert.notEqual(b.element('clue-heading').textContent,first);
});
test('실제 글자 버튼 입력·지우기·되돌리기·힌트·확인과 새로고침 이어하기',()=>{
  const b=browser();b.click('start-btn');const initial=b.get(GAME);b.element('letter-choices').children[0].fire('click');assert.notDeepEqual(b.get(GAME).values,initial.values);
  b.click('undo-btn');sameValues(b.get(GAME),initial);b.click('hint-btn');const hinted=b.get(GAME);assert.equal(hinted.hints,1);b.click('erase-btn');assert.notDeepEqual(b.get(GAME).values,hinted.values);b.click('undo-btn');sameValues(b.get(GAME),hinted);b.click('check-btn');assert.equal(b.get(GAME).checks,1);
  b.click('home-btn');assert.equal(b.element('continue-wrap').hidden,false);const saved=b.get(GAME),c=browser({saved:{[GAME]:saved}});c.click('continue-btn');assert.deepEqual(c.get(GAME),saved);assert.equal(c.element('game-screen').hidden,false);
});
test('낱말 입력·공유 칸 오답·오답 확인 표시·정확한 일괄 되돌리기',()=>{
  const s=G.create('hard',{seed:'ui-word'}),b=browser({saved:{[GAME]:s}});b.click('continue-btn');const p=G.getPuzzle(s);
  submit(b,0,'힣'.repeat(p.entries[0].answer.length));assert.ok(G.errors(b.get(GAME)).length);b.click('check-btn');assert.match(b.element('game-status').textContent,/달라요/);assert.ok(b.element('board').children.some(c=>c.classList.contains('error')));
  b.click('undo-btn');sameValues(b.get(GAME),s);assert.equal(b.get(GAME).checks,1);submit(b,0,p.entries[0].answer);assert.equal(G.progress(b.get(GAME)),1);
});
test('쉬기·탭 숨김·복귀 중 입력을 막고 이어서 재개한다',()=>{
  const b=browser();b.click('start-btn');b.click('pause-btn');const saved=b.get(GAME);assert.equal(b.element('play-area').inert,true);b.click('hint-btn');submit(b,0,'가나');assert.deepEqual(b.get(GAME),saved);
  b.click('resume-btn');b.click('hint-btn');assert.equal(b.get(GAME).hints,1);b.document.hidden=true;b.document.fire('visibilitychange');assert.equal(b.element('pause-overlay').hidden,false);b.click('resume-btn');b.window.fire('pageshow',{persisted:true});assert.equal(b.element('pause-overlay').hidden,false);b.click('pause-home-btn');assert.equal(b.element('start-screen').hidden,false);
});
test('일반 완료는 결과·정답 해설·단일 기록이며 출석은 올리지 않는다',()=>{
  const b=browser({beforeUI:'MaeilFx.celebrate = options => { document.body.celebration = options; };'});b.click('start-btn');complete(b,b.get(GAME));assert.equal(b.element('result-screen').hidden,false);assert.equal(b.get(GAME),null);assert.equal(b.get(STATS).normal.played,1);assert.equal(b.element('review-list').children.length,5);assert.equal(b.get('maeil-game.daily.v1'),null);
  assert.equal(b.document.activeElement,b.element('result-title'));assert.equal(b.document.body.celebration.won,true);assert.ok(!b.document.body.celebration.isBest,'해설 위 색종이를 만들지 않는다');
  b.window.fire('pagehide');b.click('hint-btn');assert.equal(b.get(STATS).normal.played,1);b.click('result-stats-btn');assert.equal(b.element('stats-screen').hidden,false);assert.equal(b.document.activeElement,b.element('stats-title'));assert.match(b.element('stats-list').textContent,/1판 완료/);b.click('stats-close-btn');assert.equal(b.element('result-screen').hidden,false);assert.equal(b.document.activeElement,b.element('result-title'));
});
test('오늘의 도전 완료·원래 날짜 출석·재도전·기록 최고 비교',()=>{
  const b=browser({hash:'#daily'}),initial=b.get(GAME);assert.equal(initial.daily,'2026-11-23');b.click('hint-btn');complete(b,b.get(GAME));assert.equal(b.get(STATS).daily.hints,1);assert.ok(b.get('maeil-game.daily.v1').done['2026-11-23'].includes('crossword'));
  b.click('again-btn');assert.deepEqual(b.get(GAME),initial);complete(b,initial);assert.equal(b.get(STATS).daily.played,2);assert.equal(b.get(STATS).daily.hints,0);
  const s=G.create('normal',{daily:'2026-11-22'}),c=browser({saved:{[GAME]:s}});c.click('continue-btn');complete(c,s);assert.ok(c.get('maeil-game.daily.v1').done['2026-11-22'].includes('crossword'));assert.equal(c.get('maeil-game.daily.v1').done['2026-11-23'],undefined);
});
test('시작 화면 기록·설정·손상 저장과 저장 차단도 게임을 막지 않는다',()=>{
  const b=browser({saved:{[GAME]:{version:1,values:[]},[STATS]:{normal:{hints:-1,checks:0,played:1}}}});assert.equal(b.element('continue-wrap').hidden,true);b.click('stats-btn');assert.match(b.element('stats-list').textContent,/아직 완료한 판/);b.click('stats-close-btn');b.click('start-btn');assert.ok(G.isValid(b.get(GAME)));
  const c=browser({blockedStorage:true});c.click('start-btn');assert.equal(c.element('game-screen').hidden,false);
  for(let i=0;i<35&&c.element('result-screen').hidden;i++)c.click('hint-btn');assert.equal(c.element('result-screen').hidden,false);
});
test('방향키·키보드 되돌리기·Escape와 큰 글씨·어두운 화면 설정',()=>{
  const b=browser();b.click('start-btn');b.click('hint-btn');const s=b.get(GAME);b.document.fire('keydown',{key:'z',ctrlKey:true});assert.notDeepEqual(b.get(GAME).values,s.values);assert.equal(b.get(GAME).hints,1);
  b.key('ArrowRight');assert.ok(b.document.activeElement.classList.contains('answer-slot'));b.key('Escape');assert.equal(b.element('pause-overlay').hidden,false);b.key('Escape');assert.equal(b.element('pause-overlay').hidden,true);
  const toggles=b.document.querySelectorAll('.large-text-toggle');toggles[0].fire('click');assert.equal(b.document.documentElement.classList.contains('large-text'),true);b.document.querySelectorAll('.dark-toggle')[0].fire('click');assert.equal(b.document.documentElement.dataset.theme,'dark');
});
