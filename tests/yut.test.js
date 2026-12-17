const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../yut/js/logic');
const M=require('../common/core');
const piece=(pos,lane=null)=>({pos:String(pos),lane});
const turn=(positions=['home','home'],queue=[1])=>{const s=G.create('normal',{seed:'fixed'});s.rolls=0;s.queue=queue;s.pieces[0]=positions.map(p=>typeof p==='object'?p:piece(p));return s;};
const play=s=>{if(s.rolls)G.throwSticks(s);else assert.ok(G.move(s,G.recommend(s)));};
const core=s=>{const {history,...v}=s;return v;};

test('29밭 바깥길 한 바퀴: 대기·출발 밭·도착 구분과 초과 수 도착',()=>{
  assert.equal(G.POSITIONS.length,29);assert.equal(new Set(G.POSITIONS).size,29);
  assert.deepEqual(G.advance(piece('home'),5),piece(5));
  for(let n=1;n<=19;n++) assert.equal(G.advance(piece(n),1,G.routes(piece(n))[0]).pos,String((n+1)%20));
  assert.deepEqual(G.advance(piece(19),1),piece(0));assert.deepEqual(G.advance(piece(0),1),piece('done'));
  assert.deepEqual(G.advance(piece(18),5),piece('done'));assert.equal(G.advance(piece('done'),2),null);
});
test('모서리에 멈춘 뒤에만 갈림길, 두 대각선과 중앙 통과·중앙 재선택',()=>{
  assert.deepEqual(G.advance(piece(4),2),piece(6));
  assert.deepEqual(G.advance(piece(5),3,'shortcut'),piece('c','a'));
  assert.deepEqual(G.advance(piece(10),3,'shortcut'),piece('c','b'));
  assert.deepEqual(G.advance(piece(5),5,'shortcut'),piece('a5','a'));
  assert.deepEqual(G.advance(piece('a2','a'),4),piece(15));
  assert.deepEqual(G.advance(piece('b2','b'),4),piece(0));
  for(const lane of ['a','b']) {assert.deepEqual(G.advance(piece('c',lane),3,'exit'),piece(0));assert.deepEqual(G.advance(piece('c',lane),3,'left'),piece(15));}
  assert.equal(G.advance(piece(4),2,'shortcut'),null);
});
test('독립 경로 표로 모든 출발 밭·수·갈림길 목적지 대조',()=>{
  const outer=Array.from({length:20},(_,i)=>String(i));
  const left=['a1','a2','c','a4','a5','15','16','17','18','19','0','done'];
  const exit=['b1','b2','c','b4','b5','0','done'];
  for(const pos of G.POSITIONS) for(const route of G.routes(piece(pos,pos==='c'?'a':pos[0]==='a'?'a':pos[0]==='b'?'b':null))) {
    let seq;
    if(pos==='c') seq=route==='exit'?['b4','b5','0','done']:['a4','a5','15','16','17','18','19','0','done'];
    else if(pos==='5'&&route==='shortcut') seq=left;
    else if(pos==='10'&&route==='shortcut') seq=exit;
    else if(pos[0]==='a') seq=left.slice(left.indexOf(pos)+1);
    else if(pos[0]==='b') seq=exit.slice(exit.indexOf(pos)+1);
    else seq=[...outer.slice(outer.indexOf(pos)+1),'0','done'];
    if(pos==='0') seq=['done'];
    const p=piece(pos,pos==='c'?'a':pos[0]==='a'?'a':pos[0]==='b'?'b':null);
    for(let n=1;n<=5;n++)assert.equal(G.advance(p,n,route).pos,seq[Math.min(n-1,seq.length-1)],`${pos} ${route} ${n}`);
  }
});
test('16개 윷 면 조합의 도개걸윷모 및 추가 던지기·난수 4회 소비',()=>{
  const found=new Map();
  for(let n=0;n<5000&&found.size<16;n++) {
    const s=G.create('easy',{seed:String(n)}),holder={rng:s.rng};
    const expected=Array.from({length:4},()=>M.nextRandom(holder)<.5?0:1),steps=expected.reduce((a,b)=>a+b,0)||5;
    assert.equal(G.throwSticks(s),steps);assert.equal(s.rng,holder.rng);assert.deepEqual(s.last.bits,expected);assert.equal(s.rolls,steps>=4?1:0);
    found.set(expected.join(''),steps);
    if(steps>=4) assert.deepEqual(G.legalMoves(s),[]);
  }
  assert.equal(found.size,16);assert.deepEqual([1,2,3,4,5].map(v=>[...found.values()].filter(x=>x===v).length),[4,6,4,1,1]);
});
test('모아 둔 결과 원하는 순서·다른 말 배분·잘못된 이동 무변경',()=>{
  const s=turn(['home','home'],[2,3]);const orig=structuredClone(s);
  assert.equal(G.move(s,{piece:99,q:0,route:'straight'}),false);assert.deepEqual(s,orig);
  assert.ok(G.move(s,{piece:1,q:1,route:'straight'}));assert.equal(s.pieces[0][1].pos,'3');assert.deepEqual(s.queue,[2]);assert.equal(s.turn,0);
  assert.ok(G.move(s,{piece:0,q:0,route:'straight'}));assert.equal(s.turn,1);assert.equal(s.rolls,1);
});
test('정확히 착지하면 업은 상대 전부 잡고 추가 던지기, 지나가기 무효',()=>{
  const s=turn(['1','home'],[4,2]);s.pieces[1]=[piece(5),piece(5)];
  G.move(s,{piece:0,q:0,route:'straight'});assert.ok(s.pieces[1].every(p=>p.pos==='home'));assert.equal(s.rolls,1);assert.deepEqual(s.queue,[2]);assert.equal(s.turn,0);
  const p=turn(['1','home'],[5]);p.pieces[1]=[piece(5),piece('home')];G.move(p,{piece:0,q:0,route:'straight'});assert.equal(p.pieces[1][0].pos,'5');assert.equal(p.turn,1);
});
test('자동 업기·대표 선택·함께 도착, 대기 말은 따로 출발',()=>{
  const s=turn(['1','3'],[2,5]);G.move(s,{piece:0,q:0,route:'straight'});
  assert.deepEqual(s.pieces[0],[piece(3),piece(3)]);assert.ok(G.legalMoves(s).every(m=>m.piece===0));
  s.pieces[0]=[piece(19),piece(19)];G.move(s,{piece:0,q:0,route:'straight'});assert.equal(s.winner,0);assert.ok(s.pieces[0].every(p=>p.pos==='done'));
  const h=turn();G.move(h,{piece:1,q:0,route:'straight'});assert.equal(h.pieces[0][0].pos,'home');
});
test('중앙에서 업기와 잡기가 같은 실제 밭으로 판정되고 길 기억 통일',()=>{
  const s=turn([piece('a2','a'),piece('c','b')]);G.move(s,{piece:0,q:0,route:'straight'});assert.deepEqual(s.pieces[0],[piece('c','a'),piece('c','a')]);assert.ok(G.isValid(s));
  const x=turn([piece('b2','b'),'home']);x.pieces[1]=[piece('c','a'),piece('home')];G.move(x,{piece:0,q:0,route:'straight'});assert.equal(x.pieces[1][0].pos,'home');assert.equal(x.rolls,1);
});
test('컴퓨터 추천은 잡기·지름길 고려, 난수를 소비하지 않음',()=>{
  const s=turn(['home','4'],[1]);s.pieces[1]=[piece(5),piece('home')];const rng=s.rng;assert.equal(G.recommend(s).piece,1);assert.equal(s.rng,rng);
  const t=turn(['5','home'],[3]);assert.equal(G.recommend(t).route,'shortcut');
});
test('내 조작 전으로 응수·난수·큐·승패 복원, 힌트 횟수 유지',()=>{
  const s=turn(['1','home'],[2]),before=structuredClone(s);assert.ok(G.hint(s));G.move(s,G.recommend(s));
  while(s.turn===1&&s.winner===null)play(s);
  assert.ok(G.undo(s));before.hints=1;assert.deepEqual(s,before);
  const a=G.create('easy',{seed:'undo'});assert.equal(G.undo(a),false);const origin=structuredClone(a);const v=G.throwSticks(a),last=structuredClone(a.last);G.undo(a);assert.deepEqual(a,origin);assert.equal(G.throwSticks(a),v);assert.deepEqual(a.last,last);
});
test('365일 오늘의 도전 동일 시드·동일 선택 재현과 직렬화 후 같은 진행',()=>{
  for(let n=0;n<365;n++) {
    const day=new Date(Date.UTC(2026,0,n+1)).toISOString().slice(0,10),a=G.create('easy',{daily:day}),b=G.create('hard',{daily:day});assert.deepEqual(a,b);
    const rnd=M.dailyRandom('yut',day),holder={rng:a.rng};assert.equal(M.nextRandom(holder),rnd());
    for(let i=0;i<8;i++){play(a);play(b);}assert.deepEqual(a,b);const c=JSON.parse(JSON.stringify(a));play(a);play(c);assert.deepEqual(a,c);assert.ok(G.isValid(a));
  }
});
test('360개 대전이 종료하고 매 조작 말 수·저장·소유권·합법 이동 보존',()=>{
  for(const difficulty of Object.keys(G.DIFFICULTIES))for(let n=0;n<120;n++){
    const s=G.create(difficulty,{seed:'simulation:'+n});let actions=0;
    while(s.winner===null&&actions++<1500){play(s);assert.ok(G.isValid(s),`${difficulty} ${n} ${actions}`);assert.ok(s.pieces.every(t=>t.length===G.DIFFICULTIES[difficulty].count));}
    assert.notEqual(s.winner,null,`${difficulty} ${n}`);const end=structuredClone(s);assert.equal(G.throwSticks(s),false);assert.equal(G.move(s,{piece:0,q:0,route:'straight'}),false);assert.deepEqual(s,end);
  }
});
test('손상 날짜·말·난수·히스토리·결과·상태 저장 거부',()=>{
  const s=G.create('normal',{daily:'2026-12-17'});G.throwSticks(s);
  const changes=[x=>x.daily='2026-02-30',x=>x.pieces[0][0].pos='99',x=>x.pieces[0][0].lane='a',x=>x.rng=NaN,x=>x.turn=3,x=>x.queue=[6],x=>x.last.steps=99,x=>x.history=[{}],x=>x.history=[null],x=>x.winner=0,x=>x.difficulty='constructor',x=>x.difficulty='__proto__',x=>x.difficulty={toString:null}];
  for(const fn of changes){const bad=structuredClone(s);fn(bad);assert.equal(G.isValid(bad),false,String(fn));}
  for(const bad of [null,{},[],{version:1}])assert.equal(G.isValid(bad),false);
});
test('승패별 기록 누적·최소 승리 조작·손상 기록 복구',()=>{
  const s=G.create();s.winner=0;s.actions=50;assert.deepEqual(G.record(null,s),{played:1,wins:1,best:50});
  s.actions=60;assert.deepEqual(G.record({played:2,wins:1,best:40},s),{played:3,wins:2,best:40});s.winner=1;assert.deepEqual(G.record({played:2,wins:1,best:40},s),{played:3,wins:1,best:40});
  assert.deepEqual(G.record({played:-1,wins:99,best:'bad'},s),{played:1,wins:0,best:null});
});
