const fs=require('node:fs'),assert=require('node:assert/strict');
global.window={};global.location={pathname:'/test'};
global.document={querySelector:()=>null,querySelectorAll:()=>[{dataset:{take:'name'}}]};
global.localStorage={setItem(){}};
global.confirm=()=>true;
require('../web/studio-data.js');
const src=fs.readFileSync('web/research.js','utf8');
const test=async()=>{
 E=v=>String(v??'');draw=go=toast=()=>{};
 crew=roles.map((id,i)=>({id,accent:['#8fd','#c9f','#fd9','#9cf'][i]}));
 for(const seed of seeds){
  p={key:id(),qs:[question('一'),question('二')],seed,paper:chapters.map(()=>''),history:[],links:[],checks:[]};
  book.projects=[p];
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
 const seed=seeds.find(s=>s.id==='C');
 p={key:id(),seed,brief:seed.sub,qs:tasks.C.map(t=>question(t,'C')),history:[],paper:chapters.map(()=>''),links:[],checks:[]};
 book.projects=[p];
 const order=[p.qs[2],p.qs[0],p.qs[1]];
 p.qs=order;
 p.qs[1].target='列出主要指标和对比结果，说明判断依据与适用范围。';
 p.qs[2].target='团队自定义的交付物';
 const outline=localOutline();
 assert.match(outline[0].target,/新增站点方案表/);
 assert.match(outline[1].target,/覆盖率、利用率对照表/);
 assert.equal(outline[2].target,'团队自定义的交付物');
 q=p.qs[1];q.target='为后续预算约束下的选址提供公平与效率的对照结果';
 assert.match(localPlans()[0].name,/分区域/);
 q=p.qs[2];assert.match(localPlans()[0].name,/服务缺口/);
 q=p.qs[0];assert.match(localPlans()[0].name,/集合覆盖选址/);
 const tied=planRanking([{bars:[60,60,60]},{bars:[60,60,60]}]);
 assert.deepEqual(tied.tied,[0,1]);assert.equal(tied.rec,-1);
 const ranges=tradeoffTransitions();
 assert.equal(ranges[0].start,0);assert.equal(ranges.at(-1).end,100);
 assert.equal(tradeoffTop(tradeoffRank(0)),'滨江中心');
 assert.equal(tradeoffTop(tradeoffRank(100)),'西郊片区');
 for(let w=0;w<=100;w++){
  const rank=tradeoffRank(w),best=Math.max(...cDemoSites.map(s=>s.fair*w+s.eff*(100-w)));
  assert.deepEqual(rank.filter(s=>s.score===rank[0].score).map(s=>s.name).sort(),cDemoSites.filter(s=>s.fair*w+s.eff*(100-w)===best).map(s=>s.name).sort());
  assert.equal(ranges.find(r=>w>=r.start&&w<=r.end).top,tradeoffTop(rank));
 }
 q.fairWeight=0;
 const chartLink=linkData('tradeoff',q);
 assert.match(block(chartLink),/Table 1\. Scores for Old Town and West District at four equity weights/);
 assert.match(block(chartLink),/Equity weight/);
 assert.equal(stale(chartLink),false);
 q.fairWeight=100;assert.equal(stale(chartLink),true);
 p.links=[{...chartLink,sec:6}];
 let ccard=conclusionCard(p.links[0],0);
 assert.match(ccard,/子问题/);assert.match(ccard,/参数版本/);assert.match(ccard,/实验记录/);assert.match(ccard,/图表/);
 assert.match(ccard,/Table 1/);assert.match(ccard,/只更新此条/);assert.match(ccard,/只影响本结论，论文正文不改写/);
 assert.match(ccard,/公平性权重已变化/);
 const old={id:'experiment-old',at:1,type:'回归',sig:'original',text:'平均等待时间下降 18%',sensitivity:'与原站点布局比较'};
 const current={...old,id:'experiment-new',at:2,text:'平均等待时间下降 16%',sensitivity:'与当前站点布局比较'};
 q.runs=[current,old];q.run=current.id;
 const legacy={kind:'result',qid:q.id,sec:0,value:old.text,sig:stamp([old.sig,old.id])};
 assert.equal(citedExperiment(legacy,q).id,old.id);
 assert.match(citedExperiment(legacy,q).baseline,/与原站点布局比较/);
 assert.equal(citedExperiment({...legacy,sig:'unknown'},q),undefined);
 p.paper[0]='人工写的摘要，平均等待时间下降 18%。';p.links=[legacy];
 let traced='';dialog=(title,body)=>{traced=body};
 traceNumber(0,'18%');
 assert.match(traced,/experiment-old/);assert.match(traced,/experiment-new/);
 assert.match(traced,/18%/);assert.match(traced,/16%/);
 assert.match(traced,/请先按当前条件完成实验核验/);
 assert.doesNotMatch(traced,/更新引用为最新/);
 assert.equal(p.paper[0],'人工写的摘要，平均等待时间下降 18%。');
 book.events=[{pid:'other-project',text:'other project event',role:1,external:true,tokens:998},{pid:p.key,text:'当前项目记录',role:1,external:true,tokens:42}];
 assert.match(collaborationBoard(),/当前项目记录/);
 assert.doesNotMatch(collaborationBoard(),/998|other project event|运行中/);
 assert.equal(cost([{external:true}]),'1 次调用 · 用量未返回');
 assert.match(cost([{external:true,tokens:20},{external:true}]),/20 tokens（部分未返回）/);
 view='method';
 cloud=true;
 api={request:async(path,body)=>{
  assert.equal(body.stage,'method');
  assert.equal(JSON.parse(body.context).ask,'生成建模方案');
  assert.match(collaborationBoard(),/运行中/);
  assert.match(collaborationBoard(),/分析协作讨论/);
  return {text:'模拟回复',draft:{name:'建议模型'},usage:{tokens:30}}
 }};
 session().input='生成建模方案';await sendPair();
 assert.equal(currentTurn().draft.name,'建议模型');
 assert.equal(currentTurn().tokens,30);
 assert.equal(q.model.name,undefined);
 assert.doesNotMatch(collaborationBoard(),/运行中/);
 assert.match(collaborationBoard(),/30 tokens/);
 console.log('PASS: workflow, C plans, weight ranges, citations, version restore and scoped collaboration activity')
};
assert.ok(src.includes('return app'));eval(src.replace('return app','return ('+test.toString()+')()'));
