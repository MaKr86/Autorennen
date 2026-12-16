import {attachTrack,colors,moveDuration} from './track.js';
import {sceneAudio} from './show.js';
import {beginRace,arrivalTime,rollTurn,roomKey} from './race.mjs';
const get=id=>document.getElementById(id);
const codeFromUrl=new URL(location.href).searchParams.get('lobby');
let code=/^[a-f0-9]{16}$/.test(codeFromUrl??'')?codeFromUrl:null;
const key=()=> 'kurvenpokal:'+code;
const read=()=>{try{return localStorage.getItem(key());}catch{return null;}};
let token=code?read():null, room=null, busy=false, action=null;
let solo=false, soloTimer=0;
function saved(key,fallback){
  try{return JSON.parse(localStorage.getItem('gp:'+key))??fallback;}catch{return fallback;}
}
function save(key,value){
  try{localStorage.setItem('gp:'+key,JSON.stringify(value));}catch{}
}
const settings={motion:saved('motion',true)};
let audio,output,musicBus,bar=0,nextBar=0;
let musicEnabled=saved('backgroundMusic',true);
function note(freq,end,duration,volume,type='sine',delay=0){
  if(!audio||audio.state!=='running')return;
  const start=audio.currentTime+delay;
  const oscillator=audio.createOscillator(),gain=audio.createGain();
  oscillator.type=type;
  oscillator.frequency.setValueAtTime(freq,start);
  oscillator.frequency.exponentialRampToValueAtTime(end,start+duration);
  gain.gain.setValueAtTime(.0001,start);
  gain.gain.exponentialRampToValueAtTime(volume,start+.009);
  gain.gain.setValueAtTime(volume*.69,start+duration*.42);
  gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  oscillator.connect(gain).connect(output);
  oscillator.start(start);oscillator.stop(start+duration+.01);
}
function impact(delay,duration,frequency){
  if(!audio||audio.state!=='running')return;
  const start=audio.currentTime+delay;
  const buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*duration),audio.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  const noise=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
  noise.buffer=buffer;
  filter.type='bandpass';filter.frequency.value=frequency;
  filter.Q.value=duration>.2?5:1;
  gain.gain.setValueAtTime(.17,start);
  gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  noise.connect(filter).connect(gain).connect(output);
  noise.start(start);
}
// A hard plastic edge, short board resonance and secondary corner contacts.
function diceRoll(count){
  if(audio?.state!=='running')return;
  const rate=audio.sampleRate;
  const buffer=audio.createBuffer(2,Math.ceil(rate*1.38),rate);
  function click(time,power,pitch,pan){
    const first=Math.floor(time*rate);
    const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
    const modes=[[219,34,.21],[453,54,.17],[1250,92,.18],[2630,169,.29],[4380,240,.16]];
    for(let i=0;i<rate*.09;i++){
      const t=i/rate;
      let v=(Math.random()*2-1)*Math.exp(-520*t)*.46;
      for(const [hz,decay,gain] of modes){
        v+=gain*Math.sin(2*Math.PI*hz*(hz<500?1:pitch)*t)*Math.exp(-t*decay);
      }
      left[first+i]+=v*power*(1-pan);
      right[first+i]+=v*power*(1+pan);
    }
  }
  for(let i=0;i<count;i++){
    const pan=(i-(count-1)/2)*.24;
    for(const [offset,strength] of [[.343,.51],[.686,.33],[1.03,.22],[1.083,.095],[1.115,.05]]){
      const time=offset+i*.075+Math.random()*.011;
      const pitch=.88+Math.random()*.26;
      click(time,strength,pitch,pan);
      click(time+.006+Math.random()*.018,strength*.46,pitch*1.08,pan);
    }
  }
  const roll=audio.createBufferSource();
  roll.buffer=buffer;roll.connect(output);roll.start();
}
function sound(move){
  diceRoll(move.dice.length);
  if(move.from!==move.to){
    note(69,174,1.3,.047,'sawtooth',1.64);
    impact(1.75,.48,1400);
    note(990,350,.38,.032,'sine',move.passed?.length?2.36:1.75);
  }
  if(move.event&&audio?.state==='running'){
    const samples=sceneAudio(move);
    const clip=audio.createBuffer(1,samples.length,24000);
    clip.copyToChannel(samples,0);
    const source=audio.createBufferSource();
    source.buffer=clip;
    source.connect(output);
    source.start(audio.currentTime+arrivalTime(move)/1000);
  }
  if(move.rank)[392,494,587,784].forEach((n,i)=>note(n,n,.48,.07,'triangle',2.65+i*.14));
}
function unlock(){
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context)return;
  if(!audio||audio.state==='closed'){
    audio=new Context();
    const limiter=audio.createDynamicsCompressor();
    limiter.threshold.value=-14;
    limiter.ratio.value=5;
    output=audio.createGain();
    output.gain.value=1.35;
    musicBus=audio.createGain();
    musicBus.gain.value=musicEnabled ? .18 : 0;
    musicBus.connect(output);
    nextBar=0;
    output.connect(limiter).connect(audio.destination);
    if(navigator.audioSession){
      try{navigator.audioSession.type='playback';}catch{}
    }
  }
  if(audio.state!=='running')audio.resume().catch(()=>{});
}
for(const event of ['pointerdown','pointerup','touchend','click','keydown']){
  document.addEventListener(event,unlock,{capture:true,passive:true});
}
document.addEventListener('visibilitychange',()=>{
  if(audio&&!document.hidden)unlock();
});
// Soft electric piano with a short overtone and a longer fundamental.
function keyTone(midi,time,duration,level){
  const hz=440*2**((midi-69)/12);
  for(const [ratio,volume,length] of [[1,level,duration],[2.003,level*.18,duration*.38]]){
    const osc=audio.createOscillator(),env=audio.createGain();
    osc.frequency.value=hz*ratio;
    env.gain.setValueAtTime(0,time);
    env.gain.linearRampToValueAtTime(volume,time+.045);
    env.gain.exponentialRampToValueAtTime(.00001,time+length);
    osc.connect(env).connect(musicBus);
    osc.start(time);osc.stop(time+length);
  }
}
const chords=[
  [41,52,57,60,67],[43,53,57,62,69],[40,50,55,59,67],[45,55,60,64,72],
  [38,53,57,60,65],[43,53,59,62,69],[36,52,55,59,64],[36,52,57,62,67],
  [45,52,55,60,71],[40,50,55,59,67],[41,52,57,60,69],[36,52,55,62,67],
  [38,53,57,60,64],[43,53,57,62,65],[40,52,55,59,67],[45,52,55,60,64]
];
const phrases=[[0,2,3],[],[3,1],[2,1,0],[1],[],[3,2],[0],[2,3],[1,0],[],[3,1,2],[2,0],[1],[],[0,2]];
setInterval(()=>{
  if(audio?.state!=='running'||!musicEnabled||document.hidden||audio.currentTime+.18<nextBar)return;
  const at=Math.max(audio.currentTime+.025,nextBar);
  const chord=chords[bar%16],beat=.76;
  keyTone(chord[0],at,2.7,.065);
  for(let j=1;j<=3;j++)keyTone(chord[j],at+.05*j,3.35,.032);
  const phrase=phrases[(bar+Math.floor(bar/16)*5)%16];
  phrase.forEach((degree,i)=>{
    const start=[.65,1.9,2.65][i]+(bar%3===0?.37:0);
    keyTone(chord[degree+1]+(degree<2?12:0),at+start*beat,1.85,.039);
  });
  nextBar=at+beat*4;
  bar++;
},100);
function showMusic(){
  get('music').textContent='Musik · '+(musicEnabled?'An':'Aus');
  get('music').setAttribute('aria-pressed',String(musicEnabled));
}
get('music').onclick=()=>{
  musicEnabled=!musicEnabled;
  save('backgroundMusic',musicEnabled);
  if(musicBus)musicBus.gain.setTargetAtTime(musicEnabled ? .18 : 0,audio.currentTime,.025);
  showMusic();
};
showMusic();
function showMotion(){
  get('motion').textContent='Animationen · '+(settings.motion?'An':'Aus');
  get('motion').setAttribute('aria-pressed',String(settings.motion));
}
get('motion').onclick=()=>{
  settings.motion=!settings.motion;
  save('motion',settings.motion);
  showMotion();
};
showMotion();
const remembered=saved('lobbies',[]);
if(!code){
  for(const entry of remembered){
    const button=document.createElement('button');
    button.className='quiet';button.textContent=entry.title;
    button.onclick=()=>{
      get('title').value=entry.title;
      get('entry').requestSubmit();
    };
    get('bookmarks').append(button);
  }
}else{
  get('title').hidden=true;
  get('modeLabel').hidden=true;
}
get('name').value=saved('driver','Tom');
function remember(next){
  if(!next.title)return;
  save('lobbies',[{title:next.title,code:next.code},...remembered.filter(item=>item.code!==next.code)].slice(0,8));
}
async function shareLink(url){
  get('shareStatus').textContent='';
  try{
    if(navigator.share)await navigator.share({title:'Kurvenpokal',url});
    else{await navigator.clipboard.writeText(url);get('shareStatus').textContent='Link kopiert.';}
  }catch(e){if(e.name!=='AbortError')window.prompt('Link kopieren',url);}
}
get('shareGame').onclick=()=>shareLink(new URL('/',location.href).href);
get('shareLobby').onclick=()=>shareLink(invite());

settings.onField=(move,name,title,rule)=>{
  get('stage').textContent=name+' · Nr. '+move.event+' · '+(move.landed*50).toLocaleString('de-DE')+' m';
  get('status').textContent=title;
  get('detail').textContent=rule;
};
const track=attachTrack(get('board'),settings);
const notice=message=>{get('notice').textContent=message;};
const invite=()=>{const u=new URL('/',location.href);u.searchParams.set('lobby',code);return u.href;};
if(code){
  get('solo').hidden=true;
  get('inviteLabel').textContent='DU BIST EINGELADEN';
  get('welcomeTitle').textContent='Bereit für die Alpenrunde?';
  get('welcomeText').textContent='Gib deinen Fahrernamen ein, um der Lobby beizutreten.';
  get('enter').textContent='Lobby beitreten';
}
get('rules').onclick=()=>get('help').showModal();
get('back3d').onclick=()=>get('view').click();
get('mini').onclick=()=>get('view').click();
get('view').onclick=()=>{
  const overview=track.toggle();
  get('back3d').hidden=!overview;
  document.body.classList.toggle('overview',overview);
};
for(const id of ['center','near','far']){
  get(id).addEventListener('click',()=>{
    if(document.body.classList.contains('overview'))get('view').click();
  });
}
async function request(path,body,credential=token){
  const response=await fetch(path,{method:body?'POST':'GET',headers:{
    ...(credential?{'X-Player':credential}:{}),...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(7000)});
  const data=await response.json().catch(()=>({error:'Der Spielserver ist gerade nicht erreichbar.'}));
  if(!response.ok)throw Object.assign(new Error(data.error),{status:response.status});
  return data;
}
let revealTimer,unlockTimer,animating=false;
function render(next){
  if(room&&room.version>=next.version)return;
  clearTimeout(revealTimer);
  clearTimeout(unlockTimer);
  const move=(room||next.rollAfter>Date.now())?next.last:null;
  const winner=next.players.findIndex(p=>p.rank===1);
  settings.racing=next.phase==='race';
  const focus=next.phase==='finished'&&winner>=0?winner:next.turn;
  if(move)sound(move);
  if(move&&(settings.motion||move.event)){
    animating=true;
    track.update(next.players,move,focus);
    get('action').disabled=true;
    get('dice').hidden=true;
    get('event').hidden=true;
    get('detail').textContent='Die Würfel rollen …';
    revealTimer=setTimeout(()=>{
      paint(next);
      if(move.event){
        get('status').textContent=next.players[move.seat].name+' fährt …';
        get('detail').textContent=(move.landed-move.from)*50+' m bis zum Ereignisfeld';
        get('action').hidden=true;
      }
    },1270);
    unlockTimer=setTimeout(()=>{
      animating=false;
      if(move.event)paint(next);
      get('action').disabled=busy;
    },moveDuration(move));
  }else{
    animating=false;
    paint(next);
    track.update(next.players,move,focus);
  }
}
function paint(next){
  if(room&&room.version>next.version)return;
  const changed=room?.version!==next.version;
  if(next.phase==='lobby'){
    if(room?.phase!=='lobby'){remember(next);pulse=Date.now();}
    if(room?.phase!=='lobby')get('mode').value=next.mode||'quick';
    get('modeLabel').hidden=false;
    get('raceMode').append(get('modeLabel'));
  }
  get('raceMode').hidden=next.phase!=='lobby';
  if(room&&room.phase!=='lobby'&&next.phase==='lobby'){
    track.reset();
    notice('');
  }
  room=next;
  get('welcome').hidden=true;get('race').hidden=false;
  const stage={lobby:'RENNLOBBY',race:'RENNEN LÄUFT',finished:'ZIELEINLAUF'}[next.phase];
  get('stage').textContent=solo?'SOLO · '+stage:stage;
  const me=next.players.find(p=>p.you), turn=next.players[next.turn];
  const button=get('action');
  action=null;
  if(next.phase==='lobby'){
    get('status').textContent=next.title||'Startaufstellung';
    get('detail').textContent=next.players.length<2?'Warte auf mindestens eine weitere Person.':'Alle da? Jeder kann das Rennen starten.';
    if(next.players.length>=2){action='start';button.textContent='Rennen starten';}
  }else if(next.phase==='race'){
    get('status').textContent=turn.you?'Du bist dran':turn.name+' ist dran';
    const opening=next.order?.at(-1)?.map(r=>next.players[r.seat].name+' '+r.total).join(' · ');
    get('detail').textContent=next.last?next.players[next.last.seat].name+' · '+next.last.message:'Startwurf · '+(opening||'Bereit');
    const hint=turn.sixes<2?'Start · '+turn.sixes+'/2 Sechsen':(next.count||3)+' Würfel · '+(next.pending||0)*50+' m gesammelt';
    get('stage').textContent=(next.mode==='classic'?'KLASSISCH':'SCHNELL')+'  /  '+hint;
    if(turn.you){action='roll';button.textContent=next.pending?'Weiterwürfeln':'Würfeln';}
  }else{
    const winner=next.players.find(p=>p.rank===1)||next.players[next.last.seat];
    get('status').textContent=winner.you?'Du gewinnst!':winner.name+' gewinnt!';
    get('detail').textContent='Zieleinlauf · Kasse '+(next.pot||0)+' Marken';
    if(me){action='again';button.textContent=solo?'Noch einmal spielen':'Neue Runde vorbereiten';}
  }
  button.hidden=!action;button.disabled=busy||animating;
  get('copy').hidden=solo||next.phase!=='lobby';

  if(next.phase!=='lobby')get('share').hidden=true;
  const dice=get('dice');
  dice.hidden=!next.last;
  if(changed){
    dice.textContent=next.last?'Wurf   '+next.last.dice.join('   ·   '):'';
    get('players').replaceChildren(...next.players.map(p=>{
      const li=document.createElement('li'),dot=document.createElement('i'),name=document.createElement('span'),position=document.createElement('span');
      li.classList.toggle('active',next.phase==='race'&&next.turn===p.seat);
      dot.style.backgroundColor=colors[p.seat];name.textContent=p.name+(p.bot?' (CPU)':p.you&&p.name!=='Du'?' (du)':'');
      position.textContent=next.phase==='lobby'?(p.seat===0?'Gastgeber':'Bereit'):p.rank?'Platz '+p.rank:p.wait?'Wartet':p.skip?p.skip+'× Pause':p.sixes<2?p.sixes+'/2 Sechsen':p.position*50+' m';
      if(next.phase!=='lobby'&&p.paid)position.textContent+=' · −'+p.paid;
      li.append(dot,name,position);return li;
    }));
    const current=get('players').querySelector('.active');
    if(current)get('players').scrollLeft=current.offsetLeft-get('players').offsetLeft;

    const event=get('event');
    event.hidden=!!next.last?.event||(!next.last?.skipped?.length&&!next.last?.passed?.length);
    if(!event.hidden){
      event.textContent=next.last.skipped?.length?next.last.skipped.map(name=>name+' setzt aus.').join(' '):'Platz da! '+next.players[next.last.seat].name+' überholt.';
      event.getAnimations().forEach(animation=>animation.cancel());
      event.animate([{opacity:0,transform:'translateY(-16px)'},{opacity:1,transform:'none',offset:.1},{opacity:1,offset:.87},{opacity:0}],{duration:3500,fill:'forwards'});
    }
  }
}
function startSolo(){
  const name=get('name').value.trim().slice(0,22)||'Tom';
  save('driver',name);
  const players=[
    {name,seat:0,position:0,you:true},
    {name:'Mika',seat:1,position:0,bot:true},
    {name:'Robin',seat:2,position:0,bot:true}
  ];
  solo=true;
  room=null;
  track.reset();
  notice('');
  const race={players,version:0,mode:get('mode').value};
  beginRace(race);
  render(race);
  if(players[race.turn].bot)soloTimer=setTimeout(soloRoll,1300);
  else get('action').focus();
}
function soloRoll(){
  if(!solo)return;
  if(get('menu').open){
    soloTimer=setTimeout(soloRoll,250);
    return;
  }
  const next=structuredClone(room);
  rollTurn(next);
  next.version++;
  busy=true;
  render(next);
  const duration=settings.motion||next.last.event?moveDuration(next.last):0;
  soloTimer=setTimeout(()=>{
    busy=false;
    if(room.phase==='race'&&room.players[room.turn].bot)soloRoll();
    else{
      get('action').disabled=false;
      if(document.activeElement===document.body)get('action').focus();
    }
  },duration+450);
}
const root=document.documentElement;
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function isFull(){return !!(document.fullscreenElement||document.webkitFullscreenElement);}
function updateScreen(){
  const full=isFull();
  get('full').hidden=standalone||(!full&&matchMedia('(display-mode: fullscreen)').matches);
  get('full').textContent=full?'⛶ Verkleinern':'⛶ Vollbild';
  get('full').ariaLabel=get('full').title=full?'Vollbild verlassen':'Vollbild';
  get('full').setAttribute('aria-pressed',String(full));
}
function explainScreen(){
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
  get('screenInfo').textContent=ios?
    'Öffne das Spiel in Safari. Wähle „Teilen“ und „Zum Home-Bildschirm“. Aktiviere „Als Web-App öffnen“, falls angeboten, und starte das Spiel über das neue Symbol.':
    'Öffne den Spiellink direkt in Chrome. Wähle im Browsermenü „Zum Startbildschirm hinzufügen“ und dann „Installieren“, falls angeboten. Am Computer kannst du auch F11 drücken.';
  if(!get('screenHelp').open)get('screenHelp').showModal();
}
function showInstallHint(){
  if(!saved('seenInstallHint',false)){
    save('seenInstallHint',true);
    explainScreen();
  }
}
async function enterScreen(manual=false){
  if(isFull()||standalone)return;
  try{
    if(root.requestFullscreen){
      try{await root.requestFullscreen({navigationUI:'hide'});}
      catch(error){
        if(!navigator.userActivation?.isActive)throw error;
        await root.requestFullscreen();
      }
    }
    else if(root.webkitRequestFullscreen)await root.webkitRequestFullscreen();
    else if(manual)explainScreen();
    else showInstallHint();
  }catch{if(manual)explainScreen();else showInstallHint();}
  updateScreen();
}
get('solo').onclick=()=>{if(!busy){enterScreen();startSolo();}};
const menu=get('menu');
let destination=null;
function showOptions(){
  get('options').hidden=false;
  get('confirm').hidden=true;
  get('menuError').textContent='';
  get('shareLobby').hidden=solo||!code;
  get('shareStatus').textContent='';
  get('resume').textContent=room?'Weiterspielen':'Schließen';
  get('home').hidden=!room&&!code;
  get('home').textContent=solo?'Spiel beenden · Zur Startseite':room?'Spiel verlassen · Zur Startseite':'Zur Startseite';
  get('lobby').hidden=!room||solo||room.phase==='lobby'||(!room.title&&!room.players[0]?.you);
}
function openMenu(){
  showOptions();
  menu.showModal();
}
get('openMenu').onclick=openMenu;
document.querySelector('.brand').onclick=event=>{
  if(room){event.preventDefault();openMenu();}
};
get('resume').onclick=()=>menu.close();
get('no').onclick=showOptions;
function confirmExit(target){
  if(!room){location.replace('/');return;}
  destination=target;
  get('options').hidden=true;
  get('confirm').hidden=false;
  const abort=target==='lobby';
  get('question').textContent=abort?'Alle kehren zur Lobby zurück. Der Einladungslink bleibt gültig.':
    solo?'Dein Solorennen endet. Der Spielstand geht verloren.':
    room.phase==='race'&&room.players.length===2?'Du steigst aus. Die andere Person kehrt in die Lobby zurück.':
    'Du gibst deinen Platz frei und kehrst zur Startseite zurück.';
  get('yes').textContent=abort?(room.phase==='race'?'Rennen für alle abbrechen':'Zur Lobby'):solo?'Spiel beenden':'Spiel verlassen';
  get('no').focus();
}
get('home').onclick=()=>confirmExit('home');
get('lobby').onclick=()=>confirmExit('lobby');
get('yes').onclick=async()=>{
  if(solo){
    clearTimeout(soloTimer);
    location.replace('/');
    return;
  }
  const leave=destination==='home';
  get('yes').disabled=true;
  try{
    const command=leave?'leave':room.phase==='finished'?'again':'abort';
    const data=await request('/api/room/'+code,{action:command,version:room.version});
    if(leave){
      try{localStorage.removeItem(key());}catch{}
      location.replace('/');
    }else{
      render(data.room);
      menu.close();
    }
  }catch(e){
    showOptions();
    get('menuError').textContent=e.message;
  }finally{get('yes').disabled=false;}
};
get('entry').onsubmit=async event=>{
  event.preventDefault();
  enterScreen();
  if(busy)return;
  busy=true;get('enter').disabled=true;notice('');
  try{
    const name=get('name').value;
    const title=get('title').value.trim(),mode=get('mode').value;
    let credential=token;
    if(!code&&title){
      const target=await roomKey(title);
      try{credential=localStorage.getItem('kurvenpokal:'+target);}catch{}
    }
    const data=await request(code?'/api/room/'+code:'/api/rooms',{action:'join',name,title,mode},credential);
    save('driver',name);
    code=data.room.code;token=data.token;
    try{localStorage.setItem(key(),token);}catch{}
    history.replaceState(null,'',invite());
    render(data.room);
  }catch(e){notice(e.message);}
  finally{busy=false;get('enter').disabled=false;if(room)get('action').disabled=false;}
};
get('action').onclick=async()=>{
  if(!action||busy||animating)return;
  if(action==='start'||action==='again')enterScreen();
  if(solo){
    if(action==='again')startSolo();
    else soloRoll();
    return;
  }
  busy=true;get('action').disabled=true;notice('');
  try{
    const next=(await request('/api/room/'+code,{action,version:room.version,mode:get('mode').value})).room;
    render(next);
    if(next.last&&(settings.motion||next.last.event))await new Promise(resolve=>setTimeout(resolve,moveDuration(next.last)));
  }
  catch(e){notice(e.message);}
  finally{busy=false;get('action').disabled=false;}
};
get('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(invite());notice('Einladungslink kopiert.');}
  catch{const share=get('share');share.value=invite();share.hidden=false;share.select();notice('Der Einladungslink ist markiert.');}
};
let pulse=0;
async function refresh(){
  try{
    if(token&&code&&!busy&&!animating){
      const heartbeat=room?.phase==='lobby'&&room.title&&Date.now()-pulse>30000;
      if(heartbeat)pulse=Date.now();
      const data=await request('/api/room/'+code,heartbeat?{action:'pulse',version:room.version}:undefined);
      const next=heartbeat?data.room:data;
      if(!busy&&!animating&&(!room||next.version>room.version))render(next);
      if(get('notice').dataset.connection){notice('');delete get('notice').dataset.connection;}
    }
  }catch(e){
    if(e.status===403||e.status===404){token=null;room=null;get('welcome').hidden=false;get('race').hidden=true;notice(e.message);}
    else if(!busy){get('notice').dataset.connection='1';notice('Verbindung unterbrochen. Der Browser versucht es erneut.');}
  }finally{setTimeout(refresh,650);}
}
refresh();
get('full').onclick=async()=>{
  if(!isFull())return enterScreen(true);
  if(document.exitFullscreen)await document.exitFullscreen();
  else document.webkitExitFullscreen();
};
document.addEventListener('fullscreenchange',updateScreen);
document.addEventListener('webkitfullscreenchange',updateScreen);
updateScreen();
