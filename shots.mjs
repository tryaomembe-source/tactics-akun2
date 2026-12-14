// shots.mjs — deterministic 1280x800 screenshots via headless Chrome (dev only, not shipped in game/)
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
const root = new URL('.', import.meta.url).pathname;
const chrome = process.env.CHROME || `${process.env.HOME}/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome`;
const mime = {'.html':'text/html','.css':'text/css','.js':'text/javascript'};
const server = createServer((req,res)=>{
  const p = join(root,'game', req.url.split('?')[0]==='/'?'index.html':req.url.split('?')[0]);
  if(!existsSync(p)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});
  res.end(readFileSync(p));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port = server.address().port;
const names = ['1-cover-battle.jpg','2-chapters-arena.jpg','3-meteor-ability.jpg','4-victory-rank-s.jpg'];
for(let i=1;i<=4;i++){
  const out = join(root,'screenshots',names[i-1]);
  execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--user-data-dir=/tmp/chrome-shots','--hide-scrollbars',
    '--window-size=1280,800','--virtual-time-budget=3500',`--screenshot=${out}`,
    `http://127.0.0.1:${port}/index.html?scene=${i}`],{stdio:'pipe'});
  console.log(names[i-1], statSync(out).size, 'bytes');
}
server.close();
