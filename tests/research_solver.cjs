const fs=require('node:fs'),assert=require('node:assert/strict'),cp=require('node:child_process');
global.window={};global.location={pathname:'/test'};
global.document={querySelector:s=>s==='#sheetDialog'?{close(){},showModal(){}}:null};
global.localStorage={setItem(){}};
global.confirm=()=>true;
require('../web/studio-data.js');
const src=fs.readFileSync('web/research.js','utf8').replaceAll('\r','');
const test=async()=>{
 E=v=>String(v??'');draw=()=>{};go=v=>view=v;toast=console.log;api={};
 create(seeds[0]);setData(solverSample(),'test');assert.ok(!topic().includes('试解'));assert.ok(build().includes('试解'));
 for(const k of Object.keys(recipes)){
 install(k);execute();assert.ok(fresh(q),k);assert.ok(build().includes('复算一致'));
 const result=latest(q);
 const output=JSON.parse(cp.execFileSync(process.execPath,['-'],{input:program(q),encoding:'utf8'}));
 assert.deepEqual(output.rows,result.rows);assert.equal(output.text,result.text);
 console.log(k,result.text);
 }
 create({id:'new',title:'空调耗电',statement:'预测耗电量',tasks:['预测耗电量']});
 setData('day,temp,load\n1,10,21\n2,11,23\n3,12,25\n4,13,27\n5,14,29\n6,15,31','meter.csv');
 await mission(false);assert.equal(q.trial.config.engine,'reg');applyTrial();
 assert.match(latest(q).text,/MAE = 0,/);assert.throws(()=>act('approve'),/假设/);
 q.reason='各日采样单位相同，留出误差支持短期预测';act('approve');publish();assert.equal(p.links.length,4);
 assert.equal(p.links.some(stale),false);
 q.model.formula='bad';assert.ok(!ready(q)&&p.links.some(stale));assert.ok(mismatch(q));
 let n=0;
 api.request=async(_,body)=>({text:'ok',draft:({topic:{title:'预测'},plan:{engine:'reg'},program:{xExpr:body.stage==='program'&&++n===1?'c87':'c1*2',yExpr:'c2'},critic:{interpret:'check'}})[body.stage]});
 await mission(true);assert.equal(n,2);assert.equal(q.trial.config.xExpr,'c1*2');applyTrial();
 assert.match(latest(q).text,/\(1\) x/);
 assert.throws(()=>derive('Math.random()',[]));
 assert.equal(derive('(c0+c1)/2',['A','B'])([5,3]),4);
 create({id:'tennis',title:'温网',statement:'预测跑动距离',tasks:['用回合数预测球员一跑动距离']});
 setData(fs.readFileSync('tests/wimbledon.csv','utf8'),'2024C / Wimbledon / 1301');
 await mission(false);applyTrial();assert.equal(q.engine,'reg');console.log('WIMBLEDON',latest(q).text);
 q.reason='同一场比赛按时间留出，仅检验回合与距离的线性关系';act('approve');publish();
 assert.equal(p.links.length,4);assert.equal(p.links.some(stale),false);
 assert.equal(latest(q).text,JSON.parse(cp.execFileSync(process.execPath,['-'],{input:program(q),encoding:'utf8'})).text);
 console.log('PASS solver integration')
};
assert.ok(src.includes('return app\n'));eval(src.replace('return app\n','return ('+test.toString()+')()\n'));
