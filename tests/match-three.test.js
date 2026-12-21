const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../match-three/js/logic');
const clone=x=>JSON.parse(JSON.stringify(x));
// 규칙 구현과 독립적으로 모든 연속 3칸을 열거한다.
function scan(b){const found=new Set();for(let r=0;r<6;r++)for(let c=0;c<6;c++)for(const [dr,dc] of [[1,0],[0,1]]){if(r+2*dr>=6||c+2*dc>=6)continue;const ids=[0,1,2].map(n=>(r+n*dr)*6+c+n*dc);if(b[ids[0]]!==null&&ids.every(i=>b[i]===b[ids[0]]))ids.forEach(i=>found.add(i));}return [...found].sort((a,b)=>a-b);}
function legal(b){const out=[];for(let a=0;a<36;a++)for(let b2=a+1;b2<36;b2++){const distance=Math.abs(Math.floor(a/6)-Math.floor(b2/6))+Math.abs(a%6-b2%6);if(distance!==1)continue;const copy=b.slice();[copy[a],copy[b2]]=[copy[b2],copy[a]];if(scan(copy).length)out.push([a,b2]);}return out;}
function play(s){const m=G.moves(s.board)[0];assert.ok(m);return G.swap(s,m.a,m.b);}
test('세 난이도·시작 일치 없음·독립 합법 교환 및 저장 검증',()=>{
  for(const [key,kinds] of [['easy',4],['normal',5],['hard',6]]){const s=G.create(key,{seed:key});assert.equal(s.board.length,36);assert.ok(s.board.every(x=>x>=0&&x<kinds));assert.equal(scan(s.board).length,0);assert.ok(legal(s.board).length);assert.ok(G.isValid(s));}
  assert.throws(()=>G.create('unknown'));assert.throws(()=>G.create('normal',{daily:'2026-02-30'}));
});
test('긴 줄·십자 동시 제거의 교차 칸은 한 번만 셈·빈칸 제외',()=>{
  const b=Array.from({length:36},(_,i)=>(Math.floor(i/6)+i%6)%6);[12,13,14,15,16,8,20].forEach(i=>b[i]=0);
  assert.deepEqual(G.matches(b),scan(b));assert.equal(G.matches(b).length,8);assert.deepEqual(G.matches(Array(36).fill(null)),[]);
});
test('모든 이웃 방향·행 경계·잘못된 입력·제자리 교환은 판과 난수·기록 불변',()=>{
  const s=G.create('normal',{seed:'invalid'}),original=clone(s);
  for(const [a,b] of [[-1,0],[0,36],[0,7],[5,6],[0,0],[0.5,1],[NaN,0]]){assert.equal(G.swap(s,a,b).ok,false);assert.deepEqual(s,original);}
  const valid=new Set(legal(s.board).map(x=>x.join(',')));
  for(let a=0;a<36;a++)for(let b=a+1;b<36;b++)if(G.adjacent(a,b)&&!valid.has([a,b].join(','))){assert.equal(G.swap(s,a,b).ok,false);assert.deepEqual(s,original);}
  for(const [a,b] of legal(s.board)){const t=clone(s);assert.equal(G.swap(t,b,a).ok,true);}
});
test('무작위 판 300개의 제거·합법 교환을 독립 전수 비교',()=>{
  for(let seed=0;seed<300;seed++){const s=G.create('hard',{seed});for(let j=0;j<36;j++)s.board[j]=(s.board[j]+seed+j)%6;
    assert.deepEqual(G.matches(s.board),scan(s.board));
    if(!scan(s.board).length)assert.deepEqual(G.moves(s.board).map(m=>[m.a,m.b]).sort(),legal(s.board).sort());
  }
});
test('낙하는 남은 보석 순서 유지·보충은 왼쪽 열부터 아래→위·난수 소비 수',()=>{
  const s=G.create('hard',{seed:'gravity'}),original=s.board.slice(),state=s.randomState,hit=[24,30,19,31,5];
  let r=state;const expected=original.slice();
  for(let c=0;c<6;c++){
    const kept=[];for(let row=5;row>=0;row--)if(!hit.includes(row*6+c))kept.push(original[row*6+c]);
    for(let row=5;row>=0;row--){const k=5-row;if(k<kept.length)expected[row*6+c]=kept[k];else{r=(Math.imul(r,1664525)+1013904223)>>>0;expected[row*6+c]=Math.floor(r/4294967296*6);}}
  }
  G.collapse(s,hit);assert.deepEqual(s.board,expected);assert.equal(s.randomState,r);
});
test('한 교환의 모든 연쇄·가중 점수·제거 수를 독립 재생',()=>{
  let sawChain=false;
  for(let seed=0;seed<100;seed++){
    const s=G.create('normal',{seed}),m=G.moves(s.board)[0],sim=clone(s),r=G.swap(s,m.a,m.b);[sim.board[m.a],sim.board[m.b]]=[sim.board[m.b],sim.board[m.a]];
    let points=0,removed=0,n=0;
    while(scan(sim.board).length){const hit=scan(sim.board);n++;points+=hit.length*10*n;removed+=hit.length;assert.deepEqual(r.waves[n-1].cells,hit);
      for(let c=0;c<6;c++){const survivors=[];for(let row=5;row>=0;row--)if(!hit.includes(row*6+c))survivors.push(sim.board[row*6+c]);for(let row=5;row>=0;row--){const k=5-row;if(k<survivors.length)sim.board[row*6+c]=survivors[k];else{sim.randomState=(Math.imul(sim.randomState,1664525)+1013904223)>>>0;sim.board[row*6+c]=Math.floor(sim.randomState/4294967296*5);}}}
    }
    assert.equal(s.score,points);assert.equal(s.removed,removed);assert.equal(s.moves,1);assert.equal(s.maxChain,n);if(!r.rearranged)assert.deepEqual(s.board,sim.board);sawChain||=n>1;
  }
  assert.ok(sawChain);
});
test('힌트는 합법 두 칸 표시만·동일 힌트 재현·보드 및 보충 순서 불변',()=>{
  const s=G.create('normal',{seed:'hint'}),before=clone(s),m=G.hint(s);assert.ok(legal(s.board).some(x=>x[0]===m.a&&x[1]===m.b));
  assert.deepEqual(G.hint(s),m);assert.deepEqual({...s,hints:0},before);assert.equal(s.hints,2);
});
test('되돌리기는 점수·제거·연쇄·보충 난수 복원·힌트 횟수 유지 및 재교환 일치',()=>{
  const s=G.create('hard',{seed:'undo'}),before=clone(s);G.hint(s);const m=G.moves(s.board)[0],first=G.swap(s,m.a,m.b),after=clone(s);assert.equal(G.undo(s),true);
  assert.deepEqual({...s,hints:0},before);assert.equal(s.hints,1);assert.deepEqual(G.swap(s,m.a,m.b),first);assert.deepEqual(s,after);
});
test('막힘 감지·같은 보석 재배치·시드 재현·점수와 수 유지',()=>{
  const s=G.create('normal',{seed:'dead'});s.board=Array.from({length:36},(_,i)=>(Math.floor(i/6)+i%6)%5);assert.equal(legal(s.board).length,0);
  const original=s.board.slice().sort(),t=clone(s);assert.equal(G.ensurePlayable(s),'shuffle');assert.equal(G.ensurePlayable(t),'shuffle');assert.deepEqual(s,t);assert.deepEqual(s.board.slice().sort(),original);assert.equal(scan(s.board).length,0);assert.ok(legal(s.board).length);assert.equal(s.score,0);assert.equal(s.moves,0);assert.equal(s.shuffles,1);assert.equal(G.ensurePlayable(s),null);
});
test('섞어도 불가능한 보석 구성은 유한 횟수 뒤 새 판·모든 난이도에서 안정·가능한 수',()=>{
  for(const key of Object.keys(G.DIFFICULTIES)){const s=G.create(key,{seed:'renew'});s.board.fill(0);assert.equal(G.ensurePlayable(s),'renew');assert.equal(scan(s.board).length,0);assert.ok(legal(s.board).length);assert.equal(s.shuffles,1);}
});
test('365일 오늘의 도전은 난이도와 무관하게 같은 보통 초기·보충·재배치 순서',()=>{
  for(let day=0;day<365;day++){const daily=new Date(Date.UTC(2026,0,1+day)).toISOString().slice(0,10),s=G.create('easy',{daily}),t=G.create('hard',{daily});assert.deepEqual(s,t);for(let k=0;k<5&&!G.isDone(s);k++){assert.deepEqual(play(s),play(t));assert.deepEqual(s,t);}}
  assert.notDeepEqual(G.create('normal',{daily:'2026-12-21'}).board,G.create('normal',{daily:'2026-12-22'}).board);
});
test('난이도별 365시드 1,095판 끝까지·매 수 독립 안정성·이어하기 후 같은 결과',()=>{
  for(const key of Object.keys(G.DIFFICULTIES))for(let seed=0;seed<365;seed++){
    let s=G.create(key,{seed});let turns=0;
    while(!G.isDone(s)){
      assert.equal(scan(s.board).length,0);assert.ok(legal(s.board).length);const restored=clone(s),m=G.moves(s.board)[0];
      const r=G.swap(s,m.a,m.b),r2=G.swap(restored,m.a,m.b);assert.deepEqual(r,r2);assert.deepEqual(s,restored);assert.ok(G.isValid(s));assert.ok(++turns<=50);
    }
    const before=clone(s);assert.equal(G.swap(s,0,1).ok,false);assert.equal(G.undo(s),false);assert.equal(G.hint(s),null);assert.deepEqual(s,before);
  }
});
test('손상된 저장·날짜·난이도·칸·난수·이력 거부',()=>{
  const s=G.create('normal',{seed:'save'});play(s);assert.ok(G.isValid(clone(s)));
  for(const patch of [{version:2},{difficulty:'__proto__'},{daily:'2026-13-01'},{daily:'2026-12-21',difficulty:'easy'},{board:[]},{board:Array(36).fill(1)},{randomState:-1},{randomState:4294967296},{score:Infinity},{hints:-1},{history:Array(201).fill(s.history[0])},{history:[{...s.history[0],moves:999}]},{history:[{...s.history[0],board:Array(36).fill(0)}]}])assert.equal(G.isValid({...s,...patch}),false,JSON.stringify(patch));
});
test('공유에 결과·일자·힌트·교환 수를 포함',()=>{
  const s=G.create('normal',{daily:'2026-12-21'});while(!G.isDone(s))play(s);const text=G.shareText(s);assert.match(text,/2026-12-21 오늘의 도전/);assert.match(text,new RegExp(`${s.moves}수`));assert.match(text,/완료!/);
});
