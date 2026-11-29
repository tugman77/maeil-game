const Nonogram = (() => {
  const M=typeof module!=='undefined'&&module.exports?require('../../common/core.js'):MaeilGame;
  const B=typeof module!=='undefined'&&module.exports?require('./puzzles.js'):NonogramPuzzles;
  const DIFFICULTIES={easy:{label:'쉬움',size:5,detail:'5×5 · 작은 그림부터 차근차근'},normal:{label:'보통',size:7,detail:'7×7 · 가로와 세로를 함께 살펴요'},hard:{label:'어려움',size:10,detail:'10×10 · 판 확대와 스크롤 지원'}};
  const lineCache=new Map();
  function clues(line){const result=[];let run=0;for(const value of [...line,0]){if(value===1)run++;else if(run){result.push(run);run=0;}}return result.length?result:[0];}
  function getClues(solution,size){return {rows:Array.from({length:size},(_,r)=>clues(solution.slice(r*size,(r+1)*size))),cols:Array.from({length:size},(_,c)=>clues(Array.from({length:size},(_,r)=>solution[r*size+c])))};}
  function linePatterns(length,numbers){
    const key=length+':'+numbers.join(',');if(lineCache.has(key))return lineCache.get(key);
    const runs=numbers.length===1&&numbers[0]===0?[]:numbers,result=[];
    if(!runs.length)result.push(Array(length).fill(0));
    else {
      function place(k,from,line){
        if(k===runs.length){result.push(line);return;}
        const rest=runs.slice(k+1).reduce((a,b)=>a+b,0)+runs.length-k-1;
        for(let start=from;start+runs[k]+rest<=length;start++){
          const next=line.slice();for(let j=0;j<runs[k];j++)next[start+j]=1;
          place(k+1,start+runs[k]+1,next);
        }
      }
      place(0,0,Array(length).fill(0));
    }
    lineCache.set(key,result);return result;
  }
  // Intersect possible line patterns; every written cell follows from its row or column.
  function propagate(rowClues,colClues,input){
    const n=rowClues.length,grid=input.slice();let changed=true;
    while(changed){changed=false;
      for(let axis=0;axis<2;axis++)for(let line=0;line<n;line++){
        const indices=Array.from({length:n},(_,i)=>axis?i*n+line:line*n+i),cs=(axis?colClues:rowClues)[line];
        const choices=linePatterns(n,cs).filter(p=>indices.every((i,k)=>grid[i]===-1||grid[i]===p[k]));
        if(!choices.length)return null;
        for(let k=0;k<n;k++)if(grid[indices[k]]===-1&&choices.every(p=>p[k]===choices[0][k])){grid[indices[k]]=choices[0][k];changed=true;}
      }
    }
    return grid;
  }
  function solve(rowClues,colClues,limit=2){
    const n=rowClues.length,solutions=[];let nodes=0;
    function search(input){
      if(solutions.length>=limit||++nodes>100000)return;
      const grid=propagate(rowClues,colClues,input);if(!grid)return;
      const unknown=grid.indexOf(-1);if(unknown<0){solutions.push(grid);return;}
      for(const value of [1,0]){const next=grid.slice();next[unknown]=value;search(next);}
    }
    search(Array(n*n).fill(-1));return {count:solutions.length,solution:solutions[0]||null,exhausted:nodes>100000};
  }
  function transform(solution,n,variant){
    return Array.from({length:n*n},(_,i)=>{let r=Math.floor(i/n),c=i%n;if(variant&1)c=n-1-c;if(variant&2)r=n-1-r;if(variant&4)[r,c]=[c,r];return solution[r*n+c];});
  }
  function create(difficulty='easy',options={}){
    const daily=options.daily||null;if(daily)difficulty='easy';if(!DIFFICULTIES[difficulty])difficulty='easy';
    const random=daily?M.dailyRandom('nonogram',daily):(options.random||Math.random),bank=B[difficulty];
    const puzzle=bank[Math.floor(random()*bank.length)],variant=Math.floor(random()*8),n=DIFFICULTIES[difficulty].size;
    return {version:1,difficulty,daily,puzzleId:puzzle.id,variant,size:n,cells:Array(n*n).fill(-1),history:[],hints:0,checks:0,moves:0};
  }
  function puzzle(s){const p=B[s.difficulty].find(p=>p.id===s.puzzleId),solution=transform(p.rows.join('').split('').map(Number),s.size,s.variant);return {name:p.name,solution,...getClues(solution,s.size)};}
  function isDone(s){const solution=puzzle(s).solution;return solution.every((v,i)=>v===1?s.cells[i]===1:s.cells[i]!==1);}
  function set(s,index,value){
    if(!Number.isInteger(index)||index<0||index>=s.cells.length||![-1,0,1].includes(value)||s.cells[index]===value||isDone(s))return false;
    const old=s.cells[index];s.history.push({index,old,value});if(s.history.length>300)s.history.shift();s.cells[index]=value;s.moves++;return true;
  }
  function mark(s,index,mode){if(!['fill','cross','erase'].includes(mode))return false;const value=mode==='fill'?1:mode==='cross'?0:-1;return set(s,index,s.cells[index]===value?-1:value);}
  function undo(s){if(!s.history.length||isDone(s))return false;const h=s.history.pop();s.cells[h.index]=h.old;return true;}
  function mistakes(s){const solution=puzzle(s).solution;return s.cells.flatMap((v,i)=>v!==-1&&v!==solution[i]?[i]:[]);}
  function hint(s){
    if(isDone(s))return null;const p=puzzle(s),bad=mistakes(s);let index=bad[0],reason='';
    if(index===undefined){
      const grid=propagate(p.rows,p.cols,s.cells),unknown=s.cells.findIndex((v,i)=>v===-1&&grid&&grid[i]!==-1);
      index=unknown>=0?unknown:s.cells.findIndex((v,i)=>v!==p.solution[i]);reason='숫자 힌트에 맞춰 확정할 수 있는 칸이에요.';
    }
    if(index<0||index===undefined)return null;
    const correction=bad.length>0;set(s,index,p.solution[index]);s.hints++;
    return {index,value:p.solution[index],reason:correction?'정답과 다른 표시를 한 칸 고쳤어요.':reason};
  }
  function isValid(s){
    try{
      if(!s||s.version!==1||!DIFFICULTIES[s.difficulty]||s.size!==DIFFICULTIES[s.difficulty].size||!B[s.difficulty].some(p=>p.id===s.puzzleId)||!Number.isInteger(s.variant)||s.variant<0||s.variant>7)return false;
      if(s.daily!==null&&!(typeof s.daily==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s.daily)&&new Date(s.daily+'T00:00:00Z').toISOString().slice(0,10)===s.daily&&s.difficulty==='easy'))return false;
      if(!Array.isArray(s.cells)||s.cells.length!==s.size*s.size||!s.cells.every(v=>[-1,0,1].includes(v)))return false;
      for(const key of ['hints','checks','moves'])if(!Number.isSafeInteger(s[key])||s[key]<0)return false;
      if(!Array.isArray(s.history)||s.history.length>300||s.history.length>s.moves||s.hints>s.moves)return false;
      const copy=s.cells.slice();for(const h of s.history.slice().reverse()){
        if(!h||!Number.isInteger(h.index)||h.index<0||h.index>=copy.length||![-1,0,1].includes(h.old)||![-1,0,1].includes(h.value)||h.old===h.value||copy[h.index]!==h.value)return false;copy[h.index]=h.old;
      }
      if(s.daily){const expected=create('easy',{daily:s.daily});if(s.puzzleId!==expected.puzzleId||s.variant!==expected.variant)return false;}
      return true;
    }catch{return false;}
  }
  function shareText(s){return `노노그램 — 매일게임\n${s.daily?`${s.daily} 오늘의 도전`:DIFFICULTIES[s.difficulty].label} ${s.size}×${s.size}\n${isDone(s)?'그림 완성':'도전 중'} · 힌트 ${s.hints}회 · 오답 확인 ${s.checks}회`;}
  return {DIFFICULTIES,clues,getClues,linePatterns,propagate,solve,transform,create,puzzle,isDone,set,mark,undo,mistakes,hint,isValid,shareText};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Nonogram;
