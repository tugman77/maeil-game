const test=require('node:test');
const assert=require('node:assert/strict');
const dom=require('./helpers/game-dom');
const G=require('../match-three/js/logic');
const GAME='maeil-game.match-three.game.v1',STATS='maeil-game.match-three.stats.v1';
const browser=opts=>dom('match-three',opts);
const cell=(b,i)=>b.element('board').children[i].fire('click');
function move(b,s=b.get(GAME)){const m=G.moves(s.board)[0];cell(b,m.a);cell(b,m.b);return m;}
function complete(b){for(let i=0;i<60&&b.element('result-screen').hidden;i++)move(b);assert.equal(b.element('result-screen').hidden,false);}
test('공통 보통 시작·36개 모양 버튼·선택·취소·원거리 선택 변경',()=>{
  const b=browser();b.click('start-btn');assert.equal(b.get(GAME).difficulty,'normal');assert.equal(b.element('board').children.length,36);
  cell(b,0);assert.equal(b.element('board').children[0].attributes['aria-pressed'],'true');cell(b,0);assert.equal(b.element('board').children[0].attributes['aria-pressed'],'false');cell(b,0);cell(b,35);assert.equal(b.element('board').children[35].attributes['aria-pressed'],'true');assert.equal(b.get(GAME).moves,0);
});
test('실제 두 칸 교환·힌트 두 칸 표시·정확한 되돌리기·새로고침 이어하기',()=>{
  const b=browser();b.click('start-btn');const initial=b.get(GAME),m=move(b);assert.equal(b.get(GAME).moves,1);const changed=b.get(GAME);b.click('hint-btn');assert.equal(b.get(GAME).hints,1);assert.equal(b.element('board').children.filter(x=>x.classList.contains('hinted')).length,2);
  b.click('undo-btn');assert.deepEqual({...b.get(GAME),hints:0},initial);cell(b,m.a);cell(b,m.b);assert.deepEqual({...b.get(GAME),hints:0},changed);
  b.click('home-btn');assert.equal(b.element('continue-wrap').hidden,false);const saved=b.get(GAME),c=browser({saved:{[GAME]:saved}});c.click('continue-btn');assert.deepEqual(c.get(GAME),saved);assert.equal(c.element('game-screen').hidden,false);
});
test('무효 교환은 화면 안내·판·수·보충 순서·저장 그대로',()=>{
  const s=G.create('normal',{seed:'ui-invalid'}),b=browser({saved:{[GAME]:s}});b.click('continue-btn');let invalid;
  for(let i=0;i<36;i++)if(i%6<5&&!G.swap(JSON.parse(JSON.stringify(s)),i,i+1).ok){invalid=[i,i+1];break;}
  cell(b,invalid[0]);cell(b,invalid[1]);assert.deepEqual(b.get(GAME),s);assert.match(b.element('game-status').textContent,/제자리/);
});
test('잠깐 쉬기·자동 숨김·복귀 시 입력 잠금·재개·처음으로',()=>{
  const b=browser();b.click('start-btn');b.click('pause-btn');const saved=b.get(GAME);assert.equal(b.element('play-area').inert,true);b.click('hint-btn');move(b,saved);assert.deepEqual(b.get(GAME),saved);
  b.click('resume-btn');b.click('hint-btn');assert.equal(b.get(GAME).hints,1);b.document.hidden=true;b.document.fire('visibilitychange');assert.equal(b.element('pause-overlay').hidden,false);b.click('resume-btn');b.window.fire('pageshow',{persisted:true});assert.equal(b.element('pause-overlay').hidden,false);b.click('pause-home-btn');assert.equal(b.element('start-screen').hidden,false);
});
test('일반 완료·결과 초점·단일 기록·기록 닫기·일반 출석 없음',()=>{
  const b=browser();b.click('start-btn');complete(b);assert.equal(b.get(GAME),null);assert.equal(b.get(STATS).normal.played,1);assert.equal(b.get('maeil-game.daily.v1'),null);assert.equal(b.document.activeElement,b.element('result-title'));
  b.window.fire('pagehide');b.click('hint-btn');b.click('undo-btn');assert.equal(b.get(STATS).normal.played,1);b.click('result-stats-btn');assert.equal(b.element('stats-screen').hidden,false);assert.equal(b.document.activeElement,b.element('stats-title'));assert.match(b.element('stats-list').textContent,/1판 완료/);b.click('stats-close-btn');assert.equal(b.element('result-screen').hidden,false);
});
test('오늘 도전 완료·일반 기록 분리·다시 도전 시 초기 판·최고 힌트 비교',()=>{
  const b=browser({hash:'#daily'}),initial=b.get(GAME);assert.equal(initial.daily,'2026-11-23');b.click('hint-btn');complete(b);assert.equal(b.get(STATS).daily.hints,1);assert.equal(b.get(STATS).normal,undefined);assert.ok(b.get('maeil-game.daily.v1').done['2026-11-23'].includes('match-three'));
  b.click('again-btn');assert.deepEqual(b.get(GAME),initial);complete(b);assert.equal(b.get(STATS).daily.played,2);assert.equal(b.get(STATS).daily.hints,0);
});
test('지난 날짜 도전 이어하기 완료는 원래 날짜로 출석',()=>{
  const s=G.create('normal',{daily:'2026-11-22'}),b=browser({saved:{[GAME]:s}});b.click('continue-btn');complete(b);assert.ok(b.get('maeil-game.daily.v1').done['2026-11-22'].includes('match-three'));assert.equal(b.get('maeil-game.daily.v1').done['2026-11-23'],undefined);
});
test('손상 저장·기록 거부·시작 화면 기록·새 게임·큰 글씨·어두운 화면',()=>{
  const b=browser({saved:{[GAME]:{version:1,board:[]},[STATS]:{normal:{hints:-1,moves:1,played:1}}}});assert.equal(b.element('continue-wrap').hidden,true);b.click('stats-btn');assert.match(b.element('stats-list').textContent,/아직 완료한 판/);b.click('stats-close-btn');
  b.document.querySelectorAll('.large-text-toggle')[0].fire('click');b.document.querySelectorAll('.dark-toggle')[0].fire('click');assert.equal(b.document.documentElement.dataset.theme,'dark');assert.ok(b.document.documentElement.classList.contains('large-text'));
  b.element('difficulty-list').children[0].fire('click');b.click('start-btn');assert.equal(b.get(GAME).difficulty,'easy');b.click('home-btn');b.element('difficulty-list').children[2].fire('click');b.click('start-btn');assert.equal(b.get(GAME).difficulty,'hard');assert.equal(b.get(GAME).moves,0);
});
test('방향키는 초점만 변경·키보드 되돌리기·Escape 쉬기',()=>{
  const b=browser();b.click('start-btn');const s=b.get(GAME);b.element('board').children[0].focus();b.key('ArrowRight');assert.equal(b.document.activeElement,b.element('board').children[1]);assert.deepEqual(b.get(GAME),s);move(b);
  b.document.fire('keydown',{key:'z',ctrlKey:true});assert.deepEqual(b.get(GAME),s);b.key('Escape');assert.equal(b.element('pause-overlay').hidden,false);b.key('Escape');assert.equal(b.element('pause-overlay').hidden,true);
});
test('저장 차단도 실제 교환·결과까지 진행하고 저장 제한을 알림',()=>{
  const seed=G.create('easy',{seed:'blocked'}),b=browser({blockedStorage:true,beforeUI:`MatchThree.create = () => (${JSON.stringify(seed)});`});b.click('start-btn');assert.equal(b.element('storage-note').hidden,false);
  const s=JSON.parse(JSON.stringify(seed));for(let k=0;k<60&&!G.isDone(s);k++){const m=G.moves(s.board)[0];cell(b,m.a);cell(b,m.b);G.swap(s,m.a,m.b);}assert.equal(b.element('result-screen').hidden,false);assert.match(b.element('result-note').textContent,/저장이 막혀/);
});
