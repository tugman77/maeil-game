const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../nonogram/js/logic'),B=require('../nonogram/js/puzzles');
function runs(line){const out=[];let n=0;for(let i=0;i<=line.length;i++){if(line[i]===1)n++;else if(n){out.push(n);n=0;}}return out.length?out:[0];}
// Independent mask enumeration and row-by-row search with column-prefix pruning.
function independentCount(rows,cols){
  const n=rows.length,patterns=clue=>Array.from({length:2**n},(_,mask)=>Array.from({length:n},(_,i)=>(mask>>i)&1)).filter(line=>runs(line).join(',')===clue.join(','));
  const rp=rows.map(patterns),cp=cols.map(patterns);let count=0;
  function visit(r,grid,possible){if(count>=2)return;if(r===n){count++;return;}
    for(const line of rp[r]){const next=possible.map((ps,c)=>ps.filter(p=>p[r]===line[c]));if(next.every(ps=>ps.length))visit(r+1,[...grid,line],next);}
  }
  visit(0,[],cp);return count;
}
test('숫자 힌트는 연속 길이와 한 칸 이상 간격, 빈 줄의 0을 보존',()=>{
  assert.deepEqual(G.clues([1,1,0,1,0]),[2,1]);assert.deepEqual(G.clues([0,0,0]),[0]);assert.deepEqual(G.linePatterns(5,[2,2]),[[1,1,0,1,1]]);
  assert.equal(G.linePatterns(4,[2,2]).length,0);assert.deepEqual(G.linePatterns(3,[0]),[[0,0,0]]);
});
test('해답 검사기는 유일해·다중해·모순을 구분하고 논리 풀이가 추측하지 않는다',()=>{
  assert.equal(G.solve([[1],[1]],[[1],[1]]).count,2);assert.deepEqual(G.propagate([[1],[1]],[[1],[1]],[-1,-1,-1,-1]),[-1,-1,-1,-1]);
  assert.equal(G.solve([[2],[0]],[[1],[1]]).count,1);assert.equal(G.solve([[2],[2]],[[0],[0]]).count,0);
});
test('34개 원본과 8방향 변형 272판이 독립 검색으로 유일해이며 논리만으로 완성',()=>{
  let total=0;
  for(const [difficulty,bank]of Object.entries(B))for(const entry of bank){const n=G.DIFFICULTIES[difficulty].size;assert.equal(entry.rows.length,n);assert.ok(entry.rows.every(row=>new RegExp(`^[01]{${n}}$`).test(row)));
    for(let variant=0;variant<8;variant++){
      const solution=G.transform(entry.rows.join('').split('').map(Number),n,variant),c=G.getClues(solution,n);
      assert.equal(independentCount(c.rows,c.cols),1,`${entry.id}/${variant}`);
      assert.deepEqual(G.propagate(c.rows,c.cols,Array(n*n).fill(-1)),solution,`${entry.id}/${variant}`);total++;
    }
  }assert.equal(total,272);
});
test('같은 한국 날짜는 같은 판이고 오늘의 도전은 항상 5×5',()=>{
  for(let i=0;i<365;i++){const date=new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),a=G.create('hard',{daily:date}),b=G.create('easy',{daily:date});assert.deepEqual(a,b);assert.equal(a.size,5);assert.ok(G.isValid(a));}
});
test('칠하기·빈칸·지우기·다시 눌러 취소와 무르기, 잘못된 입력 거부',()=>{
  const s=G.create('easy');assert.equal(G.mark(s,0,'fill'),true);assert.equal(s.cells[0],1);G.mark(s,0,'fill');assert.equal(s.cells[0],-1);
  G.mark(s,0,'cross');assert.equal(s.cells[0],0);G.mark(s,0,'erase');assert.equal(s.cells[0],-1);G.undo(s);assert.equal(s.cells[0],0);G.undo(s);assert.equal(s.cells[0],-1);
  assert.equal(G.mark(s,-1,'fill'),false);assert.equal(G.mark(s,25,'fill'),false);assert.equal(G.mark(s,1,'wrong'),false);assert.ok(G.isValid(s));
});
test('빈칸 × 없이도 칠할 칸만 맞으면 완료, 잘못 칠한 빈칸은 완료 불가',()=>{
  const s=G.create('easy'),p=G.puzzle(s),white=p.solution.indexOf(0);G.set(s,white,1);
  p.solution.forEach((v,i)=>{if(v)G.set(s,i,1);});assert.equal(G.isDone(s),false);G.set(s,white,-1);assert.equal(G.isDone(s),true);
  const before=structuredClone(s);assert.equal(G.mark(s,0,'erase'),false);assert.equal(G.hint(s),null);assert.equal(G.undo(s),false);assert.deepEqual(s,before);
});
test('힌트는 한 칸만 바꾸고 오답을 고치며 무르기로 사용 횟수가 줄지 않는다',()=>{
  const s=G.create('normal'),p=G.puzzle(s),white=p.solution.indexOf(0);G.mark(s,white,'fill');assert.deepEqual(G.mistakes(s),[white]);
  const h=G.hint(s);assert.equal(h.index,white);assert.equal(h.value,0);assert.equal(s.hints,1);assert.deepEqual(G.mistakes(s),[]);
  G.undo(s);assert.equal(s.hints,1);assert.equal(s.cells[white],1);
  G.undo(s);let guard=0;while(!G.isDone(s)&&guard++<300){const before=s.cells.slice(),h=G.hint(s);assert.ok(h);assert.equal(s.cells.filter((v,i)=>v!==before[i]).length,1);assert.equal(s.cells[h.index],p.solution[h.index]);}
  assert.ok(G.isDone(s));
});
test('최근 300단계 보존, 손상 저장·이력 모순·가짜 날짜 거부',()=>{
  const s=G.create('hard');for(let i=0;i<350;i++)G.mark(s,0,'fill');assert.equal(s.history.length,300);assert.ok(G.isValid(s));
  const daily=G.create('easy',{daily:'2026-11-29'});assert.ok(G.isValid(daily));
  for(const mutation of [x=>x.cells.pop(),x=>x.cells[0]=9,x=>x.puzzleId='none',x=>x.hints=-1,x=>x.moves=-1,x=>x.history.push({index:999,old:0,value:1}),x=>x.variant=8]){const bad=structuredClone(s);mutation(bad);assert.equal(G.isValid(bad),false);}
  for(const date of ['2026-02-30','bad']){const bad=structuredClone(daily);bad.daily=date;assert.equal(G.isValid(bad),false);}
  assert.equal(G.isValid(null),false);assert.equal(G.isValid({}),false);
});
