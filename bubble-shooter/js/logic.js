// 버블 슈터: 순수 규칙. 좌표·반사·연결·낙하와 이후 공 난수를 함께 저장한다.
const BubbleShooter = (() => {
  const M=typeof module!=='undefined'&&module.exports?require('../../common/core.js'):MaeilGame;
  const WIDTH=288,HEIGHT=490,RADIUS=24,STEP=Math.sqrt(3)*24,LAUNCH={x:144,y:460},ROWS=10,MAX_HISTORY=200;
  const DIFFICULTIES={
    easy:{label:'쉬움',kinds:3,rows:3,detail:'공 3종 · 3줄 · 시간 제한 없음'},
    normal:{label:'보통',kinds:4,rows:4,detail:'공 4종 · 4줄 · 시간 제한 없음'},
    hard:{label:'어려움',kinds:5,rows:5,detail:'공 5종 · 5줄 · 시간 제한 없음'}
  };
  const CELLS=[];
  for(let r=0;r<ROWS;r++)for(let c=0;c<(r%2?5:6);c++)CELLS.push({r,c,x:24+c*48+(r%2)*24,y:24+r*STEP});
  const NEIGHBORS=CELLS.map(a=>CELLS.flatMap((b,i)=>Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-48)<.001?[i]:[]));
  const copy=s=>JSON.parse(JSON.stringify(s));
  const count=b=>b.filter(x=>x!==null).length;
  const kinds=b=>[...new Set(b.filter(x=>x!==null))].sort((a,b)=>a-b);
  const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  const int=n=>Number.isSafeInteger(n)&&n>=0;
  function random(s){s.randomState=(Math.imul(s.randomState,1664525)+1013904223)>>>0;return s.randomState/4294967296;}
  function draw(s){const k=kinds(s.board);return k.length?k[Math.floor(random(s)*k.length)]:null;}
  function create(difficulty='normal',options={}){
    if(!Object.hasOwn(DIFFICULTIES,difficulty))throw Error('알 수 없는 난이도');
    const daily=options.daily||null;if(daily&&!dateOK(daily))throw Error('잘못된 날짜');if(daily)difficulty='normal';
    const rng=daily?M.dailyRandom('bubble-shooter',daily):M.createSeededRandom(`bubble-shooter:${options.seed??`${Date.now()}:${Math.random()}`}`);
    const s={version:1,difficulty,daily,randomState:Math.floor(rng()*4294967296)>>>0,board:[],current:null,next:null,moves:0,score:0,removed:0,dropped:0,hints:0,history:[]};
    const d=DIFFICULTIES[difficulty];
    // 초기 판과 이후 공은 같은 저장 난수에서 만든다.
    s.board=CELLS.map(p=>p.r<d.rows?Math.floor(random(s)*d.kinds):null);
    s.current=draw(s);s.next=draw(s);return s;
  }
  function group(board,start,same=false){
    if(board[start]===null||board[start]===undefined)return [];
    const seen=new Set([start]),todo=[start];
    while(todo.length){const i=todo.pop();for(const j of NEIGHBORS[i])if(board[j]!==null&&!seen.has(j)&&(!same||board[j]===board[start])){seen.add(j);todo.push(j);}}
    return [...seen];
  }
  function floating(board){
    const anchored=new Set();for(let i=0;i<6;i++)for(const j of group(board,i))anchored.add(j);
    return board.flatMap((v,i)=>v!==null&&!anchored.has(i)?[i]:[]);
  }
  // 위로 향하는 광선과 반지름 48의 충돌 원을 해석적으로 교차시킨다.
  // 벽 반사 뒤에도 같은 판정으로 조준선과 실제 발사를 일치시킨다.
  function trace(board,angle){
    if(!Number.isFinite(angle)||Math.abs(angle)>72)return null;
    const rad=angle*Math.PI/180;let dx=Math.sin(rad),dy=-Math.cos(rad),x=LAUNCH.x,y=LAUNCH.y;
    const path=[{x,y}];
    for(let bounce=0;bounce<16;bounce++){
      const top=(24-y)/dy,wall=Math.abs(dx)<1e-10?Infinity:((dx>0?264:24)-x)/dx;
      let t=Math.min(top,wall),hit=-1;
      for(let i=0;i<CELLS.length;i++)if(board[i]!==null){
        const p=CELLS[i],ox=x-p.x,oy=y-p.y,b=ox*dx+oy*dy,c=ox*ox+oy*oy-48*48,disc=b*b-c;
        if(disc<0)continue;const near=-b-Math.sqrt(disc);
        if(near>=-.000001&&near<t){t=Math.max(0,near);hit=i;}
      }
      x+=dx*t;y+=dy*t;path.push({x,y});
      if(hit>=0||top<=wall+.000001){
        const candidates=hit>=0?NEIGHBORS[hit]:[0,1,2,3,4,5];
        const empty=candidates.filter(i=>board[i]===null).sort((a,b)=>Math.hypot(CELLS[a].x-x,CELLS[a].y-y)-Math.hypot(CELLS[b].x-x,CELLS[b].y-y)||a-b);
        return {path,cell:empty[0]??null,hit,bounces:bounce};
      }
      dx=-dx;
    }
    return null;
  }
  function outcome(s){return !count(s.board)?'won':s.board.some((v,i)=>v!==null&&CELLS[i].r===ROWS-1)?'lost':'playing';}
  function settle(board,cell,color){
    const next=board.slice();next[cell]=color;const matched=group(next,cell,true),removed=matched.length>=3?matched:[];
    removed.forEach(i=>next[i]=null);const dropped=removed.length?floating(next):[];dropped.forEach(i=>next[i]=null);
    return {board:next,removed,dropped,linked:matched.length};
  }
  function snapshot(s){const {history,hints,...rest}=s;return copy(rest);}
  function shoot(s,angle){
    if(outcome(s)!=='playing')return {ok:false};const flight=trace(s.board,angle);
    if(!flight||flight.cell===null)return {ok:false};
    s.history.push(snapshot(s));if(s.history.length>MAX_HISTORY)s.history.shift();
    const result=settle(s.board,flight.cell,s.current);s.board=result.board;s.moves++;
    s.removed+=result.removed.length+result.dropped.length;s.dropped+=result.dropped.length;s.score+=result.removed.length*10+result.dropped.length*20;
    const available=kinds(s.board);
    s.current=available.includes(s.next)?s.next:draw(s);s.next=draw(s);
    return {ok:true,...flight,...result,outcome:outcome(s)};
  }
  function undo(s){if(!s.history.length)return false;const old=s.history.pop();Object.assign(s,old);return true;}
  function recommend(s){
    if(outcome(s)!=='playing')return null;let best=null;const visited=new Set();
    for(let angle=-72;angle<=72;angle++){
      const f=trace(s.board,angle);if(!f||f.cell===null||visited.has(f.cell))continue;visited.add(f.cell);
      const r=settle(s.board,f.cell,s.current),lost=r.board.some((v,i)=>v!==null&&CELLS[i].r===ROWS-1);
      const value=(count(r.board)===0?100000:0)+(r.removed.length+r.dropped.length)*1000+(r.linked-1)*40-CELLS[f.cell].r*3-(lost?1000000:0);
      if(!best||value>best.value||value===best.value&&Math.abs(angle)<Math.abs(best.angle))best={angle,cell:f.cell,value,removed:r.removed.length,dropped:r.dropped.length};
    }
    return best;
  }
  function hint(s){const h=recommend(s);if(h)s.hints++;return h;}
  function validBase(s){
    if(!s||s.version!==1||!Object.hasOwn(DIFFICULTIES,s.difficulty)||s.daily!==null&&(!dateOK(s.daily)||s.difficulty!=='normal'))return false;
    const k=DIFFICULTIES[s.difficulty].kinds;
    if(!Array.isArray(s.board)||s.board.length!==CELLS.length||!s.board.every(v=>v===null||int(v)&&v<k))return false;
    if(!['moves','score','removed','dropped','randomState'].every(key=>int(s[key]))||s.randomState>4294967295||s.dropped>s.removed||s.score!==(s.removed-s.dropped)*10+s.dropped*20)return false;
    // removed는 맞춰 없앤 공과 떨어진 공의 합이다(아래 저장 호환 검증과 동일).
    if(count(s.board)&&(!int(s.current)||s.current>=k||!int(s.next)||s.next>=k))return false;
    if(!count(s.board)&&(s.current!==null||s.next!==null))return false;
    return !floating(s.board).length;
  }
  function isValid(s){
    try{return validBase(s)&&int(s.hints)&&Array.isArray(s.history)&&s.history.length<=MAX_HISTORY&&s.history.length<=s.moves&&s.history.every((h,i)=>validBase(h)&&h.difficulty===s.difficulty&&h.daily===s.daily&&h.moves===s.moves-s.history.length+i&&outcome(h)==='playing');}catch{return false;}
  }
  function shareText(s){return `매일게임 버블 슈터 · ${s.daily?`${s.daily} 오늘의 도전`:DIFFICULTIES[s.difficulty].label}\n${outcome(s)==='won'?'모두 비웠어요!':'다시 도전해요'} ${s.score}점 · ${s.moves}발 · 힌트 ${s.hints}회`;}
  return {WIDTH,HEIGHT,RADIUS,STEP,LAUNCH,ROWS,CELLS,NEIGHBORS,DIFFICULTIES,MAX_HISTORY,create,trace,settle,group,floating,count,outcome,shoot,undo,recommend,hint,isValid,shareText};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=BubbleShooter;
