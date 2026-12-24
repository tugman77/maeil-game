const test=require('node:test'),assert=require('node:assert/strict');
const dom=require('./helpers/game-dom'),G=require('../bubble-shooter/js/logic');
const GAME='maeil-game.bubble-shooter.game.v1',STATS='maeil-game.bubble-shooter.stats.v1';
const browser=opts=>{const b=dom('bubble-shooter',opts);b.element('board').getBoundingClientRect=()=>({left:0,top:0,width:288,height:490});return b;};
const aim=(b,a)=>{const rad=a*Math.PI/180;b.element('board').fire('click',{clientX:144+Math.sin(rad)*80,clientY:460-Math.cos(rad)*80});};
function move(b,s=b.get(GAME)){const h=G.recommend(s);aim(b,h.angle);b.click('fire-btn');return h;}
function complete(b){for(let i=0;i<200&&b.element('result-screen').hidden;i++)move(b);assert.equal(b.element('result-screen').hidden,false);assert.equal(b.element('result-title').textContent,'공을 모두 비웠어요!');}
test('공통 시작·보통·대표 조준선·무늬·누르기는 조준만·큰 화살표',()=>{
  const b=browser();b.click('start-btn');const s=b.get(GAME);assert.equal(s.difficulty,'normal');assert.match(b.element('board').innerHTML,/polyline/);assert.match(b.element('board').attributes['aria-label'],/현재.*다음/);
  aim(b,40);assert.match(b.element('angle-info').textContent,/오른쪽 40도/);assert.deepEqual(b.get(GAME),s);b.click('left-btn');assert.match(b.element('angle-info').textContent,/37도/);b.key('ArrowLeft');assert.match(b.element('angle-info').textContent,/34도/);
  b.element('board').fire('click',{clientX:144,clientY:489});assert.match(b.element('game-status').textContent,/위쪽/);assert.deepEqual(b.get(GAME),s);
});
test('실제 발사·힌트는 조준만·난수 포함 되돌리기·새로고침 이어하기',()=>{
  const b=browser();b.click('start-btn');const initial=b.get(GAME),h=move(b),changed=b.get(GAME);assert.equal(changed.moves,1);b.click('hint-btn');assert.equal(b.get(GAME).hints,1);assert.equal(b.get(GAME).moves,1);assert.match(b.element('game-status').textContent,/추천/);
  b.click('undo-btn');assert.deepEqual({...b.get(GAME),hints:0},initial);aim(b,h.angle);b.click('fire-btn');assert.deepEqual({...b.get(GAME),hints:0},changed);b.click('home-btn');assert.equal(b.element('continue-wrap').hidden,false);
  const s=b.get(GAME),c=browser({saved:{[GAME]:s}});c.click('continue-btn');assert.deepEqual(c.get(GAME),s);assert.equal(c.element('remaining').textContent,String(G.count(s.board)));assert.equal(c.element('game-screen').hidden,false);
});
test('잠깐 쉬기·탭 숨김·뒤로 복귀는 입력 잠금·저장 유지·재개',()=>{
  const b=browser();b.click('start-btn');b.click('pause-btn');const s=b.get(GAME);assert.equal(b.element('play-area').inert,true);b.click('fire-btn');b.click('hint-btn');aim(b,20);b.key('ArrowLeft');assert.deepEqual(b.get(GAME),s);b.click('resume-btn');b.click('hint-btn');assert.equal(b.get(GAME).hints,1);
  b.document.hidden=true;b.document.fire('visibilitychange');assert.equal(b.element('pause-overlay').hidden,false);b.click('resume-btn');b.window.fire('pageshow',{persisted:true});assert.equal(b.element('pause-overlay').hidden,false);b.click('pause-home-btn');assert.equal(b.element('start-screen').hidden,false);
});
test('일반 완료·저장 제거·단일 기록·결과/기록 초점·일반 출석 없음',()=>{
  const b=browser();b.click('start-btn');complete(b);assert.equal(b.get(GAME),null);assert.equal(b.get(STATS).normal.played,1);assert.equal(b.get('maeil-game.daily.v1'),null);assert.equal(b.document.activeElement,b.element('result-title'));assert.equal(b.element('result-undo-btn').hidden,true);
  b.click('fire-btn');b.click('hint-btn');b.click('undo-btn');b.window.fire('pagehide');assert.equal(b.get(STATS).normal.played,1);b.click('result-stats-btn');assert.equal(b.document.activeElement,b.element('stats-title'));assert.match(b.element('stats-list').textContent,/1판 완료/);b.click('stats-close-btn');assert.equal(b.element('result-screen').hidden,false);
});
test('오늘의 도전·일반 기록 분리·같은 공 재시작·최고 힌트 비교',()=>{
  const b=browser({hash:'#daily'}),initial=b.get(GAME);assert.equal(initial.daily,'2026-11-23');b.click('hint-btn');complete(b);assert.equal(b.get(STATS).daily.hints,1);assert.equal(b.get(STATS).normal,undefined);assert.ok(b.get('maeil-game.daily.v1').done['2026-11-23'].includes('bubble-shooter'));
  b.click('again-btn');assert.deepEqual(b.get(GAME),initial);complete(b);assert.equal(b.get(STATS).daily.played,2);assert.equal(b.get(STATS).daily.hints,0);b.click('result-home-btn');assert.equal(b.element('daily-go').textContent,'다시 도전 →');
});
test('지난 날짜의 이어하기는 원래 날짜에 도전 출석',()=>{
  const s=G.create('normal',{daily:'2026-11-22'}),b=browser({saved:{[GAME]:s}});b.click('continue-btn');complete(b);assert.ok(b.get('maeil-game.daily.v1').done['2026-11-22'].includes('bubble-shooter'));assert.equal(b.get('maeil-game.daily.v1').done['2026-11-23'],undefined);
});
test('패배선·결과에서 되돌리고 계속·승리 기록/도전 출석 없음',()=>{
  const s=G.create('normal',{daily:'2026-11-23'});s.board.fill(null);for(let r=0;r<9;r++)s.board[G.CELLS.findIndex(p=>p.r===r&&p.c===2)]=r%3;s.current=2;s.next=0;assert.ok(G.isValid(s));
  const a=Array.from({length:145},(_,i)=>i-72).find(a=>{const t=G.trace(s.board,a);return t?.cell!==null&&G.CELLS[t.cell].r===9;});
  const b=browser({saved:{[GAME]:s}});b.click('continue-btn');aim(b,a);b.click('fire-btn');assert.equal(b.element('result-title').textContent,'점선에 닿았어요');assert.equal(b.get(STATS),null);assert.equal(b.get('maeil-game.daily.v1'),null);assert.equal(b.element('result-undo-btn').hidden,false);b.click('result-undo-btn');assert.equal(b.element('game-screen').hidden,false);assert.deepEqual(b.get(GAME),s);
});
test('잘못된 진행/기록 무시·새 난이도·설정·시작 화면 기록',()=>{
  const b=browser({saved:{[GAME]:{version:1,board:[]},[STATS]:{normal:{hints:-1,moves:1,played:1}}}});assert.equal(b.element('continue-wrap').hidden,true);b.click('stats-btn');assert.match(b.element('stats-list').textContent,/아직 완료한 판/);b.click('stats-close-btn');
  b.document.querySelectorAll('.large-text-toggle')[0].fire('click');b.document.querySelectorAll('.dark-toggle')[0].fire('click');assert.ok(b.document.documentElement.classList.contains('large-text'));assert.equal(b.document.documentElement.dataset.theme,'dark');
  b.element('difficulty-list').children[0].fire('click');b.click('start-btn');assert.equal(b.get(GAME).difficulty,'easy');b.click('home-btn');b.element('difficulty-list').children[2].fire('click');b.click('start-btn');assert.equal(b.get(GAME).difficulty,'hard');
});
test('키보드 조준 경계·Ctrl Z·Escape 쉬기·Enter/Space는 버튼 기본 조작',()=>{
  const b=browser();b.click('start-btn');const initial=b.get(GAME);for(let n=0;n<40;n++)b.key('ArrowLeft');assert.match(b.element('angle-info').textContent,/72도/);b.key('Enter');assert.deepEqual(b.get(GAME),initial);move(b);b.document.fire('keydown',{key:'z',ctrlKey:true});assert.deepEqual(b.get(GAME),initial);b.key('Escape');assert.equal(b.element('pause-overlay').hidden,false);b.key('Escape');assert.equal(b.element('pause-overlay').hidden,true);
});
test('PC 정수 마우스 좌표의 23도 조준·발사 뒤 양쪽 방향키·되돌리기',()=>{
  const b=browser();b.click('start-btn');
  // Chrome PC 촬영에서 24도용 클릭 좌표가 정수화되어 23도가 된 사례.
  const rad=24*Math.PI/180;
  b.element('board').fire('click',{clientX:Math.floor(144+Math.sin(rad)*80),clientY:Math.floor(460-Math.cos(rad)*80)});
  assert.equal(b.element('angle-info').textContent,'오른쪽 23도');
  b.click('fire-btn');const fired=b.get(GAME);
  assert.equal(fired.moves,1);b.key('ArrowLeft');
  assert.equal(b.element('angle-info').textContent,'오른쪽 20도');
  assert.deepEqual(b.get(GAME),fired);b.key('ArrowRight');
  assert.equal(b.element('angle-info').textContent,'오른쪽 23도');
  assert.deepEqual(b.get(GAME),fired);
  move(b);assert.equal(b.get(GAME).moves,2);
  b.document.fire('keydown',{key:'z',ctrlKey:true});assert.deepEqual(b.get(GAME),fired);
});
test('저장 차단에도 판 진행·완료와 제한 안내',()=>{
  const seed=G.create('easy',{seed:'blocked'}),b=browser({blockedStorage:true,beforeUI:`BubbleShooter.create = () => (${JSON.stringify(seed)});`});b.click('start-btn');assert.equal(b.element('storage-note').hidden,false);
  const s=JSON.parse(JSON.stringify(seed));for(let k=0;k<200&&G.outcome(s)==='playing';k++){const h=move(b,s);G.shoot(s,h.angle);}assert.equal(b.element('result-screen').hidden,false);assert.match(b.element('result-note').textContent,/저장이 막혀/);
});
