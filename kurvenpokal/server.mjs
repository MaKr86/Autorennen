import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {api} from './game.mjs';
const schema = readFileSync(new URL('./drizzle/0001_rooms.sql',import.meta.url),'utf8');
const db = new DatabaseSync(process.env.ROOM_DB || 'rooms.sqlite');
db.exec(schema.replace('CREATE TABLE','CREATE TABLE IF NOT EXISTS'));
const store = {
  get(code) {
    const row=db.prepare('SELECT version,state FROM rooms WHERE code=?').get(code);
    return row && {...row,state:JSON.parse(row.state)};
  },
  create(code,state) {
    state.version=0;
    db.prepare('INSERT OR IGNORE INTO rooms VALUES (?,0,?)').run(code,JSON.stringify(state));
  },
  update(code,version,state) {
    return db.prepare('UPDATE rooms SET version=version+1,state=? WHERE code=? AND version=?')
      .run(JSON.stringify(state),code,version).changes===1;
  }
};
const files = {'/lobbies.mjs':['lobbies.mjs','text/javascript'],'/motor.js':['motor.js','text/javascript'],'/crowd.js':['crowd.js','text/javascript'],'/icon.svg':['icon.svg','image/svg+xml'],'/manifest.webmanifest':['manifest.webmanifest','application/manifest+json'],'/three.min.js':['three.min.js','text/javascript'],'/':['index.html','text/html'], '/style.css':['style.css','text/css'],
  '/client.js':['client.js','text/javascript'], '/throw.mjs':['throw.mjs','text/javascript'],'/show.js':['show.js','text/javascript'],'/track.js':['track.js','text/javascript'], '/models.js':['models.js','text/javascript'], '/race.mjs':['race.mjs','text/javascript']};
createServer(async (req,res)=>{
  try {
    const url = new URL(req.url,'http://localhost');
    if (!url.pathname.startsWith('/api/')) {
      const entry=Object.hasOwn(files,url.pathname) && files[url.pathname];
      if (!entry) {res.writeHead(404).end();return;}
      res.writeHead(200,{'Content-Type':entry[1]+'; charset=utf-8'});
      res.end(readFileSync(new URL(entry[0],import.meta.url)));
      return;
    }
    const chunks=[];
    let size=0;
    for await (const chunk of req) {
      size+=chunk.length;
      if (size>2048) {res.writeHead(413).end();return;}
      chunks.push(chunk);
    }
    const headers=new Headers();
    if (req.headers['x-player']) headers.set('X-Player',req.headers['x-player']);
    const request=new Request(url,{method:req.method,headers,body:req.method==='POST'?Buffer.concat(chunks):undefined});
    const response=await api(request,store);
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (e) {
    console.error(e);
    res.writeHead(500).end();
  }
}).listen(Number(process.env.PORT)||3000,'0.0.0.0');
