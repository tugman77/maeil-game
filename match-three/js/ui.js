(() => {
  const M=MaeilGame,G=MatchThree,ID='match-three',$=id=>document.getElementById(id);
  const KEY={game:`maeil-game.${ID}.game.v1`,stats:`maeil-game.${ID}.stats.v1`};
  // 모든 도형은 이 게임을 위해 그린 원본 SVG다.
  const ART=[
    ['빨강 마름모','#b73148','<path d="M20 3 36 20 20 37 4 20Z"/>'],
    ['파랑 동그라미','#1767b0','<circle cx="20" cy="20" r="15"/>'],
    ['초록 세모','#197448','<path d="M20 4 37 35H3Z"/>'],
    ['보라 네모','#7947a3','<rect x="6" y="6" width="28" height="28" rx="3"/>'],
    ['갈색 육각형','#96611b','<path d="m11 4 18 0 9 16-9 16H11L2 20Z"/>'],
    ['청록 별','#096e77','<path d="m20 2 5 12 13 1-10 9 3 13-11-7-11 7 3-13L2 15l13-1Z"/>']
  ];
  let game=null,selected=-1,hinted=null,paused=false,finished=false,picker,statsFrom='start-screen';
  const validRecord=r=>r&&['hints','moves','played'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.moves>0&&r.played>0;
  const stats=()=>{const s=M.read(KEY.stats);return s&&typeof s==='object'&&!Array.isArray(s)?s:{};};
  const loadGame=()=>{const s=M.read(KEY.game);return G.isValid(s)&&!G.isDone(s)?s:null;};
  const label=s=>s.daily?`${M.dateLabel(s.daily)} 오늘의 도전`:G.DIFFICULTIES[s.difficulty].label;
  const position=i=>`${Math.floor(i/6)+1}행 ${i%6+1}열`;
  const message=text=>{$('game-status').textContent=text;};
  function screen(id){['start-screen','game-screen','result-screen','stats-screen'].forEach(k=>{$(k).hidden=k!==id;});window.scrollTo(0,0);}
  function save(){if(game&&!finished&&!G.isDone(game))$('storage-note').hidden=M.write(KEY.game,game);}
  function renderStart(){
    paused=false;$('pause-overlay').hidden=true;const saved=loadGame(),day=M.todayKey();picker.refresh();
    picker.setDaily(`${M.dateLabel(day)} · 같은 판·보충 순서 · 1,000점`,M.dailyDone(ID,day));
    $('continue-wrap').hidden=!saved;$('start-screen').classList.toggle('has-continue',!!saved);
    if(saved)$('continue-info').textContent=`${label(saved)} · ${saved.score}점 · ${saved.moves}수`;
    screen('start-screen');
  }
  function start(s){
    game=s;selected=-1;hinted=null;paused=false;finished=false;$('pause-overlay').hidden=true;
    M.markPlayed(ID);screen('game-screen');render();save();message('보석 하나를 고르고, 바로 옆 보석을 눌러 바꾸세요.');
  }
  function startDaily(){const day=M.todayKey(),saved=loadGame();start(saved?.daily===day?saved:G.create('normal',{daily:day}));}
  function render(changed=[]){
    $('play-area').inert=paused;$('home-btn').disabled=paused;$('pause-btn').disabled=paused;
    $('game-label').textContent=label(game);$('score').textContent=game.score.toLocaleString('ko-KR');$('target').textContent=G.DIFFICULTIES[game.difficulty].target.toLocaleString('ko-KR');$('move-count').textContent=game.moves;
    $('goal-progress').max=G.DIFFICULTIES[game.difficulty].target;$('goal-progress').value=Math.min(game.score,$('goal-progress').max);
    $('board').replaceChildren(...game.board.map((kind,i)=>{
      const b=document.createElement('button');b.type='button';b.dataset.index=String(i);b.className=`gem${selected===i?' selected':''}${hinted&&(i===hinted.a||i===hinted.b)?' hinted':''}${changed.includes(i)?' changed':''}`;
      const [name,color,shape]=ART[kind],art=document.createElement('span');art.setAttribute('aria-hidden','true');
      art.innerHTML=`<svg viewBox="0 0 40 40" fill="${color}" stroke="#17362e" stroke-width="1.3">${shape}<path d="m14 12 5-4" fill="none" stroke="white" stroke-width="3" stroke-linecap="round"/></svg>`;b.append(art);
      if(hinted&&(i===hinted.a||i===hinted.b)){const mark=document.createElement('span');mark.className='hint-mark';mark.textContent=i===hinted.a?'1':'2';mark.setAttribute('aria-hidden','true');b.append(mark);}
      b.setAttribute('aria-label',`${position(i)} ${name}${hinted&&(i===hinted.a||i===hinted.b)?', 추천 교환':''}`);b.setAttribute('aria-pressed',String(selected===i));b.disabled=paused;b.addEventListener('click',()=>choose(i));return b;
    }));
    $('undo-btn').disabled=paused||!game.history.length;$('hint-btn').disabled=paused;
    $('hint-info').textContent=`힌트 ${game.hints}회 · 최고 ${game.maxChain}연쇄 · 재배치 ${game.shuffles}회`;
  }
  function choose(i){
    if(paused||finished||$('game-screen').hidden)return;
    if(selected===i){selected=-1;render();message('선택을 취소했어요. 다른 보석을 골라 보세요.');return;}
    if(selected<0||!G.adjacent(selected,i)){selected=i;render();message(`${position(i)} 선택. 바로 옆 보석을 눌러 교환하세요.`);$('board').children[i].focus({preventScroll:true});return;}
    const before=game.board.slice(),result=G.swap(game,selected,i);selected=-1;hinted=null;
    if(!result.ok){render();message('3개가 이어지지 않아 제자리예요. 교환 수는 그대로예요.');$('board').children[i].focus({preventScroll:true});return;}
    MaeilFx.play('merge');
    if(G.isDone(game)){finish();return;}
    render(before.map((v,j)=>v!==game.board[j]?j:-1));save();
    const rearrange=result.rearranged==='shuffle'?' 움직일 곳이 없어 보석을 섞었어요.':result.rearranged==='renew'?' 막힌 판을 새 보석으로 바꿨어요.':'';
    message(`+${result.gained}점 · ${result.waves.length}연쇄! ${result.waves.reduce((n,w)=>n+w.cells.length,0)}개를 모았어요.${rearrange}`);$('board').children[i].focus({preventScroll:true});
  }
  function undo(){if(!game||paused||finished||$('game-screen').hidden||!G.undo(game))return;selected=-1;hinted=null;render();save();message('직전 교환과 보충 순서를 되돌렸어요. 힌트 횟수는 유지돼요.');}
  function pause(){if(!game||finished||paused||$('game-screen').hidden)return;paused=true;save();render();$('pause-overlay').hidden=false;$('resume-btn').focus();}
  function resume(){paused=false;$('pause-overlay').hidden=true;render();$('pause-btn').focus();}
  function finish(){
    if(finished)return;finished=true;try{localStorage.removeItem(KEY.game);}catch{}
    const all=stats(),key=game.daily?'daily':game.difficulty,old=all[key];
    const best=!validRecord(old)||game.hints<old.hints||(game.hints===old.hints&&game.moves<old.moves);
    all[key]={hints:best?game.hints:old.hints,moves:best?game.moves:old.moves,played:validRecord(old)?old.played+1:1};
    const stored=M.write(KEY.stats,all);if(game.daily)M.recordDaily(ID,game.daily);
    M.setSummary(ID,`${game.daily?'도전':G.DIFFICULTIES[game.difficulty].label} 최고 · 힌트 ${all[key].hints}회 · ${all[key].moves}수`);
    $('result-sub').textContent=label(game);$('result-score').textContent=`${game.score.toLocaleString('ko-KR')}점`;
    $('result-detail').textContent=`${game.moves}수 · 힌트 ${game.hints}회 · 최고 ${game.maxChain}연쇄`;
    $('result-best').textContent=`${best?'새 최고 기록':'내 최고'} · 힌트 ${all[key].hints}회 · ${all[key].moves}수`;
    $('result-note').textContent=stored?`${game.removed}개의 보석을 모았어요.${game.daily?' 이 판을 시작한 날짜에 도전 완료를 기록했어요.':' 오늘의 도전도 즐겨 보세요.'}`:'저장이 막혀 기록을 보관하지 못했어요. 지금 결과를 공유할 수 있어요.';
    $('again-btn').textContent=game.daily?'오늘의 도전 다시':'새 보석판';screen('result-screen');MaeilFx.celebrate({won:true});$('result-title').focus({preventScroll:true});
  }
  function showStats(from){
    statsFrom=from;const all=stats();$('stats-list').replaceChildren(...[...Object.entries(G.DIFFICULTIES).map(([k,v])=>[k,v.label]),['daily','오늘의 도전']].map(([key,title])=>{
      const li=document.createElement('li'),b=document.createElement('strong'),text=document.createElement('span'),r=all[key];b.textContent=title;text.textContent=validRecord(r)?`${r.played}판 완료 · 최고 힌트 ${r.hints}회 · ${r.moves}수`:'아직 완료한 판이 없어요';li.append(b,text);return li;
    }));screen('stats-screen');$('stats-title').focus({preventScroll:true});
  }
  M.bindSettingButtons();
  picker=MaeilStart.setup({id:ID,defaultKey:'normal',difficulties:Object.entries(G.DIFFICULTIES).map(([key,v])=>({key,label:v.label,detail:v.detail})),bestText:key=>{const r=stats()[key];return validRecord(r)?`내 최고 · 힌트 ${r.hints}회 · ${r.moves}수`:'';},onStart:key=>start(G.create(key)),onDaily:startDaily});
  $('continue-btn').addEventListener('click',()=>{const s=loadGame();s?start(s):renderStart();});
  $('home-btn').addEventListener('click',()=>{save();renderStart();});$('pause-home-btn').addEventListener('click',renderStart);
  $('pause-btn').addEventListener('click',pause);$('resume-btn').addEventListener('click',resume);
  $('undo-btn').addEventListener('click',undo);
  $('hint-btn').addEventListener('click',()=>{if(!game||paused||finished||$('game-screen').hidden)return;hinted=G.hint(game);selected=-1;render();save();message(`1번 ${position(hinted.a)} → 2번 ${position(hinted.b)} 보석을 눌러 교환해 보세요.`);});
  $('stats-btn').addEventListener('click',()=>showStats('start-screen'));$('result-stats-btn').addEventListener('click',()=>showStats('result-screen'));
  $('stats-close-btn').addEventListener('click',()=>{if(statsFrom==='start-screen')renderStart();else{screen(statsFrom);$('result-title').focus({preventScroll:true});}});
  $('again-btn').addEventListener('click',()=>game.daily?startDaily():start(G.create(game.difficulty)));$('result-home-btn').addEventListener('click',renderStart);
  $('share-btn').addEventListener('click',()=>M.share({title:'보석 3개 맞추기 — 매일게임',text:G.shareText(game),url:M.pageUrl('match-three/')+(game.daily?'#daily':'')}));
  document.addEventListener('keydown',e=>{
    if(!game||finished||$('game-screen').hidden)return;
    if(e.key==='Escape'){e.preventDefault();paused?resume():pause();return;}
    if(paused)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return;}
    const i=Number(e.target?.dataset?.index);if(!Number.isInteger(i)||i<0||i>=36)return;
    const r=Math.floor(i/6),c=i%6;
    const j={ArrowLeft:r*6+Math.max(0,c-1),ArrowRight:r*6+Math.min(5,c+1),ArrowUp:Math.max(0,r-1)*6+c,ArrowDown:Math.min(5,r+1)*6+c}[e.key];
    if(j!==undefined){e.preventDefault();$('board').children[j].focus({preventScroll:true});}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('pagehide',pause);window.addEventListener('pageshow',e=>{if(e.persisted)pause();});
  renderStart();MaeilStart.handleDailyLink(startDaily);M.registerOffline('../');
})();
