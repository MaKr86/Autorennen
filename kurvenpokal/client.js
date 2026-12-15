import {attachTrack,colors} from './track.js';
const get=id=>document.getElementById(id);
const codeFromUrl=new URL(location.href).searchParams.get('lobby');
let code=/^[a-f0-9]{16}$/.test(codeFromUrl??'')?codeFromUrl:null;
const key=()=> 'kurvenpokal:'+code;
const read=()=>{try{return localStorage.getItem(key());}catch{return null;}};
let token=code?read():null, room=null, busy=false, action=null;
const track=attachTrack(get('board'));
const notice=message=>{get('notice').textContent=message;};
const invite=()=>{const u=new URL('/',location.href);u.searchParams.set('lobby',code);return u.href;};
if(code){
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
  get('stage').textContent={lobby:'RENNLOBBY',race:'RENNEN LÄUFT',finished:'ZIELEINLAUF'}[next.phase];
  const me=next.players.find(p=>p.you), host=me?.seat===0, turn=next.players[next.turn];
  const button=get('action');
  action=null;
  if(next.phase==='lobby'){
    get('status').textContent='Startaufstellung';
    get('detail').textContent=next.players.length<2?'Warte auf mindestens eine weitere Person.':host?'Wenn alle da sind, kannst du das Rennen starten.':'Die Person, die eingeladen hat, startet das Rennen.';
    if(host&&next.players.length>=2){action='start';button.textContent='Rennen starten';}
  }else if(next.phase==='race'){
    get('status').textContent=turn.you?'Du bist dran':turn.name+' ist dran';
    get('detail').textContent=turn.you?'Würfle und zieh weiter.':'Der Spielstand aktualisiert sich automatisch.';
    if(turn.you){action='roll';button.textContent='Würfeln';}
  }else{
    get('status').textContent=next.players[next.last.seat].name+' gewinnt!';
    get('detail').textContent='Feld 48 erreicht. Der Kurvenpokal ist vergeben.';
    if(host){action='again';button.textContent='Neue Runde vorbereiten';}
  }
  button.hidden=!action;button.disabled=busy;
  get('copy').hidden=next.phase!=='lobby';
  if(next.phase!=='lobby')get('share').hidden=true;
  const dice=get('dice');
  dice.hidden=!next.last;
  if(next.last&&next.phase==='race'){
    const {seat,from,to,effect}=next.last;
    get('detail').textContent+=' '+next.players[seat].name+' fuhr von Feld '+from+' auf Feld '+to+(effect>0?' über eine Abkürzung.':effect<0?' nach einem Schotterfeld.':'.');
  }
  if(changed){
    dice.replaceChildren(...(next.last?.dice??[]).map(value=>{
      const el=document.createElement('span');
      el.textContent=String.fromCodePoint(0x267f+value);el.setAttribute('aria-label',String(value));return el;
    }));
    get('players').replaceChildren(...next.players.map(p=>{
      const li=document.createElement('li'),dot=document.createElement('i'),name=document.createElement('span'),position=document.createElement('span');
      li.classList.toggle('active',next.phase==='race'&&next.turn===p.seat);
      dot.style.backgroundColor=colors[p.seat];name.textContent=p.name+(p.you?' (du)':'');
      position.textContent=next.phase==='lobby'?(p.seat===0?'Gastgeber':'Bereit'):'Feld '+p.position;
      li.append(dot,name,position);return li;
    }));
    track.update(next.players,move);
  }
}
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
