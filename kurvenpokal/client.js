import {attachTrack,colors,moveDuration} from './track.js';
import {beginRace,rollTurn} from './race.mjs';
const get=id=>document.getElementById(id);
const codeFromUrl=new URL(location.href).searchParams.get('lobby');
let code=/^[a-f0-9]{16}$/.test(codeFromUrl??'')?codeFromUrl:null;
const key=()=> 'kurvenpokal:'+code;
const read=()=>{try{return localStorage.getItem(key());}catch{return null;}};
let token=code?read():null, room=null, busy=false, action=null;
let solo=false, soloTimer=0;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const track=attachTrack(get('board'));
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
async function request(path,body){
  const response=await fetch(path,{method:body?'POST':'GET',headers:{
    ...(token?{'X-Player':token}:{}),...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(7000)});
  const data=await response.json().catch(()=>({error:'Der Spielserver ist gerade nicht erreichbar.'}));
  if(!response.ok)throw Object.assign(new Error(data.error),{status:response.status});
  return data;
}
function render(next){
  if(room&&room.version>next.version)return;
  const changed=room?.version!==next.version;
  const move=room&&changed?next.last:null;
  if(room&&room.phase!=='lobby'&&next.phase==='lobby'){
    track.reset();
    notice('');
  }
  room=next;
  get('welcome').hidden=true;get('race').hidden=false;
  const stage={lobby:'RENNLOBBY',race:'RENNEN LÄUFT',finished:'ZIELEINLAUF'}[next.phase];
  get('stage').textContent=solo?'SOLO · '+stage:stage;
  const me=next.players.find(p=>p.you), host=me?.seat===0, turn=next.players[next.turn];
  const button=get('action');
  action=null;
  if(next.phase==='lobby'){
    get('status').textContent='Startaufstellung';
    get('detail').textContent=next.players.length<2?'Warte auf mindestens eine weitere Person.':host?'Wenn alle da sind, kannst du das Rennen starten.':'Die Person, die eingeladen hat, startet das Rennen.';
    if(host&&next.players.length>=2){action='start';button.textContent='Rennen starten';}
  }else if(next.phase==='race'){
    get('status').textContent=turn.you?'Du bist dran':turn.name+' ist dran';
    const opening=next.order?.at(-1)?.map(r=>next.players[r.seat].name+' '+r.total).join(' · ');
    get('detail').textContent=next.last?next.players[next.last.seat].name+' · '+next.last.message:'Startwurf · '+(opening||'Bereit');
    const hint=turn.sixes<2?'Start · '+turn.sixes+'/2 Sechsen':(next.count||3)+' Würfel · '+(next.pending||0)*50+' m gesammelt';
    get('stage').textContent=(solo?'SOLO':'ONLINE')+'  /  '+hint;
    if(turn.you){action='roll';button.textContent=next.pending?'Weiterwürfeln':'Würfeln';}
  }else{
    const winner=next.players.find(p=>p.rank===1)||next.players[next.last.seat];
    get('status').textContent=winner.you?'Du gewinnst!':winner.name+' gewinnt!';
    get('detail').textContent='8.000 m · Kasse '+(next.pot||0)+' Marken';
    if(host){action='again';button.textContent=solo?'Noch einmal spielen':'Neue Runde vorbereiten';}
  }
  button.hidden=!action;button.disabled=busy;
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
    track.update(next.players,move,next.phase==='finished'?next.players.findIndex(p=>p.rank===1):next.turn);
    const event=get('event');
    event.hidden=!next.last?.message?.includes('Nr.');
    if(!event.hidden){
      event.textContent=next.last.message.slice(next.last.message.indexOf('Nr.'));
      event.getAnimations().forEach(animation=>animation.cancel());
      event.animate([{opacity:0,transform:'translateY(-16px)'},{opacity:1,transform:'none',offset:.1},{opacity:1,offset:.87},{opacity:0}],{duration:3500,fill:'forwards'});
    }
  }
}
function startSolo(){
  const name=get('name').value.trim().slice(0,22)||'Tom';
  const players=[
    {name,seat:0,position:0,you:true},
    {name:'Mika',seat:1,position:0,bot:true},
    {name:'Robin',seat:2,position:0,bot:true}
  ];
  solo=true;
  room=null;
  track.reset();
  notice('');
  const race={players,version:0};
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
  const duration=reducedMotion.matches?0:moveDuration(next.last);
  soloTimer=setTimeout(()=>{
    busy=false;
    if(room.phase==='race'&&room.players[room.turn].bot)soloRoll();
    else{
      get('action').disabled=false;
      if(document.activeElement===document.body)get('action').focus();
    }
  },duration+450);
}
function enterScreen(){
  const root=document.documentElement;
  if(!document.fullscreenElement&&root.requestFullscreen)root.requestFullscreen().catch(()=>{});
}
get('solo').onclick=()=>{enterScreen();startSolo();};
const menu=get('menu');
let destination=null;
function showOptions(){
  get('options').hidden=false;
  get('confirm').hidden=true;
  get('menuError').textContent='';
  get('resume').textContent=room?'Weiterspielen':'Schließen';
  get('home').hidden=!room&&!code;
  get('home').textContent=solo?'Spiel beenden · Zur Startseite':room?'Spiel verlassen · Zur Startseite':'Zur Startseite';
  get('lobby').hidden=!room||solo||room.phase==='lobby'||!room.players[0]?.you;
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
    const data=await request(code?'/api/room/'+code:'/api/rooms',code?{action:'join',name}:{name});
    code=data.room.code;token=data.token;
    try{localStorage.setItem(key(),token);}catch{}
    history.replaceState(null,'',invite());
    render(data.room);
  }catch(e){notice(e.message);}
  finally{busy=false;get('enter').disabled=false;if(room)get('action').disabled=false;}
};
get('action').onclick=async()=>{
  if(!action||busy)return;
  if(solo){
    if(action==='again')startSolo();
    else soloRoll();
    return;
  }
  busy=true;get('action').disabled=true;notice('');
  try{
    const next=(await request('/api/room/'+code,{action,version:room.version})).room;
    render(next);
    if(next.last&&!reducedMotion.matches)await new Promise(resolve=>setTimeout(resolve,moveDuration(next.last)));
  }
  catch(e){notice(e.message);}
  finally{busy=false;get('action').disabled=false;}
};
get('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(invite());notice('Einladungslink kopiert.');}
  catch{const share=get('share');share.value=invite();share.hidden=false;share.select();notice('Der Einladungslink ist markiert.');}
};
async function refresh(){
  try{
    if(token&&code&&!busy){
      const next=await request('/api/room/'+code);
      if(!busy&&(!room||next.version>room.version))render(next);
      if(get('notice').dataset.connection){notice('');delete get('notice').dataset.connection;}
    }
  }catch(e){
    if(e.status===403||e.status===404){token=null;room=null;get('welcome').hidden=false;get('race').hidden=true;notice(e.message);}
    else if(!busy){get('notice').dataset.connection='1';notice('Verbindung unterbrochen. Der Browser versucht es erneut.');}
  }finally{setTimeout(refresh,1000);}
}
refresh();
if(!document.fullscreenEnabled)get('full').hidden=true;
get('full').onclick=async()=>{
  menu.close();
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{notice('Dieser Browser unterstützt nur die bildschirmfüllende Seitenansicht.');}
};
document.onfullscreenchange=()=>{get('full').textContent=document.fullscreenElement?'Verkleinern':'Vollbild';};
