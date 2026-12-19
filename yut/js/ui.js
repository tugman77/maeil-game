(() => {
  'use strict';
  const G=Yut, M=MaeilGame, ID='yut', $=id=>document.getElementById(id);
  const KEY={game:'maeil-game.yut.game.v1',stats:'maeil-game.yut.stats.v1',speed:'maeil-game.yut.fast.v1'};
  let game=null, active=false, paused=false, finished=false, selected=null, picker;
  const label=s=>s.daily?`${M.dateLabel(s.daily)} 오늘의 도전`:G.DIFFICULTIES[s.difficulty].label;
  const load=()=>{const s=M.read(KEY.game);return G.isValid(s)&&s.winner===null?s:null;};
  const stats=()=>{const s=M.read(KEY.stats);return s&&typeof s==='object'&&!Array.isArray(s)?s:{};};
  const validRecord=s=>s&&Number.isSafeInteger(s.played)&&s.played>0&&Number.isSafeInteger(s.wins)&&s.wins>=0&&s.wins<=s.played;
  const save=()=>{if(game&&!finished&&game.winner===null) M.write(KEY.game,game);};
  const cancel=()=>{timers.forEach(clearTimeout);timers=[];busy=false;anim=null;throwing=null;$('fx-layer').replaceChildren();};
  const say=text=>{$('game-status').textContent=text;};
  function screen(id) { ['start-screen','game-screen','result-screen','stats-screen'].forEach(k=>$(k).hidden=k!==id);window.scrollTo(0,0); }
  function startScreen() {
    cancel();active=false;paused=false;$('pause-overlay').hidden=true;
    const s=load(),day=M.todayKey(); picker.refresh();
    picker.setDaily(`${M.dateLabel(day)} · 같은 윷 순서 · 승패와 관계없이 끝내면 완료`,M.dailyDone(ID,day));
    $('continue-wrap').hidden=!s;
    if(s) $('continue-info').textContent=`${label(s)} · 나 ${s.pieces[0].filter(p=>p.pos==='done').length}/${s.pieces[0].length}말 도착`;
    screen('start-screen');
  }
  function start(s) {
    cancel();game=s;active=true;paused=false;finished=false;selected=null;$('pause-overlay').hidden=true;
    M.markPlayed(ID);screen('game-screen');hintMove=null;$('cpu-say').textContent='';$('throw-result').textContent='';say(game.turn===0?(game.rolls?'윷가락을 눌러 던지세요.':'내 말을 누르고, 빛나는 자리를 누르세요.'):'컴퓨터 차례예요.');render();save();schedule();
  }
  function daily() { const day=M.todayKey(),s=load();start(s?.daily===day?s:G.create('normal',{daily:day})); }
  const routeLabel=r=>({outer:'바깥길',shortcut:'지름길',exit:'도착 쪽',left:'왼쪽 아래',straight:'가던 길'})[r];
  const ending=n=>['걸','윷'].includes(n)?'이다':'다';
  const reduce=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  let fast=M.read(KEY.speed)===true, busy=false, anim=null, hintMove=null, timers=[];
  const bits=[null,null], D=ms=>reduce()?0:Math.round(ms*(fast?0.45:1));
  // 연출용 대기. 동작 줄이기면 바로 실행한다. cancel()이 모두 지운다.
  const later=(ms,fn)=>{if(ms<=0){fn();return;}const id=setTimeout(()=>{timers=timers.filter(x=>x!==id);fn();},ms);timers.push(id);};
  const points={};
  for(let i=0;i<20;i++) {
    if(i<=5) points[i]=[270,270-i*48];
    else if(i<=10) points[i]=[270-(i-5)*48,30];
    else if(i<=15) points[i]=[30,30+(i-10)*48];
    else points[i]=[30+(i-15)*48,270];
  }
  Object.assign(points,{a1:[230,70],a2:[190,110],c:[150,150],a4:[110,190],a5:[70,230],b1:[70,70],b2:[110,110],b4:[190,190],b5:[230,230],home:[66,312],done:[234,312]});
  const place=(el,pos)=>{const [x,y]=points[pos];el.style.left=(x/3)+'%';el.style.top=(y/3.3)+'%';return el;};
  function el(tag,cls,text){const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;}
  function button(cls,text,label,action){const b=el('button',cls,text);b.type='button';b.setAttribute('aria-label',label);b.addEventListener('click',action);return b;}
  // 같은 자리의 말 묶음 [{pos, idx:[...]}] (대기·도착 제외)
  function groups(team){const out=[];game.pieces[team].forEach((p,i)=>{if(p.pos==='home'||p.pos==='done')return;const g=out.find(x=>x.pos===p.pos);g?g.idx.push(i):out.push({pos:p.pos,idx:[i]});});return out;}
  const canAct=()=>active&&!paused&&!busy&&game.turn===0&&game.winner===null;
  function art() {
    let s='<svg viewBox="0 0 300 330"><path class="board-lines" d="M270 270V30H30V270Z M30 30 270 270 M270 30 30 270"/>';
    for(const [pos,[x,y]] of Object.entries(points)) {
      if(pos==='home'||pos==='done')continue;
      s+=`<circle cx="${x}" cy="${y}" r="${['0','5','10','15','c'].includes(pos)?13:8}" class="board-node"/>`;
    }
    s+='<text x="270" y="296" class="board-guide">출발</text>';
    s+='<rect x="16" y="300" width="100" height="26" rx="13" class="board-zone"/><text x="66" y="318" class="board-guide">대기</text>';
    s+='<rect x="184" y="300" width="100" height="26" rx="13" class="board-zone"/><text x="234" y="318" class="board-guide">도착</text></svg>';
    return s;
  }
  function renderSticks(id,team,flying) {
    const b=bits[team]||[1,1,1,1],box=$(id);box.classList.toggle('flying',!!flying);
    box.replaceChildren(...b.map(v=>el('span','stick '+(flying?'spin':v?'flat':'round'))));
  }
  function render() {
    const human=game.turn===0, moves=G.legalMoves(game), can=canAct();
    $('play-area').inert=paused;
    $('game-label').textContent=`${label(game)} · ${human?'내 차례':'컴퓨터 차례'}`;
    const n=game.pieces[0].length, done=t=>game.pieces[t].filter(p=>p.pos==='done').length, home=t=>game.pieces[t].filter(p=>p.pos==='home').length;
    $('my-score').textContent=`● 나 · 도착 ${done(0)}/${n}`;$('cpu-score').textContent=`◆ 컴퓨터 · 도착 ${done(1)}/${n}`;
    $('cpu-home').textContent=`대기 ${home(1)}말`;
    $('cpu-seat').classList.toggle('turn',!human);$('my-seat').classList.toggle('turn',human);
    $('throw-btn').disabled=!can||!game.rolls;
    $('throw-label').textContent=throwing===0?'던지는 중…':human&&game.rolls?(game.queue.length?'한 번 더 던지기':'윷 던지기'):human?'말을 움직이세요':'컴퓨터 차례';
    $('throw-info').textContent=human?(game.rolls?'윷가락이나 버튼을 누르면 던져요.':'내 말을 누르고, 빛나는 자리를 누르세요.'):'컴퓨터가 윷을 던지고 말을 옮겨요.';
    const chips=t=>{if(game.turn!==t)return [];const q=throwing===t?game.queue.slice(0,-1):game.queue;
      if(!q.length)return [el('span','chip empty',game.rolls?'던질 차례':'없음')];
      return q.map((v,i)=>el('span','chip'+(anim&&anim.team===t&&anim.q===i?' using':''),`${G.NAMES[v]} ${v}칸${anim&&anim.team===t&&anim.q===i?' ← 쓰는 중':''}`));};
    $('queue').replaceChildren(...chips(0));$('cpu-queue').replaceChildren(...chips(1));
    if(!throwingTeam(0)) renderSticks('sticks',0);
    if(!throwingTeam(1)) renderSticks('cpu-sticks',1);
    // 움직일 수 있는 말 묶음과 선택
    const firstHome=game.pieces[0].findIndex(p=>p.pos==='home'),reps=[...new Set(moves.map(m=>m.piece))].filter(i=>game.pieces[0][i].pos!=='home'||i===firstHome);
    if(!can||game.rolls) selected=null;
    else if(selected===null||!reps.includes(selected)) selected=reps.length===1?reps[0]:null;
    $('board-art').innerHTML=art();
    const pieces=[];
    for(const t of [0,1]) for(const g of groups(t)) {
      if(anim&&anim.team===t&&anim.from===g.pos&&!anim.preview)continue;
      const text=`${g.idx[0]+1}${g.idx.length>1?'×'+g.idx.length:''}`,name=`${t?'컴퓨터':'내'} ${g.idx[0]+1}번 말 · ${G.positionName(g.pos)}${g.idx.length>1?' · '+g.idx.length+'말 업음':''}`;
      if(t===1){const d=place(el('span','piece cpu'+(anim&&anim.team===1&&anim.preview&&anim.from===g.pos?' selected':''),text),g.pos);d.setAttribute('aria-label',name);pieces.push(d);continue;}
      const b=place(button('piece me'+(selected===g.idx[0]?' selected':''),text,name,()=>pick(g.idx[0])),g.pos);
      b.disabled=!can||!reps.includes(g.idx[0]);pieces.push(b);
    }
    const waiting=game.pieces[0].map((p,i)=>p.pos==='home'?i:null).filter(i=>i!==null&&!(anim&&anim.team===0&&anim.index===i));
    if(waiting.length){const b=place(button('piece me home'+(selected===waiting[0]?' selected':''),`대기 ${waiting.length}`,`대기 말 ${waiting.length}개 · 누르면 새 말을 출발시켜요`,()=>pick(waiting[0])),'home');b.disabled=!can||!reps.includes(waiting[0]);pieces.push(b);}
    $('piece-layer').replaceChildren(...pieces);
    const dests=[];
    if(can&&selected!==null) for(const m of moves.filter(m=>m.piece===selected)) {
      if(dests.some(d=>d.dataset.pos===m.to.pos))continue;
      const name=G.NAMES[game.queue[m.q]],isHint=hintMove&&hintMove.piece===m.piece&&hintMove.q===m.q&&hintMove.route===m.route;
      const branch=G.routes(game.pieces[0][m.piece]).length>1?` · ${routeLabel(m.route)}`:'';
      const b=place(button('dest'+(isHint?' hint':'')+(m.to.pos==='done'?' finish':''),m.to.pos==='done'?`${name} 도착`:name,`${name} ${game.queue[m.q]}칸으로 ${G.positionName(m.to.pos)}${m.to.pos==='done'?'':'에'} 이동${branch}${isHint?' (추천)':''}`,()=>moveHuman(m)),m.to.pos==='done'?'done':m.to.pos);
      b.dataset.pos=m.to.pos;dests.push(b);
    }
    if(anim&&anim.preview){const n=G.NAMES[game.queue[anim.q]],d=place(el('span','dest cpu-dest'+(anim.to==='done'?' finish':''),anim.to==='done'?`${n} 도착`:n),anim.to==='done'?'done':anim.to);dests.push(d);}
    $('dest-layer').replaceChildren(...dests);
    $('hint-btn').disabled=!can||!moves.length;
    $('undo-btn').disabled=paused||!game.history.some(h=>h.turn===0);
    $('speed-btn').setAttribute('aria-pressed',String(fast));
    $('move-log').replaceChildren(...game.log.map(text=>el('li','',text)));
  }
  let throwing=null;const throwingTeam=t=>throwing===t;
  function pick(piece) {
    if(!canAct())return;selected=piece;if(hintMove&&hintMove.piece!==piece)hintMove=null;render();
    say(`${piece+1}번 말을 골랐어요. 빛나는 자리를 누르면 이동해요.`);$('dest-layer').children[0]?.focus();
  }
  function popup(text,cls,pos) {
    if(reduce())return;const p=el('span','pop '+(cls||''),text);if(pos)place(p,pos);$('fx-layer').append(p);setTimeout(()=>p.remove?.(),D(1100));
  }
  // 윷 던지기: 결과는 바로 정해 저장하고, 화면에는 윷가락이 떠올랐다 떨어지는 모습을 보여 준다.
  function throwAction(team,done) {
    const steps=G.throwSticks(game);if(!steps){done();return;}
    bits[team]=game.last.bits.slice();save();busy=true;throwing=team;
    const name=G.NAMES[steps],extra=steps>=4?' 한 번 더!':'';
    if(team===1)$('cpu-say').textContent='컴퓨터가 윷을 던져요…';else $('throw-result').textContent='';
    render();renderSticks(team?'cpu-sticks':'sticks',team,true);MaeilFx.play('flip');
    later(D(950),()=>{
      throwing=null;renderSticks(team?'cpu-sticks':'sticks',team,false);MaeilFx.play(steps>=4?'levelup':'place');
      if(team===1)$('cpu-say').textContent=`컴퓨터: "${name}${ending(name)}!"${extra}`;
      else {$('throw-result').textContent=`${name}!${extra}`;$('throw-result').classList.remove('show');void $('throw-result').offsetWidth;$('throw-result').classList.add('show');}
      later(D(team?1400:700),()=>{busy=false;done();});
    });
  }
  // 말 이동: 한 칸씩 걸어가는 모습을 보여 준 뒤 실제로 옮긴다.
  function moveAction(m,done) {
    const team=game.turn,piece=game.pieces[team][m.piece],path=[];
    for(let k=1;k<=game.queue[m.q];k++){const s=G.advance(piece,k,m.route);if(!s)break;path.push(s.pos==='done'?'done':s.pos);if(s.pos==='done')break;}
    const count=piece.pos==='home'?1:game.pieces[team].filter(p=>p.pos===piece.pos).length;
    busy=true;hintMove=null;selected=null;const from=piece.pos==='home'?null:piece.pos;
    anim={team,from,index:m.piece,q:m.q,to:m.to.pos,preview:team===1};render();
    const ghost=el('span','piece ghost '+(team?'cpu':'me'),`${m.piece+1}${count>1?'×'+count:''}`);place(ghost,piece.pos==='home'?'home':piece.pos);
    const step=i=>{
      if(i<path.length){place(ghost,path[i]);MaeilFx.play('tap');later(D(450),()=>step(i+1));return;}
      ghost.remove?.();const before=game.pieces[1-team].filter(p=>p.pos==='home').length;
      G.move(game,m);anim=null;busy=false;
      const caught=game.pieces[1-team].filter(p=>p.pos==='home').length-before;
      if(caught>0){MaeilFx.play('clear');popup(team?'잡혔다!':'잡았다!','catch',m.to.pos);if(team===1)$('cpu-say').textContent='컴퓨터: "잡았다! 한 번 더!"';}
      else if(m.to.pos==='done'){MaeilFx.play('success');popup('도착!','arrive','done');}
      done();
    };
    later(D(team===1?1300:200),()=>{anim.preview=false;render();if(D(200)>0)$('fx-layer').append(ghost);step(0);});
  }
  function moveHuman(m) {if(!canAct())return;moveAction(m,after);}
  function after() {
    save();
    if(game.winner!==null) {finish();return;}
    const human=game.turn===0;
    say(game.log.at(-1)+(human?(game.rolls?' · 윷을 던지세요.':' · 내 말을 누르고 빛나는 자리를 누르세요.'):' · 컴퓨터 차례예요.'));
    if(human)$('cpu-say').textContent='';else $('throw-result').textContent='';
    render();schedule();
  }
  function schedule() {
    if(!active||paused||finished||busy||game.turn!==1||timers.length)return;
    later(reduce()?450:D(1000),()=>{
      if(!active||paused||finished||game.turn!==1)return;
      if(game.rolls) throwAction(1,after);
      else {const m=G.recommend(game);if(!m){after();return;}
        const catchMe=m.to.pos!=='done'&&game.pieces[0].some(p=>p.pos===m.to.pos);$('cpu-say').textContent=`컴퓨터: ${G.NAMES[game.queue[m.q]]}로 ${m.piece+1}번 말을 ${m.to.pos==='done'?'도착시켜요':'옮겨요'}.${catchMe?' 내 말을 잡으러 가요!':''}`;moveAction(m,after);}
    });
  }
  function pause() {
    if(!active||paused||finished)return;cancel();paused=true;save();render();$('pause-overlay').hidden=false;$('resume-btn').focus();
  }
  function resume() {paused=false;$('pause-overlay').hidden=true;render();schedule();$('pause-btn').focus();}
  function finish() {
    if(finished)return;finished=true;active=false;cancel();
    try{localStorage.removeItem(KEY.game);}catch{}
    const all=stats(),key=game.daily?'daily':game.difficulty;
    all[key]=G.record(all[key],game);M.write(KEY.stats,all);
    if(game.daily)M.recordDaily(ID,game.daily);
    const wins=Object.values(all).filter(validRecord).reduce((n,r)=>n+r.wins,0);
    M.setSummary(ID,`통산 ${wins}승`);
    $('result-title').textContent=game.winner===0?'내가 이겼어요!':'컴퓨터가 먼저 도착했어요';
    $('result-sub').textContent=`${label(game)}${game.daily?' · 오늘의 도전 완료':''}`;
    $('result-score').textContent=`나 ${game.pieces[0].filter(p=>p.pos==='done').length} : ${game.pieces[1].filter(p=>p.pos==='done').length} 컴퓨터`;
    $('result-detail').textContent=`던지기·이동 ${game.actions}회 · 힌트 ${game.hints}회`;
    $('result-best').textContent=`이 모드 ${all[key].played}판 · ${all[key].wins}승${all[key].best!==null?' · 최소 '+all[key].best+'조작 승리':''}`;
    screen('result-screen');MaeilFx.celebrate({won:game.winner===0});$('again-btn').focus();
  }
  function showStats() {
    active=false;cancel();const all=stats();
    $('stats-list').replaceChildren(...[...Object.entries(G.DIFFICULTIES).map(([k,v])=>[k,v.label]),['daily','오늘의 도전']].map(([k,name])=>{
      const article=document.createElement('article'),h=document.createElement('h2'),p=document.createElement('p');h.textContent=name;
      p.textContent=validRecord(all[k])?`${all[k].played}판 · ${all[k].wins}승${Number.isSafeInteger(all[k].best)?' · 최소 '+all[k].best+'조작 승리':''}`:'아직 끝낸 판이 없어요.';article.append(h,p);return article;
    }));screen('stats-screen');$('stats-home-btn').focus();
  }
  M.bindSettingButtons();
  picker=MaeilStart.setup({id:ID,defaultKey:'easy',difficulties:Object.entries(G.DIFFICULTIES).map(([key,v])=>({key,...v})),bestText:key=>validRecord(stats()[key])?`${stats()[key].played}판 · ${stats()[key].wins}승`:'두 말부터 가볍게 즐겨 보세요',onStart:key=>start(G.create(key)),onDaily:daily});
  $('throw-btn').addEventListener('click',()=>{if(!canAct()||!game.rolls)return;throwAction(0,after);});
  $('hint-btn').addEventListener('click',()=>{if(!canAct())return;const m=G.hint(game);if(!m)return;selected=m.piece;hintMove=m;render();save();say(`추천: ${G.NAMES[game.queue[m.q]]}로 ${m.piece+1}번 말을 ${G.positionName(m.to.pos)}${m.to.pos==='done'?'':'에'} 보내세요. 별표 자리를 누르면 이동해요.`);});
  $('undo-btn').addEventListener('click',()=>{if(!active||paused)return;cancel();if(G.undo(game)){selected=null;hintMove=null;$('cpu-say').textContent='';$('throw-result').textContent='';say('내 직전 조작 전으로 돌아왔어요. 컴퓨터 응수와 윷 순서도 복원했어요.');render();save();}schedule();});
  $('speed-btn').addEventListener('click',()=>{fast=!fast;M.write(KEY.speed,fast);$('speed-btn').setAttribute('aria-pressed',String(fast));});
  $('continue-btn').addEventListener('click',()=>{const s=load();if(s)start(s);else startScreen();});
  $('home-btn').addEventListener('click',()=>{save();startScreen();});$('pause-btn').addEventListener('click',pause);$('resume-btn').addEventListener('click',resume);
  $('result-home-btn').addEventListener('click',startScreen);$('stats-home-btn').addEventListener('click',startScreen);$('stats-btn').addEventListener('click',showStats);
  $('again-btn').addEventListener('click',()=>game.daily?daily():start(G.create(game.difficulty)));
  $('share-btn').addEventListener('click',()=>M.share({title:'윷놀이 — 매일게임',text:`윷놀이 · ${label(game)} · ${game.winner===0?'승리':'한 판 완료'} · 힌트 ${game.hints}회`,url:M.pageUrl('yut/')+(game.daily?'#daily':'')}));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('pagehide',pause);window.addEventListener('pageshow',e=>{if(e.persisted)pause();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){e.preventDefault();paused?resume():pause();}});
  startScreen();MaeilStart.handleDailyLink(daily);M.registerOffline('../');
})();
