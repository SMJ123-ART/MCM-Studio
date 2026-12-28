/* Research workflow, sharing the original radar, crew, rooms and providers. */
window.Research=(()=>{
'use strict';
const $=s=>document.querySelector(s),desk=$('#desk'),modal=$('#sheetDialog'),seeds=window.TriBodyMCMData.PROBLEMS;
const steps=['定题与拆题','比较与建模','求解与验证','论文与审稿'],routes=['topic','method','build','review'];
const roles=['hub','executor','coder','advisor'],names=['选题拆题官','建模师','程序员','审稿官'];
const stageOutput=['任务清单与交付物','模型、公式与验证计划','求解结果与核验记录','论文草稿与提交检查'];
const chapters=['Summary Sheet','Introduction','Assumptions & Notation','Data & Preparation','Model Development','Results','Sensitivity & Validation','Strengths & Limitations','Conclusion','References','Memo / Supplement','AI Use Report'];
const prompts=['问题、方法、核心数字与适用范围','用自己的话重述每项交付要求','假设的依据、变量定义与单位','数据来源、时间范围、清洗和缺失处理','按子问题写出模型、推导与求解过程','报告数值、图表并解释现实意义','比较基线，说明参数变化如何影响结论','说明偏差来源和失效条件','逐问回答并给出可执行建议','列出文内引用对应的完整出处','按题目要求填写备忘录等附加材料','核对当届规则，记录工具、用途、输入与核查过程'];
const checks=['逐项回答题面要求，含指定附加材料','复核数据、单位、图表、公式和引用','核对英文、匿名要求、队号与页数','核查 AI 使用说明和提交文件'];
const tasks={
A:['估计高温下的峰值负荷','识别超载风险与关键节点','比较限电与增容策略'],
B:['估算各补给点需求和时间窗','安排无人机航线与载重','检验强风和停机情景'],
C:['量化各区域的公平与效率','识别充电服务缺口及驱动因素','给出预算约束下的新增站点方案'],
D:['测算改造成本和减排收益','优化分期投资顺序','检验氢价与需求波动'],
E:['评价湿地生态服务','估算修复成本和长期效益','比较不同修复情景'],
F:['识别风险类别与暴露人群','模拟风险传播路径','比较监管政策及副作用']};
const deliverables={
 A:['一张高温时段峰值负荷估计表，列出基线、估计峰值及波动区间。','一张超载风险清单，标明高风险线路或节点、判定指标（负载率、持续时间）和优先级。','限电与增容两套策略的对比表，列出成本、可减少缺电时长和受影响用户，并给出推荐。'],
 B:['各补给点需求和时间窗汇总表，注明估计依据与不确定范围。','一张无人机航线与载重安排表，标出每架次路线、载重和返航余量。','强风与停机情景对比表，给出可执行备用方案和失效条件。'],
 C:['一张各区覆盖率、利用率对照表，指出哪些区覆盖低但利用率高。','一张服务缺口分布图，并列出需要用数据验证的可能原因。','一张预算约束下的新增站点方案表，列出候选位置、数量、成本、预期公平与效率提升及选择理由。'],
 D:['改造成本与减排收益测算表，列明关键假设、单位与敏感参数。','分期投资顺序方案表，给出每期项目、预算占用、减排目标和推荐理由。','氢价与需求波动下的情景对比表，说明最推荐路径何时失效。'],
 E:['湿地生态服务价值评价表，列出指标、权重、数据来源和单位。','修复成本与长期效益测算表，比较不同修复阶段的投入产出。','不同修复情景对比图或表，给出推荐情景与不确定性说明。'],
 F:['风险类别与暴露人群清单，标明数据来源、判定标准和覆盖缺口。','一张风险传播路径图，标出关键节点、传播条件和可干预环节。','监管政策对比表，列出效果、副作用、执行成本和推荐组合。']
};
const inputs={
A:['连续负荷、温度、跳变事件','容量、成本、负荷场景','历史峰值和极端天气记录'],
B:['距离矩阵、载重、时窗','航程、天气和任务清单','航线与需求序列'],
C:['分区站点、需求、使用率，归因需独立标签','地理邻接矩阵、分区协变量和因变量','专家判断矩阵、同口径评价指标'],
D:['预算、产能、年度排放','存量、流量、反馈系数','现金流、波动率与折现率'],
E:['水文、植被、修复投入','土地栅格和转移概率','生态指标与目标值'],
F:['传播网络、策略收益','个体规则与情景参数','风险频率、影响与暴露数据']};
const caveats={
A:['极端样本不足会使尾部估计不稳','情景数增加会推高求解成本','历史关系可能随气候改变'],
B:['需核实所有时窗和返航约束','极端天气分布难以估计','近似解需与小规模最优解比较'],
C:['警惕用构造评分的同一批指标预测评分','邻接权重敏感，空间关联不等于因果','判断矩阵需检验一致性'],
D:['规模大时要报告求解间隙','反馈环参数需校准','结论依赖价格过程假设'],
E:['长期外推需检查边界','网格尺度影响结果','权重可能放大指标偏差'],
F:['网络结构假设影响传播阈值','需多次随机重复','分组阈值可能改变排序']};
const base=[
{name:'加权综合评价',desc:'统一方向并归一化，比较备选对象。',formula:'S = w x′ + (1 − w) y′',formulaNote:'权重明确，便于解释排序',bars:[56,95,94],need:'可比较的指标列',risk:'权重改变可能导致名次变化'},
{name:'一元线性回归',desc:'用训练集拟合趋势，在留出样本上检验误差。',formula:'ŷ = a + b x',formulaNote:'提供可验证的预测基线',bars:[48,94,88],need:'成对观测值与留出样本',risk:'检查非线性和异常值'},
{name:'双指标 TOPSIS',desc:'比较各对象与正、负理想点的相对距离。',formula:'C = D⁻ / (D⁺ + D⁻)',formulaNote:'同时度量两个方向的距离',bars:[61,87,85],need:'至少两项有差异的数值指标',risk:'极端值会改变理想点'}];
const sample={
A:'Hour,Temperature,Load\n1,27,51\n2,29,57\n3,30,59\n4,33,64\n5,35,77\n6,38,91\n7,39,96\n8,40,101',
B:'Route,OnTime,Energy\nR1,91,43\nR2,86,38\nR3,95,62\nR4,72,47\nR5,85,39',
C:'District,Access,Utilization\nNorth,88,53\nSouth,64,92\nEast,81,73\nWest,52,84\nCentral,95,65\nSuburb,69,79',
D:'Port,Reduction,Cost\nA,64,45\nB,87,78\nC,55,25\nD,75,53',
E:'Site,Recovery,Cost\nA,73,35\nB,88,73\nC,64,22\nD,81,68',
F:'Policy,Protection,Cost\nA,85,49\nB,72,30\nC,88,75\nD,77,35'};
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const time=n=>new Date(n).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const copy=v=>JSON.parse(JSON.stringify(v)),pct=a=>Math.round(100*a.filter(Boolean).length/a.length);
const legacyKey='mcm.research.v3:'+location.pathname;
const key=location.protocol==='file:'?'mcm.research.local.v4':legacyKey;
function localBook(){
 const saved=JSON.parse(localStorage.getItem(key)||'null')||{projects:[],events:[]};
 if(key===legacyKey)return saved;
 for(const name of Object.keys(localStorage).filter(n=>n.startsWith('mcm.research.v3:'))){
 try{
 const old=JSON.parse(localStorage.getItem(name));
 if(!Array.isArray(old?.projects)||!Array.isArray(old.events))continue;
 const items=old.projects.filter(a=>!saved.projects.some(b=>b.key===a.key));
 if(!items.length||!confirm('发现 '+items.length+' 个旧项目。将它们合并到本机工作台？旧副本仍会保留。'))continue;
 saved.projects.push(...items);
 saved.events.push(...old.events.filter(e=>items.some(a=>a.key===e.pid)));
 localStorage.setItem(key,JSON.stringify(saved))
 }catch{toast('旧项目无法自动迁移，请在原位置导出备份')}
 }
 return saved
}
let h,E,api,toast,crew,team,remote=false,cloud=false,version=0,status='',timer,dirty=false,sending=false,blocked=false;
let book={projects:[],events:[]},p,q,view='home',preview=seeds[0],sec=0,flight=null;
const projectEvents=()=>book.events.filter(e=>e.pid===p?.key||String(e.pid).startsWith('preview-'));
const question=(title='',seed='')=>({id:id(),title,model:{},runs:[],engine:seed==='A'?'reg':'top',x:1,y:2,label:0,weight:50,dx:'max',dy:'BDEF'.includes(seed)&&seed?'min':'max',delta:10});
const getQ=()=>p?.qs.indexOf(q)+1;
function setStatus(s){status=s;if($('#saveNote'))$('#saveNote').textContent=s}
let baseline=copy(book),recoveryKey='',pendingMerge=null,cached=false;
function backupPending(){
 try{sessionStorage.setItem(recoveryKey,JSON.stringify({version,baseline,book}));cached=true}
 catch{cached=false}
}
function restorePending(){
 try{
 const prior=JSON.parse(sessionStorage.getItem(recoveryKey)||'null');
 if(!prior)return;
 if(same(prior.book,book)){sessionStorage.removeItem(recoveryKey);return}
 book=prior.book;baseline=prior.baseline;version=prior.version;dirty=blocked=cached=true;
 setStatus('已恢复未同步草稿')
 }catch{}
}
function same(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
}
function mergeBooks(base,mine,theirs,choices=[]){
 const conflicts=[];
 function merge(a,b,c,path,k){
 if(same(b,c)||same(a,c))return b;
 if(same(a,b))return c;
 const all=[a,b,c];
 if(all.every(x=>x&&typeof x==='object'&&!Array.isArray(x))){
 const entries=Array.from(new Set(all.flatMap(Object.keys)),key=>[key,merge(a[key],b[key],c[key],path.concat(labels.method[key]||labels.topic[key]||labels.build[key]||key),key)]);
 return Object.fromEntries(entries.filter(([,v])=>v!==undefined))
 }
 if(all.every(Array.isArray)){
 if(k==='paper'||k==='checks')return Array.from({length:Math.max(...all.map(x=>x.length))},(_,i)=>merge(a[i],b[i],c[i],path.concat((k==='paper'?chapters:checks)[i]||i),i));
 if(['projects','qs','events','history','runs'].includes(k)){
 const identify=x=>k==='projects'?x.key:k==='qs'||k==='runs'?x.id:x.uid||JSON.stringify([x.pid,x.qid,x.at,x.role,x.text,x.label,x.stage]);
 const maps=all.map(list=>new Map(list.map(x=>[identify(x),x])));
 if(maps.some((m,i)=>m.size!==all[i].length)){
 const n=conflicts.push({path:path.join(' › '),mine:b,theirs:c})-1;
 return choices[n]==='team'?c:b
 }
 const ids=new Set([...maps[2].keys(),...maps[1].keys()]);
 const result=Array.from(ids,id=>{
 const [old,local,other]=maps.map(m=>m.get(id)),v=local||other;
 return merge(old,local,other,path.concat(v.seed?.title||v.title||v.label||v.text||k),'')
 }).filter(Boolean);
 if(['events','history','runs'].includes(k))result.sort((x,y)=>y.at-x.at);
 return k==='history'?result.slice(0,35):result
 }
 }
 const n=conflicts.push({path:path.join(' › '),mine:b,theirs:c})-1;
 return choices[n]==='team'?c:b
 }
 const merged=merge(base,mine,theirs,[],'');
 return {merged,conflicts}
}
function syncAlert(){
 return blocked?'<div class="warning rline" role="alert"><strong>尚未同步 · '+(cached?'草稿已暂存，当前标签页刷新可恢复':'暂存失败，请立即导出')+'</strong><div>'+btn('retrySync','重试同步','prime')+btn('backup','导出我的副本')+'</div></div>':''
}
function showSync(){
 if($('#syncAlert'))$('#syncAlert').innerHTML=syncAlert()
}
async function retrySync(){
 if(sending||flight)return toast('请等待当前请求完成后重试');
 sending=true;setStatus('正在核对团队版本…');
 try{
 const r=await api.request('notebook');
 if(flight||modal.open){setStatus('等待重试');return}
 const latestBook=r.book||{projects:[],events:[]};
 const {conflicts}=mergeBooks(baseline,book,latestBook);
 pendingMerge={latestBook,version:r.version,local:copy(book),conflicts};
 if(conflicts.length){
 const render=v=>E(v===undefined?'（已删除）':typeof v==='string'?v:JSON.stringify(v,null,2));
 setStatus('有 '+conflicts.length+' 处冲突待选择');
 dialog('核对并发修改',tip('不同位置的修改会自动合并。同一处请逐项选择，关闭窗口可保留草稿稍后再处理。')+
 conflicts.map((x,i)=>'<section class="rbox"><strong>'+E(x.path)+'</strong>'+['mine','team'].map((key,j)=>'<label class="syncChoice"><input type="radio" name="conflict'+i+'" value="'+key+'"> '+(j?'团队最新版':'我的草稿')+'<pre>'+render(j?x.theirs:x.mine)+'</pre></label>').join('')+'</section>').join('')+btn('backup','导出我的副本')+btn('resolveSync','合并并保存','prime'));
 return
 }
 }catch(e){setStatus('同步失败 · 请重试');toast(e.message);return}
 finally{sending=false}
 return resolveSync()
}
function resolveSync(){
 const r=pendingMerge;
 if(!r||!same(r.local,copy(book))||flight)throw Error('草稿已变化，请关闭并重新核对');
 const choices=r.conflicts.map((_,i)=>$('input[name="conflict'+i+'"]:checked')?.value);
 if(choices.some(x=>!x))throw Error('请为每一处冲突选择要保留的内容');
 const {merged}=mergeBooks(baseline,book,r.latestBook,choices);
 if(merged.projects.some(x=>!x.qs.length||x.links?.some(l=>l.qid&&!x.qs.some(a=>a.id===l.qid))||x.archived?.some(v=>x.qs.some(a=>a.id===v.id))))return toast('归档和引用发生冲突，请导出副本并核对后再试');
 book=copy(merged);baseline=r.latestBook;version=r.version;pendingMerge=null;
 blocked=false;dirty=true;backupPending();modal.close();choose(p?.key,q?.id);draw();return flush()
}
function mark(){
 dirty=true;clearTimeout(timer);
 if(remote){
 if(blocked){backupPending();showSync();return}
 setStatus('保存中…');timer=setTimeout(flush,400)
 }else {try{localStorage.setItem(key,JSON.stringify(book));dirty=false;setStatus('本机已保存')}catch{setStatus('存储不足 · 请导出')}}
}
async function flush(){
 if(!dirty||sending||blocked||!remote)return;
 dirty=false;sending=true;
 const sent=copy(book);
 try{
 version=(await api.request('notebook',{version,book:sent})).version;
 baseline=sent;
 if(!dirty){try{sessionStorage.removeItem(recoveryKey);cached=false}catch{}}
 else if(cached)backupPending();
 setStatus(team?'团队已同步':api.hosted?'临时已保存':'已保存');showSync()
 }catch(e){
 dirty=blocked=true;backupPending();showSync();
 setStatus(e.status===409?'版本冲突 · 请重试同步':'未保存 · 请重试同步');toast(e.message);return
 }finally{sending=false}
 if(dirty)return flush()
}
async function poll(){
 if(!remote||dirty||sending||flight||modal.open||document.hidden||document.activeElement.matches('input,textarea,select'))return;
 const prev=version;
 try{const r=await api.request('notebook?since='+prev);
 if(!flight&&!modal.open&&r.connectionVersion!==undefined&&connectionVersion!==r.connectionVersion){
 showConnection(r.connectionVersion,r.activeModel,!!r.coach);draw();toast('API 设置已更新 · '+(activeModel||'本地辅助'))}
 if(!flight&&!modal.open&&!dirty&&!sending&&version===prev&&r.version>prev&&r.book&&!document.activeElement.matches('input,textarea,select')){
 book=r.book;baseline=copy(book);version=r.version;choose(p?.key,q?.id);draw();setStatus('已同步新版本')}
 }catch{setStatus('同步中断')}
}
function choose(pk,qk){
 p=book.projects.find(v=>v.key===pk)||book.projects.at(-1);q=p?.qs.find(v=>v.id===qk)||p?.qs[0];
 if(p)preview=p.seed;app.pid=p?.seed.id;
 try{sessionStorage.setItem(key,JSON.stringify([p?.key,q?.id]))}catch{}
}
function log(role,text,extra={}){
 book.events.unshift({uid:id(),role,text,at:Date.now(),pid:p?.key||'',qid:q?.id,n:getQ()||0,who:team?.me?.name||'我',...extra});mark();refreshCollaboration()
}


function snapshot(label,stage=view){
 if(!p)return;
 const data=stage==='review'?{paper:p.paper,links:p.links,heading:p.heading,checks:p.checks}:stage==='topic'?{brief:p.brief,refs:p.refs,qs:p.qs.map(({title,id,target='',owner='',depends=''})=>({title,id,target,owner,depends}))}:stage==='build'?{...q,runs:undefined,model:undefined,title:undefined,target:undefined,depends:undefined,owner:undefined,lock:undefined,priority:undefined}:q.model;
 p.history.unshift({uid:id(),stage,at:Date.now(),qid:q.id,label,data:copy(data),n:getQ()});
 if(p.history.length>35)p.history.pop();
 mark()
}
function restore(i){
 if(flight)throw Error('请等当前协作完成后再恢复版本');
 const v=p.history[i];
 if(!v||!routes.includes(v.stage))throw Error('无法定位这个版本');
 const dest=p.qs.find(a=>a.id===v.qid);
 if(!dest&&['method','build'].includes(v.stage))throw Error('原子问题已移除。请先从拆题版本恢复该子问题。');
 if(!confirm('恢复「'+v.label+'」？当前阶段会先另存为版本。'))return;
 if(dest)choose(p.key,dest.id);
 snapshot('恢复前的内容',v.stage);
 const d=copy(v.data);
 if(v.stage==='review')Object.assign(p,d);
 else if(v.stage==='topic'){
 p.brief=d.brief;p.refs=d.refs;
 for(const a of d.qs){let item=p.qs.find(v=>v.id===a.id);if(!item){item=question();p.qs.push(item)}Object.assign(item,a)}
 }else if(v.stage==='build'){for(const k of ['solveMode','derivation','conclusion','validation','expression','bindings','basis','sweep','proposed','query','data','source','run','external','interpret','limitations','approved','xExpr','yExpr','reason','trial'])delete q[k];Object.assign(q,d)}
 else q.model=d;
 log(routes.indexOf(v.stage),'恢复版本 · '+v.label);go(v.stage)
}
function create(s){
 const a={key:id(),seed:copy(s),heading:s.paperShort||'',qs:(tasks[s.id]||s.tasks||['']).map(t=>question(String(t),s.id)),history:[],paper:chapters.map(()=>''),links:[],checks:[],brief:s.statement||s.background||s.sub||'',refs:s.official||''};
 if(!a.qs.length)a.qs=[question()];
 book.projects.push(a);choose(a.key);for(const e of book.events.filter(e=>e.pid==='preview-'+s.id)){e.pid=a.key;e.qid=q.id;e.n=1}sec=0;log(0,'建立项目 · '+s.title);
 snapshot('初始拆题','topic');go('topic')
}
const valid=a=>!!a?.trim();
const modelOK=a=>['name','why','assume','vars','formula','limit','test'].every(k=>valid(a.model[k]));
function stamp(obj){
 const str=JSON.stringify(obj);let x=7,y=9;
 for(let i=0;i<str.length;i++){x=Math.imul(31,x)+str.charCodeAt(i)|0;y=Math.imul(131,y)+str.charCodeAt(i)|0}
 return x+'_'+y
}
const sig=a=>nonTable(a)?solutionStamp(a):stamp([p.brief,a.depends,a.title,a.target,a.model,a.data,stamp(p.datasets?.[a.data]?.text||""),a.x,a.y,a.xExpr||'',a.yExpr||'',a.label,a.engine,a.dx,a.dy,a.weight,a.delta,a.external,a.source]);
const latest=a=>a.runs.find(r=>r.id===a.run);
const fresh=a=>!!latest(a)&&solutionMode(a)!=='choose'&&latest(a).sig===sig(a);
const approveKey=a=>stamp([sig(a),a.run,a.interpret,a.limitations,a.reason]);
const ready=a=>a.approved===approveKey(a)&&!evidenceProblem(a);
const digest=()=>stamp([p.brief,p.qs.map(a=>[a.title,a.target,a.depends])]);
const locked=a=>modelOK(a)&&a.lock===stamp(a.model)&&!prerequisite(a);
function progress(){
 if(!p)return [0,0,0,0];
 return [pct([valid(p.brief),...p.qs.flatMap(a=>[valid(a.title),valid(a.target)]),p.confirmed===digest()]),
 pct(p.qs.flatMap(a=>[valid(a.model.name),valid(a.model.formula),modelOK(a),locked(a)])),
 pct(p.qs.flatMap(a=>[nonTable(a)?pathInputs[solutionMode(a)].every(f=>valid(a[f])):solutionMode(a)==='table'&&(!!a.data||valid(a.external)),fresh(a)&&!mismatch(a),ready(a)])),
 pct([...p.paper.slice(0,10).map((v,i)=>valid(v)||p.links.some(l=>l.sec===i)),...checks.map((_,i)=>p.checks[i]),(p.links.length||p.paper.some(valid))&&!p.links.some(stale),p.review===reviewKey()])];
}
const reviewKey=()=>stamp([p.heading,p.paper,p.links,p.checks,p.qs.map(a=>[a.run,a.title,a.model,a.interpret,a.limitations,a.reason,ready(a),sig(a)]),p.refs,p.brief]);
function next(){let i=progress().findIndex(x=>x<100);return i<0?3:i}
function useStep(i){

 if(!p&&i>0){toast('先在共享黑板输入研究问题，或从题库建项');return go('home')}
 if(p&&i>0&&i<3&&view==='home')q=p.qs.find(a=>i===1?!locked(a):!ready(a))||q;
 go(routes[i])
}
function go(v){
 modal.close();view=!p&&routes.includes(v)?'topic':v;
 const hash=view==='home'?'#model':view==='review'?'#paper':'#task/'+view;
 if(location.hash!==hash)history.pushState(null,'',hash);
 draw();window.scrollTo({top:0,behavior:'instant'})
}
function fromHash(){
 const v=location.hash.split('/')[1];
 view=location.hash==='#paper'?'review':routes.includes(v)?v:'home';
 if(!p&&view!=='home')view='topic';draw()
}
const btn=(action,label,style='',value='')=>`<button type="button" class="rb ${style}" data-do="${action}" data-val="${E(value)}">${label}</button>`;
const nextBtn=(i,label=steps[i])=>btn('step',label+'　→','prime',i);
const box=(title,body,side='')=>`<section class="rbox"><div class="rline"><h2>${title}</h2>${side}</div>${body}</section>`;
const tip=t=>`<p class="hint">${t}</p>`;
const tag=(s,c='')=>`<span class="rtag ${c}">${s}</span>`;
const options=(arr,idx)=>arr.map((v,i)=>`<option value="${i}" ${i==idx?'selected':''}>${E(v)}</option>`).join('');
const field=(k,label,ph='',rows=0,obj=q)=>`<label class="rf">${label}${rows?`<textarea data-field="${k}" rows="${rows}" placeholder="${E(ph)}">${E(obj?.[k])}</textarea>`:`<input data-field="${k}" placeholder="${E(ph)}" value="${E(obj?.[k])}">`}</label>`;
const meter=n=>`<span class="rmeter"><i style="width:${Number(n)}%"></i></span>`;
function dialog(title,body){
 modal.classList?.remove('wide');
 modal.innerHTML=`<div class="rline"><h2>${title}</h2>${btn('close','关闭 ×')}</div>${body}`;
 if(!modal.open)modal.showModal();modal.scrollTop=0
}
function saveFile(name,text,type='text/plain'){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000)
}
let intake='',records=[],searchSerial=0;
const quickTopics=[
 ['校车班距与车辆配置','早高峰校车调度\n宿舍到教学区每小时有 720 人单向出行，每车 40 座，计划载客率不超过 90%。车辆正常往返一圈需 30 分钟，遇堵时可达 36 分钟，最快 24 分钟。\n1. 高峰期最长每隔几分钟发一班车？\n2. 正常需要几辆车？如果遇到拥堵，需要额外准备几辆？'],
 ['匀速行驶距离','一辆车时速 60 公里，行驶 2 小时，能走多远？']
];
function topicOptions(){
 dialog('直接选择研究题目',quickTopics.map(([name,statement],i)=>box(name,tip(E(statement))+btn('useTopic','用这道题建项 →','prime',i))).join('')+btn('pick','浏览更多题目'))
}
function recoverBrief(){
 if(!valid(p.brief)){p.brief=[p.seed.statement,p.seed.background,p.seed.sub,p.seed.title].find(valid);mark();toast('已恢复项目原题，请核对')}
}
function fillTasks(items){
 const fallback=localOutline(),titles=splitPrompt(p.brief);
 items.forEach((a,i)=>{
 if(!valid(a.title))a.title=titles[i]||fallback[i]?.title||p.seed.title;
 if(!valid(a.target))a.target=fallback[i]?.target||'回答「'+a.title+'」，核对依据与适用条件。'
 })
}
function optionalRoute(){
 return dialog('选择下一步',tip('可以让 AI 根据原题重新设计方案，或先整理已有材料。缺少证据的任务会保留为待验证。')+
 (cloud?btn('noData','AI 改为无需外部数据的方案 · 1 次','prime'):btn('api','连接 AI 获取其他方案','ai'))+
 btn('step','比较其他模型','',1)+btn('pendingPaper','整理阶段稿'))
}
function stageDraft(){
 const parts=p.qs.map((a,i)=>'Q'+(i+1)+'　'+a.title+'\n'+(a.target||'')+'\n'+[a.model.name,a.model.formula,a.model.test].filter(valid).join('\n')+'\n'+(ready(a)?'已核验 · '+a.interpret:'待验证 · 尚无已核验结论'));
 const text=[p.seed.title+' · 阶段稿',p.brief,...parts].join('\n\n');
 dialog('阶段稿 · 保留未完成任务', '<div style="white-space:pre-wrap">'+E(text)+'</div>'+btn('saveStage','导出阶段稿','prime')+btn('close','继续研究'));
 $('#sheetDialog [data-do=saveStage]').onclick=()=>saveFile('MCM-progress.txt',text)
}
function welcome(){
 return `<article class="crew-board startBoard"><div class="rline"><strong>共享黑板</strong>${btn('api',cloud?'AI 已连接':'配置 AI','plain')}</div>
 <h1>选择或导入赛题</h1><p class="hint">直接选题即可开始。也可以导入或粘贴自己的题面。</p><textarea id="intake" rows="4" aria-label="赛题或研究问题" placeholder="粘贴赛题，或描述你要解决的问题、已有数据和限制条件…">${E(intake)}</textarea>
 <div class="rline"><label class="rb">导入题面<input hidden type="file" id="intakeFile" accept=".md,.txt"></label></div>
 ${btn('pick','从题库选题 →','prime')}
 ${btn('begin',intake.trim()?'建立项目，开始拆题 →':'建立自定义项目','plain')}
 ${btn('projects','打开项目或导入备份','plain')}</article>`
}
function startChargingDemo(){
 const seed=copy(seeds.find(x=>x.id==='C')||seeds[2]);
 create(seed);
 p.qs.forEach((a,i)=>{if(!valid(a.target)&&deliverables.C?.[i])a.target=deliverables.C[i]});
 p.confirmed=digest();
 p.datasets={...(p.datasets||{}),'充电站示例数据':{name:'充电站示例数据（演示 · 区域覆盖率/利用率）',text:sample.C}};
 q=p.qs[0];
 log(0,'载入充电站体验案例 · 3 问，附示例数据');
 go('method');
}
function cue(){
 if(view==='home'||view==='review')return '';
 const guide=(title,msg,action='')=>'<section class="stepCue"><div><b>'+E(title)+'</b><p>'+E(msg)+'</p></div>'+action+'</section>';
 const jump=(label,target)=>btn('jump',label+' →','prime',target);
 if(!p||picking)return guide('选择赛题','点选题目查看任务和难点，确定后用这道题建立项目。',btn('create','选用 '+preview.id+' 题 →','prime'));
 if(view==='topic')return '';
 if(p.confirmed!==digest())return guide('先确认拆题','核对每问的交付要求，避免依据旧题意求解。',nextBtn(0,'核对任务'));
 if(flight?.pid===p.key)return guide('处理中',flight.text+'，完成后可查看结果。');
 const id='Q'+getQ()+' · ';
 if(view==='method'){
 if(locked(q))return guide(id+'模型已确认',q.model.name+'，可继续计算或核验。',nextBtn(2,'进入求解'));
 if(modelOK(q)&&!prerequisite(q))return guide(id+'核对模型','已带入公式、假设和验证计划。确认后进入求解。',jump('查看已选模型','modelEditor'));
 return '';
 }
 if(!locked(q))return guide(id+'模型待确认','先选好本问模型，再准备求解条件。',nextBtn(1,'返回建模'));
 if(ready(q)){
 const n=p.qs.findIndex(a=>!ready(a));
 return guide(id+'已核验',n<0?'所有问题均已核验，可以生成论文初稿。':'下一问将沿用已核验的结论。',n<0?btn('publish','进入论文写作 →','prime'):btn('nextUnverified','继续 Q'+(n+1)+' →','prime',n))
 }
 if(fresh(q)&&!mismatch(q))return guide(id+'核验结果',q.reasonRun===q.run&&valid(q.reason)?'核对解读与局限，再确认本问结果。':'查看输出，生成核验说明，再由你确认。',jump('查看结果','runResult'));
 if(riskTask(q)&&solutionMode(q)==='sim')return guide(id+'传播仿真','下方可直接比较三组假设情景，无需填写参数或调用 API。');
 if(nonTable(q))return guide(id+'求解',pathInputs[solutionMode(q)].every(f=>valid(q[f]))?'核对下方条件，执行后将显示结果和验证。':cloud?'让 AI 准备求解条件，再核对并采用。':'可恢复原方案条件，或换用其他方案。');
 if(solutionMode(q)!=='table')return guide(id+'选择求解方式','按已知条件选择下方路径。仅使用观测数据时才需要表格。');
 if(q.engine==='other')return guide(id+'外部实验','可导入实验报告，或换用可直接运行的方案。',btn('alternatives','查看其他路径','prime'));
 if(!q.data)return guide(id+'准备数据','当前方法需要表格，也可以使用已有数据或更换求解方式。','<label class="rb prime">导入表格<input hidden type="file" id="quickCSV" accept=".csv,.tsv,.txt"></label>');
 return guide(id+'运行实验',mismatch(q)||'核对列名、单位和计算方法，再运行对照实验。',jump('检查配置','engine'))
}
function jumpTo(id){
 const el=$('#'+id);
 if(id==='sitingDemo'&&q)q.sitingDemoOpen=true;
 if(el){if(el.tagName==='DETAILS')el.open=true;el.scrollIntoView({block:'start'});if(id==='paperBody')el.focus({preventScroll:true})}
}

function citation(v){
 const authors=(v.author||[]).slice(0,3).map(a=>[a.given,a.family||a.name].filter(Boolean).join(' ')).join(', '),year=v.published?.['date-parts']?.[0]?.[0];
 return [authors,year,v.title?.[0],v['container-title']?.[0],'https://doi.org/'+v.DOI].filter(Boolean).join('. ')
}
function literature(){
 const saved=p.sources||[];
 dialog('查找参考文献 · Crossref',`<input id="litQuery" maxlength="240" aria-label="检索词" value="${E((q.searchQuery||q.model.name||q.title||p.seed.title).slice(0,240))}">${btn('searchLit','检索论文','prime')+ (cloud?btn('aiLit','AI 选词并检索 · 1 次','ai'):'')}
 ${tip('先检索，再核对并收录需要的文献。检索词会发送给 Crossref。AI 选词另发送问题、模型名和检索意图。收录前请通过 DOI 核对原文。')}
 <div id="litResults" aria-live="polite"></div><h3>项目文献 · ${saved.length}</h3>${saved.map((v,i)=>'<div class="item">'+E(v.text)+btn('citeLit','加入参考文献','',i)+'</div>').join('')||tip('收录的题录可供建模讨论和论文起草使用。')}`)
}
async function searchLiterature(useAI){
 const input=$('#litQuery'),out=$('#litResults'),request=++searchSerial,a=q,project=p;
 let query=input.value.trim();
 if(!query)input.value=query=(q.model.name||q.title||p.seed.title).slice(0,240);
 const visible=()=>request===searchSerial&&modal.open&&out===$('#litResults')&&q===a&&p===project;
 out.textContent=useAI?'正在提取英文检索词…':'正在检索…';
 try{
 if(useAI){
 if(flight)throw Error('已有模型请求正在进行');
 setFlight(0,'整理检索词');
 try{
 const res=await askModel({role:'hub',stage:'keywords',context:JSON.stringify({ask:query,question:a.title,method:a.model.name}).slice(0,4000)},130000);
 log(0,'AI 选词 · '+query,{pid:project.key,qid:a.id,note:res.draft?.query||res.text,external:true,...res.usage});
 if(!visible())return;
 query=res.draft?.query?.trim().slice(0,240)||query;input.value=query;out.textContent='正在检索…'
 }finally{setFlight()}
 }
 let items;
 if(remote)items=(await api.request('literature',{query},20000)).items;
 else{
 const params=new URLSearchParams({'query.bibliographic':query,rows:'8',select:'title,author,DOI,published,container-title'});
 const res=await fetch('https://api.crossref.org/works?'+params,{signal:AbortSignal.timeout(18000)});
 if(!res.ok)throw Error('检索服务暂不可用');
 items=(await res.json()).message.items
 }
 if(!visible())return;
 q.searchQuery=query;records=items.filter(v=>v.title?.[0]&&/^10\.\d+\//.test(v.DOI)).map(v=>({doi:v.DOI,text:citation(v)}));
 log(0,'检索论文 · '+query+' · '+records.length+' 条');
 out.innerHTML=records.map((v,i)=>`<div class="item">${E(v.text)}<div><a href="https://doi.org/${E(encodeURI(v.doi))}" target="_blank" rel="noopener">查看原文 ↗</a>　${btn('saveLit',p.sources?.some(x=>x.doi===v.doi)?'已收录':'收录到项目','',i)}</div></div>`).join('')||tip('未找到带 DOI 的论文，请换用英文关键词。')
 }catch(e){if(visible())out.innerHTML=tip(E(e.message)+' · 请重试或打开检索页。')+'<a target="_blank" rel="noopener" href="https://search.crossref.org/?q='+encodeURIComponent(query)+'">在 Crossref 中检索 ↗</a>'}
}
function scriptDialog(){
 const data=p.datasets?.[q.data],draft=q.script;
 dialog('程序员 · Python 脚本',tip(data?'可用字段 · '+E(parse(data.text)[0].join('、')):'按本问公式和已知条件生成，不要求上传文件。')+
 '<textarea id="codeTask" rows="3" placeholder="描述算法、输出要求或粘贴报错">'+E(draft?.task||'根据当前模型生成求解代码、对照实验和可视化，列出依赖。')+'</textarea>'+
 (cloud?btn('writeScript',draft?'按要求修改 · 1 次':'生成 Python · 1 次','prime'):btn('api','配置 AI 后生成 Python'))+
 (data&&q.engine!=='other'?btn('code','查看当前可复算脚本'):'')+
 tip('生成时会提交本问题目、模型、列名、参数和现有脚本。Python 草稿未执行，请核对后在自己的环境运行。')+
 '<div id="codeMsg" role="status">'+E(draft?.note||'')+'</div>'+
 (draft?'<textarea id="pyText" aria-label="Python 代码" rows="14">'+E(draft.code)+'</textarea>'+btn('saveScript','保存编辑')+btn('downloadPy','下载 .py')+(q.oldScripts||[]).map((s,i)=>btn('oldScript','恢复上一版 '+(i+1),'plain',i)).join(''):''))
}
async function writeScript(){
 if(flight)return toast('请等待当前请求结束');
 const a=q,project=p,task=$('#codeTask').value.trim()||'按当前模型解决'+q.title+'，输出结果并执行验证。',data=p.datasets?.[q.data],msg=$('#codeMsg'),prior=$('#pyText')?.value;

 msg.textContent='正在生成脚本…';setFlight(2,'生成 Python');
 try{
 const context=JSON.stringify({ask:task.slice(0,1300),question:q.title.slice(0,400),model:JSON.stringify(q.model).slice(0,1900),columns:data&&parse(data.text)[0].slice(0,60),parameters:nonTable(q)?pathInputs[solutionMode(q)].map(k=>shortText(q[k],300)):[q.xExpr||q.x,q.yExpr||q.y,q.delta,q.weight,q.dx,q.dy],previous:prior?.slice(0,4800)});
 const r=await askModel({stage:'coding',role:'coder',context},130000);
 log(2,'生成 Python · '+task.slice(0,100),{pid:project.key,qid:a.id,external:true,note:r.text,...r.usage});
 if(!r.draft?.code)throw Error('未收到完整代码，请重试');
 if(prior){(a.oldScripts??=[]).unshift({task:a.script.task,code:prior});a.oldScripts.length=Math.min(3,a.oldScripts.length)}
 a.script={task,code:r.draft.code,note:'生成时已通过语法检查。'+r.text};mark();
 if(q===a&&modal.open&&msg===$('#codeMsg'))scriptDialog();else toast('脚本已保存到对应子问题')
 }catch(e){msg.textContent=e.message;toast(e.message)}
 finally{setFlight()}
}

function top(){
 if(picking)return '';
 const pr=progress(),active=view==='home'?(flight&&flight.pid===p?.key?flight.role:next()):routes.indexOf(view);
 return `<nav id="trace" aria-label="建模流程">${steps.map((v,i)=>`<button type="button" style="--t:${crew[i].accent}" class="${i===active?'here':''}" ${i===active?'aria-current="step"':''} data-do="step" data-val="${i}"><b>0${i+1}</b><span>${v}</span><small>${pr[i]===100?'已完成':pr[i]+'%'}</small>${meter(pr[i])}</button>`).join('')}</nav>`
}
function nav(){
 if(!p&&view==='home')return '';
 return `<div class="rline tools"><div>${btn('home','项目总览',view==='home'?'on':'plain')}${btn('projects',E(p?p.seed.id+' · '+p.seed.title:'项目管理')+'　⌄')}${p&&!['home','topic'].includes(view)?`<label for="switchQ" class="questionLabel">当前子问题</label><select id="switchQ" aria-label="切换子问题">${options(p.qs.map((a,i)=>'Q'+(i+1)+' · '+(a.title||'待命名')),getQ()-1)}</select>`:''}</div><div><span id="saveNote">${E(status)}</span>${p&&!picking?btn('jump','协作进度','plain collabJump','collaboration'):''}${p&&!picking&&view!=='home'?btn('coach','打开协作讨论','ai'):''}${p&&!['topic','home'].includes(view)?btn('literature','查论文'+(p.sources?.length?' · '+p.sources.length:''),'plain'):''}</div></div>`
}
function draw(){
 const paper=view==='review';document.title=(view==='home'?'项目总览':steps[routes.indexOf(view)])+' · MCM Studio';
 $('#viewSwitch').dataset.active=paper?'paper':'model';
 document.querySelectorAll('[data-view-btn]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.viewBtn===$('#viewSwitch').dataset.active)));
 desk.dataset.page=view;
 const base=document.querySelector('meta[name="mcm-base"]')?.content||'';
 const end=`<div class="rline end"><span>MCM Studio　·　${api.hosted&&!team?'临时项目，请及时导出':'研究工作台'}</span><div>${api.hosted&&base?`<a href="${base}/offline/" target="_blank" rel="noopener">离线备份</a>`:''}${btn('backup','导出备份')}<a href="?classic=1#model">原版工作台 ↗</a></div></div>`;
 if(view==='home'){
  desk.innerHTML=top()+nav()+'<div id="syncAlert">'+syncAlert()+'</div>'+home()+end;
  return;
 }
 const content=`<div class="workMain">${cue()}<div id="discussion">${p&&!picking&&session().open?panel():''}</div>${({topic,method,build,review}[view])()}</div>`;
 desk.innerHTML=top()+nav()+'<div id="syncAlert">'+syncAlert()+'</div>'+(p&&!picking?`<div class="workGrid">${content}${collaborationBoard()}</div>`:content)+end;
}

function cost(events){
 const ext=events.filter(e=>e.external);
 if(!ext.length)return '无 API 调用';
 const reported=ext.filter(e=>e.tokens!=null);
 return ext.length+' 次调用 · '+(reported.length?reported.reduce((a,e)=>a+(Number(e.tokens)||0),0).toLocaleString('zh-CN')+' tokens':'用量未返回')+(reported.length>0&&reported.length<ext.length?'（部分未返回）':'')
}
function timeline(events){
 return `<div class="events">${events.map(e=>`<div style="--t:${crew[e.role]?.accent||'#fff'}"><small>${time(e.at)}　·　Q${E(e.n)}　${E(e.who)}</small><b>${names[e.role]||'队员'}</b><span>${E(e.text)}</span>${e.external?tag(E(e.model)+' · '+cost([e])):''}${e.note?`<details><summary>查看建议</summary>${E(e.note)}</details>`:''}</div>`).join('')||tip('选定题目后，关键操作和协作建议会按时间记录在这里。')}</div>`
}
function setFlight(role,text){
 flight=role==null?null:{role,text,pid:p?.key,qid:q?.id,n:getQ()};
 refreshCollaboration();
}
function collaborationBoard(){
 const pr=progress(),active=flight?.pid===p.key?flight:null;
 const events=book.events.filter(e=>e.pid===p.key);
 const rolesHTML=names.map((name,i)=>{
 const running=active?.role===i,here=i===routes.indexOf(view)||(view==='home'&&i===next()),done=pr[i]===100;
 const ev=events.filter(e=>e.role===i),last=ev[0];
 const state=running?'运行中':done?'已完成':here?'当前阶段':pr[i]?'待继续':'待开始';
 const task=running?`${active.n?'Q'+active.n+' · ':''}${active.text}`:stageOutput[i];
 const owner=team?.members.filter(m=>m.roles.includes(roles[i])).map(m=>m.name).join('、');
 return `<li class="roleTrack ${running?'running':here?'current':''}" style="--t:${crew[i].accent}"><div class="roleTrackHead"><b>${name}</b><span>${state}</span></div>
 <p>${E(task)}</p>${meter(pr[i])}<div class="roleTrackMeta"><span>${E(cost(ev))}</span><strong>${pr[i]}%</strong></div>
 ${owner?`<small>协作成员 · ${E(owner)}</small>`:''}${last?`<small title="${E(last.text)}">最近 · ${E(last.text)}</small>`:''}</li>`;
 }).join('');
 return `<aside id="collaboration" class="collabBoard" aria-label="智能体协作">
 <section class="rbox collabPanel"><div class="rline"><h2>智能体协作</h2><span class="liveState" role="status">${active?'正在运行':cloud?'API 可用':'本地模式'}</span></div>
 <ol class="roleTracks">${rolesHTML}</ol><div class="collabHistory"><div class="rline"><h3>最近活动</h3>${btn('history','记录与版本','plain')}</div>${timeline(events.slice(0,2))}</div></section></aside>`
}
function refreshCollaboration(){const el=$('#collaboration');if(el&&p&&!picking)el.outerHTML=collaborationBoard()}
function home(){
 const f=flight&&flight.pid===p?.key?flight:null;
 const pr=progress(),focus=f?.role??next(),events=projectEvents(),done=pr.every(n=>n===100);
 const activeQ=p&&(focus===1?p.qs.find(a=>!locked(a)):focus===2?p.qs.find(a=>!ready(a)):null)||q;
 const todo=['阅读赛题，明确每一问需要交付什么。','比较候选方案，选用后核对自动填入的公式和假设。','按模型选择推导、代入、仿真或数据分析，核对结果。','生成初稿，逐章修改，核对后导出。'];
 const node=i=>{
 const a=crew[i],active=focus===i&&(!done||!!f),ev=events.filter(e=>e.role===i);
 const owners=team?.members.filter(m=>m.roles.includes(a.id)).map(m=>m.name).join('、');
 return `<button class="crew-node ${active?'current':''}" data-agent-role="${a.id}" data-do="step" data-val="${i}" style="--accent:${a.accent};--p:${pr[i]}">
 <span class="crew-orb"><span class="crew-orb-core">${h.agentGlyph(a.id)}</span></span><span class="crew-plate">
 <span class="rline"><strong>${names[i]}</strong><small>0${i+1}</small></span>
 <span class="crew-task">${steps[i]}　·　${f?.role===i?'分析中':pr[i]===100?'已完成':active?'当前任务':pr[i]?'待继续':'待命'}</span>
 ${meter(pr[i])}<span class="rline"><small>${E(!p?['明确要回答的问题','找到计算规律','计算并比较误差','检查结论依据'][i]:(owners?owners+' · ':'')+cost(ev))}</small><b>${pr[i]}%</b></span></span></button>`};
 return `<section class="crew-stage">${h.crewStreams()}<div class="crew-col crew-col-left">${node(0)+node(2)}</div>
 ${!p?welcome():`<article class="crew-board"><div class="rline"><strong>共享黑板</strong>${tag(done?'已核对':f?'正在协作':'第 0'+(focus+1)+' 步','good')}</div>
 <h1>${done?'论文已核对':E(p.seed.title)}</h1>
 <div class="focusPanel"><small>当前重点 · 0${focus+1} ${steps[focus]} · ${names[focus]}</small><strong>${f?'协作进行中':pr[focus]===100?'本步已完成':pr[focus]?'继续当前步骤':'从这里开始'}</strong><p>${E(f?f.text:todo[focus])}</p></div>
 <div class="bnote">${f&&events[0]?.note?E(events[0].note.slice(0,110)):`<b>Q${p.qs.indexOf(activeQ)+1}　${E(activeQ.title)}</b><br>${E(activeQ.model.name||'尚未选定模型')} · ${activeQ.runs.length} 次实验`}</div>
 ${f?tag('正在处理 · '+names[f.role],'good'):nextBtn(next(),done?'检查与导出':'继续'+steps[next()])}
 <div class="rline"><small>已完成 ${pr.filter(v=>v===100).length} / 4 步</small>${btn('custom','＋ 新项目','ai')+btn('library','历年题库 ↗','plain')}</div></article>`}
 <div class="crew-col crew-col-right">${node(1)+node(3)}</div></section>
 ${!p?'<div class="startFoot">确定研究问题　→　查文献、推公式　→　编程验证　→　撰写与审稿</div>':box('协作时间轴 · 谁在做什么',timeline(events.slice(0,5)),`<div>${tag(cost(events))}${btn('history','全部记录与版本 →')}</div>`)}
 ${p?box('子问题进度',p.qs.map((a,i)=>`<div class="rline item">${btn('openQ','Q'+(i+1)+'　'+E(a.title),'plain',i)}${tag(E(a.owner||'未分工')+' · '+(ready(a)?'已核验':!fresh(a)&&a.run?'结果待更新':locked(a)?'模型已确认':'待建模'))}</div>`).join('')):''}`
}
let picking=false;
let pickReasons={};
function picker(){
 const s=preview,marks=s.metrics||[];
 const score=marks.length?Math.round(.2*marks[0][1]+.6*marks[1][1]+.2*marks[2][1]):null;
 const taskList=tasks[s.id]||s.tasks||[];
 const why=pickReasons[s.id];
 const reco=marks.length?`<section class="reco">
  <div class="rline"><b>为什么推荐这道题</b><span class="rtag good">匹配度 ${score} 分 · 示例指标</span></div>
  <p class="recoScore">${marks.map(([k,n],i)=>`${E(k)} ${n} × ${[20,60,20][i]}%`).join(' + ')} = <strong>${score} 分</strong></p>
  <ul>
   <li><b>建模空间：</b>${E(s.sub)}${s.solveBrief?'；'+E(s.solveBrief):''}</li>
   <li><b>数据与风险：</b>需要先核查${E((s.risks||[]).join('、')||'题面与数据可得性')}，建议先用小样本验证。</li>
   <li><b>推进方式：</b>共 ${taskList.length||'若干'} 个任务，建议从「${E(taskList[0]||s.sub)}」入手。</li>
  </ul>
  <div class="rline"><span class="tfHint">${cloud?'本地理由为规则估算；可让 AI 结合团队条件补充推荐理由。':'接入 AI 后可按团队条件生成推荐理由。'}</span>${cloud?btn('askPick','让 AI 写推荐理由','ai'):btn('api','连接 AI','ai')}</div>
 </section>`:'';
 const aiWhy=why?`<section class="reco ai"><div class="rline"><b>AI 推荐理由</b>${tag(why.model||'模型生成')}</div><p>${E(why.text)}</p><small>${why.tokens!=null?why.tokens+' tokens · ':''}仅作选题参考，评分仍以题面和数据为准。</small></section>`:'';
 return `<div class="rline title"><h1>选题雷达</h1><div>${btn('library','历年题库 ↗')}${btn('custom','＋ 自定义赛题')}</div></div>
 <div class="pickgrid"><aside>${seeds.map(a=>btn('preview',`<b>${a.id}</b><span>${E(a.title)}<small>${E(a.type)}</small></span>`,s.id===a.id?'on':'',a.id)).join('')}</aside>
 ${box(E(s.title),`<h3>${E(s.sub)}</h3><div class="cols3">${marks.map(([k,n])=>`<div>${E(k)} <b>${E(n)}</b>${meter(n)}</div>`).join('')}</div>
 ${reco}${aiWhy}
 <h3>拆题简报</h3>${tip(E(s.tension||s.note||s.background||''))}
 ${taskList.map((t,i)=>`<div class="todo"><b>0${i+1}</b>${E(t)}</div>`).join('')}
 <div class="rline"><div>${btn('create','采用此题并编辑拆题　→','prime')}${btn('cancelPick',p?'返回当前项目':'返回总览','plain')}</div></div>`,tag(marks.length?score+' 分 · 示例':'题库','good'))}
 <div class="rbox scan"><div class="rline"><b>赛题分布</b>${tag('点击切换')}</div><div class="radar-mount">${h.radarSvg(s.id,seeds).replace(/，匹配度 \d+/g,'')}</div>${tip('雷达为示意位置。评分来自示例题设，不代表团队能力或获奖概率。')}</div></div>`
}
const topicStates=new Map();
const completeTask=a=>valid(a.title)&&valid(a.target);
function topicState(){
 if(!topicStates.has(p.key))topicStates.set(p.key,{step:p.qs.some(a=>a.target||a.model.name)?2:0});
 return topicStates.get(p.key)
}
function topicMove(step){
 const s=topicState();s.step=step;
 if(step!==2)s.edit=false;
 go('topic')
}
function taskPreview(a,i){
 return `<article class="taskRow"><b>Q${i+1}</b><div><strong>${E(a.title||'待补充问题')}</strong>
 <p>${E(a.target||'还未确定交付内容')}</p></div>${btn('editTask','修改','plain',i)}</article>`
}
function localOutline(){
 const initial=established()||tasks[p.seed.id];
 const titles=initial?p.qs.map(a=>a.title):splitPrompt(p.brief);
 return (titles.length?titles:[p.brief.slice(0,120)]).map((title,i)=>{
 const a=initial?p.qs[i]:{};
 const target=/检验|影响|情景|风险/.test(title)?'对比不同情景的结果，列出最差情况和失效条件。':
 /预测|估|需求|测算/.test(title)?'给出分项估计表，注明单位、估计依据与误差范围。':
 /优化|策略|方案|安排|调度/.test(title)?'给出可执行方案，核对资源限制并与现状比较。':'列出主要指标和对比结果，说明判断依据与适用范围。';
 const goal=/班距|发一班|发车间隔/.test(title)?'最长可行班距（分钟）及超限检验':/几辆|备用车/.test(title)?'正常和拥堵时的最小整车数、备用车数及调车阈值':/路程|多远/.test(title)?'给出行驶距离和单位，并反向验证':target;
 const preset=(deliverables[p.seed.id]||[])[tasks[p.seed.id]?.indexOf(title)];
 return {title:title||p.seed.title,target:a?.target&&a.target!==target?a.target:preset||a?.target||goal,depends:a?.depends||''}
 })
}
function established(){
 return p.qs.some(a=>a.target||a.model.name||a.data||a.runs.length||a.owner||a.depends)||p.links.length||p.history.length>1||p.archived?.length||!same(p.history[0]?.data?.qs?.map(a=>a.title),p.qs.map(a=>a.title))
}
async function prepareOutline(online){
 recoverBrief();const s=topicState(),proj=p,base=digest(),keep=established(),info={pid:p.key,qid:q.id,n:getQ()};
 if(!online&&!established()&&!tasks[p.seed.id]&&splitPrompt(p.brief).length===12)toast('本地最多提取前 12 问，请核对是否有遗漏');
 if(flight)return toast('请等待当前任务完成');
 let items,note;
 try{
 if(online){
 const context=JSON.stringify({brief:p.brief,problem:p.seed.title,hints:p.qs.map(a=>[a.title,a.target,a.depends]),keepOrder:!!keep,ask:s.intent||''});
 if(context.length>12000)return toast('题面太长，请保留问题和关键条件后再提交');
 setFlight(0,'分析题面');s.busy=true;draw();
 const r=await askModel({role:'hub',stage:'outline',context},130000);
 items=r.items;note=r.text;
 log(0,'生成拆题清单',{...info,external:true,who:'AI 拆题',note,...r.usage});
 if(!items?.length)throw Error('请重启 Studio.cmd 以启用新版拆题服务');
 if(keep&&items.length!==proj.qs.length)throw Error('AI 返回的任务数量与现有项目不同，已保留原清单。请按原问题数量重新生成。')
 }else items=localOutline();
 if(p!==proj||base!==digest())throw Error('题面或项目已变化，请重新整理');
 s.preview={base,items,note,online,keep};s.step=1;
 }catch(e){toast(e.message==='未知提案阶段'?'请关闭旧服务并重新启动 Studio.cmd，或先使用本地草案':e.message)}
 finally{if(online){s.busy=false;setFlight()}if(view==='topic'&&p===proj&&!picking)draw();else refreshPair()}
}
function adoptOutline(){
 const s=topicState(),d=s.preview;
 if(!d||d.base!==digest()){s.step=0;draw();throw Error('题面或问题已修改，请重新整理')}
 if(d.keep&&!confirm('按原顺序更新问题、交付内容与约束？模型、分工及实验记录会保留，受影响的结果需重新核验。'))return;
 snapshot('采用拆题清单前','topic');
 const old=p.qs;
 p.qs=d.items.map((a,i)=>Object.assign(old[i]||question('',p.seed.id),{title:a.title,target:a.target,depends:a.depends||''}));
 if(old.length>p.qs.length)(p.archived??=[]).push(...old.slice(p.qs.length));
 choose(p.key,p.qs[0].id);s.preview=null;s.intent='';s.edit=false;
 log(0,'采用'+(d.online?' AI':'本地')+'拆题清单 · '+p.qs.length+' 问');topicMove(2)
}
function topic(){
 if(!p||picking)return picker();
 const s=topicState();
 if(s.step===1&&s.preview?.base!==digest())s.step=0;
 const d=s.preview,step=s.step;
 const head=`<header class="tfHead"><small>${E(p.seed.title)}</small>
 <nav aria-label="拆题进度">${['核对题面','拆题草案','确认任务'].map((v,i)=>`<span ${step===i?'aria-current="step"':''}>${i+1}　${v}</span>`).join('')}</nav></header>`;
 const wrap=body=>'<div class="topicFlow">'+head+body+'</div>';
 if(s.busy)return wrap(box('选题拆题官正在整理任务…',tip('正在提取题目中的问题、交付内容与限制。原有项目保持不变。')));
 if(step===0){
 const url=p.seed.url&&/^(?:https:\/\/|(?:\/[^/]+)*\/?library\/)/.test(p.seed.url)?`<a href="${E(p.seed.url)}" target="_blank" rel="noopener">查阅原题 ↗</a>`:'';
 return wrap(box('这次要解决什么问题？',
 field('brief','题目或研究问题','粘贴原题，或用几句话描述目标和限制。',5,p)+
 `<div class="rline"><div>${url}${btn('pick','换一道题','plain')}</div>${d&&d.base===digest()?btn('resumeOutline','继续上次草案 →','plain'):btn('manualTasks',established()?'返回已有任务':'自己拆题','plain')}</div>`+
 '<div class="tfHint">'+(cloud?'选题拆题官会根据题面列出每问要做什么、交什么。将发送题面和已有任务，调用一次模型，可能计费。':'可先按题面生成本地草案。接入 AI 后可结合题意和你的要求重新拆分。')+'</div>'+
 (cloud?'<details><summary>补充给 AI 的要求（选填）</summary><textarea id="splitIntent" rows="2" maxlength="600" placeholder="例如：按原题分成三问，重点保留预算限制">'+E(s.intent||'')+'</textarea></details>':'')+
 `<div class="tfActions">${cloud?btn('localSplit','生成本地草案 →','plain')+btn('aiSplit','让 AI 拆题 →','prime'):btn('api','连接 AI','ai')+btn('localSplit','生成本地草案 →','prime')}</div>`))
 }
 if(step===1)return wrap(box('建议拆成 '+d.items.length+' 个任务',
 tip(d.online?E(d.note):'根据题库或题面分段生成的本地建议，请核对是否符合原题。')+
 d.items.map((a,i)=>`<details class="tfDraft"><summary><span>Q${i+1}</span><div><strong>${E(a.title)}</strong><p>${E(a.target)}</p></div><small>调整 ▾</small></summary>
 ${['title','target','depends'].map((k,j)=>`<label class="rf">${['要解决的问题','要交付的结果','限制条件（选填）'][j]}<textarea rows="2" data-outline="${i}" data-part="${k}">${E(a[k]||'')}</textarea></label>`).join('')}</details>`).join('')+
 (d.keep?tip('采用后按原顺序更新现有问题，原稿自动存为版本。'):tip('草案尚未写入。点击任一任务可修改，采用后仍可增删。'))+
 `<div class="rline">${btn('backBrief',cloud?'← 改题面或要求 AI 重拆':'← 返回题面','plain')}${btn('adoptOutline','采用草案，核对任务 →','prime')}</div>`,tag(d.online?'AI 建议':'本地建议')));
 if(s.edit)return wrap(box('修改 Q'+getQ(),
 field('title','要解决的问题','写下一个具体问题',2)+field('target','要交付的结果','例如：列出各站点的补给数量和到达时间',2)+
 '<details><summary>限制条件与负责人（选填）</summary>'+field('depends','限制条件','预算、时间或依赖的上一问结果',2)+field('owner','负责人','队员姓名')+'</details>'+
 `<div class="rline">${p.qs.length>1?btn('archive','归档本问','plain'):'<span></span>'}${btn('taskDone','返回任务清单 →','prime')}</div>`));
 return wrap(box('确认任务清单',p.qs.map(taskPreview).join('')+
 `<div class="rline">${btn('addQ','＋ 添加一问','plain')}${btn('backBrief','修改题面或重新拆题','plain')}</div>`+
 '<details><summary>查看题面 · 补充资料来源（选填）</summary>'+tip(E(p.brief))+field('refs','资料来源','记录原题、数据或文献出处',2,p)+btn('insert','将来源插入论文 ↗','plain','refs')+'</details>'+
 `<div class="tfActions">${btn('confirm','确认 '+p.qs.length+' 问，进入建模 →','prime')}</div>`,tag(p.qs.filter(completeTask).length+' / '+p.qs.length+' 已填写')))
}
function candidates(){
 const s=p.seed;
 if(s.id==='A'||!s.methods?.length)return (s.id==='A'?['tail','capacity','quant']:['sum','reg','top']).map((k,i)=>{
 const [name,formula,desc,risk,need,formulaNote]=recipes[k];
 return {name,formula,desc,risk,need,formulaNote,k,bars:s.methods?.[i]?.bars||base[i].bars}
 });
 return (s.methods?.length?s.methods:base).slice(0,3).map((m,i)=>({...m,need:inputs[s.id]?.[i]||m.need||'按题意补充输入字段',risk:caveats[s.id]?.[i]||m.risk||'用独立数据检查泛化能力',bars:m.bars||[60,70,65]}))
}
function rank(){
 const weights=[[.25,.35,.4],[.1,.2,.7],[.1,.75,.15],[.7,.2,.1]][q.priority||0];
 const scores=candidates().map(m=>Math.round(m.bars.reduce((a,b,i)=>a+b*weights[i],0)));
 return {rec:scores.indexOf(Math.max(...scores)),weights,scores}
}
function formula(s){
 return E(s).replace(/_\{([^{}]+)\}|_(i?k|i[jk]?|j)(?![A-Za-z0-9])/g,(_,group,index)=>'<sub>'+(group||index)+'</sub>').replace(/\^\{([^{}]+)\}|\^([+−⁺⁻])/g,(_,group,power)=>'<sup>'+(group||({'⁺':'+','⁻':'−'})[power]||power)+'</sup>').replace(/&lt;(\/?(?:sup|sub|i))&gt;/g,'<$1>').replace(/&lt;span class=&quot;(frac|num|den)&quot;&gt;/g,'<span class="$1">').replace(/&lt;\/span&gt;/g,'</span>').replace(/&amp;(gt|lt);/g,'&$1;')
}
// Proposal inputs are scoped to one question, including verified upstream results.
const modelKeys=['name','why','formula','assume','vars','limit','test'];
const shortText=(t,n=500)=>String(t||'').slice(0,n);
function upstream(a=q){
 return p.qs.slice(0,p.qs.indexOf(a)).filter(ready).map(x=>({
  task:x.title,result:shortText(latest(x).text),interpret:shortText(x.interpret),formula:shortText(x.model.formula)
 }))
}
function taskKey(){
 return stamp([p.brief,q.title,q.target,q.depends,q.priority,q.data,upstream(),p.sources?.map(x=>x.doi)])
}
function researchContext(){
 return {problem:p.brief,current:{task:q.title,deliverable:q.target,constraints:q.depends,model:q.model},
 previous:upstream(),columns:q.data?parse(p.datasets[q.data].text)[0].slice(0,40):[],
 references:(p.sources||[]).slice(0,4).map(x=>shortText(x.text,150)),
 preference:['综合权衡','减少参数和数据需求','优先可解释','优先创新并给出基线'][q.priority||0]}
}
function contextJSON(obj){
 const context=JSON.stringify(obj);
 if(context.length>12000)throw Error('题面及材料超过单次请求上限，请精简题面或限定本问范围。');
 return context
}
function localTransit(){
 const text=p.brief;
 if(!/校车|公交|班车|接驳车/.test(text))return [];
 const val=re=>Number(text.match(re)?.[1]);
 const D=val(/每小时[^\d]{0,6}(\d+)\s*人/),C=val(/每[辆台]?车[^\d]{0,6}(\d+)\s*[座人]/),u=val(/载客率[^\d]{0,8}(\d+)\s*[%％]/)/100;
 if(!D||!C||!u||u>1||C*u<1)return [];
 const cap=Math.floor(C*u+1e-9),h=60*cap/D;
 const assume='每小时 '+D+' 人均匀到站，无初始积压。每班按 '+C+' 座的 '+num(u*100)+'% 向下取整，最多安排 '+cap+' 人。';
 const risk='客流集中到达或车辆晚点会导致排队，均值平衡不能保证零等待。';
 const vars='D 为单向人数/小时，C 为座位数，u 为载客率上限，h 为班距（分钟）。';
 const need='题面给出的每小时客流、座位数和载客率上限';
 if(/几辆|车数|备用车|备车|车队|投放|车辆数/.test(q.title)){
 const T=val(/(?:正常|通常)[^\d]{0,15}(\d+)\s*分钟/),hi=val(/(?:拥堵|遇堵|最慢)[^\d]{0,12}(\d+)\s*分钟/);
 const lo=val(/最快[^\d]{0,6}(\d+)\s*分钟/)||T;
 if(!T||!hi||hi<=T||lo>T)return [];
 const n=Math.ceil(T/h),m=Math.ceil(hi/h);
 const out='班距 '+num(h)+' 分钟，正常 '+n+' 辆，最慢情景 '+m+' 辆，额外准备 '+(m-n)+' 辆。';
 const common={name:'车辆循环与整数约束',why:'按最长可行班距确定最小车队。',vars:vars+' T 为每圈分钟数，N 为整车数。',assume:assume+' 周转含折返，每圈承担一次目标方向载客。',risk,need:need+'和周转时间',limit:'N h ≥ T，最小整数 N = ⌈T/h⌉。',test:'用少一辆车时的小时运力反算。',formula:'N = ⌈T / h⌉',way:'proof',derivation:'最大班距 h = 60 × '+cap+' / '+D+' = '+num(h)+' 分钟。第 N 班之后首车必须能返回，故 N h ≥ T。分别代入 '+T+' 和 '+hi+' 分钟并向上取整。',conclusion:out,validation:'拥堵时少一辆车的运力为 '+num((m-1)*60*cap/hi)+' 人/小时，低于需求。'+m+' 辆可达 '+num(m*60*cap/hi)+' 人/小时。'};
 return [common,{...common,name:'周转时间情景扫描',why:'比较周转变慢时的车数变化，按临界值调车。',formula:'R = T / h',vars:common.vars+' R 是取整前车数。',way:'sim',expression:'R=T/h',bindings:'T='+T+',h='+h,sweep:'T,'+lo+','+hi+','+Math.max(3,Math.min(9,hi-lo+1)),basis:'周转时间按题面假设；班距为 60 × 计划载客数 / 每小时客流，单位均为分钟。输出向上取整。'}]
 }
 if(!/班距|间隔|发车|发一班|多久/.test(q.title))return [];
 const common={name:'每班运力平衡',why:'以候车人数不超过每班计划容量为约束，求最长班距。',assume,vars,need,risk,limit:'h > 0，解不等式得到 h ≤ 60 ⌊Cu⌋ / D。',test:'反代边界值，再延长一分钟检验是否超限。',formula:'D h / 60 ≤ ⌊C u⌋',way:'proof',derivation:'每分钟到达 '+num(D/60)+' 人，每班计划上限 '+cap+' 人，故 h ≤ 60 × '+cap+' / '+D+'。',conclusion:'最长班距约 '+num(h)+' 分钟。',validation:'按未舍入班距到达 '+cap+' 人，再延长一分钟到达 '+num(cap+D/60)+' 人，超过上限。'};
 return [common,{...common,name:'小时发车频率换算',formula:'h = 60 K / D',vars:vars+' K 为每车计划人数。',why:'先算小时发车频率 D/K，再取倒数换算为分钟，便于评估需求变化。',way:'param',expression:'h=60*K/D',bindings:'K='+cap+',D='+D,basis:'K = ⌊'+C+' × '+num(u*100)+'%⌋，D 取自题面每小时人数。'}]
}
function cTask(title){
 if(/预算|新增|选址|布局|配置|部署|在哪/.test(title))return 'siting';
 if(/缺口|驱动|原因|归因|识别|相关/.test(title))return 'gap';
 if(/公平|效率|覆盖率|利用率|评价|指标|对比/.test(title))return 'compare';
}
function cPlans(){
 const task=cTask(q.title)||cTask(q.target||'');
 if(!task)return [];
 const common={way:'custom',assume:'各区域统计口径一致；缺失值需记录处理方式；结论仅基于给定数据。',vars:'i 为区域或候选站点；比率均先转为 0–1 的无量纲指标。'};
 if(task==='siting'){
  return [
   {...common,name:'预算约束集合覆盖选址（MILP）',why:'在预算和候选站点约束下最大化新增覆盖，直接回答“在哪新增站点”。',
    formula:'max Σ_j w_j y_j　s.t.　Σ_i c_i x_i ≤ B，y_j ≤ Σ_{i∈N(j)} x_i，x_i,y_j ∈ {0,1}',
    assume:'候选站点、建设成本和预算上限已知；覆盖关系可离散化表示。',
    vars:'x_i 是否选站点 i，y_j 是否覆盖需求点 j；w_j 为需求权重，c_i 为成本，B 为预算。',
    limit:'在预算约束内求 0–1 选址；可用公平权重调节 w_j，规模大时报告求解间隙。',
    test:'与贪心基线比较覆盖提升；检查预算是否超限、未覆盖需求是否可解释。',
    need:'候选站点位置与成本、预算上限、各区需求与覆盖关系',
    risk:'预算和成本估计不准、覆盖半径假设变化会改变最优位置。',
    novelty:'显式编码预算和公平/效率权重，能给出可复算的最优方案。',
    interpretation:'输出站点集合与覆盖提升，并比较不同公平权重下的方案变化。',
    difficulty:'需要建立 0–1 规划并求解；小规模可直接枚举或用求解器。',
    bars:[90,86,82]},
   {...common,name:'贪心边际效益选址（基线）',why:'按每单位成本带来的新增覆盖逐步选点，作为易实现、可解释的对照基线。',
    formula:'x* = argmax_i ΔCoverage_i / c_i',
    assume:'每次选择局部边际收益最大的候选站点；成本可加。',
    vars:'ΔCoverage_i 为新增覆盖需求，c_i 为建设成本。',
    limit:'在预算内循环选择边际效益最高的站点；不保证全局最优，但可作为下界/对照。',
    test:'与 MILP 最优值比较差距；检查停止条件是预算不足还是无增量。',
    need:'候选站点成本、覆盖关系与预算上限',
    risk:'贪心可能错过组合更优方案；需求权重改变会影响选择顺序。',
    novelty:'方法简单透明，适合作为复杂选址模型的参照。',
    interpretation:'给出选址顺序和每一步累计覆盖，便于解释为何先选某些点。',
    difficulty:'只需排序和累加，数据齐备时最容易实现。',
    bars:[48,95,95]}]
 }
 if(task==='gap'){
  return [
   {...common,name:'服务缺口四象限识别',why:'先用覆盖率和利用率构造二维缺口，找出“覆盖低但利用率高”的重点区域，再讨论原因。',
    formula:'缺口指数 G_i = (1 − 覆盖率_i) × 利用率_i',
    assume:'覆盖率与利用率可比；先统一方向和缺失处理。',
    vars:'覆盖率_i 为已覆盖需求占总需求比例，利用率_i 为实际使用占设计容量比例。',
    limit:'按四象限或缺口指数排序；只识别缺口，不把相关性直接当作因果。',
    test:'用总量复核两个区域；检查缺失值和高值是否主导排序。',
    need:'各区域覆盖率、利用率（或可用桩数、使用量、需求）',
    risk:'指标定义和区域划分改变会改变缺口名单；异常值影响排序。',
    novelty:'把公平与效率缺口拆成直观二维，便于和后续归因衔接。',
    interpretation:'高缺口区域优先核查；低覆盖高利用区域可作为新增站点候选。',
    difficulty:'分组计算与绘图即可，适合作为第一层筛选。',
    bars:[62,94,93]},
   {...common,name:'空间回归与分位数回归归因',why:'在缺口识别后估计可观测因素的影响，并检查不同效率水平的异质性。',
    formula:'y_i = β_0 + Σ_k β_k X_ik + ε_i（可加入空间滞后项 W y）',
    assume:'解释变量外生或至少可作为条件相关；空间权重矩阵设定合理。',
    vars:'y_i 为缺口或利用率，X_ik 为候选解释变量，W 为空间邻接权重，β 为待估系数。',
    limit:'参数估计与显著性需报告；空间相关、共线性会改变结论。',
    test:'报告稳健标准误/残差检查；用分位数回归比较不同分位点的系数方向。',
    need:'各区分区指标、缺口或利用率、候选解释变量、空间邻接关系',
    risk:'遗漏变量、反向因果和空间权重主观性会造成误读。',
    novelty:'能区分不同区域的驱动差异，而不是给全省一个平均数。',
    interpretation:'把显著变量解释为需要进一步数据验证的可能原因，不直接下因果结论。',
    difficulty:'需要整理面板/截面数据和模型诊断，门槛高于简单统计。',
    bars:[87,78,74]}]
 }
 return [
  {...common,name:'分区域公平—效率对照',why:'先按区域汇总覆盖率和利用率，直接回答“哪些区覆盖低但利用率高”，不把问题变成负荷预测。',
   formula:'覆盖率_i = 已覆盖需求_i / 总需求_i；利用率_i = 实际使用_i / 设计容量_i',
   assume:'各区需求和容量口径一致；缺失值需说明处理方式。',
   vars:'i 为区域；覆盖率、利用率均为 0–1 的比例。',
   limit:'按区域分组计算两指标，可按中位数划分四象限；不做因果推断。',
   test:'用总量重算抽查两个区域，并与原始报表核对分母口径。',
   need:'分区域的充电桩数量、服务能力或需求、实际使用量',
   risk:'区域划分和数据口径不同会改变“覆盖低但利用率高”的名单。',
   novelty:'不强求新模型，适合快速建立可核对的事实基线。',
   interpretation:'用对照表指出低覆盖高利用区域，作为后续排序和选址的输入。',
   difficulty:'只需分组统计，数据齐备时最容易实现。',
   bars:[55,95,95]},
  {...common,name:'综合评价排序（熵权–TOPSIS）',why:'把公平与效率指标合成一个可排序的综合得分，便于给区域或候选方案排出优先级。',
   formula:'S_i = D_i^− / (D_i^− + D_i^+)；权重由熵权法确定',
   assume:'指标方向先统一；熵权来自区域间差异而非主观指定。',
   vars:'D_i^+、D_i^− 为到正、负理想点的距离；S_i 为贴近度。',
   limit:'先归一化再算贴近度；权重改变会改变排序，需做权重敏感性检验。',
   test:'与等权评分排序对比；抽查 2–3 个区域手算贴近度。',
   need:'各区域公平/效率指标矩阵（至少两列，无缺失或已清洗）',
   risk:'指标共线性和空间权重主观性可能放大或改变排名。',
   novelty:'比单一比值指数更全面，且能给出可排序的综合得分。',
   interpretation:'得分越高表示越接近公平—效率理想状态，用于排序而非因果结论。',
   difficulty:'需要指标归一化和权重计算，但可复用现成 TOPSIS。',
   bars:[88,86,82]}]
}
const seedPlanOrder={
 A:{orders:[[2,0,1],[0,1,2],[1,2,0]],focus:['基线、估计峰值与波动区间','高风险线路/节点与判定指标','限电与增容的成本、缺电时长和用户影响'],tests:['用历史高温日做留出回放，比较基线与峰值估计差异。','核对高风险节点的负载率、持续时间与数据来源。','把两套策略代入相同极端情景，比较成本与缺电时长。']},
 B:{orders:[[1,2,0],[0,2,1],[0,1,2]],focus:['各补给点需求与时间窗','航线、载重与返航余量','强风/停机情景与备用方案'],tests:['按补给点逐项核对小时需求与时间窗，留出一天做回测。','检查每架次载重、航程和返航余量，并与简单基线比较。','用强风和停机情景对比延误、备用方案与失效条件。']},
 D:{orders:[[0,2,1],[0,2,1],[1,2,0]],focus:['改造成本、减排收益与关键假设','分期项目、预算占用与减排目标','氢价与需求波动下的情景和失效点'],tests:['核对成本/减排测算的单位与假设，对关键参数做扰动检查。','比较不同分期顺序的预算占用、减排目标与总成本。','对氢价与泊位需求做情景区间扫描，指出推荐路径何时失效。']},
 E:{orders:[[2,0,1],[0,1,2],[0,1,2]],focus:['指标、权重、数据来源与单位','修复成本、长期效益与折现假设','不同修复强度下的生态—经济情景'],tests:['列出指标、权重与数据来源，按专家权重做敏感性比较。','核对修复成本与长期效益的折现假设和参数来源。','比较不同修复情景的面积、服务价值与投入产出，检查不确定性。']},
 F:{orders:[[2,0,1],[0,1,2],[0,1,2]],focus:['风险类别、暴露人群与覆盖缺口','传播网络、关键节点与干预环节','监管工具的效果、副作用与执行成本'],tests:['列出风险类别、暴露人群与判定标准，核对数据来源。','检查传播网络边、关键节点与传播条件，做移除节点的对照。','比较监管工具的效果、副作用和执行成本，说明参数校准依据。']}
};
function seedQuestionIdx(id,title){
 const list=tasks[id]||[],found=list.indexOf(title);
 if(found>=0)return found;
 const patterns={
  A:[/负荷|峰值/,/超载|风险|节点/,/限电|增容|策略/],
  B:[/需求|时间窗/,/航线|载重|安排/,/强风|停机|情景|检验/],
  D:[/成本|收益|测算/,/投资|分期|顺序/,/氢价|波动|检验|情景/],
  E:[/生态|服务|评价/,/成本|效益/,/修复|情景|比较/],
  F:[/风险|人群|识别/,/传播|路径/,/监管|政策|副作用/]
 }[id]||[];
 const hit=patterns.findIndex(re=>re.test(title||''));
 if(hit>=0)return hit;
 return Math.min(2,Math.max(0,p.qs.indexOf(q)));
}
function seedMethodPlans(){
 const id=p.seed.id,methods=p.seed.methods||[];
 if(!['A','B','D','E','F'].includes(id)||!methods.length)return [];
 const cfg=seedPlanOrder[id],idx=seedQuestionIdx(id,q.title);
 const order=cfg?.orders?.[idx]||methods.map((_,i)=>i);
 return order.filter(i=>methods[i]).map(mi=>{
  const x=methods[mi];
  const need=(inputs[id]||[])[mi]||p.seed.assumptionBrief||'按本问交付表整理所需输入';
  const risk=(caveats[id]||[])[mi]||(p.seed.risks||[]).join('、')||'输入口径和假设变化会影响结论';
  const focus=cfg?.focus?.[idx]||q.target||q.title;
  const test=(cfg?.tests?.[idx]||('对照本问交付要求核对：'+need+'。做至少一组参数扰动检查。'))+' 本问重点：'+focus+'。';
  return {name:x.name,why:'针对「'+q.title+'」：'+(x.desc||x.name),formula:plain(x.formula||''),assume:p.seed.assumptionBrief||'需结合题面核对假设',
   vars:need,limit:x.formulaNote||x.desc||'',test,need,risk,
   novelty:x.formulaNote||x.desc||'结合本问数据细化建模假设。',
   interpretation:'围绕「'+q.title+'」输出可核对的结果，并说明假设、局限与适用范围。',
   difficulty:'需要整理：'+need+'。',bars:Array.isArray(x.bars)?x.bars:[75,75,75],way:'custom'};
 });
}
function localPlans(){
 if(p.seed.id==='C'){const cp=cPlans();if(cp.length)return cp}
 const specific=localTransit();
 if(specific.length)return specific;
 const seeded=seedMethodPlans();
 if(seeded.length)return seeded;
 const text=q.title+' '+p.brief;
 const speed=Number(text.match(/(?:速度|时速|每小时)[^\d]{0,6}(\d+(?:\.\d+)?)\s*(?:千米|公里|km)/i)?.[1]);
 const hours=Number(text.match(/(\d+(?:\.\d+)?)\s*小时/)?.[1]);
 if(speed&&hours&&/距离|路程|里程|多远/.test(q.title)){
 const m={name:'匀速运动',formula:'s = v t',why:'题面给出时速与时长，可直接求路程。',assume:'全程保持给定时速，忽略停靠。',vars:'v 为公里/小时，t 为小时，s 为公里。',limit:'v、t 均非负，以平均速度乘时间。',test:'将路程除以非零行驶时间，核对题面时速。',need:'题面时速和行驶时间',risk:'停车和变速可能改变平均速度。',way:'param',expression:'s=v*t',bindings:'v='+speed+',t='+hours,basis:'题面时速 '+speed+' 公里/小时，行驶 '+hours+' 小时。'};
 return [m,{...m,name:'分段求和验证',formula:'s = Σ v Δt',way:'proof',why:'把行程分成等长时段，逐段累加。',derivation:'把 '+hours+' 小时分为两半，每段行驶 '+num(speed*hours/2)+' 公里。',conclusion:'全程 '+num(speed*hours)+' 公里。',validation:'总里程除以 '+hours+' 小时得到 '+speed+' 公里/小时，与题设一致。'}]
 }
 let keys=[];
 if(p.seed.id==='A'||/增容|切负荷|峰值负荷|用电高峰/.test(q.title+' '+q.target))keys=[suggestEngine(),'capacity','quant','tail'].filter(x=>['capacity','quant','tail'].includes(x));
 else if(/回归|拟合|相关性|预测|regression|forecast/i.test(q.title))keys=['reg','quant'];
 else if(/排名|排序|综合评价|多指标|权重|topsis|评分|综合得分/i.test(q.title))keys=['sum','top'];
 const options=[...new Set(keys)].slice(0,3).map(k=>({...recipe(k),engine:k,way:'table',need:k==='capacity'?'已有容量和需求场景':k==='tail'?'等间隔的时间与负荷':'含两列数值的观测表',risk:recipes[k][3]}));
 if(p.seed.methods?.length&&!options.length){
 return candidates().map(x=>({name:x.name,why:x.desc,formula:plain(x.formula||''),assume:p.seed.assumptionBrief||'需由题面进一步核对假设',vars:x.need,limit:x.formulaNote||x.desc,test:'对照交付要求核查：'+x.risk,need:x.need,risk:x.risk,way:'custom'})).filter(modelOKDraft)
 }
 return options
}
function modelOKDraft(x){return modelKeys.every(k=>typeof x[k]==='string'&&valid(x[k]))}
function normalizePlan(x){
 if(!modelOKDraft(x))throw Error('方案缺少必要的数学信息');
 const y={...x};
 if(y.way==='table'){
 if(!Object.hasOwn(recipes,y.engine)||y.formula!==recipes[y.engine][1])y.way='custom';
 else y.name=recipes[y.engine][0]
 }else if(pathInputs[y.way]){
 try{
 if(!pathInputs[y.way].every(k=>valid(y[k])))throw Error('缺少求解条件');
 if(y.way!=='proof')scalarSolve({...y,solveMode:y.way})
 }catch(e){y.way='custom';y.gap=e.message}
 }else y.way='custom';
 return y
}
function plansNow(){
 const match=!q.plans?.local&&q.plans?.key===taskKey()&&Array.isArray(q.plans?.items);
 return match?q.plans:{key:taskKey(),items:localPlans().map(normalizePlan),local:true}
}
const extraFields=(obj,labels)=>Object.entries(labels).map(([k,label])=>valid(obj[k])?'<dt>'+label+'</dt><dd>'+E(obj[k])+'</dd>':'').join('');
const methodPreferences=['综合权衡','优先易实现','优先可解释','优先创新'];
function prerequisite(a){
 const deps=a.prepared?.inputs;
 if(!deps?.length||a.prepared.key!==stamp([p.brief,a.title,a.target,a.model,a.depends]))return false;
 return deps.some(item=>{
 const i=p.qs.findIndex(x=>x.id===item.id);
 if(i<0||i>=p.qs.indexOf(a))return true;
 const x=p.qs[i];
 return item.hash!==stamp([x.approved,approveKey(x),x.lock,x.reasonRun])
 })
}
function checkUpstream(){
 return p.qs.slice(0,p.qs.indexOf(q)).filter(ready).map(a=>({id:a.id,hash:stamp([a.approved,approveKey(a),a.lock,a.reasonRun])}))
}
async function suggestColumns(){
 if(flight||!q.data||!cloud)return;
 const project=p,a=q,key=trialKey(q),head=parse(p.datasets[q.data].text)[0];
 try{
 const context=contextJSON({...researchContext(),fields:head.map((v,i)=>[i,v]),plan:{engine:q.engine,model:q.model},ask:'为已选方案配置列、指标方向、标签和权重，只用给定列。识别不了请说明。'});
 setFlight(2,'检查列名与公式');refreshPair();
 const res=await askModel({stage:'program',role:'coder',context},130000);
 log(2,'匹配字段与参数',{pid:project.key,qid:a.id,n:project.qs.indexOf(a)+1,external:true,note:res.text,...res.usage});
 if(q!==a||project!==p||view!=='build'||key!==trialKey(a))throw Error('数据或模型已变化，请重新匹配');
 const d=res.draft;
 if(!d?.xExpr||!d.yExpr)throw Error(res.text||'未能确定列，请检查表头。');
 const opts={xExpr:d.xExpr,yExpr:d.yExpr,label:head[Number(d.label)]?Number(d.label):a.label};
 for(const k of ['dx','dy'])opts[k]=['min','max'].includes(d[k])?d[k]:a[k];
 opts.weight=Number.isFinite(+d.weight)&&+d.weight>=0&&+d.weight<=100?+d.weight:a.weight;
 const result=run({...a,...opts});
 pendingDraft={type:'mapping',key,content:opts};
 dialog('字段方案 · 本地试算',tip(E(res.text))+tip(E(result.mapping))+tip(E(d.units||''))+tip(E(result.text))+tip(E(result.warning||result.sensitivity))+
 btn('applyColumns','采用配置并复算','prime'))
 }catch(err){toast(err.message)}
 finally{setFlight();refreshPair()}
}

function planBars(x){
 if(Array.isArray(x.bars)&&x.bars.length===3)return x.bars;
 const c=candidates().find(c=>c.name===x.name);
 return c?.bars||null;
}
function planRanking(items){
 const weights=[[.25,.35,.4],[.1,.2,.7],[.1,.75,.15],[.7,.2,.1]][q.priority||0];
 const scored=items.map((x,i)=>{
  const b=planBars(x);
  return b?{i,score:Math.round(b[0]*weights[0]+b[1]*weights[1]+b[2]*weights[2])}:{i,score:null};
 });
 if(!scored.some(x=>x.score!=null))return {rec:-1,tied:items.map((_,i)=>i),scores:items.map(()=>null),weights,max:null,unscored:true};
 const max=Math.max(...scored.filter(x=>x.score!=null).map(x=>x.score));
 const tied=scored.filter(x=>x.score===max).map(x=>x.i);
 return {rec:tied.length===1?tied[0]:-1,tied,scores:scored.map(x=>x.score),weights,max,unscored:false};
}
function planBoard(){
 const pack=plansNow(),items=pack.items;
 const {rec,tied,scores,weights,max,unscored}=planRanking(items);
 const tieOnly=!unscored&&tied.length>1;
 const cellClass=i=>i===rec?'pickCell':(tieOnly&&tied.includes(i)?'tieCell':'');
 const cells=x=>{const b=planBars(x);return {
  novelty:valid(x.novelty)?E(x.novelty):b?'规则评分 '+b[0]:'—',
  explain:valid(x.interpretation)?E(x.interpretation):b?'规则评分 '+b[1]:'—',
  difficulty:valid(x.difficulty)?E(x.difficulty):b?'可行性评分 '+b[2]:'—',
  need:valid(x.need)?E(x.need):'—',
  pros:valid(x.why)?E(x.why):'—',
  risk:valid(x.risk)?E(x.risk):'—'};};
 const rows=[['novelty','创新性'],['explain','可解释性'],['difficulty','实现难度'],['need','数据需求'],['pros','优点'],['risk','局限']];
 const table=items.length>1?'<div class="scrollT planTable"><table><thead><tr><th>对比项</th>'+items.map((x,i)=>`<th>方案 ${'ABC'[i]||i+1}${i===rec?' ★推荐':(tieOnly&&tied.includes(i)?' · 并列':'')}</th>`).join('')+'</tr></thead><tbody>'+
 rows.map(([k,label])=>'<tr><th>'+label+'</th>'+items.map((x,i)=>`<td class="${cellClass(i)}">${cells(x)[k]}</td>`).join('')+'</tr>').join('')+
 '<tr><th>偏好得分</th>'+scores.map((s,i)=>`<td class="${cellClass(i)}">${s==null?'—':s}</td>`).join('')+'</tr></tbody></table>'+tip('对比表中：创新性、可解释性和可行性沿用示例评分或方案说明；点上方偏好会改变权重与推荐。')+'</div>':'';
 const needsFor=list=>list.map(i=>'方案 '+('ABC'[i]||i+1)+'需要：'+(valid(items[i].need)?E(items[i].need):'按题面补充数据')+'。').join(' ');
 let reco='';
 if(items.length&&!unscored&&rec>=0){
  const winner=items[rec];
  reco=`<div class="reco planReco"><div class="rline"><b>推荐方案：${E(winner.name)}</b>${tag('综合得分 '+max,'good')}</div><small>权重　创新性 ${Math.round(weights[0]*100)}% · 可解释性 ${Math.round(weights[1]*100)}% · 可实施性 ${Math.round(weights[2]*100)}%</small></div>`;
 }else if(items.length&&tieOnly){
  const names=tied.map(i=>'方案 '+('ABC'[i]||i+1)+'「'+E(items[i].name)+'」').join('、');
  reco=`<div class="reco planReco tie"><div class="rline"><b>并列候选：${names}</b>${tag('同分 '+max,'good')}</div><small>权重　创新性 ${Math.round(weights[0]*100)}% · 可解释性 ${Math.round(weights[1]*100)}% · 可实施性 ${Math.round(weights[2]*100)}%</small></div>`;
 }else if(items.length&&unscored){
  reco=`<div class="reco planReco tie"><div class="rline"><b>候选方案对比</b>${tag('暂无量化评分','')}</div><p>${needsFor(items.map((_,i)=>i))}</p><small>方案未提供可比较的量化评分，因此不自动标注推荐；请按数据和实现条件选择。</small></div>`;
 }
 const cards=items.map((x,i)=>{
 const b=planBars(x);
 return '<article class="rbox compare proposalCard '+(i===rec?'best':'')+'"><div class="rline"><b>方案 '+('ABC'[i]||i+1)+'</b>'+tag((i===rec?'推荐 · ':(tieOnly&&tied.includes(i)?'并列候选 · ':''))+(x.way==='custom'?'需另行求解':solveWays[x.way]?.[0]||'待核对'),i===rec?'good':'')+'</div>'+
 '<h2>'+E(x.name)+'</h2>'+tip(E(x.why))+
 '<dl>'+extraFields(x,{need:'数据',risk:'局限'})+'</dl>'+
 (b?`<div class="planScores">${['创新性','可解释性','可实施性'].map((name,k)=>`<div><span>${name}</span>${meter(b[k])}<b>${E(b[k])}</b></div>`).join('')}</div>`:'')+
 '<details><summary>公式、假设与验证</summary><div class="equation"><span>'+formula(x.formula)+'</span></div><dl>'+extraFields(x,{assume:'假设',vars:'符号',limit:'求解',test:'验证',gap:'待解决'})+'</dl></details>'+
 '<div>'+btn('takePlan','选用方案 '+('ABC'[i]||i+1),i===rec?'prime':'',i)+btn('debatePlan','讨论','plain',i)+'</div></article>'}).join('');
 const leader=cloud?btn('generatePlans',flight?'正在处理…':pack.local?'AI 生成方案':'让 AI 重新生成','ai'):btn('api','连接 AI','plain');
 return '<div class="rline title"><h1>Q'+getQ()+'　'+E(q.title)+'</h1>'+tag(pack.local?'本地匹配':'AI 提案 · '+E(pack.model||''))+'</div>'+
 '<section class="rbox planLead"><div class="rline"><div><b>要交付什么</b>'+tip(E(q.target||q.title))+'</div>'+leader+'</div>'+
 (items.length?'<div class="rline planPreference" role="group" aria-label="方案偏好">'+methodPreferences.map((v,i)=>btn('prefer',v,(q.priority||0)===i?'on':'',i)).join('')+'</div>':'')+
 (cloud?'<details><summary>自定义 AI 建模要求（可选）</summary><textarea id="planNote" maxlength="600" rows="2" placeholder="例如：不要训练模型，优先给出解析解">'+E(q.planNote||'')+'</textarea>'+tip('一次请求会发送题面、本问、前问已核验结论、字段名、题录和近期讨论。')+'</details>':'')+
 (pack.note?'<details><summary>查看 AI 提案说明</summary>'+tip(E(pack.note))+'</details>':!items.length?tip('当前本地规则没有可用方案。可连接 AI 或自行填写模型草稿。'):'')+'</section>'+
 (items.length?reco+'<div class="planGrid">'+cards+'</div>'+(table?'<details class="rbox comparisonDetails"><summary>展开完整对比表</summary>'+table+'</details>':''):btn('pendingPaper','整理阶段稿'))
}
function choosePlan(i){
 const pack=plansNow(),x=pack.items[i];
 if(!x||$('#planBoard')?.dataset.key!==pack.key)throw Error('条件已变化，请刷新方案');
 if(Object.values(q.model).some(valid)&&!confirm('替换当前模型草稿？旧模型与求解条件会保存为版本。'))return;
 snapshot('选择方案前','method');snapshot('选择方案前','build');
 q.model=Object.fromEntries(modelKeys.map(k=>[k,x[k]]));delete q.lock;
 q.prepared={key:solveContext(),way:x.way,plan:copy(x),upstream:stamp(upstream()),inputs:checkUpstream()};
 q.solveMode='choose';delete q.proposed;
 log(1,'选用'+(pack.local?'本地':' AI ')+'方案 · '+x.name);
 draw();$('#modelEditor').scrollIntoView({block:'start'})
}
function launchPrepared(){
 const d=q.prepared;
 if(!d||d.key!==solveContext())return false;
 if(prerequisite(q))throw Error('前问结论有变化，请重新选择方案。');
 const x=d.plan;
 if(x.way==='table'){
 q.solveMode='table';q.engine=x.engine;q.query=x.query||'';
 if(q.data){try{Object.assign(q,matchColumns(x.engine,p.datasets[q.data].text))}catch{delete q.data;q.source=''}}
 q.xExpr=q.yExpr=''
 }else if(nonTable({solveMode:x.way})){
 q.solveMode=x.way;
 for(const f of pathInputs[x.way])q[f]=x[f]
 }else q.solveMode='choose';
 return true
}
function checkedDraft(a=q){
 const r=latest(a);
 if(!fresh(a)||mismatch(a))throw Error('请先按当前主模型求解');
 const reason=(r.mode==='proof'?'独立核对依据为 '+r.sensitivity:'按 '+r.mapping+' 计算。'+r.sensitivity)+' 对照本问要求「'+a.target+'」，仍需检查假设：'+a.model.assume;
 const sim=r.mode==='sim';
 let interpret=r.text+(sim?' '+r.sensitivity:'');
 if(sim&&a.model.name==='周转时间情景扫描'&&a.prepared?.key===solveContext()&&a.bindings===a.prepared.plan.bindings&&a.sweep===a.prepared.plan.sweep&&a.expression===a.prepared.plan.expression){
 const vehicles=r.rows.map(v=>Math.ceil(v[1])),peak=Math.max(...vehicles),base=Math.ceil(Number(r.text.split('=').pop()));
 interpret='按假设周转时间向上取整，基准 '+base+' 辆，最慢情景 '+peak+' 辆，另备 '+(peak-base)+' 辆。'
 }
 return {reason,interpret,limitations:[sim?'假设情景仅覆盖给定范围，不能替代观测。':'',r.warning,...(r.audit||[]).slice(2),a.prepared?.key===solveContext()?a.prepared.plan.risk:''].filter(Boolean).join('。')||'结论依赖以下条件：'+a.model.assume+'。超出这些条件须重新验证。'}
}
function auditFields(){
 return field('reason','依据与任务对应','核对依据与本问结论',3)+field('interpret','结果说明','如何回答本问',2)+field('limitations','局限与反例','哪些条件会推翻结论',2)
}
function verification(){
 const ok=fresh(q)&&!mismatch(q);
 if(!ok)return tip(E(!fresh(q)?'运行后会根据实际输出起草核验说明。':mismatch(q)));
 const nextQ=p.qs.findIndex(a=>!ready(a)&&a!==q);
 const complete=q.reasonRun===q.run&&valid(q.reason)&&valid(q.limitations)&&valid(q.interpret);
 return tip('请核对证据、单位和结论。只有你能确认本问结果。')+
 (cloud?btn('aiCheck','AI 交叉审查 · 1 次','ai'):'')+btn('localCheck','生成核验说明',!complete?'prime':'')+
 (cloud?tip('发送本问题面、模型、实际结果及验证摘要。'):'')+
 (complete?'<dl class="draftFacts">'+extraFields(q,{reason:'依据',interpret:'解读',limitations:'局限'})+'</dl>':'')+
 '<details><summary>自行编辑核验说明</summary>'+auditFields()+'</details>'+
 (!complete?'':ready(q)?(nextQ>=0?btn('openQ','继续 Q'+(nextQ+1)+' 建模 →','prime',nextQ):'')+btn('publish','关联结果并进入论文 →',nextQ<0?'prime':''):btn('approve',solutionMode(q)==='proof'?'我已核对推导与检验':'确认本问结果','prime'))
}
function composePaper(){
 if(!p.qs.every(ready))throw Error('请先完成各问核验');
 const group=fn=>p.qs.map((a,i)=>'Q'+(i+1)+'　'+fn(a,latest(a))).join('\n\n');
 const title=p.seed.title||p.qs[0].title;
 const refs=[p.refs,...(p.sources||[]).map(x=>x.text)].filter(Boolean).join('\n');
 const usage=book.events.filter(e=>e.pid===p.key&&e.external).map(e=>[e.model,names[e.role],e.n?'Q'+e.n:''].filter(Boolean).join(' · '));
 const sections=[
 group(a=>a.title+'：'+a.interpret),
 p.brief+'\n\n'+group(a=>a.target),
 group(a=>a.model.assume+'\n'+a.model.vars),
 group((a,r)=>[r.source,r.inputs?.basis,r.mode?'':r.mapping].filter(Boolean).join('\n')),
 group(a=>a.model.name+'。'+a.model.why),
 group(a=>'本问核对的交付要求为「'+a.target+'」。'),
 group(a=>a.model.test),
 group(a=>a.model.why+'\n'+a.limitations),
 group(a=>a.title+'：'+a.interpret),
 refs||'题面及本项目的计算记录。当前项目未收录其他参考文献。',
 '',
 usage.length?'工作台外部模型请求记录（请核对实际采用范围）\n'+usage.slice(0,30).join('\n'):'当前项目记录中没有外部模型调用。请核对其他工具的使用情况。'];
 return {heading:title,sections}
}
const writerOptions=new WeakMap();
const chapterCN=['摘要','引言','假设与符号','数据准备','模型推导','结果分析','敏感性与验证','优缺点','结论','参考文献','备忘录 / 附件','AI 使用说明'];
function paperTools(){
 const missing=p.qs.findIndex(a=>!ready(a)),written=p.paper.some(valid),done=p.review===reviewKey(),old=p.links.find(stale);
 const opt=writerOptions.get(p)||{};
 const stage=done||written&&checks.some((_,i)=>p.checks[i])?2:written?1:0;
 const steps=['生成初稿','人工修改','核对与导出'].map((t,i)=>'<span '+(i===stage?'aria-current="step"':'')+'>'+Number(i+1)+'　'+t+'</span>').join('');
 let text='',primary='';
 if(p.confirmed!==digest()){text='题面或任务有变化，先确认任务清单。';primary=nextBtn(0,'返回拆题')}
 else if(missing>=0){
 text='已核验 '+p.qs.filter(ready).length+' / '+p.qs.length+' 问。完成核验后可根据真实结果生成全文，现在可先导出阶段稿。';
 primary=btn('pendingPaper','整理阶段稿')+btn('nextUnverified','继续 Q'+(missing+1)+(locked(p.qs[missing])?' 求解':' 建模')+' →','prime',missing)
 }else if(old){text='上游内容已变化，请核对过期引用和相关正文。';primary=btn('sec','查看'+chapterCN[old.sec],'prime',old.sec)}
 else if(done){text='已保存定稿，可预览全文并导出。';primary=btn('print','打印 / PDF','prime')}
 else if(written){text='点击目录逐章修改，修改自动保存。完成后核对公式、数据和引用。';primary=btn('jump','提交前核对 →','prime','paperChecks')}
 else text='根据已核验的模型、公式与结果起草全文。先预览，再选章节写入并修改。';
 const tools=missing<0&&p.confirmed===digest()?'<div class="writingActions">'+
 (cloud?'<select id="draftLang" aria-label="初稿语言"><option>英文</option><option '+(opt.lang==='中文'?'selected':'')+'>中文</option></select>'+btn('aiPaper',flight?'正在处理…':'AI 生成论文初稿',written?'ai':'prime'):btn('api','连接 AI 生成论文',written?'ai':'prime'))+
 btn('localPaper','本地整理中文底稿','plain')+'</div>'+
 (cloud?'<details><summary>写作要求（选填）</summary><textarea id="writeNote" rows="2" maxlength="500" placeholder="例如：强调模型创新点，解释验证结果">'+E(opt.note||'')+'</textarea></details>'+tip('调用一次模型，发送题面、模型、已核验结果、题录和写作要求。默认保留手改内容。'):tip('本地底稿按记录整理。使用 AI 写作需在 API 设置中连接模型。')):'';
 return '<section class="rbox paperTools"><div class="tfHead"><strong>论文写作</strong><nav aria-label="论文流程">'+steps+'</nav></div><div class="rline"><span>'+text+'</span>'+primary+'</div>'+(tools&&written?'<details><summary>重新生成底稿</summary>'+tools+'</details>':tools)+'</section>'
}

function reportContext(){
 return contextJSON({language:$('#draftLang')?.value||'英文',instructions:$('#writeNote')?.value||'',chapters:chapters.slice(0,9),title:p.seed.title,brief:p.brief,
 evidence:p.qs.map(a=>{
 const r=latest(a);
 return {task:a.title,goal:a.target,model:a.model,source:r.source,input:shortText(r.mapping),output:r.text,validation:r.sensitivity,analysis:a.interpret,limitations:a.limitations,reason:a.reason}
 }),sources:(p.sources||[]).map(x=>shortText(x.text,220)).slice(0,8)})
}
let pendingDraft;
function currentDraftKey(type){
 return type==='paper'?stamp([p.key,reviewKey(),p.sources,p.refs]):stamp([p.key,q.id,evidenceKey(),q.reason])
}
function previewWork(type,content,note){
 pendingDraft={type,content,key:currentDraftKey(type)};
 if(type==='paper'){
 const rows=content.sections.map((s,i)=>s?'<div class="draftRow"><label><input type="checkbox" data-write="'+i+'" '+(valid(p.paper[i])?'':'checked')+'> '+chapterCN[i]+' · '+(valid(p.paper[i])?'勾选会替换原文':'新增')+'</label><details class="proposalText" '+(i===0?'open':'')+'><summary>查看草稿</summary>'+tip(E(s))+'</details></div>':'').join('');
 dialog('预览论文初稿',tip(E(note))+'<h3>'+E(content.heading)+'</h3>'+tip('默认只勾选空白章节。写入后会关联模型和结果，原稿自动存为版本。')+rows+
 '<div class="draftFooter">'+btn('acceptWork','写入所选章节，开始修改 →','prime')+btn('acceptWork','替换全文及标题','plain','replace')+'</div>')

 }else{
 dialog('核验建议 · 预览',tip(E(note))+'<dl class="draftFacts">'+extraFields(content,{reason:'依据',interpret:'结果',limitations:'局限'})+'</dl>'+
 tip('这将更新解读和依据，不会自动确认结论。')+btn('acceptWork','采用说明','prime'))
 }
}
function acceptWork(replace){
 const d=pendingDraft;
 if(!d||d.key!==currentDraftKey(d.type))throw Error('项目已更新，请重新生成');
 if(d.type==='paper'){
 if(!p.qs.every(ready))throw Error('存在待核验的结果');
 const chosen=Array.from(modal.querySelectorAll('[data-write]:checked'),el=>Number(el.dataset.write));
 if(!replace&&!chosen.length&&valid(p.heading))throw Error('请勾选要写入的章节');
 if((replace||chosen.some(i=>valid(p.paper[i])))&&!confirm(replace?'替换初稿包含的章节和标题？原文会存为版本。':'替换勾选章节的已有内容？其余正文保留。'))return;
 const links=[];
 for(const a of p.qs)for(const [kind,index] of [['model',4],['formula',4],['result',5],['sensitivity',6]]){
 links.push({...linkData(kind,a),sec:index})
 }
 snapshot('采用论文草案前','review');
 if(replace||!valid(p.heading))p.heading=d.content.heading;
 d.content.sections.forEach((v,i)=>{if(valid(v)&&(replace||chosen.includes(i)))p.paper[i]=v});
 for(const link of links){
 const old=p.links.find(l=>l.qid===link.qid&&l.kind===link.kind&&l.sec===link.sec);
 if(old)Object.assign(old,link);else p.links.push(link)
 }
 p.checks=[];sec=replace?0:chosen[0]||0;log(3,'采用论文草案 · '+(replace?'更新正文':'写入所选章节'));
 }else{
 snapshot('采纳说明前','build');Object.assign(q,d.content);q.reasonRun=q.run;delete q.approved;log(3,'采用核验说明，待团队确认')
 }
 pendingDraft=null;modal.close();draw();
 if(d.type==='paper')jumpTo('paperBody');
 if(d.type==='check')$('#runResult')?.scrollIntoView({block:'start'})
}
async function requestWork(type,instruction=''){
 if(flight)return toast('请等待当前请求完成');
 const a=q,project=p,origin=view,idx=getQ(),stage={plans:'choices',paper:'report',check:'critic'}[type],role=type==='plans'?1:3;
 const label={plans:'生成本问方案',paper:'起草论文',check:'审查求解结果'}[type];
 const key=()=>type==='plans'?stamp([taskKey(),q.model,q.planNote]):currentDraftKey(type);
 const before=key();
 try{
 let context;
 if(type==='plans'){
 const history=turns().slice(0,2).map(e=>[shortText(e.text,180),shortText(e.note,320)]);
 context=contextJSON({...researchContext(),ask:[q.planNote,instruction].filter(Boolean).join(' '),history,previousOptions:q.plans?.items.map(x=>x.name),
 solvers:Object.fromEntries(Object.entries(recipes).map(([k,v])=>[k,[v[0],v[1],v[2]]]))})
 }else if(type==='check'){
 checkedDraft();
 const r=latest(q);
 context=contextJSON({...researchContext(),output:{type:r.type,source:r.source,inputs:r.mapping,result:r.text,checks:r.sensitivity,warning:r.warning,rows:r.mode?r.rows.slice(0,12):undefined}})
 }else{composePaper();context=reportContext()}
 setFlight(role,label);draw();
 const res=await askModel({role:roles[role],stage,context},130000);
 log(role,label,{pid:project.key,qid:a.id,n:idx,external:true,who:'AI',note:res.text,...res.usage});
 if(a!==q||project!==p||view!==origin||key()!==before)throw Error('工作内容或页面已变化，本次回复未覆盖原稿');
 if(type==='plans'){
 const items=res.items.map(normalizePlan);
 if(!items.length)throw Error('未返回可用方案');
 q.plans={key:taskKey(),items,note:res.text,model:res.usage?.model};mark();
 }else if(type==='check'){
 const x=res.draft;
 if(!x?.reason||!x.interpret||!x.limitations||x.reason.trim().length<10)throw Error('没有完整的核验依据，可先按本次输出起草说明');
 previewWork('check',{reason:x.reason,interpret:x.interpret,limitations:x.limitations},res.text)
 }else{
 const base=composePaper();base.heading=res.heading;base.sections.splice(0,9,...res.sections);
 previewWork('paper',base,res.text)
 }
 }catch(e){toast(e.message==='未知提案阶段'?'请重启 Studio.cmd 以启用新版 AI 功能':e.message)}
 finally{setFlight();draw()}
}

function method(){
 const m={...q.model,formula:plain(q.model.formula||'')};
 const editor=Object.entries(labels.method).map(([k,name])=>field(k,name,'可选用上方方案或自行修改',k==='name'?0:2,m)+(k==='formula'?'<div class="equation" id="eq">'+formula(m.formula||'公式预览')+'</div>':'')).join('');
 const chosen=modelOK(q),needsReview=prerequisite(q);
 const proposals='<div id="planBoard" data-key="'+taskKey()+'">'+planBoard()+'</div>';
 const editorBox='<div id="modelEditor">'+box(chosen?E(m.name):'模型草稿',
 (chosen?'<div class="equation"><span>'+formula(m.formula)+'</span></div><dl class="draftFacts">'+extraFields(m,{why:'理由',assume:'假设',vars:'符号',limit:'求解',test:'验证'})+'</dl>':tip('选用任一方案即可带入完整模型。你也可以自行编辑。'))+
 (p.links.some(stale)?'<div class="warning rline"><span>建模内容变化后，论文里有 '+p.links.filter(stale).length+' 处引用需核对更新，受影响章节已在论文中标黄。</span>'+btn('step','去论文核对 →','warn',3)+'</div>':'')+
 '<details id="manualModel" '+(!chosen&&Object.values(m).some(valid)?'open':'')+'><summary>编辑公式与模型细节</summary><div class="two">'+editor+'</div></details>'+
 '<div class="rline"><div>'+btn('insert','模型 → 论文','plain','model')+btn('insert','公式 → 论文','plain','formula')+btn('snap','存版本','plain')+'</div>'+
 (locked(q)?btn('step','下一步：进入求解与验证 →','prime',2):chosen?btn('lock','确认模型，进入求解 →','prime'):'')+'</div>',tag(locked(q)?'已确认':chosen?'待确认':'由你决定',locked(q)?'good':''))+'</div>';
 return (needsReview?'<div class="warning">前问结论已变化，请核对并重新选用建模方案。</div>':'')+
 (chosen&&!needsReview?editorBox+'<details class="rbox comparisonDetails"><summary>回看或更换候选方案</summary>'+proposals+'</details>':proposals+editorBox)+
 planBar()+'<details><summary>多角色会审</summary>'+timeline(projectEvents().filter(e=>e.qid===q.id&&e.meet).slice(0,4))+btn('meet','发起本地会审','ai')+'</details>'
}

// Reproducible numerical baselines. Never execute uploaded code.
function parse(text){
 let rows=[],row=[],v='',quoted=false;
 const sep=text.split('\n')[0].includes('\t')?'\t':',';
 for(let i=0;i<=text.length;i++){
 const c=text[i]??'\n';
 if(c==='"'){if(quoted&&text[i+1]==='"'){v+='"';i++}else quoted=!quoted}
 else if(!quoted&&(c===sep||c==='\n')){row.push(v.trim());v='';if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}}
 else v+=c
 }
 if(quoted||rows.length<3||rows[0].length<2||rows.some(r=>r.length!==rows[0].length)||rows[0].some(x=>!x)||new Set(rows[0]).size!==rows[0].length)throw Error('CSV 需要唯一列名、至少两列和两行数据，请检查引号及列数');
 return rows
}
// Deterministic numerical kernels. The downloadable script uses these same functions.
function derive(expr,header){
 const tokens=expr.match(/c\d+|\d+(?:\.\d+)?|[()+*/-]|\S/g)||[];
 let i=0;
 if(tokens.length>60)throw Error('表达式过长，请精简到 60 个符号以内');
 function parseTerm(priority=0){
 const t=tokens[i++];let fn;
 if(t==='('){fn=parseTerm();if(tokens[i++]!==')')throw Error('表达式缺少右括号')}
 else if(t==='-'){const right=parseTerm(3);fn=row=>-right(row)}
 else if(/^c\d+$/.test(t)&&+t.slice(1)<header.length){const j=+t.slice(1);fn=row=>row[j]===''?NaN:+row[j]}
 else if(t&&Number.isFinite(+t))fn=()=>+t;
 else throw Error('请使用 c0、c1 等有效列号和四则运算');
 while(i<tokens.length){
 const op=tokens[i],level=['+','-'].includes(op)?1:['*','/'].includes(op)?2:0;
 if(level<=priority)break;
 i++;const left=fn,right=parseTerm(level);
 fn=row=>{const a=left(row),b=right(row);return op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:a/b}
 }
 return fn
 }
 const fn=parseTerm();
 if(i!==tokens.length||!tokens.some(t=>/^c\d+$/.test(t)))throw Error('表达式需含数据列，请核对括号和运算符');
 return fn
}
function missionBar(){
 const data=p.datasets?.[q.data];
 return box('让智能体试解 Q'+getQ(),`<strong id="missionStatus"></strong><div class="rline"><div><label class="rb">上传 CSV / TSV<input hidden type="file" id="missionData" accept=".csv,.tsv,.txt"></label>${btn('missionSample','用演示数据')}${tag(E(data?.name||'等待数据'))}</div><div>${btn('mission','本地试解','prime')+ (cloud?btn('aiMission','AI 协作试解 · 最多 5 次','ai'):'')}</div></div>`+
 tip('拆题 → 选择模型 → 编写计算表达式 → 试算与复核。先看草案，确认后再写入。'+(cloud?'AI 试解会发送题面节选、字段统计、方案和结果摘要给已配置的模型，可能计费。':'当前使用本地规则，右上角 API 设置可启用 AI 选型与审稿。'))+
 (q.trial?btn('openTrial','查看上次试解 · '+E(q.trial.model.name)):''))
}
function trialKey(a){return stamp([sig(a),a.reason,a.interpret,a.limitations,a.run])}
async function mission(online){
 if(flight)return;
 if(!q.data)return toast('请先上传数据或选择演示数据');
 const proj=p,a=q,key=trialKey(a),d=p.datasets[a.data], [head,...rows]=parse(d.text);
 const summary=head.slice(0,60).map((name,i)=>{
 const values=rows.map(r=>r[i]).filter(s=>s!==''&&Number.isFinite(+s)).map(Number);
 return [i,name.slice(0,60),values.length,values.length?Math.min(...values):null,values.length?Math.max(...values):null]
 });
 const info={pid:p.key,qid:a.id,n:getQ(),meet:true,who:online?'AI 试解':'本地试解'};
 const context={brief:p.brief.slice(0,1500),question:a.title.slice(0,500),target:a.target?.slice(0,400),fields:summary,fieldDefinition:'列号、名称、数值行数、最小最大值',solvers:Object.entries(recipes).map(([k,r])=>[k,r[0],r[4]])};
 const check=()=>{if(q!==a||p!==proj||trialKey(a)!==key)throw Error('当前问题或输入已变动，请回到对应问题重新试解')};
 async function askStep(i,stage,text,fallback){
 check();setFlight(i,text);
 if($('#missionStatus'))$('#missionStatus').textContent=flight.text;
 const res=online?await askModel({role:roles[i],stage,context:JSON.stringify(context).slice(0,11990)},130000):{draft:fallback,text};
 log(i,text,{...info,note:res.text,external:online,...res.usage});check();return res.draft||{}
 }
 try{
 const k=bound(q)||suggestEngine();
 const task=await askStep(0,'topic','明确本问交付标准',{title:a.title||proj.seed.title,target:a.target||'针对'+(a.title||proj.seed.title)+'提供量化结果、对照和敏感性检验',depends:a.depends||'核对字段口径、样本代表性与来源'});
 context.task=task;
 const selection=await askStep(1,'plan','按数据与交付要求选择方法',{engine:k,why:recipe(k).why});
 if(!Object.hasOwn(recipes,selection.engine))throw Error(selection.why||'本问超出可执行范围，请重新选择任务或补充数据');
 const engine=selection.engine;context.plan=selection;
 const m=recipe(engine),trial={...a,engine,title:task.title||a.title,target:task.target||a.target,depends:task.depends||a.depends,model:m};
 if(selection.why)m.why=selection.why;
 if(selection.assume)m.assume=selection.assume;
 let result,correction='';
 for(let attempt=0;attempt<2;attempt++){
 const auto=matchColumns(engine,d.text);
 const code=await askStep(2,'program',attempt?'修正字段并重试':'生成计算表达式与参数',{xExpr:'c'+auto.x,yExpr:'c'+auto.y,label:String(auto.label)});
 try{
 const label=Number(code.label);
 Object.assign(trial,auto,{xExpr:code.xExpr||'c'+auto.x,yExpr:code.yExpr||'c'+auto.y,label:Number.isInteger(label)&&head[label]?label:auto.label});
 for(const dir of ['dx','dy'])if(['min','max'].includes(code[dir]))trial[dir]=code[dir];
 if(code.weight&&Number.isFinite(+code.weight)&&+code.weight>=0&&+code.weight<=100)trial.weight=+code.weight;
 m.vars='字段映射见实验记录。'+(code.units||'采用原始单位。');
 result=run(trial);context.mapping=[trial.xExpr,trial.yExpr,trial.weight,trial.dx,trial.dy];break
 }catch(e){if(attempt||!online)throw e;context.error=correction=e.message;context.previous=code}
 }
 context.output=[result.text,result.info,result.sensitivity,result.warning];context.expression=[trial.xExpr,trial.yExpr];
 const critic=await askStep(3,'critic','核对结论与假设',{interpret:result.text,limitations:auditRun(trial,result).slice(2).join('。'),reason:'待核实：'+m.assume});
 const {title,target,depends,xExpr,yExpr,x,y,label,dx,dy,weight}=trial;
 a.trial={key,model:m,config:{title,target,depends,engine,xExpr,yExpr,x,y,label,dx,dy,weight},critic,correction,output:context.output,online};
 mark();showTrial()
 }catch(e){log(flight?.role||0,'试解中止 · '+e.message,info);toast(e.message)}
 finally{setFlight();if($('#missionStatus'))$('#missionStatus').textContent='试解结束';if(view==='home'||view==='topic'||view==='build')draw();else refreshPair()}
}
function showTrial(){
 const t=q.trial,c=t.config;
 dialog('试解草案 · '+(t.online?'AI 协作':'本地规则'),tip(E(c.title)+' · '+E(c.target))+'<h3>'+E(t.model.name)+'</h3>'+tip(E(t.model.why))+'<div class="equation">'+formula(t.model.formula)+'</div>'+tip(E(t.model.vars)) + tip(E('X = '+c.xExpr+'，Y = '+c.yExpr+' · '+parse(p.datasets[q.data].text)[0].map((v,i)=>'c'+i+' = '+v).join('，')))+tip(E(t.model.assume))+tip(E(t.model.limit))+
 (t.correction?tip('已重试 · '+E(t.correction)):'')+t.output.filter(Boolean).map(x=>tip(E(x))).join('')+
 '<h3>审稿意见</h3>'+tip(E(t.critic.reason||''))+tip(E(t.critic.limitations||''))+
 tip('采纳将替换当前问题的任务、模型、实验配置与说明，原稿分阶段存档。仍需你核对假设和结论。')+btn('applyTrial','采纳并复算','prime')+btn('close','保留原稿'))
}
function applyTrial(){
 const t=q.trial;
 if(t.key!==trialKey(q))throw Error('输入已变动，请重新试解');
 for(const v of ['topic','method','build'])snapshot('试解前 · '+steps[routes.indexOf(v)],v);
 Object.assign(q,copy(t.config),{model:copy(t.model),interpret:t.critic.interpret||t.output[0],limitations:t.critic.limitations||t.model.assume,reason:''});
 q.lock=stamp(q.model);log(1,'采纳试解草案 · '+q.model.name);go('build');execute()
}

function scenario(a,X,Y,label,r){
 const n=X.length,d=a.delta/100;
 if(a.engine==='capacity'){
 if(X.some(v=>v<0)||Y.some(v=>v<0))throw Error('容量和负荷不能为负数');
 const gaps=Y.map((v,i)=>Math.max(0,v-X[i])),sorted=gaps.slice().sort((a,b)=>a-b);
 const solve=price=>{
 const z=sorted[Math.max(0,Math.ceil(n*(1-price))-1)];
 return [z,num(price*z+mean(gaps.map(g=>Math.max(0,g-z))))]};
 const price=a.weight/100,[z,cost]=solve(price);
 r.text=`Optimal additional capacity = ${num(z)}. Expected cost = ${cost}, no expansion = ${num(mean(gaps))}.`;
 r.sensitivity=`Cost ratio ${num(price)} ± ${d} (clipped): capacity ${solve(Math.max(0,price-d))[0]} / ${solve(Math.min(1,price+d))[0]}.`;
 r.cols=['Scenario','Curtailment','Without expansion'];r.rows=gaps.map((g,i)=>[label(i),num(Math.max(0,g-z)),num(g)]);
 return
 }
 if(a.engine==='tail'){
 if(n<20)throw Error('尾部拟合至少需要 20 个等间隔观测，建议提供数百行以上');
 if(X.some((x,i)=>i&&(x<=X[i-1]||Math.abs(x-X[i-1]-(X[1]-X[0]))>1e-6*Math.abs(X[1]-X[0]))))throw Error('X 必须是递增等间隔时间，请检查缺测与排序');
 const diff=Y.slice(1).map((v,i)=>v-Y[i]),ordered=diff.slice().sort((a,b)=>a-b);
 const u=ordered[Math.floor(.8*(n-2))],body=diff.filter(v=>v<=u),tail=diff.filter(v=>v>u);
 if(tail.length<3)throw Error('阈值以上不足 3 个增量，无法估计尾部尺度');
 const mu=mean(body),sd=Math.sqrt(mean(body.map(v=>(v-mu)**2))),beta=mean(tail)-u,prob=tail.length/diff.length;
 const simulate=scale=>{
 let seed=2026;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)+.5)/4294967296;
 const peaks=Array.from({length:2000},()=>{
 let v=Y[n-1],peak=v;
 for(let i=0;i<24;i++){
 const normal=Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
 const jump=rand()<prob,excess=-beta*scale*Math.log(rand());
 v+=jump?u+excess:mu+sd*normal;peak=Math.max(peak,v)
 }
 return peak
 }).sort((x,y)=>x-y);
 return t=>num(peaks[Math.ceil(t*peaks.length)-1])
 };
 const dist=simulate(1);
 r.text=`24-step peak P95 = ${dist(.95)}. Last observation = ${Y[n-1]}. Jump threshold = ${num(u)}, exceedances = ${tail.length}, exponential scale = ${num(beta)}. 2000 paths, seed 2026.`;
 r.sensitivity=`Tail scale ±${a.delta}%: P95 ${simulate(1-d)(.95)} / ${simulate(1+d)(.95)}.`;
 r.cols=['Quantile','Peak'];r.rows=[.1,.25,.5,.75,.9,.95,.99].map(t=>['P'+Math.round(100*t),dist(t)]);
 return
 }
 if(n<10)throw Error('分位数回归至少需要 10 个有效样本');
 const k=Math.floor(.8*n),x=X.slice(0,k),y=Y.slice(0,k),lo=Math.min(...x),span=Math.max(...x)-lo;
 if(!span)throw Error('训练集 X 无变化，无法区分情景');
 const quantile=v=>v.sort((a,b)=>a-b)[Math.ceil(.9*k)-1];
 const loss=t=>t>=0?.9*t:-.1*t;
 function fit(b){
 const c=quantile(y.map((t,i)=>t-b*(x[i]-lo)/span));
 return {b,c,error:mean(y.map((t,i)=>loss(t-c-b*(x[i]-lo)/span)))}
 }
 let edge=Math.max(...y)-Math.min(...y)||1;
 for(let i=0;i<32&&(fit(edge*2).error<fit(edge).error||fit(-edge*2).error<fit(-edge).error);i++)edge*=2;
 let l=-edge,h=edge;
 for(let i=0;i<46;i++){const u=(2*l+h)/3,v=(l+2*h)/3;if(fit(u).error<fit(v).error)h=v;else l=u}
 const {b,c}=fit((l+h)/2),pred=t=>c+b*(t-lo)/span,test=X.slice(k);
 const score=f=>num(mean(test.map((t,i)=>loss(Y[k+i]-f(t)))));
 const constant=quantile(y.slice());
 if(score(pred)>=score(()=>constant))r.warning='分位损失未优于常数基线';
 r.text=`Q90 = ${num(c-b*lo/span)} + (${num(b/span)}) x. Holdout pinball loss = ${score(pred)}, constant Q90 loss = ${score(()=>constant)}. Test n = ${n-k}.`;
 r.sensitivity=`Replay X ±${a.delta}% of training range: mean Q90 ${num(mean(test.map(t=>pred(t-d*span))))} / ${num(mean(test.map(t=>pred(t+d*span))))}.`;
 r.cols=['ID','Predicted Q90','Actual'];r.rows=test.map((t,i)=>[label(i+k),num(pred(t)),Y[i+k]])
}
const recipes={
 reg:['一元线性回归','ŷ = a + b x','用 X 解释 Y，估计线性趋势','训练期关系在留出期仍近似线性，检查残差与外推范围','按行序前 80% 最小二乘拟合','比较留出 MAE 与均值基线，扰动斜率'],
 sum:['线性加权','S = w x′ + (1 − w) y′','对可补偿的两个指标综合评分','量纲统一后指标可以线性补偿，权重需有依据','按指标方向极差归一化，再加权降序排列','与等权对照并扰动权重，检查首位变化'],
 top:['双指标 TOPSIS','C = D⁻ / (D⁺ + D⁻)','比较对象到理想点的相对距离','指标有差异，欧氏距离适用，极端值会改变理想点','同向极差归一化，加权后计算正负理想距离','与等权对照并扰动权重，核对首位变化'],
 tail:['跳跃扩散离散近似 + 指数极值尾部','ΔL = (1−J)(μ+σZ) + J(u+E)','估算未来 24 步峰值分布','等间隔增量独立、参数平稳，阈值以上超额服从指数分布，未建模温度因果作用','X 为时间，Y 为负荷。以增量第 80 百分位附近为阈值，拟合主体正态与形状为零的广义帕累托尾部，模拟 2000 条路径','改变尾部尺度复算峰值 P95，少量超额样本仅供探索'],
 capacity:['两阶段随机规划 · 增容与切负荷','min c z + mean(max(0, Y − X − z)), z ≥ 0','在各情景共享增容量 z，事后按缺口切负荷','情景等概率，单位切负荷成本为 1，无网络潮流约束','X 为已有容量，Y 为需求，单位一致。按缺口经验分位点精确求解凸分段线性目标','与零增容成本对照并改变单位增容成本 c'],
 quant:['高分位回归 + 情景回放','Q₀.₉(Y | X) = a + b X','估计高温等条件下的上分位响应','条件分位数近似线性，留出期可比，P90 不等同于最大值','前 80% 数据最小化 0.9 分位损失，按留出 X 回放','对比常数 P90 和留出损失，扰动解释变量']
};
function recipe(k,a=q){
 const [name,formula,why,assume,limit,test]=recipes[k];
 const head=p.datasets?.[a.data]?parse(p.datasets[a.data].text)[0]:[];
 return {name,formula,why:'针对「'+a.title+'」，'+why,assume,limit,test,vars:'X、Y 按实验记录中的字段和表达式映射'+'。按原始数据单位。'+({tail:'J 为跳跃指示量，Z 为标准正态，E 为指数超额。',capacity:'z 为新增容量，c 为相对单位成本。',reg:'a 为截距，b 为斜率。',quant:'a 为截距，b 为斜率。',sum:'w 为 X 权重。',top:'D⁺、D⁻ 为到两个理想点的距离。'})[k]}
}
function bound(a){
 return Object.keys(recipes).find(k=>a.model.name===recipes[k][0]&&a.model.formula===recipes[k][1])
}
function suggestEngine(){
 const text=q.title+' '+(q.target||'')+' '+(p.brief||'').slice(0,250);
 if(/增容|切负荷|curtail/i.test(q.title))return 'capacity';
 if(/分位|quantile|高温/.test(q.title))return 'quant';
 if(/峰值|跳跃|peak load/i.test(q.title))return 'tail';
 return /预测|拟合|趋势|回归|forecast|predict|regression|estimate/i.test(text)?'reg':/加权|weighted/i.test(text)?'sum':'top'
}

function matchColumns(k,text){
 const [head,...rows]=parse(text);
 const numeric=head.map((h,i)=>i).filter(i=>rows.filter(v=>v[i]&&Number.isFinite(+v[i])).length>=2);
 const pick=(re,except)=>numeric.find(i=>i!==except&&re.test(head[i]));
 const y=pick(/load|demand|负荷|需求|销量|销售|target|^y$|outcome|price|产量/i)??numeric.at(-1);
 const x=pick(k==='tail'?/hour|time|时间|时刻/i:k==='capacity'?/capacity|容量|供给/i:/temp|温度|^x$|广告|时间/i,y)??numeric.filter(i=>i!==y).at(-1);
 if(x==null||y==null)throw Error('未找到两列可用数值，请检查缺失值、单位与分隔符');
 return {x,y,label:head.findIndex((_,i)=>i!==x&&i!==y)<0?x:head.findIndex((_,i)=>i!==x&&i!==y)}
}
function program(a){
 const {engine,weight,delta,x,y,label,dx,dy,xExpr,yExpr}=a;
 return ["'use strict';",'// node experiment.cjs   ·   node experiment.cjs data.csv',
 'const a='+JSON.stringify({engine,weight,delta,x,y,label,dx,dy,xExpr,yExpr})+';',
 'const data=process.argv[2]?require("node:fs").readFileSync(process.argv[2],"utf8"):'+JSON.stringify(p.datasets[a.data].text)+';',
 'const num='+num.toString()+',mean='+mean.toString()+';',parse.toString(),derive.toString(),scenario.toString(),compute.toString(),
 'console.log(JSON.stringify(compute(a,data,{}),null,2));'].join('\n')
}
function install(k){
 if(!Object.hasOwn(recipes,k))return;
 if(Object.keys(q.model).length&&!confirm('使用这套可执行模型替换当前建模草稿？原稿会保存到版本。'))return;
 snapshot('采用可执行模型前','method');
 q.solveMode=q.data?'table':'choose';if(q.data)Object.assign(q,matchColumns(k,p.datasets[q.data].text));q.engine=k;q.xExpr=q.yExpr='';q.model=recipe(k);q.lock=stamp(q.model);
 log(1,'选用可执行模型 · '+q.model.name);go('build')
}
function planBar(){
 const k=suggestEngine();
 return '<details class="tfTrial"><summary>有观测数据？查看可直接运行的表格算法</summary>'+box('程序员 · 表格求解',tip('按题意建议先试「'+recipes[k][0]+'」。选择后自动填入方程、假设与验证计划，进入求解页。可返回建模页修改。')+
 [k,...Object.keys(recipes).filter(v=>v!==k)].map(v=>btn('install',recipes[v][0],k===v?'prime':'',v)).join(''),tag('本机计算','good'))+'</details>'
}
function mismatch(a){
 if(prerequisite(a))return '前问结论已变化，请回到建模重新选择方案';
 if(nonTable(a))return locked(a)?'':'请先确认模型';
 if(a.engine==='other')return '外部登记不能自动复算，仅保留为补充材料。';
 if(!locked(a)||bound(a)!==a.engine)return '当前算法仅供基线探索。模型名称、公式或确认状态与求解器不匹配，不能核验为主模型。';
 return ''
}
function evidenceProblem(a){
 if(!fresh(a))return '尚未求解或条件已变化';
 if(mismatch(a))return mismatch(a);
 const r=latest(a);
 if(nonTable(a)&&r.mode!==solutionMode(a))return '求解方式变化，请重新求解';
 if(r.mode==='proof'&&(!valid(r.mapping)||!valid(r.text)||!valid(r.sensitivity)))return '请补齐推导与独立检验';
 if(!r.verified&&r.mode!=='proof')return '请重新运行并完成复算';
 if(a.reasonRun!==a.run)return '请核对这次运行的假设依据与任务对应';
 if(!valid(a.target)||!valid(a.title))return '请补齐任务和交付标准';
 if(!nonTable(a)&&!valid(a.source))return '请补齐数据来源';
 if(!valid(a.reason))return '请先采用核验说明，核对假设与实际输出';
 if(!valid(a.interpret)||!valid(a.limitations))return '请核对结果说明与局限';
 return ''
}
function auditRun(a,r){
 const notes=[r.info,r.sensitivity];
 if(r.dropped)notes.push('自动排除 '+r.dropped+' 行，需核查是否有系统性缺失');
 if(r.warning)notes.push(r.warning);
 if(a.engine==='quant')notes.push('上分位拟合不证明极端峰值，检查样本覆盖。');if(a.engine==='tail')notes.push('独立平稳增量和指数尾部仍需历史数据回测');
 if(a.engine==='capacity')notes.push('核对成本比例及场景等概率假设');
 if(a.engine==='quant'||a.engine==='reg')notes.push('检查原始行序、外推及潜在数据泄漏');
 if(['sum','top'].includes(a.engine))notes.push('指标方向与权重需有依据，排名无法证明因果');
 return notes
}
function execute(){
 if(nonTable(q))return solveWithoutTable();
 if(!q.data&&q.engine!=='other'||q.engine==='other'&&(!valid(q.external)||!valid(q.source)))return optionalRoute();
 if(q.data&&!valid(q.source))q.source=p.datasets[q.data].name;
 let r;
 try{
 r=run(q);
 if(q.engine!=='other'){
 const again=run(q);
 if(!same([r.text,r.rows,r.sensitivity],[again.text,again.rows,again.sensitivity]))throw Error('复算不一致，请检查随机种子和参数');
 r.verified=true;r.audit=auditRun(q,r);
 }
 }catch(e){
 log(2,'求解中止 · '+e.message);
 return dialog('程序员 · 未生成结果',tip(E(e.message))+tip('可自动重新识别数值列，原始数据保持不变。若样本不足，请补充观测。')+btn('repair','重新匹配字段并重试','prime')+btn('close','自行调整'))
 }
 if(latest(q)?.mode){q.interpret='';q.limitations=''}
 if(q.run&&q.reason){q.previousReason=q.reason;q.reason=''}
 q.runs.unshift(r);q.run=r.id;q.reasonRun=q.run;
 snapshot('实验 · '+r.type);log(2,r.type+' · '+r.text);
 log(3,mismatch(q)||'复算一致 · '+(r.warning||'请核查假设与交付范围'));
 draw();$('#runResult')?.scrollIntoView({block:'center'});toast('实验已保存')
}
function publish(){
 if(!ready(q))throw Error('请先核验本问结果');
 snapshot('写入实验章节前','review');
 for(const [kind,section] of [['model',4],['formula',4],['result',5],['sensitivity',6]]){
 const link={...linkData(kind,q),sec:section},old=p.links.find(v=>v.kind===kind&&v.qid===q.id&&v.sec===section);
 if(old)Object.assign(old,link);else p.links.push(link)
 }
 sec=5;log(3,'已关联模型、公式、结果和验证');go('review')
}
function splitPrompt(text){
 const numbered=text.split(/(?:^|\n)\s*(?:(?:问题|任务|第)\s*[一二三四五六七八九十\d]+(?:问)?[：:、.．\s]+|(?:Q|Task\s*|Question\s*)?\d+[.、)．：:]\s*|[（(]\d+[）)]\s*)/i);
 if(numbered.length>1){
 const parts=numbered.slice(1).map(x=>x.trim()).filter(Boolean);
 if(parts.length)return parts.slice(0,12)
 }
 return text.split(/\n+|[？?；;]/).map(x=>x.trim()).filter(x=>x.length>3).slice(0,12)
}
function solverSample(){
 if(p.seed.id==='A'||['capacity','quant','tail'].includes(q.engine)){
 const data=['Hour,Temperature,Load,Capacity'];
 for(let i=0;i<72;i++){
 const t=30+6*Math.sin(i*.26)+i*.04;
 data.push([i,num(t),num(40+1.7*t+Math.sin(i*1.5)*4+(i%11===0?7:0)),90+i%3].join(','))
 }
 return data.join('\n')
 }
 return sample[p.seed.id]||sample.C
}
function reviewDocument(){
 const gaps=[];
 p.qs.forEach((a,i)=>{
 const label='Q'+(i+1)+' ';
 if(!ready(a))return;
 for(const kind of ['model','result','sensitivity'])if(!p.links.some(l=>l.qid===a.id&&l.kind===kind&&!stale(l)))gaps.push(label+'缺少可追溯的'+types[kind]);
 });
 const supported=p.qs.filter(ready).map(a=>latest(a).text+' '+latest(a).sensitivity).join(' ');
 for(const i of [0,5,6,8]){
 const claims=p.paper[i].match(/\b\d+\.\d+%?|\b\d+%/g)||[],numbers=new Set(supported.match(/\b\d+(?:\.\d+)?%?/g)||[]);
 const unmatched=claims.filter(n=>!numbers.has(n));
 if(unmatched.length&&p.numericCheck!==stamp([p.paper,p.qs.map(a=>a.run)]))gaps.push(chapters[i]+' 有待人工举证的数字 '+unmatched.slice(0,5).join('、'))
 }
 return gaps
}

const engines={tail:recipes.tail[0],capacity:recipes.capacity[0],quant:recipes.quant[0],top:'双指标 TOPSIS',sum:'线性加权',reg:'一元线性回归',other:'自有模型 · 登记外部结果'};
const num=x=>Number(x.toFixed(5)),mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
function run(a){
 const r={expressions:[a.xExpr||'',a.yExpr||''],modelSnapshot:copy(a.model),at:Date.now(),id:id(),sig:sig(a),type:engines[a.engine],source:a.source||'未注明来源',model:a.model.name,params:[a.engine,a.weight,a.delta,a.x,a.y,a.label,a.dx,a.dy,a.data],rows:[]};
 if(a.engine==='other'){
 if(!valid(a.external)||!valid(a.source))throw Error('可导入实验报告或切换求解路径');
 return {...r,text:a.external,info:'外部实验 · 由队员录入，未自动复算'}
 }
 return compute(a,p.datasets[a.data].text,r)
}
function compute(a,text,r){
 const [head,...raw]=parse(text);
 const ex=a.xExpr?.trim()||'c'+a.x,ey=a.yExpr?.trim()||'c'+a.y;
 if(['reg','quant'].includes(a.engine)&&ex.match(/c\d+/g)?.some(col=>ey.match(/c\d+/g)?.includes(col)))throw Error('X 和 Y 使用了相同原始列，可能泄漏目标，请重新选择');
 if(ex===ey)throw Error('请选择不同的 X、Y 输入');
 const fx=derive(ex,head),fy=derive(ey,head);
 const rows=raw.filter(row=>Number.isFinite(fx(row))&&Number.isFinite(fy(row)));
 if(a.engine==='tail'&&rows.length!==raw.length)throw Error('时序中存在缺失，请补齐后再运行');
 r.inputs=[ex,ey];r.columns=head;r.mapping=[ex,ey].join(' / ')+' · '+head.map((v,i)=>'c'+i+'='+v).filter((_,i)=>[ex,ey].join(' ').match(/c\d+/g).includes('c'+i)).join(', ');
 const xName=/^c\d+$/.test(ex)?head[+ex.slice(1)]:ex,yName=/^c\d+$/.test(ey)?head[+ey.slice(1)]:ey;
 if(rows.length<2)throw Error('有效数字不足两行，请检查列与空值');
 const X=rows.map(fx),Y=rows.map(fy),label=i=>rows[i][a.label],n=X.length;
 r.info=`${xName} / ${yName} · 有效 ${n} 行，剔除缺失或非数值 ${raw.length-n} 行`;
 r.dropped=raw.length-n;
 if(['tail','capacity','quant'].includes(a.engine))scenario(a,X,Y,label,r);
 else if(a.engine==='reg'){
 if(n<5)throw Error('留出验证至少需要 5 行有效数据');
 const k=Math.floor(n*.8),x=X.slice(0,k),y=Y.slice(0,k),u=mean(x),v=mean(y),ss=x.reduce((s,t)=>s+(t-u)**2,0);
 if(!ss)throw Error('训练集 X 无变化，请改选变量');
 const b=x.reduce((s,t,i)=>s+(t-u)*(y[i]-v),0)/ss,c=v-b*u;
 const err=w=>num(mean(Y.slice(k).map((t,i)=>Math.abs(t-(v+b*w*(X[k+i]-u))))));
 if(err(1)>=err(0))r.warning='留出 MAE 未优于均值基线，不能声称预测改进';
 r.metric={error:err(1),baseline:err(0)};r.text=`ŷ = ${num(c)} + (${num(b)}) x. Train n = ${k}, test n = ${n-k}. MAE = ${err(1)}, mean baseline MAE = ${err(0)}.`;
 r.sensitivity=`Slope ±${a.delta}% around the training centroid: MAE ${err(1-a.delta/100)} / ${err(1+a.delta/100)}.`;
 r.rows=X.slice(k).map((t,i)=>[label(k+i),num(c+b*t),Y[k+i]]);r.cols=['ID','Prediction','Actual']
 }else{
 const norm=(list,d)=>{const lo=Math.min(...list),hi=Math.max(...list);if(hi===lo)throw Error('指标没有变化，无法归一化');return list.map(t=>(d==='min'?hi-t:t-lo)/(hi-lo))};
 const x=norm(X,a.dx),y=norm(Y,a.dy);
 function solve(w){
 w/=100;
 return x.map((t,i)=>{
 const plus=Math.hypot(w*(1-t),(1-w)*(1-y[i])),minus=Math.hypot(w*t,(1-w)*y[i]);
 return [label(i),num(a.engine==='sum'?w*t+(1-w)*y[i]:minus/(plus+minus)),i+1]
 }).sort((u,v)=>v[1]-u[1])}
 const best=w=>{const z=solve(w);return z.filter(v=>v[1]===z[0][1]).map(v=>v[0]).slice(0,5).join(', ')+' ('+z[0][1]+')'};
 const lo=Math.max(0,a.weight-a.delta),hi=Math.min(100,a.weight+a.delta);
 r.text=`${a.engine==='sum'?'Weighted sum':'TOPSIS'}, min-max normalization. ${xName} (${a.dx}, ${a.weight}%), ${yName} (${a.dy}, ${100-a.weight}%). Highest: ${best(a.weight)}.`;
 r.sensitivity=`Top at ${lo}%: ${best(lo)}. Top at ${hi}%: ${best(hi)}. Equal weights: ${best(50)}.`;
 r.rows=solve(a.weight);r.cols=['ID','Score','Valid row']
 }
 if(r.rows.some(v=>!Number.isFinite(v[1])))throw Error('数值超出范围，请调整单位');
 if(/NaN|Infinity/.test(r.text+r.sensitivity))throw Error('求解出现非有限值，请核对数据范围');
 r.summary=r.info;r.rows=r.rows.slice(0,100);return r
}
function table(rows){
 return `<div class="scrollT"><table>${rows.map(r=>'<tr>'+r.map(c=>'<td>'+E(c)+'</td>').join('')+'</tr>').join('')}</table></div>`
}
function chart(r){
 if(!r.rows.length)return '';
 const rows=r.inputs?.expression===cascadeRule?r.rows.filter(row=>row[0]==='第8轮').map(row=>[num(row[3]*100)+'% 合规',row[1]]):r.rows.slice(0,10),max=Math.max(...rows.map(v=>Math.abs(Number(v[1]))),.000001);
 return `<div class="plot">${rows.map(([k,x])=>`<div><span>${E(k)}</span>${meter(Math.abs(x)*100/max)}<b>${E(x)}</b></div>`).join('')}</div>`
}
const solveWays={
 proof:['解析推导','用公式和条件推出结论，逐步检查推导。'],
 param:['题面参数','从题目提取数值，代入公式并复算。'],
 table:['观测数据','检索公开数据集、粘贴表格或导入文件。'],
 sim:['情景仿真','设定参数范围，计算不同假设下的结果。']
};
function solutionMode(a){return a.solveMode||(a.data||a.external?'table':'')}
function nonTable(a){return ['proof','param','sim'].includes(solutionMode(a))}
function recommendWay(a){
 const t=[a.model.name,a.model.limit,a.title,a.target,a.model.formula].join(' ');
 if(/MILP|混合整数|整数规划|线性规划|集合覆盖|选址|布局优化|argmax|argmin|s\.t\./i.test(t))return 'table';
 if(bound(a)||/回归|拟合|观测|预测|TOPSIS|regression|评价|排序|排名|对照|覆盖率|利用率|缺口|归因|相关性|指标/i.test(t))return 'table';
 if(/仿真|模拟|情景|simulation|scenario/i.test(t))return 'sim';
 if(/推导|证明|解析|derive|prove/i.test(t))return 'proof';
 return /[0-9]/.test(p.brief)||a.model.formula?.includes('=')?'param':'proof'
}
const pathInputs={
 proof:['derivation','conclusion','validation'],
 param:['expression','bindings','basis'],
 sim:['expression','bindings','basis','sweep']
};
const solutionStamp=a=>stamp([p.brief,a.title,a.target,a.depends,a.model,solutionMode(a),...pathInputs[solutionMode(a)].map(k=>a[k]||'')]);
const solveContext=()=>stamp([p.brief,q.title,q.target,q.model,q.depends]);
function switchWay(k){
 if(k&&!Object.hasOwn(solveWays,k))return;
 if(!k&&q.run)snapshot('更换求解方式前','build');
 q.solveMode=k||'choose';mark();go('build')
}
function solveChooser(){
 const d=q.proposed?.key===solveContext()?q.proposed:null;
 const rec=d&&Object.hasOwn(solveWays,d.way)?d.way:recommendWay(q);
 const alternatives=Object.entries(solveWays).filter(([k])=>k!==rec);
 const ways='<details class="solveAlternatives"><summary>选择其他求解方式</summary><div class="wayGrid">'+alternatives.map(([k,[title,help]])=>btn('way','<span><strong>'+title+'</strong><small>'+help+'</small></span> →','way',k)).join('')+'</div></details>';
 const title='Q'+getQ()+' · 选择求解方式';
 const optimization=/MILP|混合整数|整数规划|线性规划|集合覆盖|选址|布局优化/i.test([q.model.name,q.model.formula,q.title].join(' '));
 const chooser=`<div class="bnote solveRecommendation"><div><small>${d?'AI 建议':'按当前模型推荐'}</small><h3>${solveWays[rec][0]}</h3><p>${E(d?.why||solveWays[rec][1])}</p>${optimization?'<small>约束优化/选址模型需要候选方案、成本和预算等数据：先用表格整理输入，工作台内置计算器不直接求解通用 MILP，求解结果可导出到外部求解器复核。</small>':''}</div>${btn('way','使用'+solveWays[rec][0]+' →','prime',rec)}</div>`+
 ways+(cloud?'<details class="solveAlternatives"><summary>让 AI 协助准备条件</summary>'+tip('点击后发送题面、任务及模型，可能计费。')+btn('suggestWay',flight?'正在分析…':'生成求解草案','ai')+'</details>':btn('api','连接 AI 准备求解条件','plain'));
 return '<div class="topicFlow">'+box(title,locked(q)?chooser:'<details class="solveAlternatives"><summary>先预览求解方式</summary>'+tip('可先探索。确认模型和核验结果后，即可引用到论文。')+chooser+'</details>')+'</div>'
}
async function suggestWay(auto){
 if(flight)return toast('请等待当前任务完成');
 const a=q,project=p,key=solveContext(),mode=auto?'auto':solutionMode(q);
 const context=JSON.stringify({...researchContext(),mode});
 if(context.length>12000)return toast('请精简题面或模型说明后重试');
 setFlight(2,'分析求解条件');draw();
 try{
 const res=await askModel({stage:'solve',role:'coder',context},130000);
 const d=res.draft||{};
 if(project!==p||a!==q||key!==solveContext())throw Error('任务已变化，请重新请求');
 log(2,'分析求解条件',{external:true,note:res.text,...res.usage});
 if(!Object.hasOwn(solveWays,d.way)||(!auto&&d.way!==mode))throw Error('未得到对应的求解草案，请调整路径或与助手讨论');
 q.proposed={...d,key,why:res.text};mark()
 }catch(err){toast(err.message)}
 finally{setFlight();draw()}
}
const solveLabels={derivation:'推导过程',conclusion:'得到的结论',validation:'独立核对或边界检验',expression:'计算式',bindings:'参数值',basis:'参数依据及单位',sweep:'变化范围',query:'数据检索词'};
function solutionDraft(k){
 const d=q.proposed,has=d?.key===solveContext()&&d.way===k;
 const keys=pathInputs[k]||['query'];
 return (has?'<div class="bnote">'+tip(E(d.why))+keys.filter(f=>d[f]).map(f=>'<b>'+solveLabels[f]+'</b>'+tip(E(d[f]))).join('')+(keys.some(f=>d[f])?btn('takeSolve','填入草案，再由我核对','ai'):'')+'</div>':'')+
 (cloud?btn('prepareSolve',flight?'准备中…':(has?'重新生成':'让 AI '+({proof:'推导公式',param:'提取题面参数',sim:'设计仿真情景',table:'生成检索词'})[k])+' · 1 次','ai')+tip('发送题面、任务与模型，可能计费。'):'')
}
function takeSolve(){
 const d=q.proposed,k=solutionMode(q),fields=pathInputs[k]||['query'];
 if(!d||d.key!==solveContext()||d.way!==k)throw Error('提案已过期');
 if(fields.some(f=>q[f]&&d[f])&&!confirm('用草案替换对应输入？修改前会保存版本。'))return;
 snapshot('应用求解草案前','build');
 for(const f of fields)if(d[f])q[f]=d[f];
 delete q.proposed;log(2,'采用求解草案 · '+solveWays[k][0]);draw();if(k==='table')$('[data-field=query]').closest('details').open=true
}
function scalarSolve(a){
 const sim=solutionMode(a)==='sim';
 const values=new Map(),decimal=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
 const numeric=s=>decimal.test(s)&&Number.isFinite(+s);
 for(const input of (a.bindings||'').split(/[\n,，;；]+/).filter(s=>s.trim())){
 const pair=input.split('=').map(t=>t.trim()),[name,value]=pair;
 if(pair.length!==2||!/^[a-zA-Z]\w*$/.test(name)||values.has(name)||!numeric(value))throw Error('请按 a=2, b=3 填写参数，每个变量只写一次');
 values.set(name,+value)
 }
 const names=[...values.keys()],row=[...values.values()],used=new Set();
 let expr=(a.expression||'').trim().replace(/^[A-Za-z]\w*\s*=/,'').replaceAll('×','*').replaceAll('÷','/');
 if(!expr||!names.length)throw Error('请填入表达式和对应的参数值');
 if(/\d[A-Za-z_]/.test(expr))throw Error('乘法请写 *，如 2*x');
 expr=expr.replace(/[a-zA-Z]\w*/g,name=>{
 if(!values.has(name))throw Error('缺少参数 '+name+'，请核对计算式');
 used.add(name);return 'c'+names.indexOf(name)
 });
 if(used.size!==names.length)throw Error('请移除公式中未使用的参数');
 let fn;
 try{fn=derive(expr,names)}catch{throw Error('仅支持英文变量、括号和四则运算，例如 v*t 或 a*x*x+b')}
 const fmt=x=>Number(x.toPrecision(10));
 const evaluate=r=>{const y=fn(r);if(!Number.isFinite(y)||!Number.isFinite(fmt(y)))throw Error('结果无效，请检查除零或数值范围');return fmt(y)};
 const base=evaluate(row);
 let rows=[],sensitivity;
 if(sim){
 const [name,lo,hi,count,...extra]=(a.sweep||'').trim().split(/[\s,，]+/);
 const j=names.indexOf(name),n=+count;
 if(extra.length||j<0||!numeric(lo)||!numeric(hi)||!(+hi>+lo)||!Number.isInteger(n)||n<3||n>100||row[j]<+lo||row[j]>+hi)throw Error('范围格式如 v,10,30,21。范围需覆盖基准值，点数为 3 至 100 的整数');
 for(let i=0;i<n;i++){
 const x=i===n-1?+hi:+lo+(+hi-lo)*i/(n-1);if(!Number.isFinite(x))throw Error('参数范围过大，请缩小范围');
 const data=row.slice();data[j]=x;rows.push([name+'='+fmt(x),evaluate(data)])
 }
 const ys=rows.map(r=>r[1]);
 sensitivity='假设情景 · '+a.sweep+'。等距取样 '+n+' 点，输出最小值 '+Math.min(...ys)+'，最大值 '+Math.max(...ys)+'。不代表实测或连续区间极值。'
 }else{
 rows=names.map((name,i)=>{const data=row.slice();data[i]*=1.1;return [name+' +10%',evaluate(data)]});
 sensitivity='其余参数不变，各参数分别乘 1.1 后的结果为 '+rows.map(r=>r.join(' → ')).join('；')+'。零值未改变。'
 }
 return {text:(sim?'假设仿真，非实测 · ':'')+'基准计算结果 = '+base,rows,sensitivity,cols:['情景','输出']}
}
function recoverInputs(k){
 const d=q.prepared;
 if(d?.key===solveContext()&&d.way===k&&pathInputs[k].every(f=>valid(d.plan[f]))){
 snapshot('恢复求解条件前','build');
 for(const f of pathInputs[k])if(!valid(q[f]))q[f]=d.plan[f];
 log(2,'从所选模型恢复空白条件');draw();return toast('已补齐条件，核对后即可运行')
 }
 if(q.proposed?.way===k&&q.proposed.key===solveContext())return takeSolve();
 return dialog('准备求解条件',tip('当前路径缺少可用条件。可换一种方法，或先整理阶段稿。')+(cloud?btn('requestInputs','AI 准备条件 · 1 次','prime'):btn('api','连接 AI'))+btn('alternatives','换方案或整理阶段稿'))
}
function solveWithoutTable(){
 const k=solutionMode(q),proof=k==='proof',sim=k==='sim';
 if(!locked(q))throw Error('请先在第二步确认本问模型');
 if(!pathInputs[k].every(f=>valid(q[f])))return recoverInputs(k);
 const inputs=Object.fromEntries(pathInputs[k].map(f=>[f,q[f]]));
 let result;
 if(proof){
 if(new Set(Object.values(inputs).map(v=>v.trim())).size!==3)throw Error('请分别说明推导、结论和独立检验');
 result={text:q.conclusion,rows:[],sensitivity:q.validation}
 }else{
 const specialized=sim&&riskTask(q)&&q.expression===cascadeRule;
 if(specialized&&!pathInputs.sim.every(f=>q[f]===cascadeInputs()[f]))throw Error('内置传播模型使用固定参数，请恢复三组情景或切换为自定义计算式');
 const computeResult=specialized?cascade:()=>scalarSolve(q);
 result=computeResult();
 if(!same(result,computeResult()))throw Error('复算不一致')
 }
 const r={...result,mode:k,inputs,id:id(),at:Date.now(),sig:sig(q),type:solveWays[k][0],model:q.model.name,modelSnapshot:copy(q.model),verified:!proof,
 source:proof?'解析推导 · 由团队人工核验':(sim?'假设仿真 · 非实测':'参数代入')+' · '+q.basis,
 mapping:proof?q.derivation:q.expression+' · '+q.bindings,info:proof?'推导记录，未经自动证明':sim&&q.expression===cascadeRule?'传播递推复算一致 · 假设仿真':'四则运算复算一致，需核对与模型的对应关系'};
 snapshot('求解前','build');q.runs.unshift(r);q.run=r.id;q.reasonRun=r.id;q.reason='';q.interpret=r.text;
 q.limitations=sim?'仅反映指定假设与范围内的离散情景，不能替代观测证据。':'';
 log(2,r.type+' · '+r.text);draw();$('#runResult')?.scrollIntoView({block:'center'})
}
function riskTask(a){
 return /风险传播/.test(a.title)&&a.model.formula?.replace(/\s/g,'')==='dx/dt=x(1−x)[ΔU_{reg}(y)−C_{reg}]'
}
const cascadePath='生成虚假内容 → 平台推荐放大 → 用户转发 → 低辨识能力人群接触';
const cascadeRule='x(t)=1/(1+4 exp(−(0.8(1−y)−0.2)t))，E(t+1)=E(t)·1.6·(1−y)·(1−0.5x(t))';
function cascadeInputs(){
 return {expression:cascadeRule,bindings:'x(0)=0.2，初始接触量 E(0)=100，放大倍数 1.6，监管拦截系数 0.5',basis:'假设仿真，未用实测数据。合规率 y 在各轮固定，监管收益差为 0.8(1−y)，成本为 0.2。',sweep:'合规率 20%、50%、80%，各推演 8 轮'}
}
function cascade(){
 const rows=[],lines=[];
 for(const y of [.2,.5,.8]){
 let e=100,odds=.25;
 const rate=.8*(1-y)-.2;
 for(let t=0;t<=8;t++){
 const x=1/(1+4*Math.exp(-rate*t));
 if(Math.abs(x-odds/(1+odds))>1e-10||e<0||!Number.isFinite(e))throw Error('传播仿真校验失败');
 rows.push(['第'+t+'轮',num(e),num(x),num(y)]);
 e*=1.6*(1-y)*(1-.5*x);odds*=Math.exp(rate)
 }
 lines.push(num(y*100)+'% 合规情景 '+rows.at(-1)[1]+' 人次')
 }
 return {rows,cols:['轮次','预期接触人次','严格监管比例 x','合规率 y'],text:cascadePath+'。第 8 轮预期接触量分别为 '+lines.join('、')+'。仅为假设情景，允许重复接触。',sensitivity:'固定其他参数，比较三组平台合规率。逐轮用赔率递推核对监管比例。合规率为 100% 时下一轮传播归零。',warning:'未估计真实传播网络、受众占比或伤害概率，不能据此判断实际政策效果。'}
}
function runCascade(){
 if(!riskTask(q)||!locked(q))throw Error('请先确认本问模型');
 if(pathInputs.sim.some(k=>valid(q[k])&&q[k]!==cascadeInputs()[k])&&!confirm('切换到三组假设情景？已有条件将存为版本。'))return;
 snapshot('采用传播假设前','build');
 Object.assign(q,cascadeInputs(),{solveMode:'sim'});
 return solveWithoutTable()
}
function cascadeCard(){
 return '<div class="bnote"><strong>比较 3 种平台合规率下的风险传播</strong>'+tip(cascadePath)+
 tip('原方程描述监管比例。增加传播递推式，比较合规率 20%、50%、80% 下各轮接触量。仅作假设仿真。')+
 btn('runCascade',fresh(q)?'重新运行传播仿真':'运行 3 组传播仿真 →','prime')+
 '<details><summary>查看假设与计算方法</summary>'+tip(cascadeRule)+tip(Object.values(cascadeInputs()).slice(1).join('。'))+'</details></div>'
}
function standaloneBuild(k){
 const r=latest(q),proof=k==='proof',sim=k==='sim';
 const eq=plain(q.model.formula||'');
 const inputs=proof?field('derivation','推导过程','从条件到结论，逐行写出关键变形',5)+field('conclusion','结论','写明成立条件与最终表达式',2)+field('validation','怎样验证？','反代原式、检验边界或给出独立论证',3):
 field('expression','计算式 · 支持英文变量与四则运算','例如 d = v*t')+field('bindings',sim?'假设基准值':'题目给出的参数','例如 v=20, t=3')+
 (sim?field('sweep','变化参数、下限、上限、取样点数','例如 v,10,30,21'):'')+
 field('basis',sim?'假设依据和单位':'参数出处和单位','注明题面位置、单位或估计理由',2);
 const history=q.runs.map((v,i)=>'<div class="item">'+tag(time(v.at))+E(v.type)+tip(E(v.text))+btn('reuse','恢复此记录','',i)+'</div>').join('');
 return '<div class="topicFlow">'+box('Q'+getQ()+'　'+solveWays[k][0],
 (!locked(q)?tip('请先确认模型，再保存求解结果。')+btn('step','返回建模','',1):'')+
 '<div class="equation">'+formula(eq||'待补充模型公式')+'</div>'+
 (sim&&riskTask(q)&&locked(q)?cascadeCard()+'<details><summary>其他方式 · AI 设计或自定义扫描</summary>':'')+
 (sim?tip('按指定范围做单参数扫描。所有结果均标记为假设仿真。'):proof?tip('保留每一步依据，由团队核对。系统不会将文字标为自动证明。'):tip('只需公式和参数，无需上传文件。'))+solutionDraft(k)+
 (pathInputs[k].every(f=>valid(q[f]))?'<dl class="draftFacts">'+extraFields(q,Object.fromEntries(pathInputs[k].map(f=>[f,solveLabels[f]])))+'</dl>':'')+
 '<details id="solveEdit"><summary>编辑求解条件</summary>'+inputs+'</details>'+
 btn('solveNow',!pathInputs[k].every(f=>valid(q[f]))?'准备求解条件 →':proof?'保存推导，开始核对 →':sim?'生成情景并复算 →':'代入并复算 →','prime')+(sim&&riskTask(q)&&locked(q)?'</details>':''),btn('alternatives','条件不足','plain')+btn('way','更换方式','plain',''))+
 (r&&fresh(q)?'<div id="runResult"></div>'+box('结果与验证',tip(E(r.info))+'<div class="bnote">'+E(r.text)+'</div>'+chart(r)+tip(E(r.sensitivity))+
 (r.rows.length?'<details><summary>查看所有结果</summary>'+table([r.cols,...r.rows])+'</details>':'')+
 verification()+btn('exportRun','导出求解记录')):r?tip('当前条件与上次求解不同，请重新求解。'):'')+
 (history?'<details><summary>求解记录 · '+q.runs.length+'</summary>'+history+'</details>':'')+'</div>'
}
async function findDatasets(){
 const el=$('#datasetHits'),query=q.query?.trim()||q.model.name||q.title||p.seed.title;

 el.textContent='正在检索 DataCite…';
 try{
 const result=await api.request('datasets',{query},25000);
 el.innerHTML=result.items.map(x=>'<article class="item"><a href="https://doi.org/'+E(encodeURI(x.doi))+'" target="_blank" rel="noopener noreferrer">'+E(x.title)+' ↗</a>'+tip(E(x.publisher)+' · '+E(x.doi))+'</article>').join('')||'没有匹配的数据集，请换用英文关键词。'
 }catch(e){el.textContent=e.message+'。可通过下方 DataCite 检索入口继续。'}
}
const cDemoSites=[
 {name:'西郊片区',fair:92,eff:58},
 {name:'滨江中心',fair:55,eff:95},
 {name:'老城社区',fair:84,eff:72},
 {name:'大学城',fair:68,eff:86},
 {name:'工业园',fair:60,eff:82},
 {name:'高铁新城',fair:74,eff:78},
 {name:'南湖片区',fair:80,eff:64}
];
const fairLast={};
function tradeoffSites(a){
 if(Array.isArray(a?.tradeoffSites)){
  const clean=a.tradeoffSites.map(x=>{
   const name=String(x?.name||'').trim().slice(0,40),fair=Number(x?.fair),eff=Number(x?.eff);
   return name&&Number.isFinite(fair)&&Number.isFinite(eff)?{name,fair:Math.max(0,Math.min(100,Math.round(fair*100)/100)),eff:Math.max(0,Math.min(100,Math.round(eff*100)/100))}:null;
  }).filter(Boolean);
  if(clean.length>=2)return clean;
 }
 return cDemoSites;
}
function tradeoffWeight(a){const w=Number(a?.fairWeight);return Number.isFinite(w)?Math.max(0,Math.min(100,w)):50}
function tradeoffRank(w,sites=cDemoSites){return sites.map(s=>({...s,score:(s.fair*w+s.eff*(100-w))/100})).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name))}
const tradeoffTop=rank=>rank.filter(s=>s.score===rank[0].score).map(s=>s.name).join('、');
function tradeoffTransitions(sites=cDemoSites){
 const ranges=[];
 for(let w=0;w<=100;w++){
  const top=tradeoffTop(tradeoffRank(w,sites)),last=ranges.at(-1);
  if(last?.top===top)last.end=w;
  else ranges.push({start:w,end:w,top});
 }
 return ranges;
}
const tradeoffRange=({start,end})=>start===end?start+'%':start+'%–'+end+'%';
function tradeoffSnapshot(a){
 const sites=tradeoffSites(a),custom=Array.isArray(a?.tradeoffSites)&&a.tradeoffSites.length>=2;
 const w=tradeoffWeight(a),rank=tradeoffRank(w,sites),ranges=tradeoffTransitions(sites);
 const text='公平性权重 '+w+'% / 效率 '+(100-w)+'%。当前首选 '+tradeoffTop(rank)+'（'+rank[0].score.toFixed(2)+' 分）。'+
  '按 1 个百分点扫描：'+ranges.map(r=>tradeoffRange(r)+' '+r.top).join('；')+'。'+
  (custom?'候选站点数据：'+sites.map(s=>s.name+'（公平 '+s.fair+' / 效率 '+s.eff+'）').join('、')+'。':'示例候选站点数据，仅用于演示权重对排序的影响。');
 return {w,rank,text};
}
const tradeoffEnSite={'老城社区':'Old Town','西郊片区':'West District','大学城':'University District','滨江中心':'Riverside Center','工业园':'Industrial Park','高铁新城':'High-speed Rail','南湖片区':'South Lake District'};
const tradeoffEnName=n=>tradeoffEnSite[n]||n;
function tradeoffSVG(rank,w){
 const rows=rank.map((s,i)=>{
  const y=32+i*30,top=s.score===rank[0].score,place=rank.findIndex(t=>t.score===s.score)+1;
  return `<text x="8" y="${y}" font-size="12" fill="#222">${place}. ${E(tradeoffEnName(s.name))}</text>`+
   `<rect x="165" y="${y-12}" width="300" height="14" fill="#eef1f4"/>`+
   `<rect x="165" y="${y-12}" width="${(s.score*3).toFixed(1)}" height="14" fill="${top?'#35617f':'#9fb3c4'}"/>`+
   `<text x="476" y="${y}" font-size="12" fill="#222">${s.score.toFixed(2)}</text>`+
   `<text x="520" y="${y}" font-size="10" fill="#666">equity ${s.fair} / efficiency ${s.eff}</text>`;
 }).join('');
 return `<svg viewBox="0 0 680 ${42+rank.length*30}" width="100%" role="img" aria-label="Candidate site ranking under different equity weights">${rows}<text x="8" y="${34+rank.length*30}" font-size="11" fill="#555">Current parameters: equity weight ${w}% / efficiency ${100-w}%; illustrative candidate sites</text></svg>`;
}
function tradeoffEnHTML(sites){
 const list=(Array.isArray(sites)?sites:[]).filter(s=>s&&typeof s.name==='string'&&Number.isFinite(Number(s.fair))&&Number.isFinite(Number(s.eff))).map(s=>({name:s.name,fair:Number(s.fair),eff:Number(s.eff)}));
 const src=list.length>=2?list:cDemoSites;
 const isDemo=src.length===cDemoSites.length&&cDemoSites.every(d=>src.some(s=>s.name===d.name&&s.fair===d.fair&&s.eff===d.eff));
 if(isDemo){
  const byName=Object.fromEntries(src.map(s=>[s.name,s]));
  const old=byName['老城社区'],west=byName['西郊片区'],uni=byName['大学城'];
  if(!old||!west||!uni)return '';
  const sc=(s,w)=>(s.fair*w+s.eff*(100-w))/100;
  const rows=[50,63,64,70].map(w=>{const o=sc(old,w),we=sc(west,w);return {w,o,we,top:we>o?'West District':'Old Town'}});
  const r50=rows[0],r63=rows[1],r64=rows[2],r70=rows[3];
  const lead63=(r63.o-r63.we).toFixed(2),lead64=(r64.we-r64.o).toFixed(2),margin70=(r70.we-r70.o).toFixed(2),margin50=(r50.o-sc(uni,50)).toFixed(2);
  return `<div class="paperSensitivity">
  <p><strong>Sensitivity to the equity weight.</strong> The composite score is a weighted average of equity and efficiency. With equal weights, Old Town ranks first with ${r50.o.toFixed(2)} points, ${margin50==='1.00'?'one point':margin50+' points'} ahead of University District. Table 1 reports the scores and the first choice at four equity weights.</p>
  <p><strong>Table 1. Scores for Old Town and West District at four equity weights</strong></p>
  <table class="paperTable"><thead><tr><th>Equity weight</th><th>Old Town</th><th>West District</th><th>First choice</th></tr></thead><tbody>
  ${rows.map(x=>`<tr><td>${x.w}%</td><td>${x.o.toFixed(2)}</td><td>${x.we.toFixed(2)}</td><td>${x.top}</td></tr>`).join('')}
  </tbody></table>
  <p>The ranking reverses between 63% and 64%. Old Town leads by ${lead63} points at 63%, but West District leads by ${lead64} at 64%. Giving equity a 70% weight widens the margin to ${margin70} points.</p>
  <p><strong>Implications for site selection</strong><br>The choice depends on the city's priorities. These illustrative scores do not establish the best feasible site. Before committing funds, planners should verify construction costs, demand and the additional coverage each site would provide.</p>
  </div>`;
 }
 const r50=tradeoffRank(50,src),r100=tradeoffRank(100,src);
 let a=r50[0]?.name,b=r100[0]?.name;
 if(!a||!b)return '';
 if(a===b){const second=r50.find(x=>x.name!==a);if(!second)return '';b=second.name}
 const A=src.find(x=>x.name===a),B=src.find(x=>x.name===b);
 const sc=(x,w)=>(x.fair*w+x.eff*(100-w))/100;
 const rows=[50,63,64,70].map(w=>{const o=sc(A,w),we=sc(B,w);return {w,o,we,top:tradeoffTop(tradeoffRank(w,src))}});
 const r70=rows[3];
 return `<div class="paperSensitivity">
 <p><strong>Sensitivity to the equity weight.</strong> The composite score is a weighted average of equity and efficiency. Table 1 reports the scores of two leading candidates at four equity weights using the candidate data recorded in the project.</p>
 <p><strong>Table 1. Scores for ${E(tradeoffEnName(A.name))} and ${E(tradeoffEnName(B.name))} at four equity weights</strong></p>
 <table class="paperTable"><thead><tr><th>Equity weight</th><th>${E(tradeoffEnName(A.name))}</th><th>${E(tradeoffEnName(B.name))}</th><th>First choice</th></tr></thead><tbody>
 ${rows.map(x=>`<tr><td>${x.w}%</td><td>${x.o.toFixed(2)}</td><td>${x.we.toFixed(2)}</td><td>${E(x.top)}</td></tr>`).join('')}
 </tbody></table>
 <p>At a 70% equity weight, ${E(tradeoffEnName(r70.top))} has the highest score in this candidate set. These scores use the candidate inputs recorded in the project; verify demand, cost, coverage and data sources before using them for site selection.</p>
 </div>`;
}
function fairPlaces(rank){return Object.fromEntries(rank.map(s=>[s.name,rank.findIndex(t=>t.score===s.score)+1]))}
function fairRankingHTML(rank,prev=rank){
 const old=fairPlaces(prev),places=fairPlaces(rank);
 return '<ol class="fairRank">'+rank.map(s=>{
  const place=places[s.name],was=old[s.name],moved=was!==place;
  return '<li class="'+(place===1?'top ':'')+(moved?'moved':'')+'"><span class="rk">'+place+'</span><b>'+E(s.name)+(moved?' <em class="mv">'+(was>place?'↑':'↓')+'</em>':'')+'</b>'+
   '<span class="fb"><i style="width:'+s.score+'%"></i></span><span class="fs">'+s.score.toFixed(2)+'</span><small>公平 '+s.fair+' · 效率 '+s.eff+'</small></li>'
 }).join('')+'</ol>';
}
function tradeoffUI(a){
 const sites=tradeoffSites(a),custom=Array.isArray(a.tradeoffSites)&&a.tradeoffSites.length>=2;
 const w=tradeoffWeight(a),rank=tradeoffRank(w,sites),ranges=tradeoffTransitions(sites);
 fairLast[a.id]=rank;
 const editor=`<details class="tradeoffDataBox" ${custom?'open':''}><summary>候选站点数据 · ${custom?'已自定义':'示例数据'}（${sites.length} 个）</summary>
  <div class="tradeoffDataRows">${sites.map((x,i)=>`<div class="tradeoffDataRow"><input aria-label="第${i+1}个候选站点名称" data-trade="name" data-idx="${i}" value="${E(x.name)}" maxlength="40"><label>公平<input type="number" min="0" max="100" step="0.01" data-trade="fair" data-idx="${i}" value="${x.fair}"></label><label>效率<input type="number" min="0" max="100" step="0.01" data-trade="eff" data-idx="${i}" value="${x.eff}"></label>${btn('tradeoffRemove','删除','plain',i)}</div>`).join('')}</div>
  <div class="rline">${btn('tradeoffAdd','＋ 添加候选站点','plain')}${btn('tradeoffReset','恢复示例数据','plain')}</div>
  <small>公平分/效率分填 0–100 的实际评分；修改后滑杆、首选区间、排名和论文插入内容都会按这里的数据重算。</small>
 </details>`;
 return '<div class="tradeoff">'+
  '<div class="tradeoffGrid"><div class="tradeoffCtrl">'+
  '<div class="tradeoffHead"><b>单站评分 · 权重敏感性分析</b><small>'+sites.length+' 个'+(custom?'自定义':'示例')+'站点 / 单站排名不含预算约束</small></div>'+
  '<div class="tradeoffTopLine"><label class="rf" for="fairWeight">公平性权重 <b id="fairValue">'+w+'%</b></label><span class="tradeEnds" id="fairEff">效率 '+(100-w)+'%</span></div>'+
  '<input type="range" id="fairWeight" min="0" max="100" step="1" value="'+w+'" aria-label="公平性权重">'+
  '<div class="tradeHint">当前首选 <b id="fairTop">'+E(tradeoffTop(rank))+'</b></div>'+
  '<div id="fairSwap" class="tradeSwap" role="status">拖动滑杆查看名次变化。</div>'+
  '<div class="tradeTrans"><b>首选区间（公平性权重）</b><div id="tradeRangesList">'+ranges.map(r=>'<div class="tradeRangeRow"><span>'+E(tradeoffRange(r))+'</span><b>'+E(r.top)+'</b></div>').join('')+'</div></div>'+
  '<small>综合分 = 公平分 × 公平权重 + 效率分 × 效率权重。按 1 个百分点扫描，同分并列。</small>'+
  '<small>'+(custom?'当前使用你填写的候选站点评分；':'当前是示例候选站点数据；')+'正式结论请使用本题实测覆盖率/利用率或可核对评分。</small>'+
  editor+
  '</div><div id="fairRanking">'+fairRankingHTML(rank)+'</div></div>'+
  '<div class="rline tradeActions">'+btn('insertTradeoff','把图和当前参数插入论文「敏感性与验证」','prime')+tip('插入后论文会记录当前权重、候选数据与排名；以后修改数据或权重可一键更新引用。')+'</div>'+
 '</div>';
}
function refreshTradeoffUI(a){
 if(!a||!$('#fairRanking'))return;
 const w=tradeoffWeight(a),sites=tradeoffSites(a),rank=tradeoffRank(w,sites),prev=fairLast[a.id]||rank,ranges=tradeoffTransitions(sites);
 fairLast[a.id]=rank;
 if($('#fairValue'))$('#fairValue').textContent=w+'%';
 if($('#fairEff'))$('#fairEff').textContent='效率 '+(100-w)+'%';
 if($('#fairTop'))$('#fairTop').textContent=tradeoffTop(rank);
 $('#fairRanking').innerHTML=fairRankingHTML(rank,prev);
 if($('#tradeRangesList'))$('#tradeRangesList').innerHTML=ranges.map(r=>'<div class="tradeRangeRow"><span>'+E(tradeoffRange(r))+'</span><b>'+E(r.top)+'</b></div>').join('');
 if($('#fairSwap')){const moved=rank.filter(x=>fairPlaces(prev)[x.name]!==fairPlaces(rank)[x.name]).map(x=>x.name),before=tradeoffTop(prev),after=tradeoffTop(rank);$('#fairSwap').textContent=before!==after?'首选变化：'+before+' → '+after:(moved.length?'名次变化：'+moved.join('、'):'名次未变化');}
}
function build(){
 const mode=solutionMode(q);
 const demo=p.seed.id==='C'&&cTask(q.title)==='siting'?'<details class="rbox" id="sitingDemo"'+(q.sitingDemoOpen?' open':'')+'><summary>演示工具 · 公平与效率权重</summary>'+tradeoffUI(q)+'</details>':'';
 const work=nonTable(q)?standaloneBuild(mode):mode==='table'?tableBuild():solveChooser();
 return (demo?'<div class="stageExtras">'+btn('jump','打开选址权重演示','plain','sitingDemo')+'</div>':'')+work+demo
}

function tableBuild(){
 const data=p.datasets?.[q.data],r=latest(q)?.mode?null:latest(q),rows=data?parse(data.text):[],head=rows[0]||[];
 const selector=(k,title)=>`<label class="rf">${title}<select data-opt="${k}">${options(head,q[k])}</select></label>`;
 const direction=k=>`<select aria-label="${k} 方向" data-opt="${k}"><option value="max">越大越好</option><option value="min" ${q[k]==='min'?'selected':''}>越小越好</option></select>`;
 return `<div class="rline title"><h1>Q${getQ()}　观测数据</h1>${btn('alternatives','没有数据？')+btn('way','更换求解方式')}${btn('step','← '+E(q.model.name||'返回模型'),'','1')}</div>
 <div class="two"><div>${box('01　导入与核查',`<details ${q.proposed?.way==='table'||q.query?'open':''}><summary>查找公开数据集</summary>${solutionDraft('table')+field('query','检索词','例如 wind speed hourly')}${remote?btn('findDatasets','搜索 DataCite','prime'):''}<a href="https://commons.datacite.org/" target="_blank" rel="noopener noreferrer">DataCite 检索 ↗</a>${tip('仅提交检索词。请核对访问许可和单位，下载后导入并记录来源。')}<div id="datasetHits"></div></details><div class="rline"><label class="rb">选择 CSV / TSV<input hidden type="file" id="csv" accept=".csv,.tsv,.txt"></label>${btn('sample','载入演示数据')}${btn('paste','粘贴表格')}</div>
 ${Object.keys(p.datasets||{}).length?`<select id="dataset" aria-label="数据集"><option value="">选择已有数据</option>${Object.entries(p.datasets).map(([k,d])=>`<option value="${E(k)}" ${q.data===k?'selected':''}>${E(d.name)}</option>`).join('')}</select>`:''}
 ${data?tip(E(data.name)+' · '+(rows.length-1)+' 行 × '+head.length+' 列，预览前 5 行')+table(rows.slice(0,6)):tip('使用 UTF-8，首行为列名。工作区保存导入的数据，团队成员可见。')}
 ${data?'<details><summary>来源 · '+E(q.source||data.name)+'</summary>'+field('source','来源与处理记录','来源、采样时间、单位、清洗方法',2)+'</details>':''}`)}
 <details class="tfTrial"><summary>让智能体尝试其他方案（可选）</summary>${missionBar()}</details>
 ${box('02　程序员 · 实验配置',`${mismatch(q)?'<div class="warning">'+E(mismatch(q))+'</div>'+(q.engine==='other'?'':btn('install','改用下方算法作为主模型','',q.engine)):tag('已匹配主模型','good')}<select id="engine" aria-label="计算方法">${Object.entries(engines).map(([k,v])=>`<option value="${k}" ${k===q.engine?'selected':''}>${v}</option>`).join('')}</select>
 ${q.engine==='other'?'<label class="rb">导入实验报告<input hidden type="file" id="reportFile" accept=".txt,.md,.json"></label>'+tip('外部结果仅供记录，不能替代工作台复算。')+'<details><summary>查看或修改报告</summary>'+field('external','外部结果与验证记录','可导入实际运行报告',5)+'</details>':`${tip(E(recipes[q.engine][4])+'。自动匹配的字段可手动调整。') }${data?`<div class="cols3">${selector('label','标签')+selector('x','X 默认列')+selector('y','Y 默认列')}</div>
 ${tip('表达式优先于默认列，留空使用默认列。支持四则运算。'+E(head.map((v,i)=>'c'+i+' = '+v).join(' · ')))}
 ${cloud?btn('mapColumns',flight?'匹配中…':'AI 匹配字段并试算 · 1 次','ai')+tip('将发送列名、题面、前问结论、模型和已有题录。仅在本机试算。'):''}
 <details><summary>自定义表达式和参数${q.xExpr||q.yExpr?' · '+E([q.xExpr,q.yExpr].join(' / ')):''}</summary><div class="two">${field('xExpr','X 表达式','例如 c1 / c2')+field('yExpr','Y 表达式','例如 c3')}</div>${['reg','tail','quant'].includes(q.engine)?'':`<div class="two">${q.engine==='capacity'?'':direction('dx')+direction('dy')}</div><label class="rf">${q.engine==='capacity'?'相对增容成本':'X 权重'}　<span id="weights">${Number(q.weight)}%${q.engine==='capacity'?'':'　/　Y 权重　'+(100-q.weight)+'%'}</span><input type="range" min="0" max="100" data-opt="weight" value="${Number(q.weight)}"></label>`}
 <label class="rf">${({reg:'斜率扰动 (%)',tail:'尾部尺度扰动 (%)',quant:'情景扰动 (% 极差)',capacity:'成本扰动 (百分点)'})[q.engine]||'权重扰动 (百分点)'}<select data-opt="delta">${[5,10,15,20,30].map(n=>`<option ${n===q.delta?'selected':''}>${n}</option>`).join('')}</select></label></details>`:''}`}
 ${btn('run',q.engine==='other'?'保存外部实验':'运行并对照 →','prime')+(data&&q.engine!=='other'?btn('code','查看代码 ↗'):'')+btn('snap','保存配置')}`)}</div>
 <div><div id="runResult"></div>${box('03　结果与敏感性',r?`${tag(fresh(q)?'对应当前配置':'输入已更改，请重跑',fresh(q)?'good':'warn')} ${tag(E(r.type))}${tag(fresh(q)&&!mismatch(q)&&r.verified?'主模型 · 复算一致':'探索记录 · 不计核验')}${tip(E(r.info)+' · '+E(r.source))}<div class="bnote">${E(r.text)}</div>${chart(r)+tip(E(r.sensitivity))}
 ${r.rows.length?`<details><summary>结果表 · 最多 100 行</summary>${table([r.cols,...r.rows])}</details>`:''}
 ${btn('insert','结果 → 论文','','result')+btn('insert','验证 → 论文','','sensitivity')+btn('exportRun','导出实验包')}`:tip('运行后会显示结果表、对照和敏感性检验。改参数后可重复运行，每次结果都会保留。'))}
 ${box('04　审稿官 · 交叉核验',verification()+btn('step','仅打开论文 ↗','plain',3))}
 ${box('运行记录',q.runs.map((v,i)=>`<div class="item">${tag(time(v.at))} ${E(v.type)}${tip(E(v.text))}${btn('reuse','恢复此配置与结果','',''+i)}</div>`).join('')||tip('暂无记录'))}</div></div>`
}
function setData(text,name){
 if(new Blob([text]).size>110000)throw Error('请选取 110 KB 以内的样本，较大实验可登记外部结果');
 const rows=parse(text);p.datasets??={};const k=Object.keys(p.datasets).find(key=>p.datasets[key].text===text&&p.datasets[key].name===name)||id();p.datasets[k]={name,text};setDataset(k);log(2,'导入 '+name+' · '+(rows.length-1)+' 行');draw()
}
function setDataset(k){
 const a=p.datasets[k],n=parse(a.text)[0].length;
 let mapping={label:0,x:n>2?1:0,y:n>2?2:1};
 try{mapping=matchColumns(q.engine,a.text)}catch(e){toast(e.message)}
 Object.assign(q,{data:k,source:a.name,xExpr:'',yExpr:'',...mapping});mark();draw()
}


const types={model:'模型',formula:'公式',result:'求解结果',sensitivity:'验证',tradeoff:'权重演示图',refs:'文献来源'};
const shortSig=s=>s?String(s).slice(0,14):'—';
function parameterSummary(kind,a){
 if(kind==='model'||kind==='formula')return (a.model?.name||'未命名模型')+' · 模型版本';
 if(kind==='refs')return '文献/来源引用';
 if(kind==='tradeoff'){const w=tradeoffWeight(a),n=tradeoffSites(a).length;return '公平性权重 '+w+'% · 效率 '+(100-w)+'% · '+n+' 个'+(Array.isArray(a.tradeoffSites)?'自定义':'示例')+'站点'}
 const mode=solutionMode(a);
 if(mode==='table'){
  const d=p.datasets?.[a.data],parts=[engines[a.engine]||a.engine||'观测数据'];
  if(d)parts.push('数据：'+d.name);else if(a.source)parts.push('来源：'+a.source);else if(a.external)parts.push('外部记录');
  if(a.xExpr||a.yExpr)parts.push('表达式：'+(a.xExpr||a.x||'默认')+'/'+(a.yExpr||a.y||'默认'));
  if(a.weight!=null&&a.weight!=='')parts.push('权重：'+a.weight+'%');
  if(a.delta!=null&&a.delta!=='')parts.push('扰动：'+a.delta+'%');
  return parts.join(' · ');
 }
 if(mode==='sim')return '情景仿真 · '+[a.expression,a.bindings,a.sweep].filter(Boolean).join(' · ');
 if(mode==='param')return '题面参数 · '+[a.expression,a.bindings].filter(Boolean).join(' · ');
 if(mode==='proof')return '解析推导 · '+(a.model?.name||'');
 return '模型 · '+(a.model?.name||'未命名');
}
function linkParam(l,a){
 if(l.param)return l.param;
 if(l.kind==='tradeoff')return {sig:stamp([l.w??50]),summary:'公平性权重 '+(l.w??50)+'% · 效率 '+(100-(l.w??50))+'%'};
 if(l.kind==='refs')return {sig:'',summary:'文献/来源引用'};
 return {sig:'',summary:(l.kind==='model'||l.kind==='formula'?'模型版本':'参数版本')+'（旧版引用未存明细）'};
}
function staleReason(l){
 const a=p.qs.find(t=>t.id===l.qid);
 if(!a)return '原子问题已删除，结论失去来源';
 if(l.kind==='tradeoff'){
  const w=tradeoffWeight(a);
  if(w!==l.w)return '公平性权重已变化：论文记录 '+(l.w??'—')+'% → 当前 '+w+'%';
  if(source('tradeoff',a)!==l.value)return '候选站点数据已变化，结论需要复核';
  return '';
 }
 const param=linkParam(l,a);
 if(['result','sensitivity'].includes(l.kind)){
  if(param.sig&&param.sig!==sig(a))return '参数版本已变化：'+shortSig(param.sig)+' → '+shortSig(sig(a));
  if(!ready(a)||!fresh(a))return '当前实验尚未重新核验';
  const cur=latest(a);
  if(l.experiment?.id&&cur?.id!==l.experiment.id)return '有新的实验记录：'+(l.experiment.at?time(l.experiment.at):'旧记录')+' → '+(cur?.at?time(cur.at):'当前记录');
  if(source(l.kind,a)!==l.value)return '结论内容与最新结果不同';
  return citationChanged(l)?'绑定内容与当前记录不同':'';
 }
 if(l.sig!==linkKey(l.kind,a))return l.kind==='refs'?'参考文献已更新':'绑定内容与当前模型不同';
 if(l.kind!=='refs'&&source(l.kind,a)!==l.value)return '绑定内容与当前内容不同';
 return citationChanged(l)?'绑定内容与当前记录不同':'';
}
function chartBindingLabel(l){
 if(l.kind==='tradeoff')return '权重排名图 + Table 1（四行敏感性表）';
 if(l.kind==='result')return l.rows?.length?('结果图/表 · '+l.rows.length+' 行'):'数值结果（无表格行）';
 if(l.kind==='sensitivity')return '敏感性/验证对照（文本）';
 if(l.kind==='formula'||l.kind==='model')return '公式/模型（无图表）';
 return '文献引用（无图表）';
}
function runRecordLabel(l,a){
 if(l.kind==='tradeoff')return '权重演示 · 非实验记录';
 if(['result','sensitivity'].includes(l.kind)){
  const exp=citedExperiment(l,a)||l.experiment;
  if(!exp)return '未记录（旧版引用）';
  return experimentLabel(exp)+(l.experiment?.id?' · 记录 '+String(l.experiment.id).slice(-6):'');
 }
 return '模型/文献记录';
}
function source(kind,a){
 if(kind==='tradeoff')return p&&p.seed.id==='C'&&a?tradeoffSnapshot(a).text:'';
 const m=a?.model||{},r=a&&latest(a);
 return ({model:[m.name,m.why,m.assume,m.vars,m.limit,m.test].filter(Boolean).join('\n'),formula:m.formula,refs:p.refs,
 result:r&&[r.source,r.mapping,r.info,r.text,a.interpret===r.text?'':a.interpret].filter(Boolean).join('\n'),sensitivity:r&&[r.sensitivity,r.mode?a.reason:'',a.limitations].filter(Boolean).join('\n')})[kind]||''
}
function stale(l){
 if(l.keep)return false;
 return citationChanged(l);
}
function citationChanged(l){
 const a=p.qs.find(t=>t.id===l.qid);
 if(l.kind==='tradeoff')return !a||tradeoffWeight(a)!==l.w||source('tradeoff',a)!==l.value;
 return !a||source(l.kind,a)!==l.value||(l.kind!=='refs'&&l.sig!==linkKey(l.kind,a))||(['result','sensitivity'].includes(l.kind)&&!ready(a))
}
const linkKey=(k,a)=>stamp(['result','sensitivity'].includes(k)?[sig(a),a.run]:[a.model,a.title]);
function linkData(kind,a){
 if(kind==='tradeoff'){
  if(!p||p.seed.id!=='C')throw Error('权重演示目前只适用于 C 题');
  const snap=tradeoffSnapshot(a);
  return {kind,qid:a.id,value:snap.text,sig:stamp([snap.w]),sites:snap.rank,w:snap.w,
   param:{sig:stamp([snap.w]),summary:parameterSummary(kind,a)}}
 }
 if(['result','sensitivity'].includes(kind)&&!fresh(a))throw Error('请先按当前条件重新求解');
 const value=source(kind,a);
 if(['result','sensitivity'].includes(kind)&&!ready(a))throw Error('请先完成主模型核验，再写入正文');
 if(!value)throw Error('请先补充对应内容');
 const run=['result','sensitivity'].includes(kind)?latest(a):null;
 return {kind,qid:a.id,value,sig:linkKey(kind,a),rows:kind==='result'?run.rows.slice(0,10):[],
  param:{sig:kind==='refs'?stamp([p.refs||'']):sig(a),summary:parameterSummary(kind,a)},
  ...(run?{experiment:{id:run.id,at:run.at,type:run.type,baseline:baselineNote(run,kind),text:kind==='result'?run.text:run.sensitivity}}:{})}
}
function insert(kind){
 const l=linkData(kind,q);
 dialog('插入'+types[kind]+' · Q'+getQ(),`<div class="bnote">${kind==='formula'?formula(l.value):E(l.value)}</div><label class="rf">目标章节<select id="dest">${options(chapters,view==='review'?sec:({model:4,formula:4,result:5,sensitivity:6,refs:9})[kind])}</select></label>${btn('link','插入并保留来源','prime',kind)}`)
}
const block=l=>l.kind==='tradeoff'?`<div class="linked tradeoffLinked">${tradeoffSVG(l.sites||[],l.w??50)}${tradeoffEnHTML(l.sites||[])}</div>`:`<div class="linked">${l.kind==='formula'?formula(l.value):E(l.value)}${l.rows?.length?chart(l):''}</div>`;
function paperHTML(){
 return `<article class="manuscript"><h1>${E(p.heading)}</h1>${p.paper.map((t,i)=>{
 const list=p.links.filter(l=>l.sec===i);
 return valid(t)||list.length?`<section><h2>${chapters[i]}</h2><div>${E(t)}</div>${list.map(block).join('')}</section>`:''
 }).join('')}</article>`
}
function issues(){
 const list=[];
 if(!valid(p.heading))list.push('可从初稿获取标题');
 if(p.confirmed!==digest())list.push('核对拆题清单');
 p.qs.forEach((a,i)=>{if(!locked(a))list.push('Q'+(i+1)+' 模型待确认');if(!ready(a))list.push('Q'+(i+1)+' 求解结果待验证')});
 p.paper.slice(0,10).forEach((t,i)=>{if(!valid(t)&&!p.links.some(l=>l.sec===i))list.push(chapters[i]+' 空缺')});
 if(p.links.some(stale))list.push('存在过期的关联内容');
 if(book.events.some(e=>e.pid===p.key&&e.external)&&!valid(p.paper[11]))list.push('请补充 AI 使用说明');
 return list.concat(reviewDocument())
}
const numberTokens=text=>[...new Set((String(text||'').match(/-?\d+(?:\.\d+)?\s*[%％]?/g)||[]).map(x=>x.replace(/\s+/g,'')))];
function baselineNote(r,kind){
 const bits=[];
 if(r.source)bits.push('数据/来源：'+r.source);
 if(r.mapping)bits.push('计算口径：'+r.mapping);
 if(r.sensitivity)bits.push('对照/验证：'+r.sensitivity);
 if(r.info)bits.push('说明：'+r.info);
 return bits.join('；')||(kind==='sensitivity'?'本次验证直接基于主模型结果，未单列外部基线。':'该记录未单列基线，请结合结果说明核对。');
}
function citedExperiment(l,a){
 if(l.experiment)return l.experiment;
 const run=a?.runs.find(r=>stamp([r.sig,r.id])===l.sig);
 if(run)return {id:run.id,at:run.at,type:run.type,baseline:baselineNote(run,l.kind),text:l.kind==='result'?run.text:run.sensitivity};
}
const experimentLabel=r=>[r.at?time(r.at):'',r.type,r.id?'记录 '+r.id:''].filter(Boolean).join(' · ');
function traceNumber(i,num){
 const l=p.links[i];if(!l)return;
 const a=p.qs.find(t=>t.id===l.qid),exp=citedExperiment(l,a),changed=citationChanged(l),idx=p.qs.indexOf(a);
 const cur=a?source(l.kind,a):'';
 const requiresRun=['result','sensitivity'].includes(l.kind),current=requiresRun&&a?latest(a):null;
 const canUpdate=!!cur&&(!requiresRun||fresh(a)&&ready(a));
 dialog('审稿官追问 · '+(num||'数字来源'),`<div class="bnote"><b>所在章节：</b>${E(chapterCN[l.sec])} · ${E(chapters[l.sec])}${num?'　<b>数字：</b>'+E(num):''}</div>
 <dl class="traceInfo">
  <dt>来源</dt><dd>${idx>=0?'Q'+(idx+1)+'　'+E(a.title):'（原问题已删除）'} · ${E(types[l.kind]||l.kind)}</dd>
  <dt>参数版本</dt><dd><code>${E(shortSig(linkParam(l,a).sig))}</code> · ${E(linkParam(l,a).summary||'—')}</dd>
  <dt>实验记录</dt><dd>${E(runRecordLabel(l,a))}</dd>
  <dt>图表</dt><dd>${E(chartBindingLabel(l))}</dd>
  ${requiresRun?`<dt>原实验</dt><dd>${exp?E(experimentLabel(exp)):'旧引用未保留可匹配的实验记录'}</dd>
  <dt>原基线/对照</dt><dd>${exp?E(exp.baseline):'请按引用内容核对'}</dd>`:''}
  <dt>论文引用内容</dt><dd><pre>${E(l.value)}</pre></dd>
 </dl>
 ${changed?`<div class="warning">${l.keep?'已选择保留论文中的版本。':'引用需要复核，请比较论文引用和当前内容。'}${requiresRun&&!canUpdate?' 请先按当前条件完成实验核验。':''}</div>
  <div class="two"><div class="rbox"><b>论文中的引用</b><pre>${E(l.value)}</pre></div><div class="rbox"><b>当前内容</b>${current?tip(E(experimentLabel(current)))+tip(E(baselineNote(current,l.kind))):''}<pre>${E(cur||'暂无')}</pre></div></div>
  <div class="rline">${canUpdate?btn('update','更新引用为最新','prime',i):''}${l.keep?'':btn('keepOld','保留这一版','plain',i)}${btn('close','关闭')}</div>`:
  `<div class="rline">${btn('close','关闭')}</div>`}`);
}
const numContext=(text,num)=>{
 const t=String(text||''),i=t.indexOf(String(num));
 if(i<0)return t.slice(0,180);
 return (i>32?'…':'')+t.slice(Math.max(0,i-32),Math.min(t.length,i+String(num).length+90)).replace(/\s+/g,' ')+(i+String(num).length+90<t.length?'…':'');
};
function paperNumberSources(num){
 const out=[];
 (p.links||[]).forEach((l,i)=>{
  if(l.sec!==sec)return;
  const a=p.qs.find(t=>t.id===l.qid);
  const text=[citedExperiment(l,a)?.text||'',l.value||''].join(' ');
  if(numberTokens(text).includes(num))out.push({kind:'link',linkIndex:i,q:a,link:l,text:l.value});
 });
 (p.qs||[]).forEach(a=>{
  const r=latest(a);
  if(!r)return;
  const raw=[r.text,r.sensitivity,a.interpret,a.limitations].filter(Boolean).join('\n');
  if(!numberTokens(raw).includes(num))return;
  if(out.some(x=>x.kind==='link'&&x.q&&x.q.id===a.id&&x.link.experiment?.id===r.id))return;
  out.push({kind:'experiment',q:a,run:r,text:r.text||'',sensitivity:r.sensitivity||''});
 });
 Object.entries(p.datasets||{}).forEach(([k,d])=>{
  if(d&&numberTokens(d.text).includes(num))out.push({kind:'dataset',name:d.name||k,text:d.text});
 });
 const brief=[p.brief,p.seed?.statement||'',p.seed?.sub||''].filter(Boolean).join('\n');
 if(numberTokens(brief).includes(num))out.push({kind:'brief',text:brief});
 return out;
}
function tracePaperNumber(num){
 const sources=paperNumberSources(num);
 const cards=sources.map(src=>{
  if(src.kind==='link'){
   const l=src.link,a=src.q,changed=stale(l),param=linkParam(l,a);
   return `<div class="rbox sourceCard ${changed?'warning':''}"><b>已绑定结论 #${src.linkIndex+1}${changed?' · 待复核':''}</b><dl class="traceInfo">
    <dt>子问题</dt><dd>${a?'Q'+(p.qs.indexOf(a)+1)+' · '+E(a.title):'原问题已删除'}</dd>
    <dt>参数版本</dt><dd><code>${E(shortSig(param.sig))}</code> ${E(param.summary||'—')}</dd>
    <dt>实验记录</dt><dd>${E(runRecordLabel(l,a))}</dd>
    <dt>图表</dt><dd>${E(chartBindingLabel(l))}</dd>
    <dt>论文引用</dt><dd><pre>${E(l.value)}</pre></dd></dl>
    <div class="rline">${btn('traceNumber',changed?'比较引用与当前结果':'打开来源与基线','plain',src.linkIndex+'|'+num)}</div></div>`;
  }
  if(src.kind==='experiment'){
   const a=src.q,r=src.run,ok=fresh(a)&&ready(a),idx=p.qs.indexOf(a);
   return `<div class="rbox sourceCard"><b>实验记录 · Q${idx+1} ${E(a.title)} ${tag(ok?'已核验':fresh(a)?'待确认':'结果已过期',ok?'good':'warn')}</b><dl class="traceInfo">
    <dt>参数版本</dt><dd><code>${E(shortSig(sig(a)))}</code> ${E(parameterSummary('result',a))}</dd>
    <dt>实验记录</dt><dd>${E(experimentLabel(r))}</dd>
    <dt>基线/对照</dt><dd>${E(baselineNote(r,'result'))}</dd>
    <dt>图表</dt><dd>${r.rows?.length?E('结果图/表 · '+r.rows.length+' 行'):'无数值图表'}</dd>
    <dt>出现位置</dt><dd><pre>${E(numContext((src.text||'')+'\n'+(src.sensitivity||''),num))}</pre></dd></dl>
    <div class="rline">${btn('openQSource','打开 Q'+(idx+1)+' 求解与验证','plain',a.id)}</div></div>`;
  }
  if(src.kind==='dataset'){
   let head=[],rowCount=0;
   try{const rows=parse(src.text);head=rows[0]||[];rowCount=Math.max(0,rows.length-1)}
   catch{const lines=String(src.text||'').trim().split(/\r?\n/);head=(lines[0]||'').split(/[,\t]/).map(x=>x.trim()).filter(Boolean);rowCount=Math.max(0,lines.length-1)}
   return `<div class="rbox sourceCard"><b>项目数据表 · ${E(src.name)}</b><dl class="traceInfo">
    <dt>列名</dt><dd>${E(head.join('、')||'—')}</dd><dt>行数</dt><dd>${rowCount} 行</dd>
    <dt>出现位置</dt><dd><pre>${E(numContext(src.text,num))}</pre></dd></dl>
    <small>这里显示的是原始输入数据，不是自动复算结果；引用前仍需核对单位、清洗和缺失处理。</small></div>`;
  }
  return `<div class="rbox sourceCard"><b>题面 / 项目说明</b><dl class="traceInfo"><dt>出现位置</dt><dd><pre>${E(numContext(src.text,num))}</pre></dd></dl>
    <small>该数字来自题面或你填写的说明，不是实验结果；若当成模型结论使用，请补充来源或重新求解。</small></div>`;
 }).join('');
 dialog('审稿官追问 · 数字 '+String(num),`<div class="bnote"><b>所在章节：</b>${E(chapterCN[sec])} · ${E(chapters[sec])}　<b>数字：</b>${E(num)}</div>`+
  (cards||tip('这个数字没有匹配到已绑定结论、实验记录、数据集或题面，可能是手写估算或改写。请人工核对来源；需要自动溯源时，请先把对应结果插入论文或核对输入数据。'))+
  `<div class="rline">${btn('close','关闭')}</div>`);
}
function numberAudit(){
 const links=p.links.map((l,i)=>({l,i})).filter(({l})=>l.sec===sec&&['result','sensitivity','tradeoff'].includes(l.kind));
 const nums=numberTokens(p.paper[sec]||'');
 const chips=nums.slice(0,24).map(n=>`<button type="button" class="rb numChip" data-do="tracePaperNumber" data-val="${E(n)}">${E(n)}</button>`).join('');
 const cards=links.map(({l,i})=>{
  const a=p.qs.find(t=>t.id===l.qid),staleNow=stale(l);
  const linkNums=numberTokens(citedExperiment(l,a)?.text||l.value).filter(n=>nums.includes(n));
  const chips2=linkNums.length?linkNums.map(n=>btn('traceNumber',E(n),'numChip',i+'|'+n)).join(''):'<small>本章正文未直接出现这条引用的数字（可能改写了表述），仍可查看引用来源。</small>';
  return `<div class="numberCard ${staleNow?'warning':''}">
   <small>${l.sec===0?'摘要':'本章'}引用 · ${a?'Q'+(p.qs.indexOf(a)+1):'原问题已删除'} · ${E(types[l.kind]||l.kind)}${staleNow?' · 待复核':l.keep?' · 已保留旧版':''}</small>
   <div class="numChips">${chips2}</div>
   <div class="rline">${btn('traceNumber',staleNow?'比较引用与当前结果':'查看来源与基线','plain',i)}</div>
  </div>`}).join('');
 return box('审稿官追问 · 本章数字',
  (nums.length?`<div class="numberCard"><small>正文中的全部数字 · 点任意数字查来源（已绑定结论 / 实验记录 / 数据集 / 题面）</small><div class="numChips">${chips}</div></div>`:tip('正文里还没有数字。'))+
  (links.length?cards:tip('本章还没有插入结论卡；点正文里的数字仍可查已核验实验、数据集和题面的来源。'))+
  tip('同一个数字可能对应多条记录；查不到来源时会提示人工核对，手写数字不会自动当成实验结论。'));
}
function conclusionCard(l,i){
 const a=p.qs.find(t=>t.id===l.qid),changed=citationChanged(l),kept=!!l.keep,affected=changed&&!kept;
 const reason=changed?staleReason(l):'',param=linkParam(l,a);
 const status=kept&&changed?'已保留旧版（与当前不同）':affected?'受影响 · 待复核':'已绑定 · 与当前一致';
 const runLabel=runRecordLabel(l,a),chartLabel=chartBindingLabel(l);
 return `<article class="citation conclusionCard ${affected?'warning':''}" data-conclusion="${i}">
 <div class="rline conclusionHead"><b>结论 #${i+1}</b>${tag(status,affected?'warn':kept&&changed?'':'good')}</div>
 <dl class="bindingMeta">
  <dt>子问题</dt><dd>${a?'Q'+(p.qs.indexOf(a)+1)+' · '+E(a.title):'原问题已删除'}</dd>
  <dt>参数版本</dt><dd title="${E(param.sig||'')}"><code>${E(shortSig(param.sig))}</code> ${E(param.summary||'—')}</dd>
  <dt>实验记录</dt><dd>${E(runLabel)}</dd>
  <dt>图表</dt><dd>${E(chartLabel)}</dd>
 </dl>
 ${changed?`<div class="warning conclusionWarning">${affected?E(reason||'参数或实验已变化'):'已选择保留论文中的版本。'}——只影响本结论，论文正文不改写。</div>`:''}
 <div class="conclusionBody">${block(l)}</div>
 <div class="rline"><div>${btn('traceNumber',affected?'核对来源与当前值':'查看来源与基线','plain',i)}${affected?btn('update','只更新此条','prime',i):''}${affected?btn('keepOld','保留这一版','plain',i):''}</div><div>${btn('detach','转成正文','plain',i)+btn('unlink','移除','plain',i)}</div></div>
 </article>`;
}
function advisorAsksBox(){
 const all=p.advisorAsks||[],rows=all.map((x,i)=>({x,i})).filter(({x})=>x.sec===sec);
 return box('审稿官问答 · 本章',`<div class="rline">${btn('askAdvisor','向审稿官提问 →','prime')}${tip('选中正文里觉得需要改的句子或段落再点，AI 只给修改意见，不会自动改正文。')}</div>`+
  (rows.length?rows.slice(0,4).map(({x,i})=>`<details class="askRecord"><summary>${time(x.at)} · ${E(x.question.slice(0,48))}</summary><small>片段：${x.excerpt?E(x.excerpt.slice(0,180)):'（整节）'}</small><div class="askAnswerText">${E(x.answer)}</div><div class="rline">${x.decision?tag(E(x.decision),'good'):''}${btn('removeAsk','删除这条','plain',i)}</div></details>`).join('')+(rows.length>4?tip('另有 '+(rows.length-4)+' 条较早记录已省略显示。'):''):tip('还没有提问记录。')));
}
function openAdvisorAsk(){
 const body=$('#paperBody');let selected='';
 if(body){const start=body.selectionStart??0,end=body.selectionEnd??0;if(end>start)selected=body.value.slice(start,end).trim()}
 dialog('向审稿官提问 · '+chapterCN[sec],`<div class="bnote">审稿官只针对你指定的论文片段给修改意见，不会自动改写正文。</div>
 <label class="rf">论文片段<textarea id="advisorExcerpt" rows="4" maxlength="1800" placeholder="在正文里选中一句/一段再点按钮会自动带入；也可以直接粘贴到这里。留空表示问整节。">${E(selected)}</textarea></label>
 <label class="rf">你想问什么<textarea id="advisorQuestion" rows="3" maxlength="600" placeholder="例如：这段结论证据够不够？有没有说得太满？">${E('这一段有什么需要改的地方？请指出问题并给出具体改法。')}</textarea></label>
 <div class="rline advisorQuick">${['证据够不够？','假设/逻辑有没有漏洞？','表达是否清楚？','和前面结果一致吗？'].map((t,i)=>btn('advisorQuick',t,'plain',i)).join('')}</div>
 <div id="advisorMsg" role="status" aria-live="polite">${cloud?`<div class="rline">${btn('askAdvisorSend','发送给审稿官','prime')}${tip('发送会提交当前章节正文、指定片段、问题及已核验的实验摘要给审稿官模型，可能计费。')}</div>`:tip('当前还没有连接 AI；先到右上角完成四个角色连接，再回来提问。')+`<div class="rline">${btn('api','连接 AI','prime')}</div>`}</div>`);
 if(selected)$('#advisorQuestion')?.focus();else $('#advisorExcerpt')?.focus();
}
async function askAdvisorSend(){
 if(flight)return toast('请等待当前请求结束');
 if(!cloud)return toast('请先连接 AI（四个角色）再提问');
 const project=p,a=q,chapter=sec,msg=$('#advisorMsg');
 const excerpt=$('#advisorExcerpt')?.value.trim()||'',question=$('#advisorQuestion')?.value.trim()||'';
 if(!question)return toast('请先写下你想问审稿官的问题');
 const fullSection=(project.paper[chapter]||'').trim();
 const piece=excerpt||fullSection;
 if(!piece)return toast('当前章节还没有正文，先写一点或选一段要审的内容');
 const payload={
  role:'审稿官',
  task:'对用户指定的论文片段给出修改意见和可编辑修改稿',
  instructions:'你是美赛论文审稿官。只针对用户指定的论文片段回答其问题，不要重写整节，也不要反问。必须：1) 指出具体需要改的地方和原因；2) 判断是否影响结论、证据是否充分；3) 给出可直接照着改的建议。draft.body 给出修改稿：excerpt 不为空时只重写该片段，excerpt 为空时重写整节；必须保留原文语言、数字、单位和引用，不改事实，不得编造实验、数据或文献，缺证据处用方括号标明。',
  ask:question,
  paperTitle:project.heading||project.seed.title,
  chapter:[chapters[chapter],chapterCN[chapter]],
  excerpt:excerpt?excerpt.slice(0,1600):'',
  fullSection:fullSection.slice(0,3000),
  target:'excerpt 不为空则只修改 excerpt，否则修改整节 fullSection',
  sectionContext:chapters.map((c,i)=>[c,(project.paper[i]||'').slice(0,180)]).filter(x=>x[1]),
  verified:(project.qs||[]).filter(ready).map(x=>[x.title,(x.interpret||'').slice(0,220)]).slice(0,4),
  experimentLinks:(project.links||[]).filter(l=>l.sec===chapter).map(l=>[types[l.kind],(l.value||'').slice(0,200)]).slice(0,3),
  references:(project.sources||[]).slice(0,2).map(x=>x.text.slice(0,160))
 };
 if(project.seed.id==='C'){
  try{
   const siting=project.qs.find(x=>cTask(x.title)==='siting');
   if(siting){
    const rank=tradeoffRank(tradeoffWeight(siting));
    payload.weightSensitivity={currentWeight:tradeoffWeight(siting),top:rank.slice(0,3).map(x=>[x.name,x.score.toFixed(2)]),ranges:tradeoffTransitions().map(r=>[tradeoffRange(r),r.top]),note:'单站评分示例数据，不含预算约束'};
   }
  }catch{}
 }
 let context=JSON.stringify(payload);
 if(context.length>11500){
  payload.excerpt=payload.excerpt.slice(0,800);
  payload.fullSection=payload.fullSection.slice(0,1600);
  payload.sectionContext=payload.sectionContext.slice(0,6);
  payload.verified=payload.verified.slice(0,3);
  payload.experimentLinks=payload.experimentLinks.slice(0,2);
  payload.references=payload.references.slice(0,1);
  if(payload.weightSensitivity)payload.weightSensitivity.ranges=payload.weightSensitivity.ranges.slice(-4);
  context=JSON.stringify(payload);
 }
 if(context.length>11900)return toast('内容较长，请把提问片段缩小一点再发送');
 if(msg)msg.innerHTML=`<div class="rline">${tag('审稿官正在看…')}</div>`;
 setFlight(3,'向审稿官提问');
 try{
  const res=await askModel({role:'advisor',stage:'advisor',context},130000);
  const answer=(res.text||'').trim();
  if(!answer)throw Error('未收到审稿意见，请重试');
  const draft=String(res.draft?.body||'').trim();
  const whole=!excerpt||excerpt===fullSection;
  const item={id:id(),sec:chapter,excerpt:excerpt?excerpt.slice(0,1200):'',piece:piece.slice(0,1800),originalSection:fullSection,whole,question,answer,draft,at:Date.now(),tokens:res.usage?.tokens};
  (project.advisorAsks??=[]).unshift(item);
  project.advisorAsks.length=Math.min(project.advisorAsks.length,30);
  log(3,'向审稿官提问 · '+question.slice(0,80),{external:true,note:answer,pid:project.key,qid:a?.id,n:a?project.qs.indexOf(a)+1:0,...res.usage});
  mark();
  if(project===p)draw();
  if(project===p&&modal.open&&$('#advisorMsg')){
   modal.classList?.add('wide');
   $('#advisorMsg').innerHTML=`<div class="advisorResult">
    <div class="advisorDialogue">
     <div class="rline"><b>${E(chapters[chapter])} · ${E(chapterCN[chapter])}</b>${tag('审稿对话','good')}</div>
     <div class="advisorTurn author"><small>作者</small><p>${E(question)}</p></div>
     <div class="advisorTurn reviewer"><small>审稿官 / ${E(activeModel||'AI')}</small><div class="askAnswerText">${E(answer)}</div></div>
    </div>
    <div class="advisorProposal">
     <div class="rline"><b>可编辑提案</b>${tag(draft?'AI 草稿':'可填写修改稿','plain')}</div>
     <details class="advisorOriginal"><summary>对照原文</summary><div class="askAnswerText">${E(piece)}</div></details>
     <label class="tick advisorTake"><input type="checkbox" id="advisorTake" checked> 章节正文${whole?'':' · 所选片段'}</label>
     <textarea id="advisorDraft" rows="8" aria-label="审稿官修改稿" placeholder="审稿后可编辑建议，再决定是否写入。">${E(draft)}</textarea>
     <small id="advisorDraftState">${draft?'AI 草稿 · 可直接编辑':'可手动填写修改稿'}</small>
     <div class="rline advisorActions">${btn('advisorAppend','追加到本节','',item.id)}${btn('advisorReplace',whole?'替换本节':'替换所选片段','prime',item.id)}${btn('close','搁置','plain')}</div>
     ${tip('只有你点「追加/替换」才会写入正文；写入前会自动保存版本。')}
    </div>
   </div>`;
   const draftEl=$('#advisorDraft');
   if(draftEl)draftEl.oninput=()=>{const st=$('#advisorDraftState');if(st)st.textContent='作者已修改'};
  }else toast('审稿意见已保存到「审稿官问答」');
 }catch(err){
  if(project===p&&modal.open&&$('#advisorMsg'))$('#advisorMsg').innerHTML=`<div class="warning">请求失败 · ${E(err.message)}</div><div class="rline">${btn('askAdvisorSend','重试','prime')}${btn('close','关闭','plain')}</div>`;
  toast(err.message);
 }finally{setFlight()}
}
function review(){
 const outdated=p.links.filter(stale),gaps=issues();
 return paperTools()+`<div class="rline title"><h2>正文编辑</h2><div>${btn('snap','存版本')+btn('previewPaper','预览全文')+btn('html','导出 HTML')+btn('print','打印 / PDF')}</div></div>
 ${reviewDocument().length?'<div class="warning">'+E(reviewDocument().join(' · '))+(reviewDocument().some(v=>v.includes('数字'))?btn('verifyNumbers','人工核对数字'):'')+'</div>':''}
 ${outdated.length?`<div class="warning rline"><span><b>参数或实验变化影响 ${outdated.length} 条结论</b>：${outdated.map(l=>'Q'+(p.qs.findIndex(x=>x.id===l.qid)+1)+' '+E(types[l.kind]||l.kind)).join('、')}。只标记这些结论，论文正文保持原样。</span>${btn('sec','查看第一条受影响结论','plain',outdated[0].sec)}</div>`:''}
 <div class="paperGrid"><aside class="rbox"><h2>论文目录</h2>${chapters.map((c,i)=>btn('sec',(p.links.some(l=>l.sec===i&&stale(l))?'● ':valid(p.paper[i])||p.links.some(l=>l.sec===i)?'✓ ':'')+chapterCN[i],'wide '+(sec===i?'on ':'')+(p.links.some(l=>l.sec===i&&stale(l))?'warn':''),i)).join('')}</aside>
 <section class="page"><input aria-label="英文论文标题" data-field="heading" value="${E(p.heading)}" placeholder="Paper title"><h2>${chapterCN[sec]} · ${chapters[sec]}</h2>
 <div class="rline advisorBar">${btn('askAdvisor','向审稿官提问','plain')}${tip('在正文里选中一句或一段再点，审稿官只给修改意见，不会自动改正文。')}</div>
 ${cloud&&sec<9?'<div class="revisionBar">'+['精简本节','补强论证','英文润色'].map((t,i)=>btn('revise',t,'',i)).join('')+tip('点选修改建议，可直接发送给 AI 或调整要求。')+'</div>':''}
 <textarea id="paperBody"  aria-label="论文正文" data-field="body" rows="11" placeholder="${prompts[sec]}">${E(p.paper[sec])}</textarea>
 ${p.links.map((l,i)=>l.sec!==sec?'':conclusionCard(l,i)).join('')}
 <div class="rline advisorBottom"><span><small>当前章节 / ${E(chapters[sec])}</small></span>${btn('askAdvisor','与 AI 讨论 · 审稿官','plain')}</div>
 <small id="words">${p.paper[sec].match(/\S+/g)?.length||0} words</small><div class="rline">${sec?btn('sec','← 上一章','plain',sec-1):'<span></span>'}${sec<11?btn('sec','下一章 · '+chapterCN[sec+1]+' →','',sec+1):btn('jump','核对与导出 →','','paperChecks')}</div></section>
 <div>${box('把结论绑定到本章',Object.entries(types).filter(([k])=>k!=='tradeoff').map(([k,t])=>btn('insert',t+' ＋','',k)).join('')+tip('每条结论记录子问题、参数版本、实验记录和图表；参数变化只标记受影响结论，不会改写整篇正文。'))}
 ${advisorAsksBox()}
 <div id="numberAudit">${numberAudit()}</div><div id="paperChecks"></div>${box('提交前核对',`<div id="gaps">${tip(gaps.length?gaps.slice(0,4).join(' · ')+(gaps.length>4?' …':''):'结构完整，仍需人工核对数学与事实。')}</div>
 ${checks.map((c,i)=>`<label class="tick"><input type="checkbox" data-check="${i}" ${p.checks[i]?'checked':''}> ${c}</label>`).join('')}${btn('audit','运行检查')+btn('finish','确认定稿','prime')}`)}</div></div>`
}
function historyList(){
 if(!p)return;
 const es=book.events.filter(e=>e.pid===p.key),stage=routes.includes(view)?view:routes[next()];
 dialog('协作记录与版本',`<section class="versionList"><div class="rline"><h3>阶段版本</h3>${btn('snap','保存当前阶段','prime',stage)}</div>`+
 tip('恢复前会自动保留当前阶段。原求解记录可继续查看，受影响的内容需重新核对。')+
 p.history.map((v,i)=>`<div class="rline item"><div><b>${E(v.label)}</b><small>${time(v.at)} · ${E(steps[routes.indexOf(v.stage)])}${v.n?' · Q'+E(v.n):''}</small></div>${btn('restore','从此版本继续','',i)}</div>`).join('')+'</section>'+
 '<h3>已记录的 API 用量</h3>'+tip(cost(es)+'。Token 数按接口返回值统计，费用和剩余额度以服务商为准。')+
 '<h3>活动时间线</h3>'+timeline(es))
}
function suggestions(){
 const matched=plansNow().items.find(x=>x.name===q.model.name)||plansNow().items[0];
 const m={name:q.model.name||matched?.name||'本问方案',desc:q.model.why||matched?.why||q.title,need:matched?.need||q.model.vars||q.target||q.title,risk:matched?.risk||q.model.test||'任务边界是否变化'},d=p.datasets?.[q.data];
 return ['核对「'+q.title+'」的范围。'+(q.target?'按「'+q.target+'」逐项列出所需数据和验收指标。':'先补充交付物，再给出可测的验收标准。'),
 '建议比较「'+m.name+'」和简单基线。'+(m.formulaNote||m.desc),
 nonTable(q)?solveWays[solutionMode(q)][1]:(d?'已导入 '+parse(d.text)[0].join('、')+'。':'尚未导入数据。')+'请对照所需输入逐列核实：'+m.need+'。'+(fresh(q)?'已有基线结果，请确认覆盖主模型。':'先用小样本验证输入和输出。'),
 '请回答：'+m.risk+'，你将如何检验？'+(q.model.test?'核对计划「'+q.model.test+'」是否覆盖反例。':'建议加入独立对照组和敏感性实验。'),
 '修订建议：先以「'+m.name+'」建立候选方案，'+(d?'记录缺失处理与单位':'明确求解条件')+'，并针对「'+m.risk+'」增加对照试验。']
}
// Stage conversations live in the event log. Drafts never bind to project fields.
const labels={
 topic:{title:'问题定义',target:'交付与验收',depends:'依赖与约束'},
 method:{name:'模型名称',why:'选择依据',assume:'关键假设',vars:'变量与单位',formula:'核心公式',limit:'约束与求解',test:'验证计划'},
 build:{interpret:'结果说明',limitations:'局限与反例'},
 review:{body:'章节正文'}
};
const starters=[
 ['生成拆题草案','时间有限，先交付什么？','哪些数据最容易漏掉？'],
 ['生成建模方案','换一种更简单的方法','推导公式并解释变量','从反例质疑这套方案'],
 ['设计下一轮实验','如何解释当前结果？','检查敏感性和数据缺口'],
 ['起草本节英文正文','哪些结论缺少证据？','按审稿意见重写本节']
];
const threads=new Map();
const room=()=>[p.key,q.id,view,view==='review'?sec:''].join('/');
function session(){
 if(!threads.has(room()))threads.set(room(),{open:false,input:'',role:routes.indexOf(view)});
 return threads.get(room())
}
const turns=()=>projectEvents().filter(e=>e.pid===p.key&&e.qid===q.id&&e.thread===room());
const valueOfField=k=>k==='body'?p.paper[sec]:(view==='method'?q.model:q)[k]||'';
function localAdvice(text,previous){
 if(view==='review'&&p.qs.every(ready)){
 const body=composePaper().sections[sec];
 return {text:'从已核验记录整理本节，核对每个数字与正文引用。',draft:body?{body}:{}}
 }
 const selected=view==='method'?plansNow().items:[];
 if(selected.length){
 const x=selected.find(x=>text.includes(x.name))||selected[/换|另一个|备选/.test(text)&&selected.length>1?1:0];
 return {text:[x.why,x.derivation,'主要局限：'+x.risk,x.test].filter(Boolean).join(' '),draft:Object.fromEntries(modelKeys.map(k=>[k,x[k]]))}
 }
 if(view==='method')return {text:'本地规则无法给出可靠方案。连接 AI 后可按题面推导，或自行指定方法。',draft:{}};
 if(view==='build'&&nonTable(q)){
 const r=fresh(q)?latest(q):null;
 return {text:[q.model.name,q.model.formula,q.model.test,r?.sensitivity].filter(Boolean).join(' · '),draft:r?{interpret:r.text,limitations:q.prepared?.plan.risk||q.model.assume}:{limitations:q.model.assume}}
 }
 const ms=candidates(),prior=previous?.draft?.name||q.model.name,matched=ms.find(m=>m.name===prior);
 const swap=/换|另一个|备选|不同/.test(text),simple=/简单|时间|基础|赶|容易|少量|数据不足/.test(text);
 const risk=/质疑|反例|风险|局限|证据|审稿|敏感/.test(text);
 const scores=rank().scores;
 const m=ms.filter(x=>!swap||x.name!==prior).sort((a,b)=>simple?b.bars[2]-a.bars[2]:scores[ms.indexOf(b)]-scores[ms.indexOf(a)])[0]||ms[0];
 const title=q.title||p.seed.title, d=p.datasets?.[q.data],r=fresh(q)?latest(q):null;
 const data=d?'现有字段为 '+parse(d.text)[0].join('、')+'。':'还没有导入数据。';
 const check=matched||m;
 const critique='需要排查「'+check.risk+'」。如果去掉一组极端样本，结论还成立吗？';
 const test='保留原始样本作对照，分组剔除极端观测，比较关键输出与原结论。重点核查'+check.risk+'。';
 const inspect=/数据|字段|缺失/.test(text);
 const intro=inspect?data+'对照「'+check.need+'」核查单位、缺失率与采样范围。':'';
 let note='',draft={};
 if(view==='topic'){
 const product=/预测|估计|测算|需求/.test(title)?'预测值、误差与区间表，列出留出样本上的基线误差':/优化|策略|方案|安排/.test(title)?'可行方案表，逐项报告资源余量与相对现状的收益':'分组对比表，标明指标定义、单位、排序与不确定性';
 note='围绕「'+title+'」，'+(simple?'先用一个代表性样本跑通交付，再扩展到全部对象。':'先确定比较对象和边界，再决定模型。')+'你更关心平均表现，还是最差情形？';
 draft={title,target:(simple?'先选一个代表性样本，':'')+'提交'+product+'。注明数据来源和失效条件。',depends:'先核实'+m.need+'是否可得，统一时间窗口和统计口径。缺失项单独标记。'}
 }else if(view==='method'){
 note=risk?critique:'可以先试「'+m.name+'」。'+(m.formulaNote||m.desc)+'。需要'+m.need+'。你能拿到这些输入吗？';
 draft=risk?{test}:{name:m.name,why:'针对「'+title+'」，'+m.desc,assume:'假设各组输入的时间和统计口径一致，按来源分组复算以检验偏差。',vars:'所需输入为'+m.need+'。逐项定义符号、单位和取值范围。',formula:plain(m.formula||''),limit:'核对输入范围与题面限制，'+(m.formulaNote||m.desc)+'。超出适用范围的样本单列。',test:'以简单基线作对照，改变关键参数并记录输出变化。重点排查'+m.risk+'。'}
 }else if(view==='build'){
 const next=nonTable(q)?'按当前路径核对：'+solveWays[solutionMode(q)][1]:['tail','quant','capacity'].includes(q.engine)?recipes[q.engine][5]:q.engine==='reg'?'按时间顺序留出末段样本，与训练集均值预测比较 MAE。':q.engine==='other'?'保留外部代码版本、随机种子和输入，改变一个参数后复算。':'把 X 权重从 '+q.weight+'% 调整 ±'+q.delta+' 个百分点，与等权方案比较首位对象。';
 note=(inspect||nonTable(q)?'':data)+(r?'当前使用 '+r.type+'。':latest(q)?'旧结果已失效，请重新运行。':'尚无有效结果。')+next+' 哪种变化会让你改选方案？';
 draft={limitations:(risk?test:next)+' 结论仅适用于已检验的样本和参数范围。'};
 if(r)draft.interpret=r.type+' · '+r.text+' '+(r.sensitivity||'')
 }else{
 const done=p.qs.filter(ready);
 const evidence=done.map(a=>a.title+' · '+a.interpret).join('\n');
 note='按当前工作记录起草，尚未核验的问题不提供结果。';
 const body=[evidence||p.brief||p.seed.title,p.brief||p.seed.title,q.model.assume||q.title,r?.source||'当前未提供实测资料。',q.model.formula||q.title,evidence,r?.sensitivity,q.limitations,evidence,p.refs,'', '请核对项目内的模型用量与角色记录。'][sec];
 if(body)draft={body}
 }
 const angle=['先确认题面要求的交付物是否全部覆盖。','请先说明选型依据，并给出可比较的基线。',data+'请核实输入：'+check.need+'。',critique];
 return {text:(session().role===routes.indexOf(view)?'':angle[session().role])+intro+note,draft}
}
function historyFor(t){
 const list=turns(),out=[];
 while(t&&out.length<3){
  out.unshift([t.text.slice(0,130),t.note.slice(0,300)]);
  t=list.find(v=>v.uid===t.parent)
 }
 return out
}
const evidenceKey=()=>stamp([sig(q),q.run,q.interpret,q.limitations]);
const currentTurn=()=>turns().find(e=>e.uid===session().selected)||turns()[0];
function panel(){
 if(!p||view==='home'||(view==='topic'&&picking))return '';
 if(view==='build'&&!['table','proof','param','sim'].includes(solutionMode(q))&&!session().open)return '';
 const s=session(),i=routes.indexOf(view),list=turns(),e=currentTurn(),fields=Object.keys(labels[view]).filter(k=>e?.draft?.[k]);
 const prior=list.find(t=>t.uid===e?.parent),meeting=projectEvents().find(t=>t.qid===q.id&&t.meet&&t.note);
 const c=view==='build'&&nonTable(q)?['检查求解条件','解释当前结果','寻找反例']:starters[i],mode=cloud?'AI 讨论 · 每次发送调用一次':'本地辅助 · 规则与模板';
 return `<section id="pair" aria-label="协作提案">
 <div class="rline"><div><strong>✦　${names[s.role]} · Q${getQ()}</strong>${tag(mode,'good')}${list.length?tag(list.length+' 轮'):''}</div>
 <div>${view==='build'?btn('script','编写 Python','ai'):''}${s.open?c.map((v,j)=>btn('prompt',v,j?'':'ai',j)).join(''):''}${btn('expand',s.open?'收起 ↑':cloud?'与 AI 讨论 ↓':'展开讨论 ↓')}</div></div>
 ${s.open?`<div class="pairgrid"><div><div class="rline"><b>${view==='review'?chapters[sec]:steps[i]}</b>${btn('api','API 设置','plain')}</div>
 <div class="dialogue">${list.map(t=>`<article class="${t===e?'chosen':''}"><small>${E(t.who)} · ${time(t.at)}</small><div>${E(t.text)}</div><b>${names[t.role]}</b>　${E(t.note)}<br>${t.external?tag(E(t.model||'API')+' · '+cost([t])):''}${t===e?tag('当前轮','good'):btn('turn','基于此轮继续','',''+list.indexOf(t))}</article>`).join('')||tip('提出你的限制，或点上方问题开始。可以随时回到前一轮，换个方向继续。')}</div>
 <textarea id="pairInput" rows="3" maxlength="1000" aria-label="讨论想法" placeholder="${['我们只有一天，如何缩小范围？','我想换一个简单的模型，数据不足怎么办？','目前的结论对参数变化敏感吗？','请审稿，标出论据不足的句子。'][i]}">${E(s.input)}</textarea>
 <div class="rline"><select id="pairRole" aria-label="讨论角色">${options(names,s.role)}</select><div>${flight?tag(E(flight.text)):btn('sendPair',cloud?'发送给 AI':'生成本地建议','prime')}</div></div>
 ${tip(cloud?'发送会提交题面节选、当前工作内容、文献题录、字段名、实验摘要、所选草稿与近期对话，可能计费。快捷问题只填入输入框。':'离线按关键词和当前内容生成示例，支持“换一种”“简单”“数据”“反例”。开放问答需配置 API。')}
 ${(meeting?btn('bring','带入最近会审意见'):'')+btn('meet','本地会审')+(cloud?btn('onlineMeet','AI 联合会审 · 5 次请求'):'')}</div>
 <div class="proposal"><div class="rline"><b>可编辑提案</b>${tag(e?.decision||'由你决定')}</div>
 ${fields.length&&!e.decision?`<small>只写入勾选项，修改前自动保存版本。已有内容默认不勾选。</small><div class="drafts">${fields.map(k=>{
 const old=valueOfField(k),before=prior?.edits?.[k]??prior?.draft?.[k];
 return `<div><label><input type="checkbox" data-take="${k}" ${(e.take?.[k]??(!old&&k!=='body'))?'checked':''}> ${labels[view][k]}</label>${old?`<details><summary>对照原文</summary>${E(plain(old))}</details>`:''}
 ${before?`<details><summary>对照上一轮</summary>${E(before)}</details>`:''}
 <textarea aria-label="草稿 · ${labels[view][k]}" rows="${k==='body'?7:2}" data-edit="${k}">${E(e.edits?.[k]??e.draft[k])}</textarea></div>`}).join('')}</div>
 <div>${(view==='review'?btn('appendPair','追加到本节','prime')+btn('usePair','替换本节'):btn('usePair','采纳勾选项','prime')+btn('appendPair','追加勾选项'))+btn('declinePair','搁置')}</div>`:
 e?.decision?`${Object.entries(e.edits||e.draft||{}).map(([k,v])=>tip(E(labels[view][k])+' · '+E(v))).join('')}${btn('reopenPair','重新编辑')}`:tip(e?'这轮只提供了讨论意见。可要求生成具体草稿。':'生成后可逐项修改，对照原文，再决定是否写入。')}
 </div></div>`:''}</section>`
}
function refreshPair(){
 const el=$('#discussion');
 if(el)el.innerHTML=p&&view!=='home'&&!picking&&session().open?panel():'';
 refreshCollaboration()
}
async function sendPair(){
 if(flight)return toast('请等待本轮完成');
 const s=session(),text=s.input.trim().slice(0,1000),thread=room(),role=s.role,baseTurn=currentTurn(),origin=view;
 if(!text){s.input=starters[routes.indexOf(view)][0];refreshPair();return toast('已准备建议，可直接发送或修改')}
 const info={thread,evidence:evidenceKey(),uid:id(),pid:p.key,qid:q.id,n:getQ(),who:cloud?'API 讨论':'本地模板',external:cloud,parent:baseTurn?.uid};
 const dataset=p.datasets?.[q.data],r=fresh(q)?latest(q):null;
 const clip=(v,n)=>JSON.stringify(v??'').slice(0,n);
 const context=JSON.stringify({references:(p.sources||[]).slice(0,5).map(x=>x.text.slice(0,220)),verified:ready(q),role:names[role],task:steps[routes.indexOf(view)],problem:clip(p.seed.title,160),brief:clip(p.brief,1800),upstream:clip(upstream(),900),question:clip([q.title,q.target,q.depends],600),model:clip(q.model,1200),options:clip(plansNow().items.map(m=>[m.name,m.need,m.risk]),650),experiment:nonTable(q)?clip([solutionMode(q),pathInputs[solutionMode(q)].map(k=>q[k]),r?.text,r?.sensitivity],1800):clip([engines[q.engine],q.weight,q.delta,dataset&&parse(dataset.text)[0],r?[r.text,r.sensitivity]:'暂无有效实验',q.interpret,q.limitations],950),section:view==='review'?[chapters[sec],p.paper[sec].slice(0,1300)]:null,history:historyFor(baseTurn),selected:clip([baseTurn?.text,baseTurn?.note,baseTurn?.edits||baseTurn?.draft],1500),ask:text});
 setFlight(role,'分析协作讨论');s.input='';refreshPair();
 try{
 const res=cloud?await askModel({role:roles[role],context,stage:origin},130000):localAdvice(text,baseTurn);
 const draft=res.draft||{};
 if(origin==='build'&&!r)delete draft.interpret;
 log(role,text,{...info,note:res.text,draft,...res.usage});s.selected=info.uid
 }catch(err){s.selected=info.uid;s.input=s.input||text;toast(err.message);log(role,text,{...info,note:'未完成 · '+err.message})}
 finally{setFlight();if(view==='home')draw();else refreshPair()}
}
function decidePair(action){
 const e=currentTurn(),s=session();
 if(!e)return;
 if(action==='reopenPair'||action==='declinePair'){
 e.decision=action==='reopenPair'?'':'已搁置';mark();return refreshPair()
 }
 if(e.decision)return;
 if(['method','build','review'].includes(view)&&e.evidence!==evidenceKey())throw Error('模型或实验已变动，请基于当前数据重新生成提案');
 const keys=Array.from(document.querySelectorAll('#pair [data-take]:checked'),t=>t.dataset.take);
 if(!keys.length)throw Error('先勾选要写入的内容');
 const edits=e.edits||e.draft,append=action==='appendPair';
 if(keys.some(k=>!edits[k]?.trim()))throw Error('请补全勾选项或取消勾选');
 if(keys.includes('body')&&/\[[A-Za-z][^\]]*\]/.test(edits.body)&&!confirm('正文含有待补全的占位内容。仍要作为草稿写入吗？'))return;
 const existing=keys.filter(k=>valueOfField(k));
 if(!append&&existing.length&&!confirm('替换已有的'+existing.map(k=>labels[view][k]).join('、')+'？原文会存入版本。'))return;
 snapshot('采纳提案前 · '+(view==='review'?chapters[sec]:steps[routes.indexOf(view)]));
 for(const k of keys){
 const val=append?[valueOfField(k),edits[k]].filter(Boolean).join('\n'):edits[k];
 if(k==='body'){p.paper[sec]=val;p.checks=[];}else (view==='method'?q.model:q)[k]=val
 }
 e.decision=(append?'已追加':'已采纳')+' · '+keys.map(k=>labels[view][k]).join('、');
 log(e.role,e.decision,{proposal:e.uid});s.open=false;draw();
 $('[data-field="'+keys[0]+'"]')?.scrollIntoView({block:'center'});toast('已写入，原稿可从版本与记录恢复')
}

function coach(role=Math.max(0,routes.indexOf(view))){
 const es=projectEvents().filter(e=>e.qid===q.id&&e.note);
 dialog('协作助手 · Q'+getQ(),`<div id="chatlog">${es.slice(0,12).reverse().map(e=>`<div class="item"><small>${E(e.text)} · ${time(e.at)}</small><p><b>${names[e.role]}</b>　${E(e.note)}</p>${btn('accept','追加到验证计划','',book.events.indexOf(e))}</div>`).join('')||tip('选择一个角色，检查当前子问题。建议仅在你确认后写入。')}</div>
 <select id="agent" aria-label="咨询角色">${options(names,role)}</select>
 ${cloud?'<textarea id="ask" rows="3" maxlength="1200" placeholder="例如：没有空间邻接矩阵，能否改用其他方法？"></textarea>':''}
 ${tip(cloud?'发送讨论将把本问、模型、实验摘要与最近对话交给已配置的外部服务，可能计费。':'本地模式提供规则检查，开放问答需在本机服务配置 API。')}
 ${flight?tag('处理中…'):btn('ask',cloud?'发送讨论':'本地检查','prime')+btn('meet','本地会审')+(cloud?btn('onlineMeet','AI 联合会审 · 5 次请求'):'' )+btn('api','API 设置')}`);
 $('#chatlog').scrollTop=$('#chatlog').scrollHeight
}
async function consult(meet,online=false){
 if(flight)return;
 const a=q,project=p,origin=view,role=Number($('#agent')?.value||0),text=$('#ask')?.value.trim()||'请检查本问的主要风险和下一步';
 const tips=suggestions(),plan=meet?[0,1,2,3,1]:[role],history=projectEvents().filter(e=>e.qid===a.id&&e.note).slice(0,4).reverse().map(e=>[e.text,e.note]);
 const external=cloud&&(!meet||online);
 let showChat=modal.open;
 modal.close();
 const record=(i,label,info)=>log(i,label,{...info,pid:project.key,qid:a.id,n:project.qs.indexOf(a)+1,meet,who:external?'API 讨论':'本地规则'});
 try{
 for(const [j,i] of plan.entries()){
 const label=meet?['复核任务','提出候选','核对数据','质疑假设','提出修订'][j]:text;
 setFlight(i,label);
 if(!j&&meet){picking=false;go('home')}else if(view==='home')draw();
 let note=tips[meet?j:i],usage={};
 if(external){
 const context=JSON.stringify({role:names[i],task:label,problem:project.seed.title,brief:project.brief.slice(0,1000),question:a.title,target:a.target,model:JSON.stringify(a.model).slice(0,2500),candidates:candidates().map(m=>m.name),result:fresh(a)?latest(a).text.slice(0,600):'暂无有效实验',history:history.slice(-4).map(([u,v])=>[u.slice(0,300),v.slice(0,900)]),ask:text.slice(0,1200)});
 const resp=await askModel({role:roles[i],context},130000);note=resp.text;usage=resp.usage;
 }else await new Promise(r=>setTimeout(r,meet?850:240));
 history.push([label,note]);record(i,label,{note,external,...usage});
 }
 }catch(e){record(flight?.role??role,'调用失败 · '+e.message,{external});toast(e.message)}
 finally{setFlight();if(view==='home')draw();if(q===a&&showChat&&!modal.open&&(view==='home'||view===origin)){go(origin);coach(role)}}
}


async function assess(){
 const s=preview,context=JSON.stringify({problem:s.sub,metrics:s.metrics,risks:s.risks,team:$('#conditions').value,ask:'结合团队和数据条件解释此题优势、风险，给出是否选题的建议。评分为示例，请写一段推荐理由。'});
 dialog('AI 推荐理由',tip('正在分析…'));
 try{
 const r=await askModel({role:'hub',context},130000);
 const event={role:0,pid:'preview-'+s.id,n:0,at:Date.now(),who:'API 讨论',text:'选题建议 · '+s.title,note:r.text,external:true,...r.usage};
 book.events.unshift(event);mark();
 pickReasons[s.id]={text:r.text,model:r.usage?.model||'模型生成',tokens:r.usage?.tokens??null,event};
 if(picking)draw();
 if(modal.open)dialog('AI 推荐理由 · '+E(s.title),'<div class="bnote">'+E(r.text)+'</div>'+tip(cost([event]))+btn('create','采用此题','prime'));
 }catch(e){if(modal.open)dialog('未取得建议',tip(E(e.message)))}
}
function projectList(){
 dialog('我的项目',tip(book.projects.length?'点项目名继续上次工作，或新建一个项目。':'还没有项目。可从题库新建，或导入之前导出的备份。')+(p?.archived||[]).map((a,i)=>btn('unarchive','恢复归档 · '+E(a.title),'wide',i)).join('')+book.projects.map((a,i)=>btn('open',E(a.seed.title)+'　·　'+a.qs.length+' 问　'+time(a.history[0]?.at||0),'wide',i)).join('')+btn('pick','＋ 新建项目','prime')+btn('backup','导出全部备份')+'<label class="rb">导入备份<input type="file" id="loadBackup" hidden accept=".json"></label>'+tip('新项目与原版工作台分别保存。导入会追加项目副本，不覆盖已有成果。'))
}
let connectionVersion,activeModel='';
const vendors={
 deepseek:['DeepSeek','https://platform.deepseek.com/usage'],
 kimi:['Kimi','https://platform.moonshot.cn/console/account'],
 zhipu:['智谱','https://open.bigmodel.cn/finance-center'],
 minimax:['MiniMax','https://platform.minimaxi.com/'],
 glm:['GLM','https://open.bigmodel.cn/finance-center'],
 qwen:['千问','https://bailian.console.aliyun.com/'],
 hunyuan:['混元','https://console.cloud.tencent.com/hunyuan'],
 claude:['Claude','https://console.anthropic.com/settings/billing'],
 openai:['OpenAI','https://platform.openai.com/settings/organization/billing/overview'],
 gemini:['Gemini','https://aistudio.google.com/usage']
};
const keyUrls={
 deepseek:'https://platform.deepseek.com/api_keys',
 kimi:'https://platform.moonshot.cn/console/api-keys',
 zhipu:'https://open.bigmodel.cn/usercenter/apikeys',
 minimax:'https://platform.minimaxi.com/user-center/basic-information/interface-key',
 glm:'https://open.bigmodel.cn/usercenter/apikeys',
 qwen:'https://bailian.console.aliyun.com/?apiKey=1',
 hunyuan:'https://console.cloud.tencent.com/hunyuan/api-key',
 claude:'https://console.anthropic.com/settings/keys',
 openai:'https://platform.openai.com/api-keys',
 gemini:'https://aistudio.google.com/app/apikey'
};
function showConnection(version,model,enabled){
 connectionVersion=version;activeModel=model||'';cloud=enabled;
 const pill=$('#sourcePill');
 pill.dataset.mode=cloud?'live':'offline';
 $('#sourceText').textContent=cloud?'AI 已连接':'连接 AI';
 pill.title=cloud?'四个角色已连接 · '+activeModel:'连接模型，或继续使用本地辅助';
 pill.setAttribute('aria-haspopup','dialog');
}
function askModel(body,timeout){
 return api.request('coach',{...body,connectionVersion},timeout)
}
async function settings(){
 if(!remote||connectionVersion===undefined){
  return dialog('连接 AI',tip('静态预览可直接做本地建模。接入 AI 需要运行工作台服务。可双击仓库里的 Studio.cmd 启动，再在右上角连接。')+
  btn('backup','导出项目备份')+'<a class="rb" href="http://127.0.0.1:8878/" target="_blank" rel="noopener noreferrer">打开本机工作台 ↗</a>'+tip('已有项目可通过备份导入服务版。'))
 }
 if(flight)return toast('请等待当前任务结束后再切换模型');
 dialog('连接 AI','<div id="apiPanel">正在读取配置…</div>');
 const panel=$('#apiPanel');
 let state;
 try{state=await api.request('connections')}catch(err){panel.textContent=err.message;return}
 if(!panel.isConnected||!modal.open)return;
 const roleList=[['hub','选题拆题官'],['executor','建模师'],['coder','程序员'],['advisor','审稿官']];
 const editable=Array.isArray(state.editable)?state.editable:roleList.map(([k])=>k);
 const canAll=state.canAll!==false;
 const configuredRoles=()=>roleList.map(([k])=>k).filter(k=>state.roles&&state.roles[k]&&state.roles[k].configured);
 function sync(){
  const changed=connectionVersion!==state.version;
  const configured=configuredRoles();
  const ready=configured.length===roleList.length;
  const names=[...new Set(configured.map(k=>state.roles[k].model).filter(Boolean))];
  showConnection(state.version,names.join(' / '),ready);
  if(changed)draw()
 }
 sync();
 let curRole=configuredRoles().find(k=>editable.includes(k))||editable[0]||roleList[0][0];
 let setup=canAll&&configuredRoles().length<roleList.length?'missing':configuredRoles().length===roleList.length?'summary':'role';
 panel.innerHTML=`
 <div class="apiCurrent rline"><div><strong id="apiCurrent"></strong><p id="apiSummary"></p></div></div>
 <div id="apiRoles" class="connectionRoles" hidden></div>
 <section id="apiForm" class="connectionForm">
 <div class="apiCredentials"><label>服务商<select id="apiVendor">${Object.entries(vendors).map(([r,[name]])=>'<option value="'+r+'">'+name+'</option>').join('')}</select></label>
 <label>API Key<input id="apiKey" type="password" autocomplete="new-password" spellcheck="false" maxlength="1024"></label></div>
 <div class="rline" id="providerHelp"><small id="keyHint"></small><a id="keyLink" target="_blank" rel="noopener noreferrer">获取 API Key ↗</a></div>
 <details id="apiAdvanced"><summary>自定义模型与接口地址</summary>
 <label>接口地址（留空使用官方接口）<input id="apiBase" placeholder="https://…/v1" maxlength="300" autocomplete="off" spellcheck="false"></label>
 <div class="apiFields"><label>模型 ID<input id="apiModel" maxlength="100" autocomplete="off" spellcheck="false"></label><button type="button" class="rb" id="apiFetch">获取模型列表</button></div>
 <select id="apiChoices" aria-label="可选模型" hidden></select></details>
 <details id="apiUsagePanel" hidden><summary>用量与额度</summary><div class="rline"><div><small id="apiUsage"></small><span id="apiBalance"></span></div><div><button type="button" class="rb" id="apiQuota">查询余额</button><a class="rb" id="apiBilling" target="_blank" rel="noopener noreferrer">官方额度 ↗</a><button type="button" class="rb plain" id="apiClear">断开全部角色</button></div></div></details>
 <small id="apiNotice">连接时发送一次测试请求，可能计费。密钥保存在服务进程内，重启后需要重新填写。</small></section>
 <div id="apiMsg" role="status" aria-live="polite"></div>
 <div class="rline connectionActions"><div><button type="button" class="rb prime" id="apiConnect"></button>${btn('close','返回工作台','plain')}</div><div><button type="button" class="rb plain" id="apiMode"></button><button type="button" class="rb plain" id="apiClearRole">断开本角色</button></div></div>`;
 const vendor=$('#apiVendor'),secret=$('#apiKey'),baseUrl=$('#apiBase'),model=$('#apiModel'),choices=$('#apiChoices'),msg=$('#apiMsg'),connect=$('#apiConnect'),rolesBox=$('#apiRoles');
 let busy=false;
 function feedback(text,error=false){msg.textContent=text;msg.classList.toggle('warning',error)}
 function resetChoices(){choices.hidden=true;choices.replaceChildren()}
 function roleLabel(k){return (roleList.find(([x])=>x===k)||['',k])[1]}
 function usage(){
  const u=state.usage[curRole]||{calls:0,tokens:0,unknown:0};
  $('#apiUsage').textContent=roleLabel(curRole)+' · 本次启动 '+u.calls+' 次请求 / '+u.tokens.toLocaleString()+' tokens'+(u.unknown?'（另有 '+u.unknown+' 次用量未知）':'')
 }
 function resetBalance(){
  $('#apiBalance').textContent=vendor.value==='deepseek'?'账户余额待查询':'剩余额度以官方控制台为准'
 }
 function renderRoles(){
  rolesBox.innerHTML=roleList.map(([k,label])=>{const c=state.roles[k]||{};const can=editable.includes(k);return `<button type="button" class="rb ${k===curRole?'on':''}" data-role="${k}" aria-pressed="${k===curRole}" ${can&&!busy?'':'disabled'}><strong>${label}</strong><small>${c.configured?E(c.providerLabel+' · '+c.model):'未连接'}${can?'':' · 只读'}</small></button>`}).join('');
  rolesBox.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(busy||b.dataset.role===curRole)return;curRole=b.dataset.role;loadRole();$('#apiRoles [aria-pressed=true]')?.focus()});
 }
 function savedKey(conf=state.roles[curRole]||{}){
  return conf.configured&&conf.provider===vendor.value&&conf.base===baseUrl.value.trim().replace(/\/+$/,'');
 }
 function refreshForm(){
  const r=vendor.value;
  secret.placeholder=savedKey()?'留空沿用已保存的密钥':'粘贴 '+vendors[r][0]+' 密钥';
  model.placeholder=baseUrl.value.trim()?'填写此接口支持的模型 ID':state.defaults?.[r]||'填写服务商提供的模型 ID';
  $('#keyHint').textContent=baseUrl.value.trim()?'使用自定义接口签发的密钥。':'默认模型 · '+(model.value.trim()||state.defaults?.[r]||'请在连接选项中填写');
  $('#keyLink').href=keyUrls[r];
  $('#apiQuota').hidden=r!=='deepseek';$('#apiBilling').hidden=r==='deepseek';$('#apiBilling').href=vendors[r][1];
  resetBalance();
 }
 function syncEnabled(){
  const n=configuredRoles().length,left=roleList.length-n;
  const canEdit=!busy&&editable.includes(curRole),inRole=setup==='role',hasConfig=!!state.roles[curRole]?.configured;
  $('#apiCurrent').textContent=n+' / '+roleList.length+' 个角色已连接';
  $('#apiSummary').textContent=setup==='summary'?'可返回工作台使用 AI，也可以分别更换角色的模型。':!editable.length?'当前账号尚未分配可配置的角色。请由团队创建者分配。':setup==='missing'?(hasConfig?'可沿用「'+roleLabel(curRole)+'」的连接补齐其余角色。已连接的角色保持原配置。':'选服务商并粘贴密钥，即可为未连接的角色使用同一个模型。'):'正在配置「'+roleLabel(curRole)+'」。四个角色连接后，工作台即可使用 AI。';
  rolesBox.hidden=!inRole;
  $('#apiForm').hidden=setup==='summary'||!editable.includes(curRole);
  $('#apiUsagePanel').hidden=!inRole||!hasConfig;
  [vendor,secret,baseUrl,model,choices,$('#apiFetch'),$('#apiQuota'),$('#apiClearRole')].forEach(el=>el.disabled=!canEdit);
  $('#apiClear').disabled=!canAll||busy;
  $('#apiClear').hidden=!canAll||!n;
  $('#apiClearRole').hidden=!inRole||!hasConfig||!editable.includes(curRole);
  const mode=$('#apiMode');mode.hidden=!canAll&&!editable.length||!canAll&&inRole;
  mode.disabled=busy;
  mode.textContent=inRole?(left?'快速连接':'收起角色设置'):'按角色设置';
  connect.hidden=setup==='summary'||!editable.includes(curRole);
  connect.disabled=!canEdit;
  connect.textContent=setup==='missing'?'测试并连接 '+left+' 个角色':'测试并连接'+roleLabel(curRole);
  panel.querySelector('[data-do=close]').classList.toggle('prime',setup==='summary');
  renderRoles();
 }
 function loadRole(){
  const conf=state.roles[curRole]||{};
  vendor.value=conf.provider||'deepseek';
  baseUrl.value=conf.base||'';
  model.value=conf.model||'';
  secret.value='';
  resetChoices();refreshForm();usage();syncEnabled();feedback('');
 }
 loadRole();
 if(!$('#apiForm').hidden)secret.focus();
 modal.addEventListener('close',()=>{secret.value=''},{once:true});
 $('#apiMode').onclick=()=>{
  setup=setup==='role'?(configuredRoles().length===roleList.length?'summary':'missing'):'role';
  if(setup==='missing')curRole=configuredRoles().find(k=>editable.includes(k))||editable[0];
  loadRole();$('#apiMode').focus();
 };
 vendor.onchange=()=>{const c=state.roles[curRole];baseUrl.value=c?.provider===vendor.value?c.base:'';model.value=c?.provider===vendor.value?c.model:'';refreshForm();feedback('');resetChoices()};
 secret.oninput=()=>{feedback('');resetBalance();resetChoices()};
 baseUrl.oninput=()=>{refreshForm();feedback('');resetChoices()};
 model.oninput=()=>{feedback('');choices.value=model.value};
 choices.onchange=()=>{if(choices.value){model.value=choices.value;feedback('')}};
 async function run(action){
  if(busy)return;
  const clearing=action==='clear'||action==='clearRole';
  if(action==='clear'&&!confirm('清除四个角色保存的全部 API 配置？项目内容不受影响。'))return;
  if(action==='clearRole'&&!confirm('清除「'+roleLabel(curRole)+'」的 API 配置？'))return;
  if(!clearing&&!secret.value.trim()&&!savedKey()){secret.focus();return feedback('请粘贴 API Key。可通过上方链接前往服务商后台。',true)}
  let key=secret.value.trim();
  if(!clearing&&key){
   const unquote=s=>s.replace(/^(["'\x60])(.+)\1$/,'$2').trim();
   key=unquote(unquote(key).replace(/^(?:authorization\s*:\s*)?bearer\s+/i,'').replace(/^[A-Z0-9_]+_API_KEY\s*=\s*/i,''));
   if(!/^[!-~]+$/.test(key)||/[*]|\.\.\.|_API_KEY\s*=|^Bearer$|["'\x60]/i.test(key)){
    secret.focus();return feedback('请粘贴当前服务商的完整密钥，检查是否含空格、星号或省略号。',true)
   }
   if(!baseUrl.value.trim()&&vendor.value==='deepseek'&&/^(?:sk-proj-|sk-ant-|AIza)/i.test(key)){
    secret.focus();return feedback('这串密钥看起来来自其他服务商，请切换服务商或使用 DeepSeek 官方密钥。',true)
   }
  }
  if(action==='connect'&&!model.value.trim()&&(baseUrl.value.trim()||!state.defaults?.[vendor.value])){
   $('#apiAdvanced').open=true;model.focus();return feedback('请填写模型 ID，或从列表选择。',true)
  }
  busy=true;
  syncEnabled();
  feedback(({connect:'正在验证模型，验证通过后自动保存…',balance:'正在查询账户…',models:'正在获取模型…',clear:'正在断开…',clearRole:'正在断开…'})[action]);
  try{
   let body;
   if(action==='clear')body={action:'clear',version:state.version};
   else if(action==='clearRole')body={action:'clear',version:state.version,role:curRole};
   else{
    body={action,version:state.version,role:curRole,provider:vendor.value,key,base:baseUrl.value.trim(),model:model.value.trim()};
    if(action==='connect')body.scope=setup==='missing'?'missing':'role';
   }
   const data=await api.request('connections',body,action==='connect'?125000:25000);
   if(!panel.isConnected||!modal.open)return;
   if(action==='models'){
    choices.replaceChildren(new Option('选择可用模型',''),...data.models.map(x=>new Option(x,x)));
    choices.hidden=!data.models.length;
    feedback(data.models.length?'已返回 '+data.models.length+' 个模型，请选择支持文本和 JSON 的模型。':'未获取到模型，请手动填写模型 ID。')
   }else if(action==='balance'){
    $('#apiBalance').textContent=data.balance+(data.available?'':' · 账户暂不可用');feedback('余额已更新')
   }else{
    const wasRole=curRole;
    state=data;sync();
    if(action==='connect'&&setup==='missing'&&configuredRoles().length===roleList.length)setup='summary';
    if(action==='clear'&&canAll)setup='missing';
    loadRole();
    feedback(action==='clear'?'已断开全部角色。':action==='clearRole'?'已断开「'+roleLabel(wasRole)+'」。':'连接成功，已保存 '+data.connected.length+' 个角色的配置。'+(configuredRoles().length===roleList.length?'现在可以返回工作台使用 AI。':''));
    if(setup==='summary')panel.querySelector('[data-do=close]').focus()
   }
  }catch(err){
   const auth=err.message.includes('HTTP 401');
   if(auth&&vendor.value==='deepseek'&&!baseUrl.value.trim()){
    resetBalance();
    feedback('DeepSeek 验证未通过。请核对服务商，或从「获取 API Key」打开官方后台，复制完整密钥后再试。',true)
   }else feedback(err.message,true)
  }finally{
   busy=false;syncEnabled()
  }
 }
 for(const [id,action] of Object.entries({Fetch:'models',Quota:'balance',Connect:'connect',Clear:'clear',ClearRole:'clearRole'})){
  $('#api'+id).onclick=()=>run(action)
 }
 for(const input of [secret,model])input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();run('connect')}};
}
function act(k,v){
 const i=Number(v);
 switch(k){
 case 'topicOptions':return topicOptions();
 case 'useTopic':{const [title,statement]=quickTopics[i];picking=false;return create({id:'自选',title,statement,tasks:splitPrompt(statement)})}
 case 'pendingPaper':return stageDraft();
 case 'saveStage':return;
 case 'alternatives':return optionalRoute();
 case 'requestInputs':modal.close();return suggestWay(false);
 case 'noData':modal.close();go('method');return requestWork('plans','优先纯解析或题面参数，不依赖新数据。条件不足只给条件化结论，不虚构数值。');
 case 'revise':{
 const s=session();s.open=true;s.input=[s.input,['压缩本节，保留关键数字和条件','强化论证，明确证据和适用边界','润色为学术英文，不改事实'][i]+'。请给出可直接替换本节的完整正文。'].filter(Boolean).join(' ');refreshPair();return $('#pairInput').focus()}
 case 'askAdvisor':return openAdvisorAsk();
 case 'advisorQuick':{const el=$('#advisorQuestion');if(el){el.value=['请重点看：这段结论的证据够不够？缺什么证据？','请重点看：这里的假设或推导逻辑有没有漏洞？','请重点看：这段表达是否清楚、有没有夸大或歧义？','请重点看：这和前面/后面的结果、模型是否一致？'][i];el.focus()}return}
 case 'askAdvisorSend':return askAdvisorSend();
 case 'advisorAppend':case 'advisorReplace':{
  const item=(p.advisorAsks||[]).find(x=>x.id===v);
  if(!item)throw Error('找不到这条审稿记录');
  if($('#advisorTake')&&!$('#advisorTake').checked)throw Error('请先勾选「章节正文」再写入');
  const draft=($('#advisorDraft')?.value||'').trim();
  if(!draft)throw Error('修改稿为空，请补全或先搁置');
  const chapter=item.sec,cur=p.paper[chapter]||'',whole=!item.excerpt||item.excerpt===(item.originalSection||'').trim();
  if(k==='advisorReplace'&&!whole&&!cur.includes(item.excerpt))throw Error('正文里的原片段已修改，请手动替换或重新提问');
  snapshot('采纳审稿官修改稿前 · '+chapterCN[chapter]);
  let next;
  if(k==='advisorReplace')next=whole?draft:cur.replace(item.excerpt,draft);
  else next=[cur,draft].filter(Boolean).join('\n');
  p.paper[chapter]=next;p.checks=[];
  item.decision=k==='advisorReplace'?(whole?'已替换本节':'已替换所选片段'):'已追加到本节';
  item.finalDraft=draft;item.appliedAt=Date.now();
  log(3,'采纳审稿官修改稿 · '+(k==='advisorReplace'?'替换正文':'追加正文'));
  mark();modal.close();draw();jumpTo('paperBody');
  return toast('已写入正文，原稿可从版本与记录恢复');
 }
 case 'removeAsk':{if(!p.advisorAsks)return;p.advisorAsks.splice(i,1);mark();draw();return toast('已删除这条审稿问答')}
 case 'jump':return jumpTo(v);
 case 'mapColumns':return suggestColumns();
 case 'applyColumns':{
 const d=pendingDraft;
 if(!d||d.type!=='mapping'||d.key!==trialKey(q))throw Error('配置已变化，请重新匹配');
 snapshot('采用字段方案前');Object.assign(q,d.content);pendingDraft=null;modal.close();return execute()}
 case 'generatePlans':return requestWork('plans');
 case 'takePlan':return choosePlan(i);
 case 'prefer':{const saved=q.plans?.key===taskKey();q.priority=i;if(saved)q.plans.key=taskKey();mark();return draw();}
 case 'debatePlan':{
 const x=plansNow().items[i],s=session();
 s.input='请核对「'+x.name+'」的公式 '+x.formula+'。结合本问约束，指出最可能失效的条件，并提出替代方案。';
 return act('coach')}
 case 'aiPaper':return requestWork('paper');
 case 'localPaper':return previewWork('paper',composePaper(),'由本地规则汇总已核验记录，请检查重复段落和论证。');
 case 'nextUnverified':choose(p.key,p.qs[i].id);return go(locked(q)?'build':'method');
 case 'aiCheck':return requestWork('check');
 case 'localCheck':return previewWork('check',checkedDraft(),'整理自实际求解记录。请独立核对假设能否成立。');
 case 'acceptWork':return acceptWork(v==='replace');
 case 'bring':{
 const m=projectEvents().find(t=>t.qid===q.id&&t.meet&&t.note);
 session().input=(session().input+' 请根据会审意见修订当前提案：'+m.note).slice(0,1000);refreshPair();return $('#pairInput').focus()}
 case 'retrySync':return retrySync();
 case 'resolveSync':return resolveSync();
 case 'expand':session().open=!session().open;refreshPair();return $('#pairInput')?.focus();
 case 'prompt':{
 const s=session();s.open=true;const intent=view==='build'&&nonTable(q)?['检查求解条件','解释当前结果','寻找反例'][i]:starters[routes.indexOf(view)][i];s.input=[s.input,intent].filter(Boolean).join(' ');refreshPair();
 if(cloud)return $('#pairInput').focus();
 return sendPair()}
 case 'turn':session().selected=turns()[i].uid;refreshPair();return $('#pairInput').focus();
 case 'sendPair':return sendPair();
 case 'declinePair':case 'reopenPair':case 'usePair':case 'appendPair':return decidePair(k);
 case 'close':return modal.close();
 case 'home':picking=false;return go('home');
 case 'projects':return projectList();
 case 'api':return settings();
 case 'library':modal.close();return h.openLibrary();
 case 'pick':picking=true;if(!preview||!seeds.some(s=>s.id===preview.id))preview=seeds[0];return go('topic');
 case 'cancelPick':picking=false;return go(p?'topic':'home');
 case 'step':picking=false;return useStep(i);
 case 'preview':preview=seeds.find(s=>s.id===v);return draw();
 case 'askPick':return dialog('AI 推荐理由',tip('将这道练习题的简报、示例指标和你填写的团队条件提交给已配置的服务，产生一次 API 调用。')+'<textarea id="conditions" rows="3" maxlength="500" placeholder="团队擅长的方法、已有数据与时间限制"></textarea>'+btn('pickRequest','生成推荐理由','prime'));
 case 'pickRequest':return assess();
 case 'create':picking=false;return create(preview);
 case 'tryC':return startChargingDemo();
 case 'begin':{
 const text=intake.trim();if(!text){$('#intake').focus();return toast('先粘贴或导入题面，再建立项目；也可以点「一键体验充电站案例」。')}
 picking=false;create({id:'自选',title:text.split(/\n/)[0].slice(0,36),statement:text,tasks:splitPrompt(text)});
 intake='';return}
 case 'focusWork':{const el=$('[data-field="'+v+'"]');if(el?.closest('details'))el.closest('details').open=true;el?.focus();return el?.scrollIntoView({block:'center'})}
 case 'literature':return literature();
 case 'searchLit':case 'aiLit':return searchLiterature(k==='aiLit');
 case 'saveLit':{
 const item=records[i];p.sources??=[];
 if(!p.sources.some(x=>x.doi===item.doi)){p.sources.push(item);log(0,'收录文献 · '+item.doi)}
 const el=$('#litResults');
 if(el){const pos=el.scrollTop,html=el.innerHTML;literature();const next=$('#litResults');next.innerHTML=html;next.scrollTop=pos;const b=next.querySelector('[data-val="'+i+'"]');if(b)b.textContent='已收录'}return}
 case 'citeLit':{
 const x=p.sources[i];if(!p.paper[9].includes(x.doi)){snapshot('添加参考文献前','review');p.paper[9]=[p.paper[9],x.text].filter(Boolean).join('\n\n');log(3,'引用文献 · '+x.doi)}
 sec=9;return go('review')}
 case 'script':return scriptDialog();
 case 'writeScript':return writeScript();
 case 'oldScript':{
 const old=q.oldScripts[i];q.oldScripts[i]={...q.script,code:$('#pyText').value};q.script=old;mark();return scriptDialog()}
 case 'saveScript':case 'downloadPy':q.script.code=$('#pyText').value;mark();if(k==='downloadPy')return saveFile('model.py',q.script.code);return toast('已保存到本问');
 case 'custom':return dialog('自定义赛题',btn('topicOptions','直接选题')+btn('pick','浏览题库')+'<input id="customTitle" placeholder="项目名称（自动取题面首行，可选）"><textarea rows="8" id="statement" placeholder="粘贴题面，或从下方导入 UTF-8 文本"></textarea><label class="rb">导入文本<input id="txt" hidden type="file" accept=".txt,.md"></label>'+btn('make','建立项目','prime'));
 case 'make':if(!$('#statement').value.trim()&&!$('#customTitle').value.trim())return topicOptions();picking=false;return create({id:'自选',title:$('#customTitle').value.trim()||$('#statement').value.trim().split(/\n/)[0].slice(0,36),statement:$('#statement').value.trim()||$('#customTitle').value,tasks:splitPrompt($('#statement').value.trim()||$('#customTitle').value)});
 case 'open':choose(book.projects[i].key);picking=false;sec=0;return go('home');
 case 'openQ':case 'question':choose(p.key,p.qs[i].id);return k==='openQ'?go(p.confirmed!==digest()?'topic':locked(q)?'build':'method'):draw();
 case 'aiSplit':case 'localSplit':return prepareOutline(k==='aiSplit');
 case 'backBrief':return topicMove(0);
 case 'resumeOutline':return topicMove(1);
 case 'manualTasks':topicState().edit=!valid(q.title)||p.qs.length===1;return topicMove(2);
 case 'adoptOutline':{
 const d=topicState().preview;
 if(!d.items.every(completeTask)){fillTasks(d.items);draw();return toast('已按题面补齐空项，请核对后采用')}
 return adoptOutline()}
 case 'taskDone':fillTasks(p.qs);mark();topicState().edit=false;return topicMove(2);
 case 'editTask':choose(p.key,p.qs[i].id);topicState().edit=true;return topicMove(2);
 case 'addQ':return dialog('新增任务',tip('建议来自当前问题，选用后可修改。')+['敏感性分析','边界条件检验','基线方案对照'].map((t,j)=>btn('addSuggested',t+' · '+E(q.title),'wide',j)).join('')+(cloud?btn('resplit','让 AI 重新拆分','ai'):''));
 case 'resplit':modal.close();return prepareOutline(true);
 case 'addSuggested':{
 const title=['敏感性分析','边界条件检验','基线方案对照'][i]+' · '+q.title;
 const target=['比较主要参数变化前后的输出，识别最敏感因素。','在极端或临界条件下检查原结论是否成立。','使用相同评价口径比较基线与现有方案的差异。'][i];
 modal.close();topicState().edit=false;q=Object.assign(question(title,p.seed.id),{target});p.qs.push(q);log(0,'新增子问题');return draw()}
 case 'archive':
 if(p.links.some(l=>l.qid===q.id))throw Error('请先在论文中解除本问引用');
 if(!confirm('将本问移入归档？可在项目管理中恢复。'))return;
 (p.archived??=[]).push(q);p.qs.splice(getQ()-1,1);choose(p.key);topicState().edit=false;log(0,'归档子问题');return draw();
 case 'unarchive':q=p.archived.splice(i,1)[0];p.qs.push(q);log(0,'恢复归档子问题');return go('topic');
 case 'confirm':{
 const missing=p.qs.findIndex(a=>!valid(a.title)||!valid(a.target));
 if(!valid(p.brief)||missing>=0){recoverBrief();fillTasks(p.qs);mark();draw();return toast('已按原题补齐，请核对后确认')}
 choose(p.key,(p.qs.find(a=>!locked(a))||q).id);p.confirmed=digest();snapshot('确认拆题');log(0,'确认 '+p.qs.length+' 项交付要求');return go('method')}
 case 'apply':{
 const a=candidates()[i];
 if(q.model.name!==a.name){
 if(q.model.name&&!confirm('替换模型名称和公式？旧方案会存为版本，其他手写字段保留，请核对。'))return;
 snapshot('更换方法前');Object.assign(q.model,{name:a.name,formula:a.formula});
 log(1,'选用候选 · '+a.name);snapshot('候选 · '+a.name)}
 draw();return $('#modelEditor').scrollIntoView({block:'start'})}
 case 'lock':if(!modelOK(q)||prerequisite(q)){jumpTo('planBoard');return toast('请先选用当前问题的完整方案')}
 if(bound(q))q.engine=bound(q);if(!locked(q)&&!launchPrepared())q.solveMode='choose';q.lock=stamp(q.model);snapshot('确认模型 · '+q.model.name);log(1,'确认模型 · '+q.model.name);return go('build');
 case 'missionSample':return setData(solverSample(),'模拟数据 · 非实测');
 case 'mission':case 'aiMission':return mission(k==='aiMission');
 case 'applyTrial':return (applyTrial());
 case 'openTrial':return showTrial();
 case 'install':return install(v);
 case 'repair':{
 const mapping=matchColumns(q.engine,p.datasets[q.data].text);
 Object.assign(q,mapping,{xExpr:'',yExpr:''});log(2,'按有效数值与列名重配 X / Y');modal.close();return execute()}
 case 'code':return dialog('程序员 · 复现实验',tip('脚本内嵌本次输入数据，分享前检查隐私。保存为 experiment.cjs，用 Node.js 运行 node experiment.cjs。可编辑顶部参数，或追加相同列序的 CSV 路径。')+'<textarea readonly rows="14">'+E(program(q))+'</textarea>'+btn('downloadCode','下载可执行脚本','prime'));
 case 'downloadCode':return saveFile('experiment.cjs',program(q));
 case 'publish':return publish();
 case 'verifyNumbers':if(confirm('已逐项核对未匹配数字及其出处？')){p.numericCheck=stamp([p.paper,p.qs.map(a=>a.run)]);log(3,'人工核对正文数字');draw()}return;
 case 'draftResult':{
 if(!fresh(q))throw Error('请先重新求解');
 const r=latest(q);snapshot('采纳实验解释前','build');q.interpret=r.warning||r.text;
 q.limitations=r.audit.slice(2).join('。')||q.model.assume;log(3,'采纳实验说明草稿');return draw()}
 case 'sample':return setData(solverSample(),'模拟数据 · '+(sample[p.seed.id]?p.seed.id:'C')+' 题，非实测');
 case 'paste':return dialog('粘贴 CSV 或表格','<textarea id="raw" rows="10" placeholder="首行为列名，支持逗号或制表符"></textarea>'+btn('import','导入','prime'));
 case 'import':setData($('#raw').value,'手动粘贴');return modal.close();
 case 'way':return switchWay(v);
 case 'suggestWay':return suggestWay(true);
 case 'prepareSolve':return suggestWay(false);
 case 'takeSolve':return takeSolve();
 case 'runCascade':return runCascade();
 case 'solveNow':return solveWithoutTable();
 case 'findDatasets':return findDatasets();
 case 'run':return execute();
 case 'reuse':{
 const r=q.runs[i];snapshot('切换实验前');
 if(r.mode){
 for(const f of pathInputs[r.mode])q[f]=r.inputs[f];
 q.solveMode=r.mode;q.run=r.id;q.reasonRun=r.id;q.reason='';q.interpret=r.text;q.limitations='';log(2,'恢复求解记录');return draw()
 }
 if(latest(q)?.mode){q.interpret='';q.limitations=''}
 q.solveMode='table';
 [q.engine,q.weight,q.delta,q.x,q.y,q.label,q.dx,q.dy,q.data]=r.params;
 q.run=r.id;q.reason='';q.reasonRun=r.id;q.source=r.source;[q.xExpr,q.yExpr]=r.expressions||['',''];if(q.engine==='other')q.external=r.text;log(2,'查看历史运行 · '+r.type);return draw()}
 case 'exportRun':return saveFile('Q'+getQ()+'-run.json',JSON.stringify({run:latest(q),dataset:latest(q).mode?undefined:p.datasets?.[latest(q).params[8]],model:latest(q).modelSnapshot},null,2));
 case 'approve':if(evidenceProblem(q))throw Error(evidenceProblem(q));if(!fresh(q)||!valid(q.interpret)||!valid(q.limitations))throw Error('请按当前配置重新运行，再生成核验说明');
 if(nonTable(q)&&!confirm('确认已逐项核对模型、条件与结论？此操作记录团队人工确认。'))return;
 q.approved=approveKey(q);snapshot('确认结果');log(2,'核验本问结论');toast('本问已核验');draw();return jumpTo('trace');
 case 'restore':return restore(i);
 case 'snap':{
 if(!p)return toast('先建立项目');const stage=routes.includes(v)?v:view==='home'?routes[next()]:view;
 snapshot(steps[routes.indexOf(stage)],stage);modal.close();draw();return toast('版本已保留');}
 case 'history':return historyList();
 case 'coach':if(p&&view!=='home'&&!picking){session().open=true;refreshPair();$('#pair')?.scrollIntoView({block:'start'});return $('#pairInput')?.focus({preventScroll:true})}if(!p)return dialog('协作助手',tip('建立项目后即可围绕题目提问。')+btn('pick','进入选题雷达','prime')+btn('api','API 设置'));return coach();
 case 'onlineMeet':return consult(true,true);
 case 'meet':case 'ask':return consult(k==='meet');
 case 'accept':snapshot('采纳建议前','method');q.model.test=[q.model.test,book.events[i].note].filter(Boolean).join('\n');log(1,'队员采纳建议到验证计划');go('method');return $('#modelEditor').scrollIntoView();
 case 'insert':return insert(v);
 case 'link':sec=Number($('#dest').value);snapshot('插入前','review');p.links.push({...linkData(v,q),sec});log(3,'插入'+types[v]+' · '+chapters[sec]);return go('review');
 case 'sec':sec=i;draw();return jumpTo('paperBody');
 case 'tradeoffAdd':{
 const sites=copy(tradeoffSites(q));if(sites.length>=12)return toast('最多支持 12 个候选站点');
 sites.push({name:'候选站点 '+(sites.length+1),fair:50,eff:50});q.tradeoffSites=sites;mark();draw();return}
 case 'tradeoffRemove':{
 const sites=copy(tradeoffSites(q));if(sites.length<=2)return toast('至少保留两个候选站点');
 sites.splice(i,1);q.tradeoffSites=sites;mark();draw();return}
 case 'tradeoffReset':{
 delete q.tradeoffSites;mark();draw();return toast('已恢复示例候选站点数据')}
 case 'insertTradeoff':{
 if(!p)return;
 if(p.seed.id!=='C')throw Error('权重演示目前只适用于 C 题');
 snapshot('插入权重敏感性图前','review');
 const l=linkData('tradeoff',q);
 const old=p.links.find(x=>x.kind==='tradeoff'&&x.qid===q.id&&x.sec===6);
 if(old){delete old.keep;Object.assign(old,l)}else p.links.push({...l,sec:6});
 q.sitingDemoOpen=true;
 log(2,'插入权重敏感性图 · Q'+getQ()+' → 敏感性与验证');
 mark();draw();return toast('已把权重图和英文敏感性表插入论文「Sensitivities & Validation」章节，可继续调参');
 }
 case 'traceNumber':{const [idx,num]=String(v).split('|');return traceNumber(Number(idx),num)}
 case 'tracePaperNumber':return tracePaperNumber(v);
 case 'openQSource':{const a=p.qs.find(x=>x.id===v);if(!a)throw Error('原问题已删除');modal.close();choose(p.key,a.id);return go('build')}
 case 'keepOld':{const l=p.links[i];if(!l)return;l.keep=true;mark();modal.close();toast('已保留上一版数值，可随时在审稿官追问中更新');return draw()}
 case 'update':{
 const l=p.links[i];snapshot('更新引用前');const fresh=linkData(l.kind,p.qs.find(a=>a.id===l.qid));delete l.keep;Object.assign(l,fresh);log(3,'刷新关联内容');modal.close();return draw()}
 case 'detach':case 'unlink':snapshot('解除引用前');if(k==='detach')p.paper[sec]+='\n'+plain(p.links[i].value);p.links.splice(i,1);mark();return draw();
 case 'audit':case 'finish':{
 const gaps=issues().concat(checks.filter((_,n)=>!p.checks[n]));
 log(3,'审稿检查 · '+gaps.length+' 项待核对');
 if(gaps.length&&p.qs.every(ready)&&(!valid(p.heading)||p.paper.slice(0,10).some((t,i)=>!valid(t)&&!p.links.some(l=>l.sec===i))||!valid(p.paper[11])&&book.events.some(e=>e.pid===p.key&&e.external)))return act('localPaper');
 if(gaps.length||k==='audit')return dialog('结构与交付检查',gaps.map(g=>tip('· '+E(g))).join('')||tip('清单已核对，请人工复核事实与公式。'));
 p.review=reviewKey();snapshot('定稿');log(3,'队员确认定稿');toast('已保存定稿版本');draw();return jumpTo('trace')}
 case 'previewPaper':return dialog('全文预览 · 含公式与图表',(p.links.some(stale)?'<div class="warning">有引用待更新</div>':'')+paperHTML());
 case 'print':case 'html':{
 if(p.links.some(stale)&&!confirm('有未更新的引用，仍要导出当前草稿吗？'))return;
 if(!p.paper.some(valid)&&!p.links.length)return p.qs.every(ready)?act('localPaper'):stageDraft();
 const html=paperHTML();
 if(k==='html')return saveFile('MCM-paper.html','<!doctype html><meta charset="utf-8"><title>MCM Studio</title><style>'+printCSS+'</style>'+html,'text/html');
 document.getElementById('printDoc').innerHTML=html;return window.print()}
 case 'backup':return saveFile('MCM-'+Date.now()+'.json',JSON.stringify(book,null,2),'application/json')
 }
}
function plain(text){return text.replace(/<sub>([^<>]+)<\/sub>/g,'_{$1}').replace(/<sup>([^<>]+)<\/sup>/g,'^{$1}').replace(/&gt;/g,'>').replace(/&lt;/g,'<').replace(/<\/span><span class="den">/g,') / (').replace(/<span class="num">/g,'(').replace(/<\/span><\/span>/g,')').replace(/<\/?(sub|sup|i|span)( class="frac")?>/g,'')}
const printCSS=`.manuscript{font:12pt/1.55 Georgia,serif;color:#181818;max-width:760px;margin:auto;overflow-wrap:anywhere}.manuscript h1{text-align:center}.manuscript section>div,.linked{white-space:pre-wrap}.manuscript section{margin:1em 0}.frac{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center}.den{border-top:1px solid}.plot{break-inside:avoid}.plot>div{display:grid;grid-template-columns:25% 1fr 20%;gap:10px;align-items:center}.plot i{display:block;border-bottom:5px solid #587ca4}.manuscript h2{break-after:avoid}.manuscript section:first-of-type:has(+section){break-after:page}.paperSensitivity p{margin:.6em 0}.paperTable{width:100%;border-collapse:collapse;font:10.5pt/1.45 Georgia,serif;margin:10px 0 14px}.paperTable th,.paperTable td{padding:6px 8px;border-bottom:1px solid #999;text-align:left}.paperTable thead th{border-top:1.5px solid #222;border-bottom:1px solid #222}.paperTable tbody tr:last-child td{border-bottom:1.5px solid #222}.linked.tradeoffLinked{white-space:normal}.paperSensitivity{padding-top:2px}`;
function bind(){
 document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]'),pt=e.target.closest('#desk [data-problem-id]');
 if(pt)return act('preview',pt.dataset.problemId);
 if(!b)return;
 try{act(b.dataset.do,b.dataset.val)}catch(err){toast(err.message);if(modal.open){modal.querySelector('.dialogErr')?.remove();modal.insertAdjacentHTML('beforeend','<div class="warning dialogErr">'+E(err.message)+'</div>')}}
 });
 $('#sourcePill').onclick=settings;
 $('.brand').onclick=e=>{e.preventDefault();act('home')};
 $('#viewSwitch').onclick=e=>{const b=e.target.closest('[data-view-btn]');if(b){picking=false;b.dataset.viewBtn==='paper'?useStep(3):go('home')}};
 desk.addEventListener('keydown',e=>{if(e.key==='Enter')e.target.closest('[data-problem-id]')?.dispatchEvent(new MouseEvent('click',{bubbles:true}))});
 desk.addEventListener('input',e=>{
 const t=e.target,k=t.dataset.field;if(t.id==='intake'){intake=t.value;$('[data-do=begin]').textContent=intake.trim()?'建立项目，开始拆题 →':'建立自定义项目';return}
 if(t.id==='draftLang'||t.id==='writeNote'){writerOptions.set(p,{lang:$('#draftLang').value,note:$('#writeNote').value});return}
 if(t.id==='planNote'){q.planNote=t.value;mark();return}
 if(t.id==='splitIntent'){topicState().intent=t.value;return}
 if(t.id==='fairWeight'){
  q.fairWeight=Number(t.value);mark();refreshTradeoffUI(q);return;
 }
 if(t.dataset.trade){
  const sites=copy(tradeoffSites(q)),i=+t.dataset.idx;if(!sites[i])return;
  if(t.dataset.trade==='name')sites[i].name=t.value.trim().slice(0,40)||sites[i].name;
  else sites[i][t.dataset.trade]=Math.max(0,Math.min(100,Number(t.value)||0));
  q.tradeoffSites=sites;mark();refreshTradeoffUI(q);return;
 }
 if(t.dataset.outline!=null){
 const a=topicState().preview.items[+t.dataset.outline],part=t.dataset.part;
 a[part]=t.value;
 if(part!=='depends')t.closest('details').querySelector(part==='title'?'strong':'p').textContent=t.value;
 return
 }
 if(view==='build'&&nonTable(q)&&pathInputs[solutionMode(q)].includes(k)){
 q[k]=t.value;mark();$('#trace').outerHTML=top();refreshCollaboration();if($('#runResult'))$('#runResult').nextElementSibling.hidden=!fresh(q);if($('.stepCue'))$('.stepCue').outerHTML=cue();return
 }
 if(t.dataset.opt==='weight'&&$('#weights'))$('#weights').textContent=t.value+'%'+(q.engine==='capacity'?'':'　/　Y 权重　'+(100-t.value)+'%');
 if(t.id==='pairInput'){session().input=t.value;return}
 if(t.id==='pairRole'){session().role=Number(t.value);$('#pair strong').textContent='✦　'+names[session().role]+' · Q'+getQ();return}
 if(t.dataset.edit||t.dataset.take){
 const e=currentTurn();
 if(t.dataset.edit){e.edits??=copy(e.draft);e.edits[t.dataset.edit]=t.value}
 else{e.take??={};e.take[t.dataset.take]=t.checked}
 mark();return
 }
 if(!k)return;
 if(['reason','interpret','limitations'].includes(k)&&view==='build'&&!$('#desk [data-do=approve]')&&!$('#desk [data-do=publish]')){const area=t.closest('details');if(area&&!area.querySelector('[data-do=approve]'))area.insertAdjacentHTML('beforeend',btn('approve','确认本问结果','prime'))}
 if(k==='body'||k==='heading'){p.checks=[];document.querySelectorAll('[data-check]').forEach(el=>el.checked=false)}
 if(k==='body'){p.paper[sec]=t.value;$('#words').textContent=(t.value.match(/\S+/g)?.length||0)+' words'}
 else if(['heading','brief','refs'].includes(k))p[k]=t.value;
 else if(view==='method'){q.model[k]=t.value;if(k==='formula')$('#eq').innerHTML=formula(t.value)}
 else q[k]=t.value;
 mark();$('#trace').outerHTML=top();refreshCollaboration();if($('.stepCue'))$('.stepCue').outerHTML=cue()
 });
 document.addEventListener('change',async e=>{
 const t=e.target,val=t.value,n=Number(val),f=t.files?.[0];
 try{
 if(f){
 if(f.size>4000000)throw Error('文件过大，请先精简数据');
 const text=await f.text();
 if(t.id==='intakeFile'){intake=text;$('#intake').value=text;$('[data-do=begin]').textContent='建立项目，开始拆题 →'}
 if(t.id==='csv'||t.id==='missionData'||t.id==='quickCSV')setData(text,f.name);
 if(t.id==='reportFile'){if(!text.trim())return optionalRoute();snapshot('导入报告前','build');q.external=text;q.source=f.name;log(2,'导入实验报告 · '+f.name);draw();return}
 if(t.id==='txt')$('#statement').value=text;
 if(t.id==='loadBackup'){
 const data=JSON.parse(text);if(!Array.isArray(data.projects)||!Array.isArray(data.events)||!data.projects.length)throw Error('请选择工作台备份');
 for(const a of data.projects){
 if(!a.seed?.title||!a.qs?.length||!Array.isArray(a.paper)||!Array.isArray(a.history)||!Array.isArray(a.links)||a.qs.some(v=>!v.model||!Array.isArray(v.runs)||typeof v.title!=='string')||a.paper.length!==chapters.length||a.paper.some(t=>typeof t!=='string')||!Array.isArray(a.checks))throw Error('备份结构不完整')}
 for(const a of data.projects){const orig=a.key;a.key=id();book.projects.push(a);book.events.push(...data.events.filter(t=>t.pid===orig).map(t=>({...t,pid:a.key})))}
 choose();mark();go('home')
 }
 t.value='';return}
 if(t.id==='switchQ'){choose(p.key,p.qs[n].id);draw();return}
 if(t.id==='dataset'){if(val)return setDataset(val);draw();return}
 if(t.id==='priority')q.priority=n;
 else if(t.id==='engine')q.engine=val;
 else if(t.dataset.opt){const opt=t.dataset.opt;q[opt]=['dx','dy'].includes(opt)?val:n;if(['x','y'].includes(opt))q[opt+'Expr']=''}
 else if(t.dataset.check!=null)p.checks[+t.dataset.check]=t.checked;
 else if(t.dataset.field){if(view==='topic')return;if(['title','target','body','heading','source','external','name','formula','why','assume','vars','test','limit'].includes(t.dataset.field))setTimeout(()=>{if(!modal.open&&!document.activeElement.matches('input,textarea,select')&&view!=='home')draw()},160);return}
 else return;
 mark();draw()
 }catch(err){toast(err.message);if(modal.open)modal.insertAdjacentHTML('beforeend','<p class="warning">'+E(err.message)+'</p>')}
 });
 window.addEventListener('hashchange',fromHash);
 window.addEventListener('beforeunload',e=>{if(dirty||sending){if(remote)backupPending();flush();e.preventDefault();e.returnValue=''}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();else poll()})
}
const app={
 team(value){team=value;draw()},
 adopt(s){picking=false;create(s)},
 study(t){const prefix=document.querySelector('meta[name="mcm-base"]')?.content||'';
 picking=false;create({id:t.id,title:t.title,statement:t.statement||t.title,note:t.note,official:t.official,url:t.pdf?(location.protocol==='file:'?'library/':prefix+'/library/')+t.pdf:t.problem||t.official})},
 async start(opts){
 h=opts;E=h.esc;api=h.api;toast=h.showToast;crew=h.CREW_META;app.active=true;
 document.body.classList.add('research');desk.hidden=false;$('.skip-link').href='#desk';
 document.body.insertAdjacentHTML('beforeend','<style>'+printCSS+'</style><div id="printDoc"></div>');
 desk.innerHTML=tip('正在打开工作台…');
 try{
 const state=await h.connect();team=state.team&&!state.team.personal?state.team:null;
 if(api.request&&location.protocol!=='file:'){
 const r=await api.request('notebook');remote=true;version=r.version;book=r.book||book;
 showConnection(r.connectionVersion,r.activeModel,!!r.coach);setStatus(team?'团队已同步':api.hosted?'临时项目':'本机服务');
 baseline=copy(book);recoveryKey=key+':pending:'+JSON.stringify([state.team?.room,state.team?.me?.id,api.hosted]);restorePending()
 }
 }catch(e){if(api.hosted){desk.innerHTML=tip(E(e.message)+' · 请刷新重试');return}}
 if(!remote){try{book=localBook()}catch{}setStatus('本机存储')}
 if(!remote)showConnection(undefined,'',false); let last=[];try{last=JSON.parse(sessionStorage.getItem(key))||[]}catch{}
 choose(...last);bind();fromHash();if(remote)setInterval(poll,4000);
 }
};
return app
})();

