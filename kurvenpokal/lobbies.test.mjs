import test from 'node:test';
import assert from 'node:assert/strict';
import {api} from './game.mjs';
import {rememberLobby,forgetLobby,savedLobbies,lobbyName} from './lobbies.mjs';

class BrowserStorage extends Map {
  get length(){return this.size;}
  key(i){return [...this.keys()][i];}
  getItem(key){return this.get(key)??null;}
  setItem(key,value){this.set(key,String(value));}
  removeItem(key){this.delete(key);}
}

test('Importiert Namen und alte Linkzugänge einmalig, ohne gelöschte Einträge wiederherzustellen',()=>{
  const storage=new BrowserStorage();
  const code='0011223344556677',link='fabc123456789012';
  storage.setItem('gp:lobbies',JSON.stringify([{title:'Familie',code}]));
  storage.setItem('kurvenpokal:'+code,'a');
  storage.setItem('kurvenpokal:'+link,'b');
  assert.deepEqual(savedLobbies(storage).map(lobbyName),['Familie','Rennrunde · FABC12']);
  forgetLobby(storage,link);
  assert.deepEqual(savedLobbies(new BrowserStorage(storage)).map(entry=>entry.code),[code]);
  assert.equal(storage.getItem('kurvenpokal:'+link),'b');
});

test('Speichert mehr als acht Lobbys und sortiert nach dem letzten Beitritt',()=>{
  const storage=new BrowserStorage();
  savedLobbies(storage);
  for(let i=0;i<15;i++)rememberLobby(storage,{code:String(i).padStart(16,'0')},i);
  rememberLobby(storage,{code:'0000000000000001',title:'Sonntag'},99);
  assert.equal(savedLobbies(storage).length,15);
  assert.equal(savedLobbies(storage)[0].title,'Sonntag');
});

for(const title of ['Familienrennen','']){
  test('Zwei Browser, Verlassen, Wiederbeitritt und lokales Entfernen '+(title||'ohne Namen'),async()=>{
    const a=new BrowserStorage(),b=new BrowserStorage();
    savedLobbies(a);savedLobbies(b);
    const rooms=new Map();
    const store={
      create(code,state){if(!rooms.has(code))rooms.set(code,{version:0,state:{...state,version:0}});},
      get(code){return structuredClone(rooms.get(code));},
      update(code,version,state){
        if(rooms.get(code).version!==version)return false;
        rooms.set(code,{version:version+1,state});return true;
      }
    };
    async function post(code,name,token='',action='join'){
      const path=code?'room/'+code:'rooms';
      const response=await api(new Request('https://game.test/api/'+path,{
        method:'POST',headers:{'X-Player':token},
        body:JSON.stringify({name,title:code?'':title,action})
      }),store);
      const data=await response.json();
      assert.equal(response.status,200,data.error);
      return data;
    }
    const host=await post(null,'Tom'),code=host.room.code;
    rememberLobby(a,host.room);
    const guest=await post(code,'Lea');
    rememberLobby(b,guest.room);
    const resumed=await post(savedLobbies(b)[0].code,'Lea',guest.token);
    assert.equal(resumed.token,guest.token);
    assert.equal(resumed.room.players.length,2);
    await post(code,'Lea',guest.token,'leave');
    await post(code,'Tom',host.token,'leave');
    assert.equal(rooms.get(code).state.players.length,0);
    forgetLobby(a,code);
    assert.deepEqual(savedLobbies(a),[]);
    assert.equal(savedLobbies(b)[0].code,code);
    const back=await post(savedLobbies(b)[0].code,'Lea');
    assert.equal(back.room.code,code);
    const invited=await post(code,'Tom');
    assert.equal(invited.room.players.length,2);
    rememberLobby(a,invited.room);
    assert.equal(savedLobbies(a)[0].code,code);
  });
}
