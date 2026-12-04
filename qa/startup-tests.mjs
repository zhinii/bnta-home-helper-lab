import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const source=fs.readFileSync('dist/home/startup.js','utf8');
function harness(){
 const handlers={},elements={loading:element(),saveStatus:element()};let timer,reloads=0;
 function element(){return {textContent:'',children:[],hidden:false,removed:false,appendChild(el){this.children.push(el);},remove(){this.removed=true;}};}
 const window={setTimeout(fn){timer=fn;return 1;},clearTimeout(){timer=null;},addEventListener(name,fn){handlers[name]=fn;},location:{reload(){reloads++;}}};
 vm.runInNewContext(source,{window,document:{getElementById:id=>elements[id],createElement:element}});
 return {window,elements,handlers,wait(){timer?.();},get reloads(){return reloads;}};
}
const network=harness();network.handlers.unhandledrejection({reason:new TypeError('Failed to fetch dynamically imported module')});
assert.match(network.elements.loading.children[1].textContent,/file did not load/);
assert.equal(network.elements.loading.children[3].hidden,false);network.elements.loading.children[3].onclick();assert.equal(network.reloads,1);
assert.equal(network.elements.saveStatus.textContent,'Home not loaded');
const mixed=harness();mixed.window.homeStartup.fail(new TypeError('Failed to resolve module specifier "three"'));
assert.match(mixed.elements.loading.children[1].textContent,/Reload to get the latest version/);
const unsupported=harness();unsupported.window.homeStartup.stage('Starting the physics engine');unsupported.window.homeStartup.fail(new Error('WebAssembly CompileError'));
assert.match(unsupported.elements.loading.children[1].textContent,/Update your browser/);
assert.match(unsupported.elements.loading.children[2].textContent,/Starting the physics engine/);
const slow=harness();slow.wait();assert.match(slow.elements.loading.children[1].textContent,/keep waiting/);
slow.window.homeStartup.stage('Drawing the house');slow.window.homeStartup.ready();assert(slow.elements.loading.removed);
slow.handlers.error({message:'An unrelated later error'});assert.equal(slow.elements.saveStatus.textContent,'','startup reporting stops when the application is ready');
const seen=new Set();
function visit(file){
 if(seen.has(file))return;seen.add(file);
 const code=fs.readFileSync(file,'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
 for(const match of code.matchAll(/(?:\bimport|\bexport)\s+(?:[\w*$,{}\s]+?\s+from\s*)?(['"])([^'"]+)\1/g)){
  assert(match[2].startsWith('.'),`${file} depends on import-map resolution for ${match[2]}`);
  visit(path.resolve(path.dirname(file),match[2].split('?')[0]));
 }
}
visit(path.resolve('dist/home/main.js'));
assert(seen.size>30,'verify the full application module graph');
assert(!fs.readFileSync('dist/index.html','utf8').includes('type="importmap"'));
console.log(`PASS failed download, unsupported engine, slow startup recovery, successful first frame cleanup, and ${seen.size} local modules without import-map dependence.`);
