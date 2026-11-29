(() => {
  const M=MaeilGame,G=Nonogram,ID='nonogram',$=id=>document.getElementById(id);
  const KEY={game:`maeil-game.${ID}.game.v1`,stats:`maeil-game.${ID}.stats.v1`};
  let game=null,p=null,picker,mode='fill',selected=0,zoomed=false,paused=false,finished=false,errors=[];
  const label=s=>s.daily?`${M.dateLabel(s.daily)} 오늘의 도전`:G.DIFFICULTIES[s.difficulty].label;
  const loadGame=()=>{const s=M.read(KEY.game);return G.isValid(s)&&!G.isDone(s)?s:null;};
  const save=()=>{if(game&&!finished&&!G.isDone(game))M.write(KEY.game,game);};
  const allStats=()=>{const s=M.read(KEY.stats);return s&&typeof s==='object'&&!Array.isArray(s)?s:{};};
  const recordOK=r=>r&&['hints','checks','moves'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&Number.isSafeInteger(r.played)&&r.played>0;
  const better=(a,b)=>!recordOK(b)||a.hints<b.hints||(a.hints===b.hints&&a.checks<b.checks);
  const recordText=r=>`힌트 ${r.hints}회 · 오답 확인 ${r.checks}회`;
  const message=text=>{$('game-status').textContent=text;};
  const same=(a,b)=>a.join(',')===b.join(',');
  function screen(id){['start-screen','game-screen','result-screen'].forEach(k=>{$(k).hidden=k!==id;});window.scrollTo(0,0);}
  function renderStart(){
    const s=loadGame(),day=M.todayKey();paused=false;
    picker.setDaily(`${M.dateLabel(day)} · 모두 같은 5×5 그림`,M.dailyDone(ID,day));picker.refresh();
    $('continue-wrap').hidden=!s;$('start-screen').classList.toggle('has-continue',!!s);
    if(s)$('continue-info').textContent=`${label(s)} · ${s.size}×${s.size} · ${s.cells.filter(v=>v!==-1).length}칸 표시`;
    screen('start-screen');
  }
  function start(s){
    game=s;p=G.puzzle(s);mode='fill';selected=0;zoomed=false;paused=false;finished=false;errors=[];
    $('pause-overlay').hidden=true;M.markPlayed(ID);buildBoard();screen('game-screen');message('숫자만큼 연속으로 칠해요. 숫자 사이에는 한 칸 이상 비워요.');render();save();
  }
  function startDaily(){const day=M.todayKey(),s=loadGame();start(s?.daily===day?s:G.create('easy',{daily:day}));}
  function clue(numbers,axis,line){const el=document.createElement('div');el.className=`clue ${axis}`;el.dataset.line=line;el.setAttribute('aria-label',`${axis==='row'?'가로':'세로'} ${line+1}줄 힌트 ${numbers.join(', ')}`);numbers.forEach(n=>{const span=document.createElement('span');span.textContent=n;el.appendChild(span);});return el;}
  let buttons=[],rowClues=[],colClues=[];
  function buildBoard(){
    const n=game.size,board=$('board'),items=[],corner=document.createElement('div');corner.className='clue corner';corner.textContent='숫자 힌트';items.push(corner);
    board.style.setProperty('--size',n);board.style.setProperty('--row-count',Math.max(...p.rows.map(c=>c.length),2));board.style.setProperty('--col-count',Math.max(...p.cols.map(c=>c.length),2));
    rowClues=[];colClues=[];buttons=[];
    p.cols.forEach((c,i)=>{const el=clue(c,'column',i);colClues.push(el);items.push(el);});
    for(let r=0;r<n;r++){
      const el=clue(p.rows[r],'row',r);rowClues.push(el);items.push(el);
      for(let c=0;c<n;c++){
        const i=r*n+c,b=document.createElement('button');b.type='button';b.addEventListener('click',()=>edit(i));
        b.addEventListener('keydown',e=>{
          const delta={ArrowLeft:c>0?-1:0,ArrowRight:c<n-1?1:0,ArrowUp:r>0?-n:0,ArrowDown:r<n-1?n:0}[e.key];
          if(delta!==undefined){e.preventDefault();selected=i+delta;render();buttons[selected].focus();}
        });buttons.push(b);items.push(b);
      }
    }
    board.replaceChildren(...items);$('board-viewport').scrollLeft=0;$('board-viewport').scrollTop=0;
  }
  function render(){
    const n=game.size;$('play-area').inert=paused;$('home-btn').disabled=paused;$('pause-btn').disabled=paused;
    $('game-label').textContent=`${label(game)} · ${n}×${n}`;$('progress').textContent=`${game.cells.filter(v=>v===1).length}칸 칠함`;
    $('selected-info').textContent=`${Math.floor(selected/n)+1}행 ${selected%n+1}열 · ${mode==='fill'?'칠하기':mode==='cross'?'빈칸 표시':'지우기'}`;
    for(const [key,id] of [['fill','fill-btn'],['cross','cross-btn'],['erase','erase-btn']]){$(id).setAttribute('aria-pressed',String(mode===key));$(id).disabled=paused;}
    buttons.forEach((b,i)=>{const v=game.cells[i];b.className=`n-cell${v===1?' filled':v===0?' crossed':''}${i===selected?' selected':''}${errors.includes(i)?' error':''}${(i%n+1)%5===0?' major-right':''}${(Math.floor(i/n)+1)%5===0?' major-bottom':''}`;b.textContent=v===0?'×':'';b.disabled=paused;b.setAttribute('aria-label',`${Math.floor(i/n)+1}행 ${i%n+1}열, ${v===1?'칠함':v===0?'빈칸 표시':'미정'}${errors.includes(i)?', 오답':''}`);b.setAttribute('aria-pressed',String(v===1));});
    rowClues.forEach((el,r)=>{el.classList.toggle('met',same(G.clues(game.cells.slice(r*n,(r+1)*n)),p.rows[r]));el.classList.toggle('active',Math.floor(selected/n)===r);});
    colClues.forEach((el,c)=>{el.classList.toggle('met',same(G.clues(Array.from({length:n},(_,r)=>game.cells[r*n+c])),p.cols[c]));el.classList.toggle('active',selected%n===c);});
    $('board').classList.toggle('zoomed',zoomed);$('zoom-btn').setAttribute('aria-pressed',String(zoomed));$('zoom-btn').textContent=zoomed?'기본 크기':'판 크게';
    $('scroll-note').textContent=n>5||zoomed?'큰 판은 판 안에서 좌우·위아래로 밀어 보세요. 숫자 힌트는 가장자리에 남아요.':'숫자 0인 줄은 모두 비워요. × 표시는 풀이를 돕는 메모예요.';
    $('undo-btn').disabled=paused||!game.history.length;$('check-btn').disabled=paused;$('hint-btn').disabled=paused;$('zoom-btn').disabled=paused;
    $('help-counts').textContent=`힌트 ${game.hints}회 · 오답 확인 ${game.checks}회 · 시간 제한 없음`;
  }
  function edit(i){if(paused||finished||$('game-screen').hidden)return;selected=i;errors=[];if(G.mark(game,i,mode)){MaeilFx.play('tap');message(mode==='fill'?'가로와 세로 숫자를 함께 살펴보세요.':mode==='cross'?'비울 칸을 표시했어요.':'표시를 지웠어요.');if(G.isDone(game)){finish();return;}save();}render();buttons[i].focus({preventScroll:true});}
  function undo(){if(paused||finished||!G.undo(game))return;errors=[];message('방금 표시한 칸을 되돌렸어요. 힌트·오답 확인 횟수는 유지돼요.');save();render();}
  function pause(){if(!game||paused||finished||$('game-screen').hidden)return;paused=true;save();render();$('pause-overlay').hidden=false;$('resume-btn').focus();}
  function resume(){if(!paused)return;paused=false;$('pause-overlay').hidden=true;render();buttons[selected].focus();}
  function finish(){
    if(finished)return;finished=true;try{localStorage.removeItem(KEY.game);}catch{}
    const stats=allStats(),key=game.daily?'daily':game.difficulty,old=stats[key],best=better(game,old),record={hints:game.hints,checks:game.checks,moves:game.moves};
    stats[key]={...(best?record:old),played:recordOK(old)?old.played+1:1};M.write(KEY.stats,stats);
    if(game.daily)M.recordDaily(ID,game.daily);M.setSummary(ID,`${label(game)} · ${recordText(stats[key])}`);
    $('result-sub').textContent=`${label(game)} · ${game.size}×${game.size}`;$('picture-name').textContent=p.name;
    $('result-detail').textContent=recordText(game);$('result-best').textContent=`${best?'새 최고 기록':'내 최고'} · ${recordText(stats[key])}`;
    $('result-picture').style.setProperty('--size',game.size);$('result-picture').setAttribute('aria-label',`완성한 그림: ${p.name}`);
    $('result-picture').replaceChildren(...p.solution.map(v=>{const span=document.createElement('span');span.className=v?'ink':'';span.setAttribute('aria-hidden','true');return span;}));
    $('again-btn').textContent=game.daily?'오늘의 그림 다시':'새 그림 풀기';screen('result-screen');MaeilFx.celebrate({isBest:best,won:true});$('again-btn').focus();
  }
  M.bindSettingButtons();
  picker=MaeilStart.setup({id:ID,defaultKey:'easy',difficulties:Object.entries(G.DIFFICULTIES).map(([key,c])=>({key,label:c.label,detail:c.detail})),bestText:key=>recordOK(allStats()[key])?`내 최고 · ${recordText(allStats()[key])}`:'',onStart:key=>start(G.create(key)),onDaily:startDaily});
  $('continue-btn').addEventListener('click',()=>{const s=loadGame();s?start(s):renderStart();});$('home-btn').addEventListener('click',()=>{save();renderStart();});
  $('pause-btn').addEventListener('click',pause);$('resume-btn').addEventListener('click',resume);$('undo-btn').addEventListener('click',undo);
  for(const [key,id] of [['fill','fill-btn'],['cross','cross-btn'],['erase','erase-btn']])$(id).addEventListener('click',()=>{if(paused||finished)return;mode=key;render();message(`${key==='fill'?'칠하기':key==='cross'?'빈칸 표시':'지우기'}로 바꿨어요.`);});
  $('hint-btn').addEventListener('click',()=>{if(paused||finished)return;const h=G.hint(game);if(!h)return;selected=h.index;errors=[];message(`${Math.floor(h.index/game.size)+1}행 ${h.index%game.size+1}열: ${h.value?'칠할 칸':'빈칸'}이에요. ${h.reason}`);if(G.isDone(game)){finish();return;}render();save();buttons[selected].focus();});
  $('check-btn').addEventListener('click',()=>{if(paused||finished)return;game.checks++;errors=G.mistakes(game);message(errors.length?`표시한 칸 중 ${errors.length}곳이 달라요. 붉은 테두리와 ! 표시를 살펴보세요.`:'지금까지 표시한 칸에는 오답이 없어요. 계속 풀어 보세요.');render();save();});
  $('zoom-btn').addEventListener('click',()=>{if(paused||finished)return;zoomed=!zoomed;render();});
  $('again-btn').addEventListener('click',()=>game.daily?startDaily():start(G.create(game.difficulty)));$('result-home-btn').addEventListener('click',renderStart);
  $('share-btn').addEventListener('click',()=>M.share({title:'노노그램 — 매일게임',text:G.shareText(game),url:M.pageUrl('nonogram/')+(game.daily?'#daily':'')}));
  document.addEventListener('keydown',e=>{
    if(!game||finished||$('game-screen').hidden)return;
    if(paused){if(e.key==='Tab'){e.preventDefault();$('resume-btn').focus();}if(e.key==='Escape'){e.preventDefault();resume();}return;}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return;}
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
    if(e.key==='Escape'){e.preventDefault();pause();}
    const key={'1':'fill','2':'cross','3':'erase'}[e.key];if(key){e.preventDefault();mode=key;render();}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('pagehide',pause);window.addEventListener('pageshow',e=>{if(e.persisted)pause();});
  renderStart();MaeilStart.handleDailyLink(startDaily);M.registerOffline('../');
})();
