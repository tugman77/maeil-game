const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../crossword/js/logic');
const B=require('../crossword/js/puzzles');

// 규칙의 배치 코드를 쓰지 않고 각 연속된 줄을 독립적으로 찾는다.
function scan(p){
  const found=[];
  for(let d=0;d<2;d++)for(let r=0;r<p.rows;r++)for(let c=0;c<p.cols;c++){
    const i=r*p.cols+c;if(!p.solution[i])continue;
    const pr=r-d,pc=c-(1-d);if(pr>=0&&pc>=0&&p.solution[pr*p.cols+pc])continue;
    const cells=[];let rr=r,cc=c;
    while(rr<p.rows&&cc<p.cols&&p.solution[rr*p.cols+cc]){cells.push(rr*p.cols+cc);rr+=d;cc+=1-d;}
    if(cells.length>1)found.push({d,cells,answer:cells.map(n=>p.solution[n]).join('')});
  }
  return found;
}
function finish(s){for(const e of G.getPuzzle(s).entries)for(let k=0;k<e.cells.length;k++)G.write(s,e.cells[k],e.answer[k]);assert.ok(G.isDone(s));}
test('12묶음의 모든 단서·정답·해설이 독립된 생활 낱말 자료다',()=>{
  assert.equal(B.groups.length,12);assert.equal(B.layouts.length,12);
  for(const [title,entries] of B.groups){assert.ok(title.length>2);assert.equal(new Set(entries.map(e=>e[0])).size,entries.length);
    for(const [answer,clue,explanation]of entries){assert.match(answer,/^[가-힣]{2,4}$/);assert.ok(clue.length>=10);assert.ok(explanation.length>=15);assert.ok(!clue.includes(answer),answer);}
  }
});
test('36원본과 가로·세로 전환 72판의 모든 연속 낱말·교차 글자·번호·연결성을 독립 검증',()=>{
  for(let bank=0;bank<B.groups.length;bank++)for(const d of Object.keys(G.DIFFICULTIES))for(const trans of [false,true]){
    const p=G.puzzle(d,bank,trans), runs=scan(p),entries=p.entries;
    assert.ok(p.rows<=7&&p.cols<=7);assert.equal(entries.length,G.DIFFICULTIES[d].count);assert.equal(runs.length,entries.length,`${bank}/${d}/${trans}`);
    for(const e of entries){assert.equal(e.cells.map(i=>p.solution[i]).join(''),e.answer);assert.ok(runs.some(w=>w.d===e.d&&JSON.stringify(w.cells)===JSON.stringify(e.cells)));assert.ok(e.number>0);}
    const visited=new Set([0]);let changed=true;
    while(changed){changed=false;entries.forEach((e,i)=>{if(!visited.has(i)&&[...visited].some(j=>e.cells.some(n=>entries[j].cells.includes(n)))){visited.add(i);changed=true;}});}
    assert.equal(visited.size,entries.length);assert.equal(p.givens.filter(Boolean).length,d==='easy'?3:d==='normal'?2:0);
    const starts=[...new Set(entries.map(e=>e.cells[0]))].sort((a,b)=>a-b);for(const e of entries)assert.equal(e.number,starts.indexOf(e.cells[0])+1);
  }
});
test('365일 도전의 판과 보기가 재현되며 도전은 항상 보통이다',()=>{
  const boards=new Set();
  for(let n=0;n<365;n++){
    const date=new Date(Date.UTC(2026,0,1+n)).toISOString().slice(0,10),s=G.create('hard',{daily:date}),t=G.create('normal',{daily:date});
    assert.deepEqual(s,t);assert.equal(s.difficulty,'normal');assert.ok(G.isValid(s));boards.add(`${s.bank}/${s.transpose}`);
    for(let e=0;e<5;e++)assert.deepEqual(G.choices(s,e),G.choices(t,e));
  }assert.equal(boards.size,24);
});
test('각 난이도 365시드에서 정답 글자 보기가 빠지지 않고 풀이·저장이 유효하다',()=>{
  for(const d of Object.keys(G.DIFFICULTIES))for(let n=0;n<365;n++){
    const s=G.create(d,{seed:`verify:${n}`});assert.ok(G.isValid(s));
    for(const [j,e]of G.getPuzzle(s).entries.entries()){const choices=G.choices(s,j);assert.equal(new Set(choices).size,choices.length);assert.equal(choices.length,G.DIFFICULTIES[d].choices);for(const ch of e.answer)assert.ok(choices.includes(ch));}
    finish(s);assert.equal(G.progress(s),G.DIFFICULTIES[d].count);assert.ok(G.isValid(s));
  }
});
test('공유 칸 입력이 양쪽 낱말에 반영되며 지우기·되돌리기는 정확히 복원된다',()=>{
  const s=G.create('hard',{seed:'cross'}),p=G.getPuzzle(s),a=p.entries.find(e=>e.cells.some(i=>p.entries.filter(w=>w.cells.includes(i)).length===2));
  const i=a.cells.find(i=>p.entries.filter(w=>w.cells.includes(i)).length===2),before=structuredClone(s);
  assert.ok(G.write(s,i,p.solution[i]));assert.equal(s.values[i],p.solution[i]);assert.ok(p.entries.filter(e=>e.cells.includes(i)).every(e=>s.values[e.cells[e.cells.indexOf(i)]]===p.solution[i]));
  assert.ok(G.write(s,i,''));assert.ok(G.undo(s));assert.equal(s.values[i],p.solution[i]);assert.ok(G.undo(s));assert.deepEqual(s,before);
});
test('주어진 글자·막힌 칸·잘못된 좌표·한글 외 입력·중복 입력은 무변경이다',()=>{
  const s=G.create('normal',{seed:'blocked'}),p=G.getPuzzle(s),old=structuredClone(s),given=p.givens.findIndex(Boolean),blank=p.solution.findIndex(v=>v===null);
  for(const [i,ch]of [[given,'가'],[blank,'가'],[-1,'가'],[999,'가'],[0.5,'가'],[given,p.givens[given]]])assert.equal(G.write(s,i,ch),false);
  const i=p.solution.findIndex((v,k)=>v&&!p.givens[k]);for(const ch of ['A','가나','ㄱ','😀',null,['가']])assert.equal(G.write(s,i,ch),false);
  assert.deepEqual(s,old);
});
test('낱말 전체 입력을 한 번에 되돌리고 주어진 글자와 충돌하면 거부한다',()=>{
  const s=G.create('normal',{seed:'word'}),p=G.getPuzzle(s),e=p.entries[0],old=structuredClone(s);
  assert.ok(G.writeWord(s,0,e.answer));assert.ok(G.solved(s,e));assert.equal(s.history.length,1);assert.ok(G.isValid(s));assert.ok(G.undo(s));assert.deepEqual(s,old);
  assert.equal(G.writeWord(s,0,'가'.repeat(e.answer.length)),false);assert.equal(G.writeWord(s,0,'A'),false);assert.equal(G.writeWord(s,-1,'가'),false);
});
test('힌트는 선택 낱말 우선, 오답을 고치며 되돌려도 힌트·확인 횟수 보존',()=>{
  const s=G.create('hard',{seed:'tools'}),p=G.getPuzzle(s),i=p.entries[2].cells[0];G.write(s,i,'힣');assert.ok(G.errors(s).includes(i));assert.ok(G.check(s).includes(i));
  assert.equal(G.hint(s,2),i);assert.equal(s.values[i],p.solution[i]);assert.equal(s.hints,1);assert.equal(s.checks,1);assert.ok(G.undo(s));assert.equal(s.values[i],'힣');assert.equal(s.hints,1);assert.equal(s.checks,1);assert.ok(G.isValid(s));
});
test('완료 낱말에서 힌트는 다른 미완성 칸으로 이동하며 모든 힌트로도 완성 가능',()=>{
  const s=G.create('hard',{seed:'fallback'}),p=G.getPuzzle(s);G.writeWord(s,0,p.entries[0].answer);
  const i=G.hint(s,0);assert.ok(!p.entries[0].cells.includes(i));let count=0;while(!G.isDone(s)&&count++<50)assert.ok(G.hint(s,0)>=0);assert.ok(G.isDone(s));assert.ok(G.isValid(s));
});
test('완료 뒤 입력·도구·되돌리기 잠금과 정답 없는 공유',()=>{
  const s=G.create('hard',{seed:'done'});finish(s);const old=structuredClone(s);
  assert.equal(G.write(s,0,'가'),false);assert.equal(G.writeWord(s,0,'가나'),false);assert.equal(G.hint(s),-1);assert.equal(G.undo(s),false);assert.deepEqual(G.check(s),[]);assert.deepEqual(s,old);
  const text=G.shareText(s);assert.match(text,/5\/5낱말/);for(const e of G.getPuzzle(s).entries)assert.ok(!text.includes(e.answer));
});
test('200단계 제한 뒤 여러 번 되돌린 저장도 복원 가능하다',()=>{
  const s=G.create('hard',{seed:'history'}),p=G.getPuzzle(s),i=p.entries[0].cells[0];
  for(let n=0;n<250;n++)G.write(s,i,n%2?'나':'가');assert.equal(s.history.length,200);assert.equal(s.historyDropped,50);assert.ok(G.isValid(s));
  for(let n=0;n<200;n++){assert.ok(G.undo(s));assert.ok(G.isValid(s));}assert.equal(G.undo(s),false);
});
test('저장 손상·잘못된 교차판·날짜·과거 기록 변조를 거부한다',()=>{
  const s=G.create('normal',{daily:'2026-12-19'});G.hint(s);assert.ok(G.isValid(JSON.parse(JSON.stringify(s))));
  for(const mutate of [x=>x.values.pop(),x=>x.values.fill('가'),x=>x.hints=-1,x=>x.checks=NaN,x=>x.historyDropped=-1,x=>x.daily='2026-02-30',x=>x.bank=99,x=>x.bank=(x.bank+1)%12,x=>x.transpose=!x.transpose,x=>x.difficulty='hard',x=>x.seed='bad',x=>x.history[0][0].before='가',x=>x.history[0][0].after='힣',x=>x.history.push(x.history[0]),x=>x.history=[null]]){
    const bad=structuredClone(s);mutate(bad);assert.equal(G.isValid(bad),false);
  }
  for(const bad of [null,[],{},'oops',{version:1}])assert.equal(G.isValid(bad),false);
  assert.throws(()=>G.create('other'));assert.throws(()=>G.create('normal',{daily:'2026-02-30'}));
});
