// 가로세로 낱말퍼즐 규칙. DOM 없이 Node에서도 같은 판과 저장을 검사한다.
const Crossword = (() => {
  const B = typeof module !== 'undefined' && module.exports ? require('./puzzles.js') : CrosswordBank;
  const M = typeof module !== 'undefined' && module.exports ? require('../../common/core.js') : MaeilGame;
  const DIFFICULTIES = {
    easy: { label:'쉬움', count:3, choices:6, detail:'3낱말 · 첫 글자 제공 · 작은 교차판' },
    normal: { label:'보통', count:5, choices:8, detail:'5낱말 · 시작 글자 2칸 · 생활 낱말' },
    hard: { label:'어려움', count:5, choices:12, detail:'5낱말 · 빈 판에서 · 더 많은 글자 보기' },
  };
  const MAX_HISTORY = 200;
  const validChar = ch => typeof ch==='string' && (ch===''||/^[가-힣]$/.test(ch));
  const validDate = d => typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
  function puzzle(difficulty, bank, transpose=false) {
    const data=B.groups[bank], layout=B.layouts[bank][difficulty];
    const entries=layout.map(([r,c,d,source])=>{
      if(transpose)[r,c,d]=[c,r,1-d];
      const [answer,clue,explanation]=data[1][source];
      return {r,c,d,answer,clue,explanation};
    }).sort((a,b)=>a.r-b.r||a.c-b.c||a.d-b.d);
    const rows=Math.max(...entries.map(e=>e.r+ (e.d?e.answer.length:1)));
    const cols=Math.max(...entries.map(e=>e.c+ (e.d?1:e.answer.length)));
    const solution=Array(rows*cols).fill(null), starts=[...new Set(entries.map(e=>e.r*cols+e.c))].sort((a,b)=>a-b);
    entries.forEach(e=>{
      e.cells=[...e.answer].map((ch,i)=>(e.r+e.d*i)*cols+e.c+(1-e.d)*i);
      e.number=starts.indexOf(e.cells[0])+1;
      e.cells.forEach((cell,i)=>{
        if(solution[cell] && solution[cell]!==e.answer[i])throw Error('교차 글자 불일치');
        solution[cell]=e.answer[i];
      });
    });
    const givens=Array(rows*cols).fill(null);
    const initial=difficulty==='easy'?entries: difficulty==='normal'?entries.slice(0,2):[];
    initial.forEach(e=>{givens[e.cells[0]]=e.answer[0];});
    return {title:data[0],rows,cols,entries,solution,givens};
  }
  function create(difficulty='normal', options={}) {
    if(!DIFFICULTIES[difficulty])throw Error('알 수 없는 난이도');
    const daily=options.daily||null;
    if(daily&&!validDate(daily))throw Error('잘못된 날짜');
    if(daily) difficulty='normal';
    const seed=daily?`daily:${daily}`:String(options.seed??`${Date.now()}:${Math.random()}`);
    const rng=daily?M.dailyRandom('crossword',daily):M.createSeededRandom(`crossword:${seed}`);
    const bank=Math.floor(rng()*B.groups.length),transpose=rng()<0.5;
    const p=puzzle(difficulty,bank,transpose);
    return {version:1,difficulty,daily,seed,bank,transpose,values:p.givens.map((v,i)=>p.solution[i]===null?null:v||''),hints:0,checks:0,history:[],historyDropped:0};
  }
  const getPuzzle = s => puzzle(s.difficulty,s.bank,s.transpose);
  const isDone = s => {const p=getPuzzle(s);return p.solution.every((ch,i)=>ch===s.values[i]);};
  const solved = (s,e) => e.cells.every((i,k)=>s.values[i]===e.answer[k]);
  const progress = s => getPuzzle(s).entries.filter(e=>solved(s,e)).length;
  function apply(s, changes) {
    if(!changes.length||isDone(s))return false;
    s.history.push(changes);if(s.history.length>MAX_HISTORY){s.history.shift();s.historyDropped++;}
    changes.forEach(({i,after})=>{s.values[i]=after;});return true;
  }
  function write(s,i,char) {
    const p=getPuzzle(s);
    if(!Number.isInteger(i)||i<0||i>=s.values.length||p.solution[i]===null||p.givens[i]||!validChar(char)||s.values[i]===char)return false;
    return apply(s,[{i,before:s.values[i],after:char}]);
  }
  function writeWord(s,entry,word) {
    const p=getPuzzle(s),e=p.entries[entry];word=String(word).trim().normalize('NFC');
    if(!e||!new RegExp(`^[가-힣]{${e.answer.length}}$`).test(word)||e.cells.some((i,k)=>p.givens[i]&&p.givens[i]!==word[k]))return false;
    return apply(s,e.cells.flatMap((i,k)=>s.values[i]===word[k]?[]:[{i,before:s.values[i],after:word[k]}]));
  }
  function undo(s) {
    if(isDone(s)||!s.history.length)return false;
    s.history.pop().forEach(({i,before})=>{s.values[i]=before;});return true;
  }
  function hint(s,entry=0) {
    if(isDone(s))return -1;
    const p=getPuzzle(s),e=p.entries[entry];
    const order=[...new Set([...(e?.cells||[]),...p.entries.flatMap(w=>w.cells)])];
    const i=order.find(n=>s.values[n]!==p.solution[n]);
    if(i===undefined)return -1;
    apply(s,[{i,before:s.values[i],after:p.solution[i]}]);s.hints++;return i;
  }
  const errors = s => {const p=getPuzzle(s);return s.values.flatMap((v,i)=>v&&v!==p.solution[i]?[i]:[]);};
  function check(s) {if(isDone(s))return [];s.checks++;return errors(s);}
  function choices(s,entry) {
    const e=getPuzzle(s).entries[entry];if(!e)return [];
    const rng=M.createSeededRandom(`crossword:choices:${s.seed}:${entry}`),pool=[...new Set(e.answer)];
    const extra=[...new Set(B.groups.flatMap(g=>g[1].flatMap(w=>[...w[0]])))].filter(ch=>!pool.includes(ch));
    for(let i=extra.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[extra[i],extra[j]]=[extra[j],extra[i]];}
    pool.push(...extra.slice(0,DIFFICULTIES[s.difficulty].choices-pool.length));
    for(let i=pool.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
    return pool;
  }
  function isValid(s) {
    try {
      if(!s||s.version!==1||!DIFFICULTIES[s.difficulty]||typeof s.seed!=='string'||!s.seed.length||s.seed.length>200||!Number.isInteger(s.bank)||s.bank<0||s.bank>=B.groups.length||typeof s.transpose!=='boolean'||!(s.daily===null||validDate(s.daily)))return false;
      const expected=create(s.difficulty,s.daily?{daily:s.daily}:{seed:s.seed});
      if(s.seed!==expected.seed||s.bank!==expected.bank||s.transpose!==expected.transpose||s.difficulty!==expected.difficulty)return false;
      if(!['hints','checks','historyDropped'].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)||!Array.isArray(s.history)||s.history.length>MAX_HISTORY)return false;
      const p=getPuzzle(s), validValues=a=>Array.isArray(a)&&a.length===p.solution.length&&a.every((ch,i)=>p.solution[i]===null?ch===null:p.givens[i]?ch===p.givens[i]:validChar(ch));
      if(!validValues(s.values))return false;
      const values=s.values.slice();
      for(const changes of s.history.slice().reverse()){
        if(!Array.isArray(changes)||!changes.length||changes.length>4||new Set(changes.map(c=>c.i)).size!==changes.length)return false;
        for(const c of changes){
          if(!Number.isInteger(c.i)||!p.solution[c.i]||p.givens[c.i]||c.before===c.after||!validChar(c.before)||!validChar(c.after)||values[c.i]!==c.after)return false;
          values[c.i]=c.before;
        }
        if(!validValues(values))return false;
      }
      // 기록이 잘리지 않은 판은 반드시 원래 빈 판까지 되돌아가야 한다.
      if(!s.historyDropped&&JSON.stringify(values)!==JSON.stringify(expected.values))return false;
      return true;
    } catch {return false;}
  }
  const shareText=s=>`가로세로 낱말퍼즐${s.daily?` · ${s.daily} 오늘의 도전`:` · ${DIFFICULTIES[s.difficulty].label}`}\n${progress(s)}/${getPuzzle(s).entries.length}낱말 완성 · 힌트 ${s.hints}회 · 확인 ${s.checks}회`;
  return {DIFFICULTIES,MAX_HISTORY,create,puzzle,getPuzzle,isDone,solved,progress,write,writeWord,undo,hint,errors,check,choices,isValid,shareText};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Crossword;
