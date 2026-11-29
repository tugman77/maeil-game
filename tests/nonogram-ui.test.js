const test=require('node:test'),assert=require('node:assert/strict'),dom=require('./helpers/game-dom'),G=require('../nonogram/js/logic');
const GAME='maeil-game.nonogram.game.v1',STATS='maeil-game.nonogram.stats.v1';
const browser=options=>dom('nonogram',{scripts:['nonogram/js/puzzles.js'],...options});
const cells=b=>b.element('board').children.filter(el=>el.tagName==='BUTTON');
function complete(b,state){G.puzzle(state).solution.forEach((v,i)=>{if(v)cells(b)[i].fire('click');});}
test('5×5로 시작하고 칠하기·빈칸 표시·지우기·방향키와 확대가 상태를 보존',()=>{
  const b=browser();b.click('start-btn');assert.equal(cells(b).length,25);cells(b)[0].fire('click');assert.equal(b.get(GAME).cells[0],1);
  b.click('cross-btn');cells(b)[0].fire('click');assert.equal(b.get(GAME).cells[0],0);b.click('erase-btn');cells(b)[0].fire('click');assert.equal(b.get(GAME).cells[0],-1);
  const before=b.get(GAME);b.click('zoom-btn');assert.deepEqual(b.get(GAME),before);assert.ok(b.element('board').classList.contains('zoomed'));
  cells(b)[0].fire('keydown',{key:'ArrowRight'});assert.equal(b.document.activeElement,cells(b)[1]);
});
test('오답 확인·힌트·무르기와 새로고침 이어하기에 표시·횟수를 보존',()=>{
  const b=browser();b.click('start-btn');const s=b.get(GAME),white=G.puzzle(s).solution.indexOf(0);cells(b)[white].fire('click');b.click('check-btn');
  assert.ok(cells(b)[white].classList.contains('error'));assert.equal(b.get(GAME).checks,1);b.click('hint-btn');assert.equal(b.get(GAME).cells[white],0);assert.equal(b.get(GAME).hints,1);
  b.click('undo-btn');assert.equal(b.get(GAME).cells[white],1);assert.equal(b.get(GAME).hints,1);assert.equal(b.get(GAME).checks,1);
  b.click('home-btn');assert.equal(b.element('continue-wrap').hidden,false);const c=browser({saved:{[GAME]:b.get(GAME)}});c.click('continue-btn');assert.deepEqual(c.get(GAME),b.get(GAME));
});
test('쉬기·탭 숨김·bfcache 동안 칸과 도구를 막고 다시 진행',()=>{
  const b=browser();b.click('start-btn');b.click('pause-btn');const before=b.get(GAME);cells(b)[0].fire('click');b.click('hint-btn');b.click('check-btn');assert.deepEqual(b.get(GAME),before);
  b.click('resume-btn');cells(b)[0].fire('click');assert.equal(b.get(GAME).cells[0],1);
  b.document.hidden=true;b.document.fire('visibilitychange');assert.equal(b.element('pause-overlay').hidden,false);b.click('resume-btn');b.window.fire('pageshow',{persisted:true});assert.equal(b.element('pause-overlay').hidden,false);
});
test('오늘의 도전은 같은 판, 완료는 저장 삭제·출석·통계를 한 번만 기록',()=>{
  const b=browser({hash:'#daily'}),c=browser({hash:'#daily'}),state=b.get(GAME);assert.deepEqual(state,c.get(GAME));complete(b,state);
  assert.equal(b.element('result-screen').hidden,false);assert.equal(b.get(GAME),null);assert.equal(b.get(STATS).daily.played,1);assert.ok(b.get('maeil-game.daily.v1').done['2026-11-23'].includes('nonogram'));
  b.window.fire('pagehide');assert.equal(b.get(STATS).daily.played,1);b.click('again-btn');assert.deepEqual(b.get(GAME),state);
});
test('지난 날짜 저장을 완료해도 현재 날짜 출석에 섞이지 않고 손상 저장은 무시',()=>{
  const state=G.create('easy',{daily:'2026-11-22'}),b=browser({saved:{[GAME]:state}});b.click('continue-btn');complete(b,state);assert.ok(b.get('maeil-game.daily.v1').done['2026-11-22'].includes('nonogram'));assert.equal(b.get('maeil-game.daily.v1').done['2026-11-23'],undefined);
  const bad=browser({saved:{[GAME]:{version:1,cells:[]}}});assert.equal(bad.element('continue-wrap').hidden,true);bad.click('start-btn');assert.ok(G.isValid(bad.get(GAME)));
});
test('저장 차단 상태에서도 한 판 시작·완료와 결과 화면 동작',()=>{
  const state=G.create('easy'),literal=JSON.stringify(state);const b=browser({blockedStorage:true,beforeUI:`Nonogram.create=()=>(${literal});`});b.click('start-btn');complete(b,state);assert.equal(b.element('result-screen').hidden,false);assert.equal(b.element('result-picture').children.length,25);
});
