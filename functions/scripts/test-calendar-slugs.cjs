const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { format, parseISO } = require('date-fns');
const { toSlug, validateTitle, slugForNewRecord, insertWithStableSlug } = require('../src/lib/slug');
async function main() {
  assert.equal(toSlug(' Hello -- World! '), 'hello-world');
  assert.equal(toSlug('日本語の題名'), '日本語の題名');
  assert.equal(toSlug('Ｈｅｌｌｏ'), 'hello');
  for (const value of [' ! ', '', {}, 8, null, 'x'.repeat(501)]) assert.throws(() => validateTitle(value), {status:400});
  assert.throws(() => validateTitle('x'.repeat(256), 255), {status:400});
  assert.notEqual(slugForNewRecord('Same', true), slugForNewRecord('Same', true));
  // Combining marks stay (Devanagari virama/vowel signs, Thai vowels and tones).
  assert.equal(toSlug('हिन्दी कविता'), 'हिन्दी-कविता');
  assert.equal(toSlug('ভালোবাসা গান'), 'ভালোবাসা-গান');
  assert.equal(toSlug('ภาษาไทย ดี'), 'ภาษาไทย-ดี');
  assert.equal(toSlug('Café Déjà'), 'café-déjà');
  // Collision slugs fit project.slug VARCHAR(255) (repro: title 'A'.repeat(230) twice).
  const codePoints = s => Array.from(s).length;
  for (const title of ['A'.repeat(230), 'A'.repeat(255), 'a '.repeat(127) + 'a', '日'.repeat(255), '𝒜'.repeat(250), 'x'.repeat(217) + ' ' + 'y'.repeat(20), '㍿'.repeat(200)]) {
    for (const collision of [false, true]) {
      const slug = slugForNewRecord(title, collision);
      assert(codePoints(slug) <= 255, `${codePoints(slug)} > 255 for ${title.slice(0, 10)}`);
      assert(!/--/.test(slug) && !/^-|-$/.test(slug), slug);
      assert(!/[\uD800-\uDFFF]/.test(slug.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')), 'no lone surrogates');
    }
  }
  // A cut that lands on a hyphen never leaves it dangling.
  assert.equal(slugForNewRecord('x'.repeat(254) + ' y'), 'x'.repeat(254));
  assert.match(slugForNewRecord('x'.repeat(217) + ' ' + 'y'.repeat(20), true), /^x{217}-[0-9a-f-]{36}$/);
  let longCalls = [];
  await insertWithStableSlug('A'.repeat(230), async slug => { longCalls.push(slug); if (longCalls.length === 1) throw {code:'23505'}; return slug; });
  assert.equal(longCalls[0], 'a'.repeat(230)); assert(longCalls[1].length <= 255); assert.match(longCalls[1], /^a{218}-[0-9a-f-]{36}$/);
  let calls = [];
  await insertWithStableSlug('Same', async slug => { calls.push(slug); if (calls.length === 1) throw {code:'23505'}; return slug; });
  assert.equal(calls[0], 'same'); assert.match(calls[1], /^same-/);
  await assert.rejects(() => insertWithStableSlug('Fine', async () => {throw {code:'other'};}), {code:'other'});
  // Exercise the actual route handlers against a fake pool, never the real database.
  for (const [name, table, titleField] of [['posts','post','post_title'], ['work','project','title']]) {
    let handlers = {}, queries = [];
    const router = {}; for(const method of ['post','get','put','patch','delete']) router[method]=(path,fn)=>{handlers[method+path]=fn;};
    const source = fs.readFileSync(`${__dirname}/../src/routes/${name}.js`, 'utf8');
    vm.runInNewContext(source, {require: id => id==='express' ? {Router:()=>router} : id==='../db/db' ? {query:async(sql,values)=>{queries.push({sql,values});return {rows:[{slug:values?.at(-1)}]};}} : require('../src/lib/slug'), module:{exports:{}}, console});
    let status=200, body; const res={status:code=>{status=code;return res}, json:value=>{body=value;return res},send:value=>{body=value;return res}};
    await handlers['post/']({body:{title:'!!!'}},res);assert.equal(status,400);assert.equal(queries.length,0);
    status=200;
    await handlers['post/']({body:{title:' Hello -- World! ',content:'text',descriptor:'text',role:'owner',year:'2026',src:'https://example.test/a.jpg'}},res);
    assert.equal(status,200); assert(queries[0].values.includes('hello-world'));
    await handlers['put/:id']({params:{id:'1'},body:{title:'A new title',content:'text',descriptor:'text',role:'owner',year:'2026',src:'https://example.test/a.jpg'}},res);
    assert(!/SET\s+slug|,\s*slug\s*=/i.test(queries[1].sql));assert.equal(queries[1].values.at(-1),'1');
  }
  const api = ts.transpileModule(fs.readFileSync(`${__dirname}/../../src/lib/post-format.ts`, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  const exports={};vm.runInNewContext(api, {exports,require:id=>id==='date-fns'?{format,parseISO}:{auth:null},process});
  for (const tz of ['UTC','America/Los_Angeles','Asia/Tokyo']) {
    process.env.TZ=tz;
    for(const post_date of ['2026-09-29','2026-09-29T00:00:00.000Z']) assert.equal(exports.formatPost({post_date,post_title:'Test',slug:'test'}).formatted_date,'09/29/26');
  }
  const parsers={};vm.runInNewContext(fs.readFileSync(`${__dirname}/../src/db/db.js`,'utf8'),{require:id=>id==='pg'?{Pool:class{},types:{setTypeParser:(id,fn)=>parsers[id]=fn}}:require('../src/lib/database-config'),process:{env:{NODE_ENV:'production',DATABASE_URL:'postgresql://u:p@example.test/db?sslmode=require'}},module:{exports:{}}});
  assert.equal(parsers[1082]('2026-09-29'),'2026-09-29');
  // A missing or rejected production DATABASE_URL must not throw at module load
  // (index.js loads the routers at startup); DB calls reject with the safe message.
  for (const [DATABASE_URL, message] of [[undefined, 'Production database configuration is missing'], ['postgresql://u:secret@example.test/db?sslmode=no-verify', 'Production database TLS configuration requires review']]) {
    let built = 0; const mod = {exports:{}};
    vm.runInNewContext(fs.readFileSync(`${__dirname}/../src/db/db.js`,'utf8'),{require:id=>id==='pg'?{Pool:class{constructor(){built++;} query(){return Promise.resolve({rows:[]});}},types:{setTypeParser(){}}}:require('../src/lib/database-config'),process:{env:{NODE_ENV:'production',DATABASE_URL}},module:mod});
    assert.equal(built, 0);
    await assert.rejects(() => mod.exports.query('SELECT 1'), e => e.message === message && !e.message.includes('secret'));
    await assert.rejects(() => mod.exports.connect(), {message});
    await mod.exports.end();
    assert.equal(built, 0);
  }
  { let built = 0; const listeners = {}; const mod = {exports:{}};
    vm.runInNewContext(fs.readFileSync(`${__dirname}/../src/db/db.js`,'utf8'),{require:id=>id==='pg'?{Pool:class{constructor(cfg){built++;assert.equal(cfg.ssl.rejectUnauthorized,true);} on(event,fn){listeners[event]=fn;} query(sql){return Promise.resolve({rows:[{sql}]});}},types:{setTypeParser(){}}}:require('../src/lib/database-config'),process:{env:{NODE_ENV:'production',DATABASE_URL:'postgresql://u:p@example.test/db?sslmode=require'}},module:mod});
    assert.equal(built, 0);
    assert.equal((await mod.exports.query('SELECT 1')).rows[0].sql, 'SELECT 1');
    await mod.exports.query('SELECT 2'); assert.equal(built, 1);
    // Idle-client errors must be handled, or Node crashes the instance.
    assert.equal(typeof listeners.error, 'function');
    const origError = console.error; console.error = () => {}; listeners.error(new Error('terminated')); console.error = origError;
  }
  // The real routers answer with their normal 500 when the database is unconfigured.
  for (const name of ['posts','work']) {
    let handlers = {}; const router = {}; for(const method of ['post','get','put','patch','delete']) router[method]=(path,fn)=>{handlers[method+path]=fn;};
    const dbMod = {exports:{}};
    vm.runInNewContext(fs.readFileSync(`${__dirname}/../src/db/db.js`,'utf8'),{require:id=>id==='pg'?{Pool:class{},types:{setTypeParser(){}}}:require('../src/lib/database-config'),process:{env:{NODE_ENV:'production'}},module:dbMod});
    vm.runInNewContext(fs.readFileSync(`${__dirname}/../src/routes/${name}.js`, 'utf8'), {require: id => id==='express' ? {Router:()=>router} : id==='../db/db' ? dbMod.exports : require('../src/lib/slug'), module:{exports:{}}, console:{error(){}}});
    let status=200, body; const res={status:code=>{status=code;return res}, json:value=>{body=value;return res},send:value=>{body=value;return res}};
    await handlers['get/']({}, res); assert.equal(status, 500); assert.equal(body, 'Server error');
  }
  console.log('calendar date and stable slug tests passed');
}
main().catch(error=>{console.error(error);process.exit(1);});
