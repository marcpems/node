const a = require('node:assert/strict');
const fs = require('node:fs');
const file = require('node:path');
const { pathToFileURL } = require('node:url');
const os = require('node:os');
const many = (n, fn) => Array.from({ length:n }, (_, i) => fn(i));
const words = many(120, i => `entry-${i}`).join(' ');
const src = many(150, i => `export const item${i}: number = ${i};`).join('\n');

async function work(id) {
  switch (id) {
    case 'react': {
      const R = require('react'), D = require('react-dom/server');
      const out = D.renderToStaticMarkup(R.createElement('ul', null, many(750, i => R.createElement('li', {key:i}, `row ${i}`))));
      a.ok(out.endsWith('<li>row 749</li></ul>')); break;
    }
    case 'typescript': {
      const ts = require('typescript'); const out = ts.transpileModule(src, { compilerOptions:{module:ts.ModuleKind.CommonJS} }).outputText;
      a.ok(out.includes('exports.item149 = 149;')); break;
    }
    case 'prettier': {
      const p = require('prettier'); const out = await p.format(many(240,i=>`const value${i}={n:${i},ok:true}`).join('\n'), {parser:'babel'});
      a.ok(out.includes('const value239 = { n: 239, ok: true };')); break;
    }
    case 'express': {
      const x = require('express')(); x.get('/items/:id',(req,res)=>res.json({item:Number(req.params.id)}));
      const s = x.listen(0,'127.0.0.1'); await require('node:events').once(s,'listening');
      try { for(let i=0;i<32;i++) a.deepEqual(await(await fetch(`http://127.0.0.1:${s.address().port}/items/${i}`)).json(),{item:i}); }
      finally{s.closeAllConnections();await new Promise(r=>s.close(r));} break;
    }
    case 'webpack': {
      const compiler=require('webpack')({mode:'production',context:process.cwd(),entry:'./index.js',output:{path:file.resolve('bundle'),filename:'app.js'},optimization:{minimize:false}});
      const stats=await new Promise((ok,no)=>compiler.run((e,s)=>e?no(e):ok(s)));
      a.equal(stats.hasErrors(),false); a.ok(fs.readFileSync('bundle/app.js','utf8').includes('result-token'));await new Promise(r=>compiler.close(r));break;
    }
    case 'three': {
      const T=require('three'), scene=new T.Scene();for(let i=0;i<250;i++){const m=new T.Mesh(new T.BoxGeometry(1,2,3),new T.MeshBasicMaterial({color:0x114488}));m.position.set(i,0,0);scene.add(m);}
      scene.updateMatrixWorld();const rev=new T.ObjectLoader().parse(scene.toJSON());a.equal(rev.children[249].position.x,249);break;
    }
    case 'svelte': {
      const c=require('svelte/compiler'), result=c.compile(`<script>let n = 2;</script><ul>{#each Array(n) as _, i}<li>{i}</li>{/each}</ul>`,{generate:'server'});
      a.ok(result.js.code.includes('li'));break;
    }
    case 'mongoose': {
      const m=require('mongoose');const Model=m.model('Record',new m.Schema({name:{type:String,required:true},n:Number,labels:[String]}));
      for(let i=0;i<400;i++){const d=new Model({name:`item-${i}`,n:String(i),labels:['blue']});a.equal(d.validateSync(),undefined);a.equal(d.toObject().n,i);}break;
    }
    default: throw Error('unknown workload');
  }
}
async function run(){
  const [id,mode] = process.argv.slice(2);
  const counts={parse:0,stringify:0,parseWide:0,stringifyWide:0}; let session;
  const post=(method,params={})=>new Promise((yes,no)=>session.post(method,params,(err,res)=>err?no(err):yes(res)));
  if(mode==='reach'){
    for (const name of ['parse','stringify']){const fn=JSON[name];JSON[name]=function(...args){
      const out=Reflect.apply(fn,this,args);counts[name]++;const text=name==='parse'?args[0]:out;if(typeof text==='string'&&/[^\x00-\xff]/.test(text))counts[name+'Wide']++;return out;};}
  }
  if(mode==='profile'){session=new(require('node:inspector').Session)();session.connect();await post('Profiler.enable');await post('Profiler.start');}
  const t=performance.now(),cpu=process.cpuUsage();await work(id);const ms=performance.now()-t,c=process.cpuUsage(cpu);
  let top;
  if(session){
    const {profile}=await post('Profiler.stop');session.disconnect();
    const nodes=new Map(profile.nodes.map(x=>[x.id,x.callFrame]));const totals={};
    for(const n of profile.samples||[]){const f=nodes.get(n);let u=f.url.replaceAll('\\','/');u=u.includes('/node_modules/')?'pkg:'+u.split('/node_modules/').pop():u.startsWith('node:')?u:u?'driver/other':'runtime';const key=`${u}:${f.functionName||'(anonymous)'}`;totals[key]=(totals[key]||0)+1;}
    top=Object.entries(totals).sort((a,b)=>b[1]-a[1]).slice(0,20);
  }
  fs.writeFileSync('metrics.json', JSON.stringify({ms,cpuMs:(c.user+c.system)/1000,arch:process.arch,version:process.version,...(mode==='reach'?{counts}:{}),...(top?{top}:{})}));
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
