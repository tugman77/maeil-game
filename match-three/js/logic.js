// 보석 3개 맞추기: DOM 없는 규칙. 보충·재배치 난수 상태도 저장/되돌리기한다.
const MatchThree = (() => {
  const M=typeof module!=='undefined'&&module.exports?require('../../common/core.js'):MaeilGame;
  const SIZE=6,MAX_HISTORY=200;
  const DIFFICULTIES={
    easy:{label:'쉬움',kinds:4,target:600,detail:'보석 4종 · 목표 600점 · 시간 제한 없음'},
    normal:{label:'보통',kinds:5,target:1000,detail:'보석 5종 · 목표 1,000점 · 시간 제한 없음'},
    hard:{label:'어려움',kinds:6,target:1500,detail:'보석 6종 · 목표 1,500점 · 시간 제한 없음'}
  };
  const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  const adjacent=(a,b)=>Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<36&&b<36&&Math.abs(Math.floor(a/6)-Math.floor(b/6))+Math.abs(a%6-b%6)===1;
  function nextRandom(s){s.randomState=(Math.imul(s.randomState,1664525)+1013904223)>>>0;return s.randomState/4294967296;}
  function matches(board){
    const found=new Set();
    for(let d=0;d<2;d++)for(let line=0;line<6;line++){
      const at=p=>d?p*6+line:line*6+p;
      for(let p=0;p<6;){let end=p+1;while(end<6&&board[at(p)]!==null&&board[at(end)]===board[at(p)])end++;
        if(end-p>=3)for(let k=p;k<end;k++)found.add(at(k));p=end;
      }
    }
    return [...found].sort((a,b)=>a-b);
  }
  function moves(board){
    const result=[];
    for(let a=0;a<36;a++)for(const b of [a%6<5?a+1:-1,a+6<36?a+6:-1]){
      if(b<0||board[a]===board[b])continue;
      const copy=board.slice();[copy[a],copy[b]]=[copy[b],copy[a]];
      const hit=matches(copy);if(hit.includes(a)||hit.includes(b))result.push({a,b,count:hit.length});
    }
    return result.sort((a,b)=>b.count-a.count||a.a-b.a||a.b-b.b);
  }
  function freshBoard(s){
    const kinds=DIFFICULTIES[s.difficulty].kinds;
    for(let attempt=0;attempt<1000;attempt++){
      const board=[];
      for(let i=0;i<36;i++){
        const choices=Array.from({length:kinds},(_,k)=>k).filter(k=>!(i%6>=2&&board[i-1]===k&&board[i-2]===k)&&!(i>=12&&board[i-6]===k&&board[i-12]===k));
        board.push(choices[Math.floor(nextRandom(s)*choices.length)]);
      }
      if(moves(board).length)return board;
    }
    // 결정적 안전판: 시작 세 칸 사이에 아래 0을 올리면 3개가 맞는다.
    const board=Array.from({length:36},(_,i)=>(Math.floor(i/6)*2+i%6)%kinds);
    board[0]=0;board[1]=1;board[2]=0;board[7]=0;
    return board;
  }
  // 막힌 판은 같은 보석을 최대 200번 섞는다. 계속 막히면 새 보석으로 교체.
  // 재배치는 점수/이동 수를 늘리지 않으며, 같은 선택은 같은 결과를 낸다.
  function ensurePlayable(s){
    if(!matches(s.board).length&&moves(s.board).length)return null;
    const original=s.board.slice();
    for(let attempt=0;attempt<200;attempt++){
      const board=original.slice();
      for(let i=35;i>0;i--){const j=Math.floor(nextRandom(s)*(i+1));[board[i],board[j]]=[board[j],board[i]];}
      if(!matches(board).length&&moves(board).length){s.board=board;s.shuffles++;return 'shuffle';}
    }
    s.board=freshBoard(s);s.shuffles++;return 'renew';
  }
  function create(difficulty='normal',options={}){
    if(!Object.hasOwn(DIFFICULTIES,difficulty))throw Error('알 수 없는 난이도');
    const daily=options.daily||null;if(daily&&!validDate(daily))throw Error('잘못된 날짜');
    if(daily)difficulty='normal';
    const rng=daily?M.dailyRandom('match-three',daily):M.createSeededRandom(`match-three:${options.seed??`${Date.now()}:${Math.random()}`}`);
    const s={version:1,difficulty,daily,randomState:Math.floor(rng()*4294967296)>>>0,board:[],score:0,moves:0,removed:0,maxChain:0,shuffles:0,hints:0,history:[]};
    s.board=freshBoard(s);return s;
  }
  const isDone=s=>s.score>=DIFFICULTIES[s.difficulty].target;
  const snapshot=s=>({board:s.board.slice(),randomState:s.randomState,score:s.score,moves:s.moves,removed:s.removed,maxChain:s.maxChain,shuffles:s.shuffles});
  function collapse(s,hit){
    const removed=new Set(hit),kinds=DIFFICULTIES[s.difficulty].kinds;
    // 열은 왼쪽→오른쪽, 각 열의 빈칸은 아래→위 순서로 보충한다.
    for(let col=0;col<6;col++){
      const kept=[];for(let row=5;row>=0;row--){const i=row*6+col;if(!removed.has(i))kept.push(s.board[i]);}
      for(let row=5;row>=0;row--)s.board[row*6+col]=kept[5-row]??Math.floor(nextRandom(s)*kinds);
    }
  }
  function swap(s,a,b){
    if(isDone(s)||!adjacent(a,b))return {ok:false};
    const board=s.board.slice();[board[a],board[b]]=[board[b],board[a]];
    if(!matches(board).length)return {ok:false};
    s.history.push(snapshot(s));if(s.history.length>MAX_HISTORY)s.history.shift();
    s.board=board;s.moves++;
    const waves=[];let hit=matches(s.board),gained=0;
    while(hit.length&&waves.length<100){
      const points=hit.length*10*(waves.length+1);gained+=points;s.removed+=hit.length;
      waves.push({cells:hit,points});collapse(s,hit);hit=matches(s.board);
    }
    s.score+=gained;s.maxChain=Math.max(s.maxChain,waves.length);
    // 극단적인 연쇄는 100회에서 안정된 새 판으로 바꿔 유한 시간에 끝낸다.
    let rearranged=null;
    if(hit.length){s.board=freshBoard(s);s.shuffles++;rearranged='renew';}
    if(!isDone(s))rearranged=ensurePlayable(s)||rearranged;
    return {ok:true,waves,gained,rearranged};
  }
  function hint(s){if(isDone(s))return null;const move=moves(s.board)[0];if(move)s.hints++;return move||null;}
  function undo(s){if(isDone(s)||!s.history.length)return false;Object.assign(s,s.history.pop());return true;}
  function isValid(s){
    if(!s||s.version!==1||!Object.hasOwn(DIFFICULTIES,s.difficulty)||(s.daily!==null&&!validDate(s.daily))||(s.daily&&s.difficulty!=='normal'))return false;
    const kinds=DIFFICULTIES[s.difficulty].kinds;
    const validSnapshot=x=>x&&Array.isArray(x.board)&&x.board.length===36&&x.board.every(k=>integer(k)&&k<kinds)&&['randomState','score','moves','removed','maxChain','shuffles'].every(k=>integer(x[k]))&&x.randomState<=4294967295&&x.score<=1000000000&&!matches(x.board).length&&(x.score>=DIFFICULTIES[s.difficulty].target||moves(x.board).length>0);
    return validSnapshot(s)&&integer(s.hints)&&Array.isArray(s.history)&&s.history.length<=MAX_HISTORY&&s.history.every((x,i)=>validSnapshot(x)&&x.moves<s.moves&&(i===0||x.moves===s.history[i-1].moves+1));
  }
  function shareText(s){return `매일게임 · 보석 3개 맞추기\n${s.daily?`${s.daily} 오늘의 도전`:DIFFICULTIES[s.difficulty].label} 완료!\n${s.score}점 · ${s.moves}수 · 힌트 ${s.hints}회 · 최고 ${s.maxChain}연쇄`;}
  return {SIZE,MAX_HISTORY,DIFFICULTIES,create,adjacent,matches,moves,nextRandom,collapse,ensurePlayable,swap,hint,undo,isDone,isValid,shareText};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=MatchThree;
