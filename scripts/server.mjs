import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve,extname,sep } from 'node:path';
import { handler } from '../backend/service.js';
const root=resolve('dist'); const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
createServer(async(req,res)=>{
 try{
  const uri=new URL(req.url,'http://'+(req.headers.host||'localhost:4173'));
  if(uri.pathname==='/api/procurement'){
   const chunks=[];let size=0;for await(const c of req){size+=c.length;if(size>2_500_000){res.writeHead(413);return res.end('Request too large');}chunks.push(c);}
   const result=await handler(new Request(uri.href,{method:req.method,headers:req.headers,...(req.method!=='GET'&&req.method!=='HEAD'?{body:Buffer.concat(chunks)}:{})}));
   res.writeHead(result.status,Object.fromEntries(result.headers.entries()));return res.end(Buffer.from(await result.arrayBuffer()));
  }
  const p=resolve(root,'.'+(uri.pathname==='/'?'/index.html':decodeURIComponent(uri.pathname)));if(!p.startsWith(root+sep))throw Error();
  const body=await readFile(p);res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'});res.end(body);
 }catch{res.writeHead(404);res.end('Not found');}
}).listen(Number(process.env.PORT)||4173,'0.0.0.0',()=>console.log('http://localhost:4173'));
