import test from 'node:test';
import assert from 'node:assert/strict';
import {rollTurn,markers,moveDuration,sceneTime} from './race.mjs';
import {api} from './game.mjs';

function race(position=0,other=0){
  const players=[position,other].map((p,id)=>({
    name:['Tom','Alex'][id],id:String(id),position:p,skip:0,sixes:2,paid:0,rank:0,wait:null
  }));
  return {players,turn:0,phase:'race',mode:'classic',order:[],count:3,pending:0,version:0,pot:0};
}
function roll(room,...values){
  rollTurn(room,()=>values.shift()??2);
}
function land(n,other=0,surprise=1){
  const room=race(markers[n]-1,other);
  roll(room,5,2,3,surprise);
  assert.equal(room.last.event,n);
  assert.equal(room.last.landed,markers[n]);
  assert.ok(moveDuration(room.last)>sceneTime);
  return room;
}
test('Nr. 1, 2 und 11 überspringen genau die vorgeschriebenen Züge',()=>{
  for(const [n,count] of [[1,1],[2,2],[11,2]]){
    const room=land(n);
    for(let i=0;i<count;i++){
      assert.equal(room.turn,1);
      roll(room,2,3,4);
      assert.deepEqual(room.last.skipped,['Tom']);
      assert.equal(room.last.event,0);
    }
    assert.equal(room.turn,1);
    roll(room,2,3,4);
    assert.equal(room.turn,0);
  }
});
test('Nr. 3 zieht genau fünf Marken ein und kostet keinen Zug',()=>{
  const room=land(3);
  assert.equal(room.pot,5);
  assert.equal(room.players[0].paid,5);
  assert.equal(room.players[0].skip,0);
  roll(room,2,3,4);
  assert.equal(room.turn,0);
  roll(room,2,3,4);
  assert.equal(room.pot,5);
});
test('Nr. 4, 5 und 6 mit beiden Werkstattfällen',()=>{
  assert.equal(land(4).last.to,60);
  const room=land(5,markers[5]-1);
  assert.equal(room.players[0].wait,'garage');
  roll(room,1,2,4);
  assert.equal(room.players[0].wait,null);
  assert.equal(room.turn,0);
  assert.equal(land(5,70).players[0].skip,1);
  const lost=land(6);
  assert.equal(lost.pot,5);
  assert.equal(lost.players[0].skip,1);
});
test('Nr. 7 bis 10 unterscheiden alle Varianten',()=>{
  assert.equal(land(7).turn,0);
  assert.equal(land(7,95).last.to,95);
  for(const [die,step] of [[1,2],[2,-1],[3,0]])assert.equal(land(8,0,die).last.effect,step);
  assert.equal(land(9).last.to,markers[8]);
  assert.equal(land(10,110).last.to,110);
  assert.equal(land(10,120).pot,5);
});
test('Nr. 12 wartet, darf nach dem Aufholen aber normal gewinnen',()=>{
  const room=land(12,147);
  assert.equal(room.players[0].wait,'last');
  roll(room,1,3,4);
  assert.equal(room.players[0].wait,null);
  room.pending=16;
  roll(room,2,3,4);
  assert.equal(room.players[0].position,161);
  assert.equal(room.players[0].rank,1);
});
test('Nur die Landung löst aus, auch nach mehreren Würfen',()=>{
  const room=race(markers[3]-3);
  roll(room,1,5,4);
  assert.equal(room.last.event,0);
  assert.equal(room.pot,0);
  roll(room,4);
  assert.equal(room.last.event,3);
  assert.equal(room.pot,5);
  const pass=race(markers[3]-1);
  roll(pass,1,3,4);
  assert.equal(pass.last.event,0);
  assert.equal(pass.pot,0);
});
test('Beide Clients erhalten dieselbe Szene und der Server sperrt vorzeitiges Würfeln',async t=>{
  const room=race(markers[3]-1);
  const dice=[4,1,2]; // die() takes the byte modulo six, then adds one.
  t.mock.method(crypto,'getRandomValues',arr=>{arr[0]=dice.shift()??1;return arr;});
  let state=room;
  const store={get:async()=>({version:state.version,state:structuredClone(state)}),
    update:async(code,version,next)=>{state=next;return true;}};
  const request=(id,method='GET')=>api(new Request('https://example.test/api/room/0123456789abcdef',{
    method,headers:{'X-Player':id},body:method==='GET'?undefined:JSON.stringify({action:'roll',version:state.version})
  }),store);
  const first=(await (await request('0','POST')).json()).room;
  const second=await (await request('1')).json();
  assert.equal(first.last.event,3);
  assert.deepEqual(first.last,second.last);
  assert.ok(first.rollAfter>Date.now()+sceneTime);
  assert.equal((await request('1','POST')).status,409);
  state.rollAfter=Date.now()-1;
  assert.equal((await request('1','POST')).status,200);
});
test('8.000 m ist das letzte Spielfeld. Erst darüber zählt die Platzierung',()=>{
  for(const [from,face] of [[159,5],[158,1]]){
    const room=race(from,0);room.mode='classic';
    roll(room,face,2,3);
    assert.equal(room.phase,'race');
    assert.equal(room.players[0].position,160);
    assert.equal(room.players[0].rank,0);
    roll(room,3,2,4);
    roll(room,face,2,3);
    assert.equal(room.phase,'finished');
    assert.equal(room.players[0].position,161);
    assert.equal(room.players[0].rank,1);
  }
  const quick=race(159,0);quick.mode='quick';
  roll(quick,5,2,3);roll(quick,2,3);
  assert.equal(quick.players[0].position,160);
  assert.equal(quick.phase,'race');
  roll(quick,2,3,4);roll(quick,5,2,3);
  assert.equal(quick.phase,'finished');
});
test('Tankstelle: hintere, gleichauf liegende und bereits gewertete Autos geben keinen Rücksprung',()=>{
  const n=markers[7];
  for(const other of [0,n-1,n,161]){
    const r=race(n-1,other);r.mode='classic';
    if(other>160)r.players[1].rank=1;
    roll(r,5,3,2);
    assert.equal(r.last.event,7);
    assert.equal(r.last.extraTurn,true);
    assert.equal(r.turn,0);
    assert.equal(r.count,3);
    assert.equal(r.last.effect,0);
    assert.equal(r.players[0].position,n);
    roll(r,5,3,2);
    assert.equal(r.players[0].position,n+1);
  }
  const r=race(n-1,n+10);r.mode='classic';
  r.players.push({...r.players[1],id:'2',position:n+3});
  roll(r,5,4,3);
  assert.equal(r.last.to,n+3);
  assert.equal(r.last.extraTurn,false);
  assert.equal(r.turn,1);
});
test('Jeder Überschuss zählt sofort, auch bei Drillingen und fortsetzbaren Würfen',()=>{
  for(const mode of ['classic','quick']){
    for(const [from,pending,dice] of [[160,0,[5,3,4]],[159,0,[1,5,3]],[156,0,[1,1,1]],[160,99,[5,3,2]]]){
      const r=race(from,0);r.mode=mode;r.pending=pending;
      r.players[0].mustFinishLast=true; // old saved race
      roll(r,...dice);
      assert.equal(r.phase,'finished');
      assert.equal(r.players[0].rank,1);
      assert.equal(r.last.to,161);
      assert.equal(r.pending,0);
    }
  }
});
test('Online wählen beide denselben Modus. Ein veralteter Start darf ihn nicht überschreiben',async()=>{
  let state={...race(),phase:'lobby',mode:'classic'};
  const store={get:()=>({version:state.version,state:structuredClone(state)}),
    update:(code,version,next)=>{state=next;return true;}};
  const send=(id,body)=>api(new Request('https://example.test/api/room/0123456789abcdef',{
    method:body?'POST':'GET',headers:{'X-Player':id},body:body&&JSON.stringify(body)
  }),store);
  const old=state.version;
  assert.equal((await send('1',{action:'mode',mode:'quick',version:old})).status,200);
  assert.equal((await (await send('0')).json()).mode,'quick');
  assert.equal((await send('0',{action:'start',mode:'classic',version:old})).status,409);
  assert.equal((await send('0',{action:'start',mode:'classic',version:state.version})).status,200);
  assert.equal(state.mode,'quick');
  assert.equal((await send('1',{action:'mode',mode:'classic',version:state.version})).status,409);
  assert.equal(state.mode,'quick');
});
