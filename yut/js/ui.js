(() => {
  'use strict';
  const G=Yut, M=MaeilGame, ID='yut', $=id=>document.getElementById(id);
  const KEY={game:'maeil-game.yut.game.v1',stats:'maeil-game.yut.stats.v1'};
  let game=null, active=false, paused=false, finished=false, timer=null, selected=null, picker;
  const label=s=>s.daily?`${M.dateLabel(s.daily)} 오늘의 도전`:G.DIFFICULTIES[s.difficulty].label;
  const load=()=>{const s=M.read(KEY.game);return G.isValid(s)&&s.winner===null?s:null;};
  const stats=()=>{const s=M.read(KEY.stats);return s&&typeof s==='object'&&!Array.isArray(s)?s:{};};
  const validRecord=s=>s&&Number.isSafeInteger(s.played)&&s.played>0&&Number.isSafeInteger(s.wins)&&s.wins>=0&&s.wins<=s.played;
  const save=()=>{if(game&&!finished&&game.winner===null) M.write(KEY.game,game);};
  const cancel=()=>{clearTimeout(timer);timer=null;};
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
    M.markPlayed(ID);screen('game-screen');say('윷을 던지고, 쓸 결과와 말을 골라 이동하세요.');render();save();schedule();
  }
  function daily() { const day=M.todayKey(),s=load();start(s?.daily===day?s:G.create('normal',{daily:day})); }
  const routeLabel=r=>({outer:'바깥길',shortcut:'지름길',exit:'도착 쪽',left:'왼쪽 아래',straight:'가던 길'})[r];
  function button(text,pressed,disabled,action,small) {
    const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;
    if(pressed!==null) b.setAttribute('aria-pressed',String(pressed));
    if(small) {const t=document.createElement('small');t.textContent=small;b.append(t);}
    b.addEventListener('click',action);return b;
  }
  const points={};
  for(let i=0;i<20;i++) {
    if(i<=5) points[i]=[270,270-i*48];
    else if(i<=10) points[i]=[270-(i-5)*48,30];
    else if(i<=15) points[i]=[30,30+(i-10)*48];
    else points[i]=[30+(i-15)*48,270];
  }
  Object.assign(points,{a1:[230,70],a2:[190,110],c:[150,150],a4:[110,190],a5:[70,230],b1:[70,70],b2:[110,110],b4:[190,190],b5:[230,230]});
  function board() {
    let art='<svg viewBox="0 0 300 300" aria-hidden="true"><path class="board-lines" d="M270 270V30H30V270Z M30 30 270 270 M270 30 30 270"/>';
    for(const [pos,[x,y]] of Object.entries(points)) {
      const chosen=selected?.to.pos===pos;
      art+=`<circle cx="${x}" cy="${y}" r="${['0','5','10','15','c'].includes(pos)?13:8}" class="${chosen?'board-destination':'board-node'}"/>`;
      if(/^\d+$/.test(pos) && pos!=='0') art+=`<text x="${x+(x===270?-18:x===30?18:0)}" y="${y+(y===30?24:y===270?-16:4)}" class="board-number">${pos}</text>`;
      for(let t=0;t<2;t++) {
        const group=game.pieces[t].map((p,i)=>p.pos===pos?i+1:null).filter(Boolean);if(!group.length)continue;
        art+=t===0?`<circle cx="${x}" cy="${y}" r="14" class="board-me"/>`:`<path d="M${x} ${y-17}l17 17-17 17-17-17Z" class="board-cpu"/>`;
        art+=`<text x="${x}" y="${y+4}" class="board-piece-text">${group[0]}${group.length>1?'×'+group.length:''}</text>`;
      }
    }
    art+='<text x="240" y="296" class="board-number">출발 → 한 바퀴 → 도착</text></svg>';
    $('board').innerHTML=art;
  }
  function selectPiece(piece,q=selected?.q??0,route) {
    const moves=G.legalMoves(game).filter(m=>m.piece===piece&&m.q===q);
    selected=moves.find(m=>m.route===route)||moves[0]||G.legalMoves(game)[0]||null;render();
  }
  function render() {
    const human=game.turn===0, moves=G.legalMoves(game), can=active&&!paused&&human&&game.winner===null;
    if(!selected||!moves.some(m=>m.piece===selected.piece&&m.q===selected.q&&m.route===selected.route)) selected=moves[0]||null;
    else selected=moves.find(m=>m.piece===selected.piece&&m.q===selected.q&&m.route===selected.route);
    $('play-area').inert=paused;
    $('game-label').textContent=`${label(game)} · ${human?'내 차례':'컴퓨터 차례'}`;
    for(const [t,id,name] of [[0,'my-score','● 나'],[1,'cpu-score','◆ 컴퓨터']]) $(''+id).textContent=`${name} ${game.pieces[t].filter(p=>p.pos==='done').length}/${game.pieces[t].length} 도착`;
    $('throw-btn').disabled=!can||!game.rolls;$('throw-btn').textContent=game.queue.length?'한 번 더 던지기':'윷 던지기';
    $('throw-info').textContent=game.rolls?(human?'먼저 윷을 던지세요.':'컴퓨터가 윷을 던져요.'):'쓸 결과를 고른 뒤 말을 이동하세요.';
    $('sticks').replaceChildren(...(game.last?.bits||[1,1,1,1]).map(b=>{const el=document.createElement('span');el.className='stick'+(b?'':' back');el.textContent=b?'•':'';return el;}));
    $('results').replaceChildren(...game.queue.map((v,q)=>button(`${G.NAMES[v]} ${v}칸`,selected?.q===q,!can||!!game.rolls,()=>{selectPiece(selected?.piece??0,q);$('results').children[q]?.focus();})));
    $('pieces').replaceChildren(...game.pieces[0].map((p,i)=>{
      const legal=moves.some(m=>m.piece===i);
      const group=p.pos==='home'||p.pos==='done'?1:game.pieces[0].filter(x=>x.pos===p.pos).length;
      return button(`${i+1}번 말`,selected?.piece===i,!can||!legal,()=>{selectPiece(i);$('pieces').children[i]?.focus();},`${G.positionName(p.pos)}${group>1?' · '+group+'말 업음':''}`);
    }));
    const branch=selected?G.routes(game.pieces[game.turn][selected.piece]):[];
    $('routes').replaceChildren(...(branch.length>1?branch.map(route=>button(routeLabel(route),selected.route===route,!can,()=>{selectPiece(selected.piece,selected.q,route);$('routes').children[branch.indexOf(route)]?.focus();})):[]));
    $('move-preview').textContent=selected?`${selected.piece+1}번 → ${G.positionName(selected.to.pos)} · ${routeLabel(selected.route)}`:'윷·모는 추가 던지기 후 이동해요.';
    $('move-btn').disabled=!can||!selected;
    $('hint-btn').disabled=!can||!moves.length;
    $('undo-btn').disabled=paused||!game.history.some(h=>h.turn===0);
    $('move-log').replaceChildren(...game.log.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
    board();
  }
  function after() {
    selected=null;save();
    if(game.winner!==null) {finish();return;}
    say(game.log.at(-1)+(game.turn===1?' · 컴퓨터가 생각해요.':game.rolls?' · 윷을 던지세요.':' · 결과와 말을 골라 이동하세요.'));
    render();schedule();
  }
  function schedule() {
    cancel();if(!active||paused||finished||game.turn!==1)return;
    timer=setTimeout(()=>{timer=null;if(!active||paused||finished||game.turn!==1)return;
      if(game.rolls) G.throwSticks(game);else {const m=G.recommend(game);if(m)G.move(game,m);}
      after();
    },450);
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
  $('throw-btn').addEventListener('click',()=>{if(!active||paused||game.turn!==0)return;if(G.throwSticks(game)){MaeilFx.play('place');after();}});
  $('move-btn').addEventListener('click',()=>{if(!active||paused||game.turn!==0||!selected)return;if(G.move(game,selected)){MaeilFx.play('place');after();}});
  $('hint-btn').addEventListener('click',()=>{if(!active||paused||game.turn!==0)return;const m=G.hint(game);if(!m)return;selected=m;render();save();say(`추천: ${G.NAMES[game.queue[m.q]]}로 ${m.piece+1}번 말을 ${G.positionName(m.to.pos)}에 보내세요. 이동 버튼을 눌러 확정해요.`);});
  $('undo-btn').addEventListener('click',()=>{if(!active||paused)return;cancel();if(G.undo(game)){selected=null;say('내 직전 조작 전으로 돌아왔어요. 컴퓨터 응수와 윷 순서도 복원했어요.');render();save();}schedule();});
  $('continue-btn').addEventListener('click',()=>{const s=load();if(s)start(s);else startScreen();});
  $('home-btn').addEventListener('click',()=>{save();startScreen();});$('pause-btn').addEventListener('click',pause);$('resume-btn').addEventListener('click',resume);
  $('result-home-btn').addEventListener('click',startScreen);$('stats-home-btn').addEventListener('click',startScreen);$('stats-btn').addEventListener('click',showStats);
  $('again-btn').addEventListener('click',()=>game.daily?daily():start(G.create(game.difficulty)));
  $('share-btn').addEventListener('click',()=>M.share({title:'윷놀이 — 매일게임',text:`윷놀이 · ${label(game)} · ${game.winner===0?'승리':'한 판 완료'} · 힌트 ${game.hints}회`,url:M.pageUrl('yut/')+(game.daily?'#daily':'')}));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('pagehide',pause);window.addEventListener('pageshow',e=>{if(e.persisted)pause();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){e.preventDefault();paused?resume():pause();}});
  startScreen();MaeilStart.handleDailyLink(daily);M.registerOffline('../');
})();
