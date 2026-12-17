import { rm, mkdir, cp } from 'node:fs/promises';
await rm('dist',{recursive:true,force:true}); await mkdir('dist');
for (const f of ['index.html','src']) await cp(f,'dist/'+f,{recursive:true});
console.log('ProcureLens static build created in dist/');
