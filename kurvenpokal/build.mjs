import {mkdir,readFile,writeFile} from 'node:fs/promises';
const assets = {};
for (const [file,type] of Object.entries({'lobbies.mjs':'text/javascript','motor.js':'text/javascript','crowd.js':'text/javascript','icon.svg':'image/svg+xml','manifest.webmanifest':'application/manifest+json','three.min.js':'text/javascript','index.html':'text/html','style.css':'text/css','client.js':'text/javascript','throw.mjs':'text/javascript','show.js':'text/javascript','track.js':'text/javascript','models.js':'text/javascript','race.mjs':'text/javascript'})) {
  assets[file==='index.html'?'/':'/'+file]=[type,await readFile(new URL(file,import.meta.url),'utf8')];
}
const race = await readFile(new URL('race.mjs',import.meta.url),'utf8');
const game = await readFile(new URL('game.mjs',import.meta.url),'utf8');
const bundle = (race + game.replace(/^import .*?;\n/, '')).replaceAll('export ', '');
await mkdir(new URL('dist/server/',import.meta.url),{recursive:true});
await writeFile(new URL('dist/server/index.js',import.meta.url),bundle+`
const assets = ${JSON.stringify(assets)};
export default {
  async fetch(request,env) {
    const path = new URL(request.url).pathname;
    if(path.startsWith('/api/')) return api(request,d1Store(env.DB));
    const file = Object.hasOwn(assets,path) && assets[path];
    return file ? new Response(file[1],{headers:{'Content-Type':file[0]+'; charset=utf-8'}}) : new Response('Nicht gefunden',{status:404});
  }
};
`);
