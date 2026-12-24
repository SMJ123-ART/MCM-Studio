const fs=require('node:fs'),assert=require('node:assert/strict');
global.window={};global.location={pathname:'/test'};
global.document={querySelector:()=>null,querySelectorAll:()=>[{dataset:{take:'name'}}]};
global.localStorage={setItem(){}};
global.confirm=()=>true;
require('../web/studio-data.js');
const src=fs.readFileSync('web/research.js','utf8');
const test=async()=>{
 E=v=>String(v??'');draw=go=toast=()=>{};
 for(const seed of seeds){
  p={key:id(),qs:[question('一'),question('二')],seed,paper:chapters.map(()=>''),history:[],links:[],checks:[]};
  q=p.qs[0];q.model.why='手写';
  for(view of routes){
   session().open=true;
   await act('prompt','0');
   assert.ok(panel().includes(view==='review'?'追加到本节':'采纳勾选项'),seed.id+' '+view);
   assert.equal(turns().length,1);
   if(view==='build')assert.ok(!currentTurn().draft.interpret);
   if(view==='review'){sec=2;assert.equal(turns().length,0);sec=0}
  }
  view='method';
  const first=currentTurn();
  await act('prompt','1');
  assert.notEqual(currentTurn().draft.name,first.draft.name);
  session().selected=first.uid;
  assert.equal(currentTurn(),first);
  first.edits={...first.draft,name:'修改方案'};
  assert.equal(q.model.name,undefined);
  decidePair('usePair');
  assert.equal(q.model.name,'修改方案');assert.equal(q.model.why,'手写');
  restore(0);assert.equal(q.model.name,undefined);
  q=p.qs[1];assert.equal(turns().length,0);
 }
 cloud=true;
 api={request:async(path,body)=>{
  assert.equal(body.stage,'method');
  assert.equal(JSON.parse(body.context).ask,'生成建模方案');
  return {text:'模拟回复',draft:{name:'建议模型'},usage:{tokens:30}}
 }};
 session().input='生成建模方案';await sendPair();
 assert.equal(currentTurn().draft.name,'建议模型');
 assert.equal(currentTurn().tokens,30);
 assert.equal(q.model.name,undefined);
 console.log('PASS: six topics, four stages, versions, selection, API mock')
};
assert.ok(src.includes('return app'));eval(src.replace('return app','return ('+test.toString()+')()'));
