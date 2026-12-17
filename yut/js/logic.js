// 직접 그린 29밭 윷판. 빽도·낙 없이, 모든 추가 던지기를 먼저 처리한다.
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('../../common/core.js') : MaeilGame);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Yut = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';
  const DIFFICULTIES = {
    easy: { label: '쉬움', detail: '각 2말 · 먼저 나가는 편안한 상대', count: 2 },
    normal: { label: '보통', detail: '각 2말 · 잡기와 지름길을 살피는 상대', count: 2 },
    hard: { label: '어려움', detail: '각 4말 · 업기와 잡기를 함께 살피는 상대', count: 4 }
  };
  const NAMES = ['', '도', '개', '걸', '윷', '모'];
  const A = ['5','a1','a2','c','a4','a5','15'];
  const B = ['10','b1','b2','c','b4','b5','0'];
  const POSITIONS = [...Array.from({length:20}, (_,i)=>String(i)), 'a1','a2','a4','a5','b1','b2','b4','b5','c'];
  const clone = s => JSON.parse(JSON.stringify(s));
  const snapshot = s => { const {history, ...rest} = s; return clone(rest); };
  function create(difficulty = 'easy', options = {}) {
    if (!Object.hasOwn(DIFFICULTIES,difficulty)) difficulty = 'easy';
    const daily = options.daily || null;
    if (daily) difficulty = 'normal';
    const count = DIFFICULTIES[difficulty].count;
    return { version: 1, difficulty, daily, pieces: [0,1].map(()=>Array.from({length:count},()=>({pos:'home',lane:null}))),
      turn:0, rolls:1, queue:[], last:null, rng:M.randomState(daily ? `maeil-yut:${daily}` : String(options.seed ?? `${Date.now()}:${Math.random()}`)),
      winner:null, actions:0, hints:0, log:[], history:[] };
  }
  function routes(piece) {
    if (piece.pos === '5' || piece.pos === '10') return ['outer','shortcut'];
    if (piece.pos === 'c') return ['exit','left'];
    return ['straight'];
  }
  function advance(piece, steps, route = routes(piece)[0]) {
    if (piece.pos === 'done' || !Number.isInteger(steps) || steps < 1 || steps > 5 || !routes(piece).includes(route)) return null;
    let {pos, lane} = piece;
    if ((pos === '5' || pos === '10') && route === 'shortcut') lane = pos === '5' ? 'a' : 'b';
    if (pos === 'c') lane = route === 'exit' ? 'b' : 'a';
    for (let i=0; i<steps; i++) {
      if (pos === 'done') break;
      if (pos === 'home') { pos='1'; lane=null; continue; }
      const path = lane === 'a' ? A : lane === 'b' ? B : null;
      if (path && path.includes(pos) && path.indexOf(pos) < 6) {
        pos=path[path.indexOf(pos)+1];
        if (pos === '15' || pos === '0') lane=null;
      } else { pos = pos === '0' ? 'done' : String((Number(pos)+1)%20); lane=null; }
    }
    return {pos,lane};
  }
  function positionName(pos) {
    return pos === 'home' ? '대기' : pos === 'done' ? '도착' : pos === 'c' ? '중앙' : pos === '0' ? '출발 밭' : /^\d+$/.test(pos) ? `${pos}번 밭` : `${pos[0]==='a'?'오른쪽 대각':'왼쪽 대각'} ${pos[1]}번`;
  }
  function legalMoves(s) {
    if (s.winner !== null || s.rolls || !s.queue.length) return [];
    const moves=[];
    s.pieces[s.turn].forEach((piece,index)=> {
      if (piece.pos==='done') return;
      // 이미 업은 말은 대표 번호 하나로 선택한다. 대기 말은 따로 출발한다.
      if (piece.pos!=='home' && s.pieces[s.turn].some((p,j)=>j<index && p.pos===piece.pos)) return;
      s.queue.forEach((steps,q)=>routes(piece).forEach(route=>moves.push({piece:index,q,route,to:advance(piece,steps,route)})));
    });
    return moves;
  }
  function remember(s) { s.history.push(snapshot(s)); if (s.history.length>100) s.history.shift(); }
  function log(s,text) { s.log.push(text); if(s.log.length>12) s.log.shift(); }
  function throwSticks(s) {
    if (s.winner !== null || s.rolls < 1) return false;
    remember(s);
    const bits=Array.from({length:4},()=>M.nextRandom(s)<0.5 ? 0:1);
    const count=bits.reduce((a,b)=>a+b,0), steps=count||5;
    s.last={bits,steps}; s.queue.push(steps); s.rolls--;
    if (steps>=4) s.rolls++;
    s.actions++; log(s,`${s.turn===0?'나':'컴퓨터'}: ${NAMES[steps]} ${steps}칸${steps>=4?' · 한 번 더':''}`);
    return steps;
  }
  function move(s, selection) {
    const m=legalMoves(s).find(m=>m.piece===selection?.piece && m.q===selection?.q && m.route===selection?.route);
    if (!m) return false;
    remember(s);
    const team=s.turn, own=s.pieces[team], enemy=s.pieces[1-team], from=own[m.piece].pos;
    const group=own.filter((p,i)=>i===m.piece || (from!=='home' && p.pos===from));
    const captured=m.to.pos==='done'?[]:enemy.filter(p=>p.pos===m.to.pos);
    captured.forEach(p=>{p.pos='home';p.lane=null;});
    group.forEach(p=>Object.assign(p,m.to));
    // 합류한 말도 같은 길을 기억한다. 중앙에서 다음 이동 시 다시 길을 고른다.
    if(m.to.pos!=='done') own.filter(p=>p.pos===m.to.pos).forEach(p=>p.lane=m.to.lane);
    s.queue.splice(m.q,1); s.actions++;
    log(s,`${team===0?'나':'컴퓨터'}: ${m.piece+1}번${group.length>1?` 외 ${group.length-1}말`:''} → ${positionName(m.to.pos)}${captured.length?` · ${captured.length}말 잡기`:''}`);
    if(own.every(p=>p.pos==='done')) {s.winner=team;s.rolls=0;s.queue=[];return true;}
    if(captured.length) s.rolls++;
    if(!s.rolls && !s.queue.length) {s.turn=1-team;s.rolls=1;}
    return true;
  }
  function progress(p) {
    if(p.pos==='done') return 30;
    if(p.pos==='home') return 0;
    if(p.pos==='0') return 25;
    if(p.pos==='c') return 19;
    if(p.pos[0]==='a') return 10+Number(p.pos[1]);
    if(p.pos[0]==='b') return 15+Number(p.pos[1]);
    return Number(p.pos);
  }
  function recommend(s) {
    const all=legalMoves(s), own=s.pieces[s.turn], enemy=s.pieces[1-s.turn];
    let best=null,bestScore=-Infinity;
    for(const m of all) {
      const source=own[m.piece], group=source.pos==='home'?1:own.filter(p=>p.pos===source.pos).length;
      let score=(progress(m.to)-progress(source))*group;
      if(m.to.pos==='done') score+=40*group;
      if(s.difficulty!=='easy') {
        score+=enemy.filter(p=>p.pos===m.to.pos).length*75;
        if(m.to.pos!=='done') score+=own.filter(p=>p!==source && p.pos===m.to.pos && p.pos!=='home').length*8;
        if(['5','10','c'].includes(m.to.pos)) score+=12;
      }
      if(score>bestScore) {best=m;bestScore=score;}
    }
    return best;
  }
  function undo(s) {
    // 직전 사람 조작 전으로 돌아간다. 컴퓨터 응수 중·후에도 같은 경계다.
    let i=s.history.length-1;
    while(i>=0 && s.history[i].turn!==0) i--;
    if(i<0) return false;
    const old=s.history[i], history=s.history.slice(0,i), hints=s.hints;
    Object.assign(s,clone(old),{history,hints});
    return true;
  }
  function hint(s) { const m=recommend(s); if(m && s.turn===0) s.hints++; return m; }
  function validDate(d) {
    if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    const date=new Date(d+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===d;
  }
  function validCore(s) {
    if(!s || s.version!==1 || typeof s.difficulty!=='string' || !Object.hasOwn(DIFFICULTIES,s.difficulty) || !(s.daily===null || validDate(s.daily)) || (s.daily && s.difficulty!=='normal')) return false;
    const n=DIFFICULTIES[s.difficulty].count;
    if(!Array.isArray(s.pieces)||s.pieces.length!==2||!s.pieces.every(team=>Array.isArray(team)&&team.length===n&&team.every(p=>p && ['home','done',...POSITIONS].includes(p.pos) && [null,'a','b'].includes(p.lane) && (p.pos==='c' ? ['a','b'].includes(p.lane) : p.pos[0]==='a' ? p.lane==='a' : p.pos[0]==='b' ? p.lane==='b' : p.lane===null)))) return false;
    if(![0,1].includes(s.turn)||![null,0,1].includes(s.winner)||!Number.isInteger(s.rolls)||s.rolls<0||s.rolls>1||!Array.isArray(s.queue)||!s.queue.every(v=>Number.isInteger(v)&&v>=1&&v<=5)) return false;
    if(!Number.isInteger(s.rng)||s.rng< -2147483648||s.rng>2147483647||!Number.isSafeInteger(s.actions)||s.actions<0||!Number.isSafeInteger(s.hints)||s.hints<0) return false;
    if(!Array.isArray(s.log)||s.log.length>12||!s.log.every(t=>typeof t==='string'&&t.length<200)) return false;
    if(s.last!==null && (!s.last || !Array.isArray(s.last.bits)||s.last.bits.length!==4||!s.last.bits.every(b=>b===0||b===1)||s.last.steps!==(s.last.bits.reduce((a,b)=>a+b,0)||5))) return false;
    if(s.winner!==null) return s.pieces[s.winner].every(p=>p.pos==='done') && s.turn===s.winner && s.rolls===0 && s.queue.length===0;
    if(s.pieces.some(team=>team.every(p=>p.pos==='done')) || (!s.rolls&&!s.queue.length)) return false;
    return !s.pieces[0].some(p=>!['home','done'].includes(p.pos)&&s.pieces[1].some(e=>e.pos===p.pos));
  }
  function isValid(s) { return validCore(s) && Array.isArray(s.history) && s.history.length<=100 && s.history.every(h=>h&&typeof h==='object'&&!Object.hasOwn(h,'history')&&validCore(h)); }
  function record(old,s) {
    const prev=old && Number.isSafeInteger(old.played)&&old.played>=0&&Number.isSafeInteger(old.wins)&&old.wins>=0&&old.wins<=old.played ? old : {played:0,wins:0,best:null};
    return {played:prev.played+1,wins:prev.wins+(s.winner===0?1:0),best:s.winner===0?Math.min(Number.isSafeInteger(prev.best)&&prev.best>=0?prev.best:Infinity,s.actions):Number.isSafeInteger(prev.best)&&prev.best>=0?prev.best:null};
  }
  return {DIFFICULTIES,NAMES,POSITIONS,create,routes,advance,positionName,legalMoves,throwSticks,move,recommend,undo,hint,isValid,record,progress};
});
