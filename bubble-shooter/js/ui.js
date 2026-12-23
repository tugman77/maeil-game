(() => {
  const M=MaeilGame,G=BubbleShooter,ID='bubble-shooter',$=id=>document.getElementById(id);
  const KEY={game:`maeil-game.${ID}.game.v1`,stats:`maeil-game.${ID}.stats.v1`};
  // 색만으로 구별하지 않도록 직접 그린 흰 무늬를 겹친다.
  const ART=[['빨강 동그라미','#b52e48','<circle r="7"/>'],['파랑 더하기','#1760a5','<path d="M-9 0H9M0-9V9" fill="none" stroke="white" stroke-width="5"/>'],['초록 세모','#24693e','<path d="M0-10 10 8H-10Z"/>'],['보라 네모','#77429a','<rect x="-8" y="-8" width="16" height="16" rx="2"/>'],['갈색 마름모','#895511','<path d="M0-11 10 0 0 11-10 0Z"/>']];
  let game=null,angle=0,paused=false,finished=false,picker,statsFrom='start-screen';
  const validRecord=r=>r&&['hints','moves','played'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.moves>0&&r.played>0;
  const stats=()=>{const s=M.read(KEY.stats);return s&&typeof s==='object'&&!Array.isArray(s)?s:{};};
  const loadGame=()=>{const s=M.read(KEY.game);return G.isValid(s)&&G.outcome(s)==='playing'?s:null;};
  const label=s=>s.daily?`${M.dateLabel(s.daily)} 오늘의 도전`:G.DIFFICULTIES[s.difficulty].label;
  const message=text=>{$('game-status').textContent=text;};
  function screen(id){['start-screen','game-screen','result-screen','stats-screen'].forEach(k=>{$(k).hidden=k!==id;});window.scrollTo(0,0);}
  function save(){if(game&&!finished&&G.outcome(game)==='playing')$('storage-note').hidden=M.write(KEY.game,game);}
  function renderStart(){
    paused=false;$('pause-overlay').hidden=true;const saved=loadGame(),day=M.todayKey();picker.refresh();
    picker.setDaily(`${M.dateLabel(day)} · 같은 판·공 순서 · 모두 비우기`,M.dailyDone(ID,day));
    $('continue-wrap').hidden=!saved;$('start-screen').classList.toggle('has-continue',!!saved);
    if(saved)$('continue-info').textContent=`${label(saved)} · 남은 공 ${G.count(saved.board)}개 · ${saved.moves}발`;
    screen('start-screen');
  }
  function start(s){
    game=s;angle=0;paused=false;finished=false;$('pause-overlay').hidden=true;M.markPlayed(ID);
    screen('game-screen');render();save();message('판을 눌러 조준하고, 공 발사를 누르세요. 시간 제한은 없어요.');
  }
  function startDaily(){const day=M.todayKey(),s=loadGame();start(s?.daily===day?s:G.create('normal',{daily:day}));}
  function ball(kind,x=0,y=0){const a=ART[kind];return `<g transform="translate(${x},${y})"><circle r="23" fill="${a[1]}" stroke="#fffdf3" stroke-width="2"/><g fill="white">${a[2]}</g><path d="M-14-12q2-4 6-5" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round"/></g>`;}
  const smallBall=k=>`<svg viewBox="-24 -24 48 48" aria-hidden="true">${ball(k)}</svg>`;
  function render(){
    $('play-area').inert=paused;$('game-label').textContent=label(game);$('score').textContent=game.score.toLocaleString('ko-KR');$('remaining').textContent=G.count(game.board);$('move-count').textContent=game.moves;
    const flight=G.trace(game.board,angle),ghost=flight?.cell!==null&&flight?G.CELLS[flight.cell]:null;
    let body=`<rect width="288" height="490" rx="10" class="board-bg"/><path d="M0 ${G.CELLS.find(p=>p.r===G.ROWS-1).y-24}H288" class="limit-line"/><text x="8" y="${G.CELLS.find(p=>p.r===G.ROWS-1).y-29}" class="board-label">여기 닿으면 끝</text>`;
    game.board.forEach((k,i)=>{if(k!==null){const p=G.CELLS[i];body+=ball(k,p.x,p.y);}});
    if(flight)body+=`<polyline points="${flight.path.map(p=>`${p.x},${p.y}`).join(' ')}" class="aim-line"/>`;
    if(ghost)body+=`<circle cx="${ghost.x}" cy="${ghost.y}" r="21" class="aim-ghost"/>`;
    body+=ball(game.current,G.LAUNCH.x,G.LAUNCH.y);
    $('board').innerHTML=`<svg viewBox="0 0 ${G.WIDTH} ${G.HEIGHT}" aria-hidden="true">${body}</svg>`;
    $('board').setAttribute('aria-label',`남은 공 ${G.count(game.board)}개. 현재 ${ART[game.current][0]}, 다음 ${ART[game.next][0]}. ${angle===0?'정면':`${angle<0?'왼쪽':'오른쪽'} ${Math.abs(angle)}도`} 조준. 판을 눌러 방향을 고르거나 아래 화살표를 이용하세요.`);
    $('angle-info').textContent=angle===0?'정면 조준':`${angle<0?'왼쪽':'오른쪽'} ${Math.abs(angle)}도`;
    $('ball-info').innerHTML=`지금 ${smallBall(game.current)}<span>${ART[game.current][0]}</span><br>다음 ${smallBall(game.next)}<span>${ART[game.next][0]}</span>`;
    $('hint-info').textContent=`힌트 ${game.hints}회 · 떨어뜨린 공 ${game.dropped}개`;
    for(const id of ['fire-btn','hint-btn','left-btn','right-btn','home-btn','pause-btn'])$(id).disabled=paused;
    $('fire-btn').disabled=paused||!ghost;$('undo-btn').disabled=paused||!game.history.length;
  }
  function aim(value){if(!active())return;angle=Math.max(-72,Math.min(72,Math.round(value)));render();}
  const active=()=>game&&!paused&&!finished&&!$('game-screen').hidden;
  function fire(){
    if(!active())return;const r=G.shoot(game,angle);if(!r.ok){message('그 방향에는 빈자리가 없어요. 방향을 바꿔 보세요.');return;}
    MaeilFx.play(r.removed.length?'merge':'stone');
    if(G.outcome(game)!=='playing'){finish();return;}
    render();save();message(r.removed.length?`${r.removed.length}개를 맞추고 ${r.dropped.length}개를 떨어뜨렸어요! 남은 공 ${G.count(game.board)}개.`:'공이 붙었어요. 같은 무늬 3개를 이어 보세요.');
  }
  function undo(){if(!active()||!G.undo(game))return;render();save();message('마지막 발사와 다음 공 순서를 되돌렸어요. 힌트 횟수는 유지돼요.');}
  function pause(){if(!active())return;paused=true;save();render();$('pause-overlay').hidden=false;$('resume-btn').focus();}
  function resume(){paused=false;$('pause-overlay').hidden=true;render();$('pause-btn').focus();}
  function finish(){
    if(finished)return;finished=true;try{localStorage.removeItem(KEY.game);}catch{}
    const won=G.outcome(game)==='won',all=stats(),key=game.daily?'daily':game.difficulty,old=all[key];let best=false,stored=true;
    if(won){
      best=!validRecord(old)||game.hints<old.hints||game.hints===old.hints&&game.moves<old.moves;
      all[key]={hints:best?game.hints:old.hints,moves:best?game.moves:old.moves,played:validRecord(old)?old.played+1:1};stored=M.write(KEY.stats,all);
      if(game.daily)M.recordDaily(ID,game.daily);
      M.setSummary(ID,`${game.daily?'도전':G.DIFFICULTIES[game.difficulty].label} 최고 · 힌트 ${all[key].hints}회 · ${all[key].moves}발`);
    }
    $('result-title').textContent=won?'공을 모두 비웠어요!':'점선에 닿았어요';$('result-sub').textContent=label(game);$('result-score').textContent=`${game.score.toLocaleString('ko-KR')}점`;
    $('result-detail').textContent=`${game.moves}발 · 힌트 ${game.hints}회 · 남은 공 ${G.count(game.board)}개`;
    $('result-best').textContent=won?`${best?'새 최고 기록':'내 최고'} · 힌트 ${all[key].hints}회 · ${all[key].moves}발`:'마지막 발사를 되돌려 계속할 수 있어요.';
    $('result-note').textContent=!stored?'저장이 막혀 기록을 보관하지 못했어요. 지금 결과를 공유할 수 있어요.':won?(game.daily?'이 판을 시작한 날짜에 도전 완료를 기록했어요.':'완료 기록을 저장했어요. 오늘의 도전도 즐겨 보세요.'):'완료 기록과 도전 출석은 공을 모두 비웠을 때 남아요.';
    $('result-undo-btn').hidden=won||!game.history.length;$('again-btn').textContent=game.daily?'오늘의 도전 다시':'새 공 판';screen('result-screen');if(won)MaeilFx.play('win');$('result-title').focus({preventScroll:true});
  }
  function showStats(from){
    statsFrom=from;const all=stats();$('stats-list').replaceChildren(...[...Object.entries(G.DIFFICULTIES).map(([k,v])=>[k,v.label]),['daily','오늘의 도전']].map(([key,title])=>{
      const li=document.createElement('li'),b=document.createElement('strong'),text=document.createElement('span'),r=all[key];b.textContent=title;text.textContent=validRecord(r)?`${r.played}판 완료 · 최고 힌트 ${r.hints}회 · ${r.moves}발`:'아직 완료한 판이 없어요';li.append(b,text);return li;
    }));screen('stats-screen');$('stats-title').focus({preventScroll:true});
  }
  M.bindSettingButtons();picker=MaeilStart.setup({id:ID,defaultKey:'normal',difficulties:Object.entries(G.DIFFICULTIES).map(([key,v])=>({key,label:v.label,detail:v.detail})),bestText:key=>{const r=stats()[key];return validRecord(r)?`내 최고 · 힌트 ${r.hints}회 · ${r.moves}발`:'';},onStart:key=>start(G.create(key)),onDaily:startDaily});
  $('continue-btn').addEventListener('click',()=>{const s=loadGame();s?start(s):renderStart();});$('home-btn').addEventListener('click',()=>{save();renderStart();});$('pause-home-btn').addEventListener('click',renderStart);
  $('pause-btn').addEventListener('click',pause);$('resume-btn').addEventListener('click',resume);$('undo-btn').addEventListener('click',undo);$('fire-btn').addEventListener('click',fire);
  $('left-btn').addEventListener('click',()=>aim(angle-3));$('right-btn').addEventListener('click',()=>aim(angle+3));
  $('board').addEventListener('click',e=>{if(!active())return;const r=$('board').getBoundingClientRect(),x=(e.clientX-r.left)*G.WIDTH/r.width,y=(e.clientY-r.top)*G.HEIGHT/r.height;if(y>=G.LAUNCH.y-10){message('발사 공 위쪽의 판을 눌러 방향을 고르세요.');return;}aim(Math.atan2(x-G.LAUNCH.x,G.LAUNCH.y-y)*180/Math.PI);});
  $('hint-btn').addEventListener('click',()=>{if(!active())return;const h=G.hint(game);if(!h){message('빈자리가 없어요. 되돌리기로 다른 길을 찾아보세요.');return;}angle=h.angle;render();save();message(h.removed?`추천 조준선이에요. ${h.removed}개 맞추기${h.dropped?` · ${h.dropped}개 떨어뜨리기`:''}. 공 발사를 누르세요.`:'같은 무늬를 모으는 추천 방향이에요. 공 발사를 누르세요. 전체 풀이를 보장하지는 않아요.');});
  $('result-undo-btn').addEventListener('click',()=>{if(!finished||G.outcome(game)!=='lost'||!G.undo(game))return;start(game);message('마지막 발사를 되돌렸어요. 다른 방향으로 계속해 보세요.');});
  $('stats-btn').addEventListener('click',()=>showStats('start-screen'));$('result-stats-btn').addEventListener('click',()=>showStats('result-screen'));
  $('stats-close-btn').addEventListener('click',()=>{if(statsFrom==='start-screen')renderStart();else{screen(statsFrom);$('result-title').focus({preventScroll:true});}});
  $('again-btn').addEventListener('click',()=>game.daily?startDaily():start(G.create(game.difficulty)));$('result-home-btn').addEventListener('click',renderStart);
  $('share-btn').addEventListener('click',()=>M.share({title:'버블 슈터 — 매일게임',text:G.shareText(game),url:M.pageUrl('bubble-shooter/')+(game.daily?'#daily':'')}));
  document.addEventListener('keydown',e=>{
    if(!game||finished||$('game-screen').hidden||e.altKey)return;
    if(e.key==='Escape'){e.preventDefault();paused?resume():pause();return;}if(!active())return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return;}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();aim(angle+(e.key==='ArrowLeft'?-3:3));}
    // Enter/Space는 초점이 있는 큰 버튼의 기본 동작을 사용한다.
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('pagehide',pause);window.addEventListener('pageshow',e=>{if(e.persisted)pause();});
  renderStart();MaeilStart.handleDailyLink(startDaily);M.registerOffline('../');
})();
