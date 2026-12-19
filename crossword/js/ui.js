(() => {
  const M=MaeilGame,G=Crossword,ID='crossword',$=id=>document.getElementById(id);
  const KEY={game:`maeil-game.${ID}.game.v1`,stats:`maeil-game.${ID}.stats.v1`};
  let game=null,p=null,entry=0,cell=0,paused=false,finished=false,wrong=[],picker,statsFrom='start-screen';
  const label=s=>s.daily?`${M.dateLabel(s.daily)} 오늘의 도전`:G.DIFFICULTIES[s.difficulty].label;
  const validRecord=r=>r&&['hints','checks','played'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.played>0;
  const stats=()=>{const x=M.read(KEY.stats);return x&&typeof x==='object'&&!Array.isArray(x)?x:{};};
  const loadGame=()=>{const s=M.read(KEY.game);return G.isValid(s)&&!G.isDone(s)?s:null;};
  const save=()=>{if(game&&!finished&&!G.isDone(game))M.write(KEY.game,game);};
  const message=text=>{$('game-status').textContent=text;};
  const direction=e=>`${e.number}${e.d?'세로 ↓':'가로 →'}`;
  function screen(id){['start-screen','game-screen','result-screen','stats-screen'].forEach(k=>{$(k).hidden=k!==id;});window.scrollTo(0,0);}
  function renderStart(){
    const saved=loadGame(),day=M.todayKey();paused=false;$('pause-overlay').hidden=true;picker.refresh();
    picker.setDaily(`${M.dateLabel(day)} · 같은 5낱말 · 모두 채우기`,M.dailyDone(ID,day));
    $('continue-wrap').hidden=!saved;$('start-screen').classList.toggle('has-continue',!!saved);
    if(saved)$('continue-info').textContent=`${label(saved)} · ${G.progress(saved)}/${G.getPuzzle(saved).entries.length}낱말`;
    screen('start-screen');
  }
  function selectEntry(index,focus=false){
    entry=(index+p.entries.length)%p.entries.length;
    const e=p.entries[entry];cell=e.cells.find(i=>!p.givens[i]&&!game.values[i])??e.cells.find(i=>!p.givens[i])??e.cells[0];
    $('word-input').value='';render();if(focus)$('answer-slots').children[e.cells.indexOf(cell)].focus({preventScroll:true});
  }
  function start(s){
    game=s;p=G.getPuzzle(s);finished=false;paused=false;wrong=[];$('pause-overlay').hidden=true;
    M.markPlayed(ID);screen('game-screen');selectEntry(p.entries.findIndex(e=>!G.solved(game,e))<0?0:p.entries.findIndex(e=>!G.solved(game,e)));
    message('단서를 읽고, 선택한 칸에 넣을 글자를 누르세요.');save();
  }
  function startDaily(){const day=M.todayKey(),saved=loadGame();start(saved?.daily===day?saved:G.create('normal',{daily:day}));}
  function chooseCell(i){
    if(paused||finished)return;
    const matching=p.entries.map((e,j)=>e.cells.includes(i)?j:-1).filter(j=>j>=0);
    if(!matching.length)return;
    if(cell===i&&matching.length>1)entry=matching[(matching.indexOf(entry)+1)%matching.length];
    else if(!matching.includes(entry))entry=matching[0];
    cell=i;$('word-input').value='';render();
    message(`${direction(p.entries[entry])} · ${p.givens[i]?'처음부터 주어진 글자예요. 다른 빈칸을 골라 보세요.':'넣을 글자를 아래에서 고르세요.'}`);
  }
  function button(text,cls,handler){const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls;b.addEventListener('click',handler);return b;}
  function render(){
    const e=p.entries[entry];$('play-area').inert=paused;
    $('home-btn').disabled=paused;$('pause-btn').disabled=paused;
    $('game-label').textContent=label(game);$('progress').textContent=`${G.progress(game)} / ${p.entries.length}낱말`;
    $('theme').textContent=p.title;$('board').style.setProperty('--cols',p.cols);
    $('board').replaceChildren(...p.solution.map((ch,i)=>{
      if(ch===null){const blank=document.createElement('span');blank.className='cell block';blank.setAttribute('aria-hidden','true');return blank;}
      const b=button('',`cell${p.givens[i]?' given':''}${e.cells.includes(i)?' in-word':''}${cell===i?' selected':''}${wrong.includes(i)?' error':''}`,()=>chooseCell(i));
      const num=p.entries.find(w=>w.cells[0]===i)?.number;
      if(num){const small=document.createElement('small');small.textContent=num;b.append(small);}
      const char=document.createElement('span');char.textContent=game.values[i]||'·';b.append(char);
      if(wrong.includes(i)){const mark=document.createElement('small');mark.className='error-mark';mark.textContent='!';b.append(mark);}
      b.setAttribute('aria-label',`${Math.floor(i/p.cols)+1}행 ${i%p.cols+1}열${num?`, ${num}번 시작`:''}, ${game.values[i]||'빈칸'}${p.givens[i]?', 주어진 글자':''}${wrong.includes(i)?', 오답':''}`);
      b.setAttribute('aria-pressed',String(cell===i));b.disabled=paused;return b;
    }));
    $('clue-heading').textContent=direction(e);$('active-clue').textContent=`${e.clue} (${e.answer.length}글자)`;
    $('answer-slots').replaceChildren(...e.cells.map((i,k)=>{
      const b=button(game.values[i]||'·',`answer-slot${i===cell?' selected':''}${p.givens[i]?' given':''}`,()=>{if(paused||finished)return;cell=i;render();});
      b.setAttribute('aria-label',`${k+1}번째 글자 ${game.values[i]||'빈칸'}${p.givens[i]?', 주어진 글자':''}`);b.setAttribute('aria-pressed',String(cell===i));b.disabled=paused;return b;
    }));
    $('letter-choices').replaceChildren(...G.choices(game,entry).map(ch=>{const b=button(ch,'letter-choice',()=>enter(ch));b.disabled=paused||!!p.givens[cell];return b;}));
    $('clue-list').replaceChildren(...p.entries.map((w,j)=>{
      const b=button('',`clue-button${entry===j?' selected':''}${G.solved(game,w)?' done':''}`,()=>{if(!paused&&!finished){selectEntry(j,true);message(`${direction(w)} · ${w.answer.length}글자를 채워 보세요.`);$('active-clue').scrollIntoView?.({block:'nearest',behavior:'auto'});}});
      const title=document.createElement('b');title.textContent=`${G.solved(game,w)?'✓ ':''}${direction(w)} · ${w.answer.length}글자`;
      const clue=document.createElement('span');clue.textContent=w.clue;b.append(title,clue);b.setAttribute('aria-pressed',String(entry===j));b.disabled=paused;return b;
    }));
    $('erase-btn').disabled=paused||!!p.givens[cell]||!game.values[cell];$('undo-btn').disabled=paused||!game.history.length;
    ['hint-btn','check-btn','prev-btn','next-btn'].forEach(k=>{$(k).disabled=paused;});
    $('word-input').disabled=paused;$('hint-info').textContent=`힌트 ${game.hints}회 · 확인 ${game.checks}회`;
  }
  function afterChange(text){wrong=[];$('word-input').value='';if(G.isDone(game)){finish();return;}render();save();message(text);$('answer-slots').children[p.entries[entry].cells.indexOf(cell)].focus({preventScroll:true});}
  function enter(ch){
    if(paused||finished||!G.write(game,cell,ch))return;
    const e=p.entries[entry],pos=e.cells.indexOf(cell),ordered=[...e.cells.slice(pos+1),...e.cells.slice(0,pos)];
    const next=ordered.find(i=>!p.givens[i]&&!game.values[i]);if(next!==undefined)cell=next;
    MaeilFx.play('tap');afterChange(G.solved(game,e)?'이 낱말을 완성했어요! 다음 단서를 골라 보세요.':'글자를 넣었어요. 다른 칸도 채워 보세요.');
  }
  function pause(){if(!game||finished||paused||$('game-screen').hidden)return;paused=true;save();render();$('pause-overlay').hidden=false;$('resume-btn').focus();}
  function resume(){paused=false;$('pause-overlay').hidden=true;render();$('pause-btn').focus();}
  function finish(){
    if(finished)return;finished=true;try{localStorage.removeItem(KEY.game);}catch{}
    const all=stats(),key=game.daily?'daily':game.difficulty,old=all[key];
    const best=!validRecord(old)||game.hints<old.hints||(game.hints===old.hints&&game.checks<old.checks);
    all[key]={hints:best?game.hints:old.hints,checks:best?game.checks:old.checks,played:validRecord(old)?old.played+1:1};M.write(KEY.stats,all);
    if(game.daily)M.recordDaily(ID,game.daily);
    M.setSummary(ID,`${game.daily?'도전':G.DIFFICULTIES[game.difficulty].label} 최고 · 힌트 ${all[key].hints}회 · 확인 ${all[key].checks}회`);
    $('result-sub').textContent=`${label(game)} · ${p.title}`;$('result-score').textContent=`${p.entries.length} / ${p.entries.length}`;
    $('result-detail').textContent=`힌트 ${game.hints}회 · 오답 확인 ${game.checks}회`;
    $('result-best').textContent=`${best?'새 최고 기록':'내 최고'} · 힌트 ${all[key].hints}회 · 확인 ${all[key].checks}회`;
    $('review-list').replaceChildren(...p.entries.map(e=>{const li=document.createElement('li'),title=document.createElement('strong'),text=document.createElement('span');title.textContent=`${direction(e)} · ${e.answer}`;text.textContent=e.explanation;li.append(title,text);return li;}));
    // 해설을 바로 읽을 수 있게 색종이 없이 축하하고, 화면 맨 위에 초점을 둔다.
    $('again-btn').textContent=game.daily?'오늘의 도전 다시':'새 낱말판';screen('result-screen');MaeilFx.celebrate({won:true});$('result-title').focus({preventScroll:true});
  }
  function showStats(from){
    statsFrom=from;const all=stats();
    $('stats-list').replaceChildren(...[...Object.entries(G.DIFFICULTIES).map(([key,v])=>[key,v.label]),['daily','오늘의 도전']].map(([key,title])=>{
      const li=document.createElement('li'),b=document.createElement('strong'),text=document.createElement('span'),r=all[key];b.textContent=title;
      text.textContent=validRecord(r)?`${r.played}판 완료 · 최고 힌트 ${r.hints}회 · 확인 ${r.checks}회`:'아직 완료한 판이 없어요';li.append(b,text);return li;
    }));screen('stats-screen');$('stats-title').focus({preventScroll:true});
  }
  M.bindSettingButtons();
  picker=MaeilStart.setup({id:ID,defaultKey:'normal',difficulties:Object.entries(G.DIFFICULTIES).map(([key,v])=>({key,label:v.label,detail:v.detail})),bestText:key=>{const r=stats()[key];return validRecord(r)?`내 최고 · 힌트 ${r.hints}회 · 확인 ${r.checks}회`:'';},onStart:key=>start(G.create(key)),onDaily:startDaily});
  $('continue-btn').addEventListener('click',()=>{const s=loadGame();s?start(s):renderStart();});
  $('home-btn').addEventListener('click',()=>{save();renderStart();});$('pause-home-btn').addEventListener('click',renderStart);
  $('pause-btn').addEventListener('click',pause);$('resume-btn').addEventListener('click',resume);
  $('prev-btn').addEventListener('click',()=>{if(!paused&&!finished)selectEntry(entry-1,true);});$('next-btn').addEventListener('click',()=>{if(!paused&&!finished)selectEntry(entry+1,true);});
  $('erase-btn').addEventListener('click',()=>{if(!paused&&!finished&&G.write(game,cell,''))afterChange('선택한 칸을 지웠어요. 교차하는 낱말도 함께 바뀌어요.');});
  $('undo-btn').addEventListener('click',()=>{if(!paused&&!finished&&G.undo(game))afterChange('직전 입력을 되돌렸어요. 힌트와 확인 횟수는 유지돼요.');});
  $('hint-btn').addEventListener('click',()=>{if(paused||finished)return;const i=G.hint(game,entry);if(i<0)return;if(!p.entries[entry].cells.includes(i))entry=p.entries.findIndex(e=>e.cells.includes(i));cell=i;afterChange('한 칸의 정답을 채웠어요. 되돌리기로 취소할 수 있어요.');});
  $('check-btn').addEventListener('click',()=>{if(paused||finished)return;wrong=G.check(game);render();save();message(wrong.length?`입력한 글자 중 ${wrong.length}칸이 달라요. ! 표시를 보고 고쳐 보세요.`:'입력한 글자는 모두 맞아요. 아직 빈칸은 확인하지 않아요.');});
  $('word-form').addEventListener('submit',e=>{e.preventDefault();if(paused||finished)return;const value=$('word-input').value;if(G.writeWord(game,entry,value))afterChange('낱말을 넣었어요. 교차하는 단서와도 맞는지 살펴보세요.');else message(`주어진 글자에 맞게 한글 ${p.entries[entry].answer.length}글자를 넣어 주세요. 같은 입력은 바뀌지 않아요.`);});
  $('stats-btn').addEventListener('click',()=>showStats('start-screen'));$('result-stats-btn').addEventListener('click',()=>showStats('result-screen'));
  $('stats-close-btn').addEventListener('click',()=>{if(statsFrom==='start-screen')renderStart();else{screen(statsFrom);$('result-title').focus({preventScroll:true});}});
  $('again-btn').addEventListener('click',()=>game.daily?startDaily():start(G.create(game.difficulty)));$('result-home-btn').addEventListener('click',renderStart);
  $('share-btn').addEventListener('click',()=>M.share({title:'가로세로 낱말퍼즐 — 매일게임',text:G.shareText(game),url:M.pageUrl('crossword/')+(game.daily?'#daily':'')}));
  document.addEventListener('keydown',e=>{
    if(!game||finished||$('game-screen').hidden||e.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();paused?resume():pause();return;}
    if(paused||e.target?.tagName==='INPUT')return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(G.undo(game))afterChange('직전 입력을 되돌렸어요. 힌트와 확인 횟수는 유지돼요.');return;}
    const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
    if(offset){e.preventDefault();const cells=p.entries[entry].cells;cell=cells[(cells.indexOf(cell)+offset+cells.length)%cells.length];render();$('answer-slots').children[cells.indexOf(cell)].focus({preventScroll:true});}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('pagehide',pause);window.addEventListener('pageshow',e=>{if(e.persisted)pause();});
  renderStart();MaeilStart.handleDailyLink(startDaily);M.registerOffline('../');
})();
