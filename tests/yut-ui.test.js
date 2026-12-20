const test=require('node:test');
const assert=require('node:assert/strict');
const dom=require('./helpers/game-dom');
const G=require('../yut/js/logic');
const GAME='maeil-game.yut.game.v1',STATS='maeil-game.yut.stats.v1';
// 기본 검사는 '동작 줄이기'로 연출 없이 진행. 연출 검사는 motion:true.
const browser=(o={})=>dom('yut',{beforeUI:(o.motion?'':"matchMedia=()=>({matches:true,addEventListener(){}});")+"const originalCreate=Yut.create;Yut.create=(d,o={})=>originalCreate(d,{seed:'ui-base',...o});",...o});
const dests=b=>b.element('dest-layer').children;
function go(b){if(!dests(b).length)b.click('hint-btn');dests(b)[0].fire('click');}
function action(b){const s=b.get(GAME);if(s.turn===1){b.advance(460);return;}if(s.rolls)b.click('throw-btn');else go(b);}
function humanMove(b){let n=0;while(b.get(GAME).rolls&&n++<30)b.click('throw-btn');assert.ok(n<30);go(b);}
function almostDone(daily,winner=0){const s=G.create('normal',{daily,seed:'end'});s.turn=winner;s.pieces[winner]=[{pos:'done',lane:null},{pos:'0',lane:null}];s.rolls=0;s.queue=[1];return s;}

test('시작·선택·힌트는 자동 이동하지 않음·되돌리기·저장 왕복',()=>{
  const b=browser();b.click('start-btn');assert.equal(b.get(GAME).difficulty,'easy');
  let n=0;while(b.get(GAME).rolls&&n++<20)b.click('throw-btn');
  const before=b.get(GAME);b.click('hint-btn');assert.deepEqual(b.get(GAME).pieces,before.pieces);assert.equal(b.get(GAME).hints,1);
  go(b);assert.notDeepEqual(b.get(GAME).pieces,before.pieces);b.click('undo-btn');
  const expected=structuredClone(before);expected.hints=1;assert.deepEqual(b.get(GAME),expected);
  const reloaded=browser({saved:{[GAME]:b.get(GAME)}});assert.equal(reloaded.element('continue-wrap').hidden,false);reloaded.click('continue-btn');assert.deepEqual(reloaded.get(GAME),b.get(GAME));
});
test('컴퓨터 응수 중 되돌리기는 응수 타이머 취소·난수 복원',()=>{
  const b=browser();b.click('start-btn');let n=0;while(b.get(GAME).rolls&&n++<20)b.click('throw-btn');const before=b.get(GAME);go(b);
  b.advance(460);assert.equal(b.get(GAME).turn,1);b.click('undo-btn');assert.deepEqual(b.get(GAME),before);b.advance(5000);assert.deepEqual(b.get(GAME),before);
});
test('쉬기·숨김·처음으로는 AI 중단, 컴퓨터 차례 이어하기와 재개',()=>{
  const b=browser();b.click('start-btn');humanMove(b);assert.equal(b.get(GAME).turn,1);const before=b.get(GAME);
  b.click('pause-btn');b.advance(5000);b.click('throw-btn');assert.equal(dests(b).length,0);assert.deepEqual(b.get(GAME),before);assert.equal(b.element('play-area').inert,true);
  b.click('resume-btn');b.advance(460);assert.notDeepEqual(b.get(GAME),before);
  b.click('home-btn');const saved=b.get(GAME);b.advance(5000);assert.deepEqual(b.get(GAME),saved);
  const r=browser({saved:{[GAME]:saved}});r.click('continue-btn');r.document.hidden=true;r.document.fire('visibilitychange');r.advance(5000);assert.deepEqual(r.get(GAME),saved);r.key('Escape');r.advance(460);assert.notDeepEqual(r.get(GAME),saved);
});
test('판에서 말을 누르면 갈림길 두 자리가 빛나고, 누른 자리로 이동',()=>{
  const s=G.create('normal',{seed:'route'});s.pieces[0][0]={pos:'5',lane:null};s.rolls=0;s.queue=[1,3];
  const b=browser({saved:{[GAME]:s}});b.click('continue-btn');assert.equal(dests(b).length,0,'말이 둘이면 먼저 고른다');
  const piece=b.element('piece-layer').children.find(c=>/1번 말 · 5번 밭/.test(c.attributes['aria-label']));piece.fire('click');
  const pos=[...dests(b)].map(d=>d.dataset.pos).sort();assert.deepEqual(pos,['6','8','a1','c']);
  dests(b).find(d=>d.dataset.pos==='c').fire('click');assert.equal(b.get(GAME).pieces[0][0].pos,'c');assert.deepEqual(b.get(GAME).queue,[1]);
  const home=b.element('piece-layer').children.find(c=>/대기 말/.test(c.attributes['aria-label']));home.fire('click');assert.deepEqual([...dests(b)].map(d=>d.dataset.pos),['1']);
});
test('연출: 던지는 동안 잠금·결과 표시, 말은 한 칸씩 걸은 뒤 이동, 컴퓨터도 던지는 모습',()=>{
  const b=browser({motion:true});b.click('start-btn');b.click('throw-btn');
  const after=b.get(GAME);assert.equal(after.queue.length,1);assert.equal(b.element('sticks').className.includes('flying'),true);
  b.click('throw-btn');assert.deepEqual(b.get(GAME),after,'던지는 중에는 다시 못 던짐');
  b.advance(2000);assert.match(b.element('throw-result').textContent,/[도개걸윷모]!/);
  let n=0;while(b.get(GAME).rolls&&n++<20){b.click('throw-btn');b.advance(2000);}
  const before=b.get(GAME).pieces;go(b);assert.deepEqual(b.get(GAME).pieces,before,'걷는 중에는 아직 이동 전');
  n=0;while(!b.element('cpu-sticks').className.includes('flying')&&n++<100)b.advance(50);
  assert.notDeepEqual(b.get(GAME).pieces,before);assert.equal(b.get(GAME).turn,1);assert.match(b.element('cpu-say').textContent,/던져요/);
  b.advance(2000);assert.match(b.element('cpu-say').textContent,/컴퓨터: "/);
  assert.ok(b.element('cpu-queue').children.length>=1,'컴퓨터 남은 윷 표시');
  b.click('undo-btn');assert.equal(b.get(GAME).turn,0);assert.equal(b.element('fx-layer').children.length,0);
});
test('내 승리 결과·기록 한번 반영·재시작과 오늘의 도전 동일 초기판',()=>{
  const s=almostDone('2026-11-23'),b=browser({saved:{[GAME]:s}});b.click('continue-btn');go(b);
  assert.equal(b.element('result-screen').hidden,false);assert.equal(b.get(GAME),null);assert.deepEqual(b.get(STATS).daily,{played:1,wins:1,best:1});
  assert.ok(b.get('maeil-game.daily.v1').done['2026-11-23'].includes('yut'));b.window.fire('pagehide');assert.equal(b.get(STATS).daily.played,1);
  b.click('result-home-btn');b.click('stats-btn');assert.equal(b.element('stats-screen').hidden,false);assert.match(b.element('stats-list').children[3].textContent,/1판 · 1승/);
  b.click('stats-home-btn');b.click('daily-btn');assert.deepEqual(b.get(GAME),G.create('normal',{daily:'2026-11-23'}));
});
test('컴퓨터 승리도 오늘 도전 완료, 과거 날짜 저장은 원래 날짜에 출석',()=>{
  const b=browser({saved:{[GAME]:almostDone('2026-11-22',1)}});b.click('continue-btn');b.advance(460);
  assert.equal(b.element('result-screen').hidden,false);assert.match(b.element('result-title').textContent,/컴퓨터/);assert.equal(b.get(STATS).daily.wins,0);
  assert.ok(b.get('maeil-game.daily.v1').done['2026-11-22'].includes('yut'));assert.equal(b.get('maeil-game.daily.v1').done['2026-11-23'],undefined);
});
test('잘못된 저장 무시·저장 차단 환경·#daily 바로 시작·승패 끝까지 UI 진행',()=>{
  const bad=browser({saved:{[GAME]:{version:1},[STATS]:{easy:{wins:-1}}}});assert.equal(bad.element('continue-wrap').hidden,true);bad.click('start-btn');assert.ok(G.isValid(bad.get(GAME)));
  const blocked=browser({blockedStorage:true});blocked.click('start-btn');blocked.click('throw-btn');blocked.click('pause-btn');blocked.click('resume-btn');assert.equal(blocked.element('game-screen').hidden,false);
  const daily=browser({hash:'#daily'});assert.equal(daily.get(GAME).daily,'2026-11-23');assert.equal(daily.element('start-screen').hidden,true);
  let n=0;while(daily.get(GAME)&&n++<1500)action(daily);assert.ok(n<1500);assert.equal(daily.element('result-screen').hidden,false);assert.equal(daily.get(STATS).daily.played,1);
});
