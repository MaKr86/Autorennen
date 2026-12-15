import {attachTrack,colors,moveDuration} from './track.js';
import {rollTurn} from './race.mjs';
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
get('view').onclick=()=>{get('view').textContent=track.toggle()?'3D-Ansicht':'Draufsicht';};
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
  const move=room&&changed&&next.last&&JSON.stringify(room.last)!==JSON.stringify(next.last)?next.last:null;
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
    get('detail').textContent=turn.you?'Würfle und zieh weiter.':solo?'Der Computer würfelt gleich.':'Der Spielstand aktualisiert sich automatisch.';
    if(turn.you){action='roll';button.textContent='Würfeln';}
  }else{
    const winner=next.players[next.last.seat];
    get('status').textContent=solo&&winner.you?'Du gewinnst!':winner.name+' gewinnt!';
    get('detail').textContent='Feld 48 erreicht. Der Kurvenpokal ist vergeben.';
    if(host){action='again';button.textContent=solo?'Noch einmal spielen':'Neue Runde vorbereiten';}
  }
  button.hidden=!action;button.disabled=busy;
  get('copy').hidden=solo||next.phase!=='lobby';
  get('leaveSolo').hidden=!solo;
  if(next.phase!=='lobby')get('share').hidden=true;
  const dice=get('dice');
  dice.hidden=!next.last;
  if(next.last&&next.phase==='race'){
    const {seat,from,to,effect,surprise}=next.last;
    get('detail').textContent+=' '+next.players[seat].name+' fuhr von Feld '+from+' auf Feld '+to+(surprise?'. '+surprise:effect>0?' über eine Abkürzung.':effect<0?' nach einem Schotterfeld.':'.');
  }
  if(changed){
    dice.replaceChildren(...(next.last?.dice??[]).map(value=>{
      const el=document.createElement('span');
      const faces=[value,7-value,...[1,2,3,4,5,6].filter(n=>n!==value&&n!==7-value)];
      for(const face of faces){
        const side=document.createElement('b');
        side.textContent=String.fromCodePoint(0x267f+face);
        side.setAttribute('aria-hidden','true');
        el.append(side);
      }
      el.setAttribute('aria-label',String(value));return el;
    }));
    get('players').replaceChildren(...next.players.map(p=>{
      const li=document.createElement('li'),dot=document.createElement('i'),name=document.createElement('span'),position=document.createElement('span');
      li.classList.toggle('active',next.phase==='race'&&next.turn===p.seat);
      dot.style.backgroundColor=colors[p.seat];name.textContent=p.name+(p.bot?' (CPU)':p.you&&p.name!=='Du'?' (du)':'');
      position.textContent=next.phase==='lobby'?(p.seat===0?'Gastgeber':'Bereit'):'Feld '+p.position;
      li.append(dot,name,position);return li;
    }));
    track.update(next.players,move);
  }
}
function startSolo(){
  const name=get('name').value.trim().slice(0,22)||'Du';
  const players=[
    {name,seat:0,position:0,you:true},
    {name:'Mika',seat:1,position:0,bot:true},
    {name:'Robin',seat:2,position:0,bot:true}
  ];
  solo=true;
  room=null;
  track.reset();
  notice('');
  render({phase:'race',turn:0,players,last:null,version:0});
  get('action').focus();
}
function soloRoll(){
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
  },duration+350);
}
get('solo').onclick=startSolo;
get('leaveSolo').onclick=()=>{
  clearTimeout(soloTimer);
  solo=false;
  busy=false;
  room=null;
  action=null;
  track.reset();
  get('race').hidden=true;
  get('welcome').hidden=false;
  get('solo').focus();
};
get('entry').onsubmit=async event=>{
  event.preventDefault();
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
  try{render((await request('/api/room/'+code,{action,version:room.version})).room);}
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
get('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{notice('Dieser Browser unterstützt nur die bildschirmfüllende Seitenansicht.');}
};
document.onfullscreenchange=()=>{get('full').textContent=document.fullscreenElement?'Verkleinern':'Vollbild';};
