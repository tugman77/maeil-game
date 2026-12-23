const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../bubble-shooter/js/logic');
const clone=x=>JSON.parse(JSON.stringify(x));
const idx=(r,c)=>G.CELLS.findIndex(p=>p.r===r&&p.c===c);
function blank(){const s=G.create('normal',{seed:'fixture'});s.board.fill(null);s.current=0;s.next=0;return s;}
// 독립 정수 행·열 이웃식. 게임의 좌표/이웃 목록을 쓰지 않는다.
function independentNeighbors(r,c){return [[r,c-1],[r,c+1],[r-1,c-(r%2?0:1)],[r-1,c+(r%2?1:0)],[r+1,c-(r%2?0:1)],[r+1,c+(r%2?1:0)]].filter(([a,b])=>a>=0&&a<10&&b>=0&&b<(a%2?5:6)).map(([a,b])=>idx(a,b)).sort((a,b)=>a-b);}
function independentSettle(board,cell,color){
  const b=board.slice();b[cell]=color;const visit=(seeds,same)=>{const set=new Set(seeds),q=[...seeds];while(q.length){const i=q.shift(),p=G.CELLS[i];for(const j of independentNeighbors(p.r,p.c))if(b[j]!==null&&!set.has(j)&&(!same||b[j]===color)){set.add(j);q.push(j);}}return [...set];};
  const group=visit([cell],true),removed=group.length>=3?group:[];removed.forEach(i=>b[i]=null);const anchored=new Set(visit([0,1,2,3,4,5].filter(i=>b[i]!==null),false));const dropped=removed.length?b.flatMap((v,i)=>v!==null&&!anchored.has(i)?[i]:[]):[];dropped.forEach(i=>b[i]=null);return {board:b,removed:removed.sort((a,b)=>a-b),dropped:dropped.sort((a,b)=>a-b)};
}
test('6/5칸 육각판·거리·대칭 이웃을 독립 행열식과 대조',()=>{
  assert.equal(G.CELLS.length,55);G.CELLS.forEach((p,i)=>{assert.deepEqual([...G.NEIGHBORS[i]].sort((a,b)=>a-b),independentNeighbors(p.r,p.c));G.NEIGHBORS[i].forEach(j=>assert.ok(G.NEIGHBORS[j].includes(i)));});
});
test('난이도·색 수·줄 수·날짜·입력 검증',()=>{
  for(const [d,v] of Object.entries(G.DIFFICULTIES)){const s=G.create(d,{seed:3});assert.equal(G.count(s.board),G.CELLS.filter(p=>p.r<v.rows).length);assert.ok(s.board.every(k=>k===null||k<v.kinds));assert.ok(G.isValid(s));}
  assert.throws(()=>G.create('unknown'));assert.throws(()=>G.create('normal',{daily:'2026-02-30'}));assert.equal(G.create('hard',{daily:'2026-12-23'}).difficulty,'normal');
});
test('천장 직선과 좌우 벽 반사·한계각·무효 각도',()=>{
  const b=blank().board;for(const a of [-72,-60,-30,0,30,60,72]){const t=G.trace(b,a);assert.ok(t.cell>=0&&t.cell<6);assert.ok(Math.abs(t.path.at(-1).y-24)<1e-6);assert.ok(t.path.every(p=>p.x>=24-1e-6&&p.x<=264+1e-6));}
  assert.ok(G.trace(b,72).bounces>=4);assert.deepEqual(G.trace(b,-60).path.map(p=>[288-p.x,p.y]),G.trace(b,60).path.map(p=>[p.x,p.y]));for(const a of [NaN,Infinity,'0',73,-73])assert.equal(G.trace(b,a),null);
});
test('충돌점이 첫 공의 반지름 48에 있고 그보다 앞선 길은 공을 뚫지 않음',()=>{
  for(let seed=0;seed<40;seed++){const s=G.create('hard',{seed});for(let a=-72;a<=72;a+=3){const t=G.trace(s.board,a);assert.ok(t&&t.cell!==null);assert.equal(s.board[t.cell],null);assert.ok(G.NEIGHBORS[t.hit].includes(t.cell));const end=t.path.at(-1),hit=G.CELLS[t.hit];assert.ok(Math.abs(Math.hypot(end.x-hit.x,end.y-hit.y)-48)<1e-6);
    for(let n=1;n<t.path.length;n++){const p=t.path[n-1],q=t.path[n];for(let f=0;f<1;f+=.05){const x=p.x+(q.x-p.x)*f,y=p.y+(q.y-p.y)*f;s.board.forEach((v,i)=>{if(v!==null)assert.ok(Math.hypot(x-G.CELLS[i].x,y-G.CELLS[i].y)>=48-1e-6);});}}
  }}
});
test('세 개 미만은 붙기만 함·3개 이상 동시 제거·다른 색은 유지',()=>{
  const s=blank();s.board[0]=0;let r=G.settle(s.board,1,0);assert.equal(r.removed.length,0);assert.equal(r.board[0],0);s.board[1]=0;s.board[4]=1;r=G.settle(s.board,idx(1,0),0);assert.equal(r.removed.length,3);assert.equal(r.board[4],1);assert.equal(r.dropped.length,0);
});
test('연결 지지대를 지우면 떠 있는 공이 떨어지고 다른 천장 연결은 보존',()=>{
  const s=blank();s.board[0]=0;s.board[1]=0;s.board[idx(1,0)]=1;s.board[idx(2,0)]=2;s.board[5]=3;
  const r=G.settle(s.board,2,0);assert.equal(r.removed.length,3);assert.deepEqual(r.dropped.sort((a,b)=>a-b),[idx(1,0),idx(2,0)]);assert.equal(r.board[5],3);
});
test('점수·공 수 보존·발사와 조준선 끝·힌트 부작용 없음·난수 되돌리기',()=>{
  const s=G.create('normal',{seed:'undo'}),before=clone(s),h=G.hint(s);assert.deepEqual({...s,hints:0},before);const t=G.trace(s.board,h.angle),r=G.shoot(s,h.angle);assert.equal(r.cell,t.cell);assert.ok(r.ok);assert.equal(G.count(s.board),G.count(before.board)+1-r.removed.length-r.dropped.length);assert.equal(s.score,r.removed.length*10+r.dropped.length*20);assert.ok(G.isValid(s));const after=clone(s);assert.ok(G.undo(s));assert.deepEqual({...s,hints:0},before);G.shoot(s,h.angle);assert.deepEqual(s,after);assert.equal(G.undo(before),false);
});
test('무효 발사는 상태를 바꾸지 않음·패배선은 10번째 줄·종료 후 발사 차단',()=>{
  const s=G.create('easy',{seed:'invalid'}),before=clone(s);assert.equal(G.shoot(s,90).ok,false);assert.deepEqual(s,before);
  const b=blank();for(let r=0;r<9;r++)b.board[idx(r,2)]=r%3;b.current=2;let loss;
  for(let a=-72;a<=72;a++){const t=G.trace(b.board,a);if(t?.cell!==null&&G.CELLS[t.cell].r===9){loss=a;break;}}assert.notEqual(loss,undefined);const r=G.shoot(b,loss);assert.ok(r.ok);assert.equal(G.outcome(b),'lost');assert.equal(G.shoot(b,0).ok,false);assert.ok(G.undo(b));assert.equal(G.outcome(b),'playing');
});
test('마지막 공 제거는 승리·종료 공 null·점수 저장 유효',()=>{
  const s=blank();s.board[2]=0;s.board[3]=0;const h=G.recommend(s);const r=G.shoot(s,h.angle);assert.equal(r.outcome,'won');assert.equal(s.current,null);assert.equal(s.next,null);assert.equal(s.score,30);assert.ok(G.isValid(s));assert.equal(G.recommend(s),null);
});
test('손상 저장·히스토리·색·날짜·뜬 공·점수 불일치를 거부',()=>{
  const s=G.create('normal',{seed:'validate'});G.shoot(s,G.recommend(s).angle);assert.ok(G.isValid(clone(s)));
  for(const mutate of [x=>x.board.pop(),x=>x.board[0]=9,x=>x.board[0]=undefined,x=>x.randomState=-1,x=>x.hints=-1,x=>x.score++,x=>x.daily='2026-13-01',x=>x.history[0].moves=3,x=>x.history[0].difficulty='hard',x=>x.current=null,x=>x.history=Array(201).fill(s.history[0])]){const b=clone(s);mutate(b);assert.equal(G.isValid(b),false);}
  const b=blank();b.board[idx(2,0)]=0;assert.equal(G.isValid(b),false);assert.equal(G.isValid(null),false);
});
test('300판 제거·낙하를 독립 홍수 채우기로 비교',()=>{
  for(let seed=0;seed<300;seed++){const s=G.create(['easy','normal','hard'][seed%3],{seed});for(let n=0;n<5&&G.outcome(s)==='playing';n++){const h=G.recommend(s),t=G.trace(s.board,h.angle),ref=independentSettle(s.board,t.cell,s.current),r=G.shoot(s,h.angle);assert.deepEqual(r.board,ref.board);assert.deepEqual(r.removed.sort((a,b)=>a-b),ref.removed);assert.deepEqual(r.dropped.sort((a,b)=>a-b),ref.dropped);}}
});
test('난이도별 365시드 총 1095판: 끝까지 진행·저장 왕복·모든 단계 연결·점수',()=>{
  for(const d of Object.keys(G.DIFFICULTIES))for(let seed=0;seed<365;seed++){
    let s=G.create(d,{seed});for(let n=0;n<200&&G.outcome(s)==='playing';n++){
      const h=G.recommend(s);assert.ok(h);assert.ok(G.shoot(s,h.angle).ok);assert.ok(G.isValid(s));if(n%5===0)s=clone(s);
      assert.equal(G.count(s.board)+s.removed,G.CELLS.filter(p=>p.r<G.DIFFICULTIES[d].rows).length+s.moves);
    }assert.equal(G.outcome(s),'won',`${d}:${seed}`);
  }
});
test('365일 오늘의 도전: 초기 판과 12발 이후 난수·공 순서·다른 날짜',()=>{
  let previous;for(let n=0;n<365;n++){const day=new Date(Date.UTC(2026,0,1+n)).toISOString().slice(0,10),a=G.create('easy',{daily:day}),b=G.create('hard',{daily:day});assert.deepEqual(a,b);if(previous)assert.notDeepEqual(a.board,previous);previous=a.board.slice();
    for(let k=0;k<12&&G.outcome(a)==='playing';k++){const h=G.recommend(a);G.shoot(a,h.angle);G.shoot(b,h.angle);assert.deepEqual(a,b);}
  }
});
test('히스토리는 최근 200발만 보존·연속 무르기 경계·힌트 유지',()=>{
  const s=G.create('normal',{seed:'history'});const snap=clone(s);delete snap.hints;delete snap.history;s.moves=200;s.history=Array.from({length:200},(_,moves)=>({...clone(snap),moves}));assert.ok(G.isValid(s));G.shoot(s,G.recommend(s).angle);assert.equal(s.history.length,200);assert.equal(s.history[0].moves,1);for(let i=0;i<200;i++)assert.ok(G.undo(s));assert.equal(s.moves,1);assert.equal(G.undo(s),false);
});
