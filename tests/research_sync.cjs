const fs=require('node:fs'),assert=require('node:assert/strict');
global.window={};global.location={pathname:'/test'};
let choice;
global.document={querySelector:s=>s==='#sheetDialog'?{close(){this.open=false},showModal(){this.open=true}}:s.startsWith('input[name="conflict')?{value:choice}:null};
const cache=new Map();
global.sessionStorage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};
require('../web/studio-data.js');
const src=fs.readFileSync('web/research.js','utf8');
const test=async()=>{
 E=String;draw=toast=()=>{};remote=true;team={};recoveryKey='test';
 book={projects:[{key:'p',seed:seeds[2],paper:['',''],qs:[question('a'),question('b')],links:[],history:[]}],events:[]};
 baseline=copy(book);
 let server=copy(book),rev=1,race=false;
 api={request:async(route,body)=>{
 if(!body)return {version:rev,book:copy(server)};
 if(race){rev++;server.projects[0].paper[1]='第三人';race=false}
 if(body.version!==rev)throw Object.assign(new Error('conflict'),{status:409});
 server=copy(body.book);return {version:++rev}
 }};
 server.projects[0].qs[0].target='队友';
 book.projects[0].qs[1].target='我';dirty=true;
 await flush();assert.ok(blocked&&syncAlert().includes('重试同步'));
 book.projects[0].qs[1].target='我的新稿';mark();
 book=copy(server);blocked=dirty=false;restorePending();assert.ok(blocked);
 assert.equal(book.projects[0].qs[1].target,'我的新稿');
 race=true;await retrySync();assert.ok(blocked&&cached);
 await retrySync();assert.equal(version,3);assert.equal(status,'团队已同步');
 assert.deepEqual(server.projects[0].qs.map(x=>x.target),['队友','我的新稿']);
 assert.equal(server.projects[0].paper[1],'第三人');assert.ok(!cache.has('test'));
 for(const pick of ['mine','team']){
 server.projects[0].paper[0]='队友'+rev;rev++;
 const theirs=server.projects[0].paper[0];
 book.projects[0].paper[0]='原文'+rev;dirty=true;
 await flush();await retrySync();assert.ok(modal.open);
 choice=undefined;assert.throws(()=>resolveSync(),/选择/);
 choice=pick;const expected=pick==='team'?theirs:'原文'+rev;
 await resolveSync();assert.equal(server.projects[0].paper[0],expected);
 assert.ok(!dirty&&!blocked&&!modal.open);
 }
 console.log('PASS: conflict, recovery, concurrent edits, repeated 409, manual resolution and resumed sync')
};
assert.ok(src.includes('return app'));eval(src.replace('return app','return ('+test.toString()+')()'));
