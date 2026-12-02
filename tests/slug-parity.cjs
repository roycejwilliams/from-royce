// The client fallback slug (src/lib/post-format.ts) must equal the slug the
// server stores for a new record (functions/src/lib/slug.js slugForNewRecord).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { slugForNewRecord } = require('../functions/src/lib/slug');

const source = fs.readFileSync(path.join(__dirname, '../src/lib/post-format.ts'), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText;
const mod = {};
vm.runInNewContext(js, { exports: mod, require: id => (id === 'date-fns' ? require('date-fns') : {}) });
const clientSlug = mod.toSlug;

const titles = [
  'Hello World', ' Hello -- World! ', 'Café Déjà', 'hello_world', 'C++ & Rust: a love story',
  'हिन्दी कविता', 'ভালোবাসা গান', 'ภาษาไทย ดี', '日本語の題名', 'Ｈｅｌｌｏ', '㍿ ㌔', 'İstanbul',
  'Straße', 'emoji 🎉 title', '𝒜𝒷𝒸 math', '--leading and trailing--', 'tabs\tand\nnewlines',
  'A'.repeat(230), 'x'.repeat(254) + ' y', '日'.repeat(300).slice(0, 500), '𝒜'.repeat(250),
];
for (const title of titles) {
  assert.equal(clientSlug(title), slugForNewRecord(title), `client and server differ for ${JSON.stringify(title.slice(0, 20))}`);
}
assert.equal(clientSlug('Café Déjà'), 'café-déjà');
console.log(`client fallback slug matches server slug for ${titles.length} titles`);
