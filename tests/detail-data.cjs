const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');const ts=require('typescript');
function load(path,requireFn,extra={},env={NODE_ENV:'production',K_SERVICE:'nextapp'}) {const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'),{fileName:path,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,{exports,require:requireFn,process:{env},AbortSignal,...extra});return exports;}
(async()=>{
 let responses=[],urls=[];
 const fetch=async(url)=>{urls.push(url);return responses.shift()};
 const server=load('src/lib/server/detail-data.ts',()=>({formatPost:p=>p,formatProject:p=>p}),{fetch});
 responses=[{status:404}];assert.equal(await server.loadBlogDetail('absent'),null);
 responses=[{status:500,ok:false}];await assert.rejects(()=>server.loadBlogDetail('failure'));
 responses=[{status:200,ok:true,json:async()=>({post_title:'Test'})}];assert.equal((await server.loadBlogDetail('a /b')).post_title,'Test');assert(urls.at(-1).endsWith('a%20%2Fb'));assert(urls.every(url=>url.startsWith('https://nextapp-gzf6b33bla-uc.a.run.app/')));
 // Origin: production only inside the deployed function; local builds read the local API; env override wins.
 const formatters=()=>({formatPost:p=>p,formatProject:(p,i)=>({...p,index:i})});
 const PROD='https://nextapp-gzf6b33bla-uc.a.run.app/',LOCAL='http://localhost:5002/';
 for(const [env,origin] of [[{NODE_ENV:'production'},LOCAL],[{NODE_ENV:'development'},LOCAL],[{NODE_ENV:'production',K_SERVICE:'nextapp',FUNCTIONS_EMULATOR:'true'},LOCAL],[{NODE_ENV:'production',K_SERVICE:'nextapp'},PROD],[{NODE_ENV:'production',K_SERVICE:'nextapp',DETAIL_API_ORIGIN:'http://127.0.0.1:9000/'},'http://127.0.0.1:9000/']]){
  urls=[];const s=load('src/lib/server/detail-data.ts',formatters,{fetch},env);
  responses=[{status:404}];await s.loadBlogDetail('x');assert(urls[0].startsWith(origin+'api/'),`${JSON.stringify(env)} -> ${urls[0]}`);
 }
 // Work detail: index comes from the list; a project missing from the list is a load error, not a blank page.
 const work=load('src/lib/server/detail-data.ts',formatters,{fetch});
 const list={project:[{slug:'a'},{slug:'b'}]};
 responses=[{status:200,ok:true,json:async()=>({slug:'b'})},{status:200,ok:true,json:async()=>list}];
 const found=await work.loadWorkDetail('b');assert.equal(found.project.index,1);assert.equal(found.projects.length,2);
 responses=[{status:200,ok:true,json:async()=>({slug:'z'})},{status:200,ok:true,json:async()=>list}];
 await assert.rejects(()=>work.loadWorkDetail('z'),/missing from project list/);
 responses=[{status:404}];assert.equal(await work.loadWorkDetail('none'),null);
 for(const [kind,loader] of [['blog','loadBlogDetail']]){
  let outcome;
  const page=load(`src/pages/${kind}/[slug].tsx`,id=>id.includes('detail-data')?{[loader]:async()=>{if(outcome==='error')throw new Error('api');return outcome}}:id.includes('work')?{}:{default:()=>null});
  let headers={},res={statusCode:200,setHeader:(k,v)=>headers[k]=v};
  outcome=null;assert.equal((await page.getServerSideProps({params:{slug:'none'},res})).notFound,true);
  outcome='error';let error=await page.getServerSideProps({params:{slug:'none'},res});assert.equal(res.statusCode,503);assert.equal(error.props.loadError,true);assert.equal(headers['Retry-After'],'30');
  outcome=kind==='blog'?{post_title:'test'}:{project:{title:'test'},projects:[]};let success=await page.getServerSideProps({params:{slug:'yes'},res});assert.equal(success.props.loadError,false);
 }
 // Work detail is ISR: generated on demand, 404s and pages both revalidate, API failures throw
 // (Next keeps serving the last good page on a failed revalidation).
 {
  let outcome;
  const page=load('src/pages/work/[slug].tsx',id=>id.includes('detail-data')?{loadWorkDetail:async()=>{if(outcome==='error')throw new Error('api');return outcome}}:id.includes('list-data')?{LIST_REVALIDATE_SECONDS:300}:id.includes('work')?{}:{default:()=>null});
  assert.equal(page.getServerSideProps,undefined);
  const same=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
  same(await page.getStaticPaths({}),{paths:[],fallback:'blocking'});
  outcome=null;same(await page.getStaticProps({params:{slug:'none'}}),{notFound:true,revalidate:300});
  outcome='error';await assert.rejects(()=>page.getStaticProps({params:{slug:'none'}}),/api/);
  outcome={project:{title:'test'},projects:[]};same(await page.getStaticProps({params:{slug:'yes'}}),{props:outcome,revalidate:300});
 }
 console.log('detail API missing/error/encoding/origin, work list membership, blog page 404/503/success and work ISR 404/error/success tests passed');
})().catch(e=>{console.error(e);process.exit(1)});
