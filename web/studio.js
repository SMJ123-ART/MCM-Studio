/* MCM Studio controller — 建模舱 (topic radar, method stack, crew flow) + 论文阁 (writing desk, co-pilot, PDF export). */
(() => {
  'use strict';

  const D = window.TriBodyMCMData;
  if (!D) return;
  let { FIGURES, SCRIBE, EXPORT_CSS } = D;
  let { PROBLEMS, REVIEW_ITEMS } = D;
  const api = window.StudioAPI;
  const MCM_BASE = document.querySelector('meta[name="mcm-base"]')?.content || '';
  const CREW_META = [
    { id:'hub', name:'选题拆题官', en:'Problem Analyst', accent:'#53e6ff', defaultModel:'', role:'拆题 · 立假设 · 派单验收', duty:'把赛题拆成可验证的建模问题，守住约束与时间预算。',
      focus:['赛题拆解与约束提取','假设与变量清单','任务分解与派单验收'], outputs:['问题拆解图','假设与变量清单','Summary Sheet 叙事线'] },
    { id:'executor', name:'建模师', en:'Modeler', accent:'#9b8cff', defaultModel:'', role:'建模 · 推导 · 求解验证', duty:'把方法路线落成公式、模型与可复现的实验设计。',
      focus:['方法路线对比','模型推导与求解','实验与敏感性设计'], outputs:['核心公式与模型','基线结果表','误差与稳健性分析'] },
    { id:'coder', name:'程序员', en:'Coder', accent:'#5cffb0', defaultModel:'', role:'实现 · 复现 · 自动化', duty:'把模型与算法落成可复现的代码、实验脚本与图表数据。',
      focus:['复现代码与实验脚本','数据清洗与图表生成','运行日志与可复现性'], outputs:['可运行脚本','图表数据','复现实验记录'] },
    { id:'advisor', name:'审稿官', en:'Reviewer', accent:'#ffb648', defaultModel:'', role:'审稿 · 风险 · 取舍把关', duty:'在定稿前挑战假设、量纲、稳健性与叙事漏洞。',
      focus:['假设与量纲审查','稳健性与边界检验','叙事漏洞与取舍建议'], outputs:['审稿官审稿意见','风险清单','采纳/撤销记录'] }
  ];
  const CREW_IDS = CREW_META.map(a => a.id);
  const CREW_COLUMNS = { left: ['hub', 'coder'], right: ['executor', 'advisor'] };
  const TASK_ORDER = ['topic', 'method', 'build', 'review'];
  const TASK_PAGES = {
    topic: { agentId: 'hub', num: '01', title: '定题与拆题', short: '定题', desc: '从赛题列表里选一道（也可在历年题库多选后生成新选题），查看题目约束、数据可得性与建模空间。', next: 'method', nextLabel: '下一步：选路线并拍板' },
    method: { agentId: 'executor', num: '02', title: '选路线并拍板', short: '选路线并拍板', desc: '建模师给出 3 条候选路线；比较公式、评分条与适用边界，选一条并拍板。', next: 'build', nextLabel: '下一步：实现与实验' },
    build: { agentId: 'coder', num: '03', title: '实现与实验', short: '实现与实验', desc: '建模师与程序员把主方法落成可运行代码、实验图表与结果；在这里推进实现任务。', next: 'review', nextLabel: '下一步：审稿与成稿' },
    review: { agentId: 'advisor', num: '04', title: '审稿与成稿', short: '审稿与成稿', desc: '在论文阁里完成审稿与成稿：审稿官检查假设与叙事，正文、审稿建议和导出都在同一页。', next: 'paper', nextLabel: '去论文阁审稿与成稿' }
  };
  const AGENT_TASK = { hub: 'topic', executor: 'method', coder: 'build', advisor: 'review' };
  const AGENT_META = [...CREW_META, { id:'scribe', name:'续写助手', en:'WRITER', accent:'#60d9c2', defaultModel:'', role:'撰写 · 润色 · 审稿', duty:'在论文阁按需处理选文、续写与审稿。' }];
  const live = () => !!state.backend;
  const sim = () => !!state.backend?.simulation;
  let saving = null, dirty = false, conflict = false, busy = false, generating = false;
  let revision = null, baseline = '', epoch = 0, polling = false;
  const formula = m => live() ? esc(m.formula).replace(/&lt;(\/?(?:sup|sub|i))&gt;/g, '<$1>').replace(/&amp;(gt|lt);/g, '&$1;').replace(/&lt;span class=&quot;(frac|num|den)&quot;&gt;/g,'<span class="$1">').replace(/&lt;\/span&gt;/g,'</span>') : m.formula;
  const AGENT_MAP = Object.fromEntries(AGENT_META.map(a => [a.id, a]));
  const CREW_MAP = Object.fromEntries(CREW_META.map(a => [a.id, a]));
  const STATE_KEY = 'tribody-mcm:v1:state';
  const DRAFT_PREFIX = 'tribody-mcm:v1:draft:';
  const FONT_PX = { compact: 14, standard: 15.5, relaxed: 17 };
  const STATUS_LABEL = { in_progress: '执行中', review: '评审中', done: '已完成', blocked: '受阻', queued: '排队中' };

  /* ------------------------------ helpers ------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = n => String(n).padStart(2, '0');
  const nowHM = () => { const d = new Date(); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function readLS(key, fallback) {
    if (api.hosted) return fallback;
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }
  function writeLS(key, value) {
    if (api.hosted) return false;
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  }

  const GENERATED_KEY = 'tribody-mcm:v1:generated';
  const INTEREST_KEY = 'tribody-mcm:v1:interest';
  let generatedProblems = readLS(GENERATED_KEY, []) || [];
  let interestedTopics = new Set(readLS(INTEREST_KEY, []) || []);
  let kbGenMode = '';
  let kbEditTopic = null;
  let kbHint = '';
  let editingArtifact = null;
  let teamBusy = false;

  /* ------------------------------ state ------------------------------ */
  const persisted = readLS(STATE_KEY, {}) || {};
  const state = {
    view: 'model',
    problemId: PROBLEMS.some(p => p.id === persisted.problemId) ? persisted.problemId : null,
    methodChoice: Object.assign({ A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 }, persisted.methodChoice || {}),
    decision: Object.assign({}, persisted.decision || {}),
    logs: Object.assign({}, persisted.logs || {}),
    taskOps: Object.assign({}, persisted.taskOps || {}),
    liveDecisionChoice: null,
    backend: null,
    backendMode: 'offline',
    paperProblem: null,
    paperLoaded: false,
    paperResolved: [],
    activeSection: 'summary',
    lastEditable: null,
    activeRange: null,
    activeCopilotTab: 'review',
    paperFontSize: 15.5,
    paperSize: 'letter',
    paperStats: { words: 0, figures: 0, tables: 0, pages: 1 },
    saveTimer: 0,
    statsTimer: 0,
    toastTimer: 0,
    selTimer: 0,
    outlineRaf: 0,
    dialogTask: null,
    modelScroll: 0,
    agentId: null,
    taskId: 'hub'
  };

  const els = {
    modelView: $('#modelView'),
    paperView: $('#paperView'),
    agentView: $('#agentView'),
    agentPageMount: $('#agentPageMount'),
    paperReviewTask: $('#paperReviewTask'),
    deliverablePanel: $('#deliverablePanel'),
    viewSwitch: $('#viewSwitch'),
    sourcePill: $('#sourcePill'),
    sourceText: $('#sourceText'),
    problemList: $('#problemList'),
    heroEyebrow: $('#heroEyebrow'),
    heroSelected: $('#heroSelected'),
    radarMount: $('#radarMount'),
    radarMeta: $('#radarMeta'),
    agentStrip: $('#agentStrip'),
    flowGuide: $('#flowGuide'),
    flowTrack: $('#flowTrack'),
    flowHint: $('#flowHint'),
    flowNextBtn: $('#flowNextBtn'),
    taskHub: $('#taskHub'),
    taskHubGrid: $('#taskHubGrid'),
    taskHubNext: $('#taskHubNext'),
    taskHubNow: $('#taskHubNow'),
    taskHubProgress: $('#taskHubProgress'),
    taskHubBar: $('#taskHubBar'),
    taskHubReset: $('#taskHubReset'),
    taskPageHead: $('#taskPageHead'),
    tasksKicker: $('#tasksKicker'),
    tasksHeading: $('#tasksHeading'),
    tasksHelp: $('#tasksHelp'),
    methodTabs: $('#methodTabs'),
    methodDetail: $('#methodDetail'),
    methodReviewChip: $('#methodReviewChip'),
    routeSteps: $('#routeSteps'),
    routeProgress: $('#routeProgress'),
    decisionBody: $('#decisionBody'),
    decisionCount: $('#decisionCount'),
    tasksList: $('#tasksList'),
    taskCount: $('#taskCount'),
    tasksPanel: $('#tasksPanel'),
    decisionPanel: $('#decisionPanel'),
    methodPanel: $('#methodPanel'),
    logStrip: $('#logStrip'),
    draftShortcut: $('#draftShortcut'),
    draftShortcutMeta: $('#draftShortcutMeta'),
    draftShortcutTitle: $('#draftShortcutTitle'),
    paperSheet: $('#paperSheet'),
    paperScroll: $('#paperScroll'),
    paperOutline: $('#paperOutline'),
    paperDraftTag: $('#paperDraftTag'),
    paperDraftTitle: $('#paperDraftTitle'),
    paperDraftSub: $('#paperDraftSub'),
    paperCrumbProblem: $('#paperCrumbProblem'),
    pageCount: $('#pageCount'),
    pageBudgetBar: $('#pageBudgetBar'),
    saveDot: $('#saveDot'),
    saveState: $('#saveState'),
    copilotBody: $('#copilotBody'),
    reviewScore: $('#reviewScore'),
    reviewScoreArc: $('#reviewScoreArc'),
    reviewBadge: $('#reviewBadge'),
    selToolbar: $('#selToolbar'),
    exportDialog: $('#exportDialog'),
    exportStats: $('#exportStats'),
    taskDialog: $('#taskDialog'),
    taskDialogBody: $('#taskDialogBody'),
    taskDialogFoot: $('#taskDialogFoot'),
    toast: $('#toast'),
    resetDraftBtn: $('#resetDraftBtn'),
    fieldCanvas: $('#heroField')
  };

  function persistState() {
    if (live()) return;
    writeLS(STATE_KEY, {
      problemId: state.problemId,
      methodChoice: state.methodChoice,
      decision: state.decision,
      logs: state.logs,
      taskOps: state.taskOps
    });
  }

  function currentProblem() { return PROBLEMS.find(p => p.id === state.problemId) || PROBLEMS[0]; }
  const hasProblem = () => !!(state.problemId && PROBLEMS.some(p => p.id === state.problemId));
  const recommendedProblem = () => PROBLEMS.reduce((best, item) => (Number(item.score) || 0) > (Number(best.score) || 0) ? item : best, PROBLEMS[0]);
  function methodIndex(pid) {
    if (live()) return state.backend.method_index;
    const idx = Number(state.methodChoice[pid]);
    return Number.isInteger(idx) && idx >= 0 && idx <= 2 ? idx : 0;
  }
  function hasDecision(pid) { return live() ? state.backend.decision?.status === "resolved" : Object.prototype.hasOwnProperty.call(state.decision, pid); }
  function agentRuntime(id) {
    const meta = AGENT_MAP[id] || AGENT_META[0];
    return { ...meta, model: '' };
  }

  /* ------------------------------ toasts & copy ------------------------------ */
  function showToast(msg) {
    clearTimeout(state.toastTimer);
    els.toast.textContent = msg;
    els.toast.hidden = false;
    // restart the entry animation
    els.toast.style.animation = 'none';
    void els.toast.offsetWidth;
    els.toast.style.animation = '';
    state.toastTimer = setTimeout(() => { els.toast.hidden = true; }, 3000);
  }

  async function copyText(text, okMsg = '已复制') {
    let done = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        done = true;
      }
    } catch { done = false; }
    if (!done) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { done = document.execCommand('copy'); } catch { done = false; }
      ta.remove();
    }
    showToast(done ? okMsg : '复制失败，请手动选择文本复制');
  }

  /* ------------------------------ logs ------------------------------ */
  function defaultLogs(p) {
    return [
      { time: '09:12', agent: 'hub', text: `扫描赛题列表，Problem ${p.id} 匹配度 ${p.score ?? '—'}，列为当前候选` },
      { time: '09:19', agent: 'advisor', text: `审稿官标记风险：${p.risks[0]} / ${p.risks[1]}` },
      { time: '09:26', agent: 'executor', text: `正在搭建 ${p.methods[0].name}，先跑通可解释基线` }
    ];
  }
  function logsFor(p) {
    if (live()) return state.backend.logs.slice(0, 6);
    const custom = Array.isArray(state.logs[p.id]) ? state.logs[p.id] : [];
    return (custom.length ? custom : defaultLogs(p)).slice(0, 6);
  }
  function addLog(agentId, text) {
    if (live()) return;
    const p = currentProblem();
    const existing = Array.isArray(state.logs[p.id]) && state.logs[p.id].length ? state.logs[p.id] : defaultLogs(p);
    state.logs[p.id] = [{ time: nowHM(), agent: AGENT_MAP[agentId] ? agentId : 'hub', text }, ...existing].slice(0, 12);
    persistState();
  }

  /* ------------------------------ local tasks ------------------------------ */
  function localTaskDefs(p) {
    const m = p.methods[0];
    return [
      {
        task_id: 'T1', baseId: 'T1', owner: 'hub', title: `拆解「${p.title}」：锁定核心矛盾与硬约束`, status: 'done', progress: 100,
        notes: `核心张力：${p.tension}。已产出问题拆解图，并把假设收敛为可检验的三条。`,
        events: [
          { at: '09:06', detail: '读取示例赛题并标注数据类型与约束' },
          { at: '09:14', detail: `锁定核心张力：${p.tension}` },
          { at: '09:22', detail: '产出问题拆解图，派发建模任务' }
        ]
      },
      {
        task_id: 'T2', baseId: 'T2', owner: 'executor', title: `搭建主方法基线：${m.name}`, status: 'in_progress', progress: p.progress,
        notes: `先用小样本跑通 ${m.tags.slice(0, 2).join(' + ')}，产出首版结果表与误差分析，再交给审稿官预审。`,
        events: [
          { at: '09:25', detail: `接收派单：${m.name}` },
          { at: '09:48', detail: `完成数据清洗与首版 ${m.name} 基线` },
          { at: '10:10', detail: `误差分析进行中，当前进度 ${p.progress}%` }
        ]
      },
      {
        task_id: 'T3', baseId: 'T3', owner: 'advisor', title: `审稿官审查：${p.risks[0]} & ${p.risks[1]}`, status: 'review', progress: 86,
        notes: `重点检查：${p.risks.join('、')}。需要给出可辩护的处理方式，而不是只在附录里补一行说明。`,
        events: [
          { at: '09:40', detail: '收到方法路线与基线结果表' },
          { at: '10:02', detail: `审查发现：${p.risks[0]} 需要补做检验` },
          { at: '10:16', detail: '等待建模师回复后关闭本次评审' }
        ]
      },
      {
        task_id: 'T4', baseId: 'T4', owner: 'hub', title: '把方法路线压缩成一页 Summary Sheet 叙事', status: 'in_progress', progress: 42,
        notes: '用“问题—方法—数字—启示”四段式，为摘要页预留量化结果位，避免最后 6 小时才动笔。',
        events: [
          { at: '09:58', detail: '创建论文阁草稿，搭好摘要与正文骨架' },
          { at: '10:20', detail: '等待求解体回填核心数字后精修摘要' }
        ]
      },
      {
        task_id: 'T5', baseId: 'T5', owner: 'coder', title: `编写「${p.title}」的复现代码与实验脚本`, status: 'in_progress', progress: 60,
        notes: '输出可运行脚本、图表数据与复现说明。',
        events: [
          { at: '09:32', detail: '接收实现任务，建立代码与数据目录' },
          { at: '09:55', detail: '完成数据清洗脚本与图表数据导出' },
          { at: '10:18', detail: '复现实验脚本运行中' }
        ]
      }
    ];
  }

  function getCurrentTasks() {
    const p = currentProblem();
    const liveTasks = state.backend && !state.backend.is_demo ? (state.backend.tasks || []) : [];
    if (live()) {
      return {
        local: false,
        tasks: liveTasks.map(tk => ({
          task_id: tk.task_id || 'TASK',
          baseId: null,
          owner: AGENT_MAP[tk.owner] ? tk.owner : 'hub',
          title: tk.title || '未命名任务',
          status: ['in_progress', 'review', 'done', 'blocked'].includes(tk.status) ? tk.status : (tk.status === 'done' ? 'done' : 'in_progress'),
          progress: typeof tk.progress === 'number' ? clamp(tk.progress, 0, 100) : (tk.status === 'done' ? 100 : (tk.status === 'review' ? 88 : 55)),
          notes: tk.notes || '',
          assignees: Array.isArray(tk.assignees) ? tk.assignees : [],
          canAdvance: tk.can_advance !== false,
          events: (tk.events || []).map(ev => ({ at: String(ev.at || '').slice(11, 16) || '—', detail: ev.detail || '' }))
        }))
      };
    }
    const overrides = state.taskOps[p.id] || {};
    const defs = localTaskDefs(p).map(t => {
      const o = overrides[t.baseId];
      return o ? { ...t, status: o.status || t.status, progress: typeof o.progress === 'number' ? o.progress : t.progress } : t;
    });
    const decided = hasDecision(p.id);
    const t2 = defs.find(t => t.baseId === 'T2');
    const t3 = defs.find(t => t.baseId === 'T3');
    const t4 = defs.find(t => t.baseId === 'T4');
    const t5 = defs.find(t => t.baseId === 'T5');
    if (!decided) {
      if (t2 && !overrides.T2) { t2.status = 'queued'; t2.progress = 0; }
      if (t3 && !overrides.T3) { t3.status = 'queued'; t3.progress = 0; }
      if (t4 && !overrides.T4) { t4.status = 'queued'; t4.progress = 0; }
      if (t5 && !overrides.T5) { t5.status = 'queued'; t5.progress = 0; }
    } else {
      if (t2 && !overrides.T2) {
        t2.status = 'in_progress';
        t2.progress = Math.min(100, Math.max(Number(t2.progress) || 0, 74));
      }
      if (t5 && !overrides.T5) {
        t5.status = 'in_progress';
        t5.progress = Math.min(100, Math.max(Number(t5.progress) || 0, 60));
      }
      if (t3 && !overrides.T3) {
        if (t2 && t2.status === 'done' && t5 && t5.status === 'done') { t3.status = 'review'; t3.progress = 86; }
        else { t3.status = 'queued'; t3.progress = 0; }
      }
      if (t4 && !overrides.T4) {
        if (t3 && t3.status === 'done') { t4.status = 'done'; t4.progress = 100; }
        else { t4.status = 'in_progress'; t4.progress = 42; }
      }
    }
    return { local: true, tasks: defs };
  }

  function getLivePendingDecision() {
    if (!state.backend || state.backend.is_demo) return null;
    return state.backend.decision?.status === 'pending' ? state.backend.decision : null;
  }

  /* ================================================================
     MODEL VIEW RENDERING
     ================================================================ */

  function renderProblemList() {
    els.problemList.innerHTML = PROBLEMS.map(p => `
      <button type="button" class="problem-card" role="option" aria-selected="${p.id === state.problemId}" data-problem-id="${p.id}">
        <span class="p-code">${p.id}</span>
        <span class="p-main">
          <span class="p-type">${esc(p.type)} · ${esc(p.typeEn)}</span>
          <strong>${esc(p.title)}</strong>
          <small>${esc(p.sub)}</small>
        </span>
        <span class="p-score">${p.score ?? '—'}</span>
      </button>`).join('');
  }

  function renderHeroSelection() {
    if (!hasProblem()) {
      if (els.heroEyebrow) els.heroEyebrow.textContent = 'START HERE · 先选一道题';
      els.heroSelected.innerHTML = `
        <div class="selected-top">
          <span class="selected-code">?</span>
          <div class="selected-title">
            <span>尚未选择题目</span>
            <strong>从左侧赛题列表里挑一道，开始四步流程</strong>
          </div>
          <div class="selected-score"><strong>—</strong><span>未选题</span></div>
        </div>
        <div class="selected-metrics">
          <div class="sel-metric"><span>选题匹配度</span><b>—</b><div class="sel-bar"><i style="width:0%"></i></div></div>
          <div class="sel-metric"><span>数据可得性</span><b>—</b><div class="sel-bar"><i style="width:0%"></i></div></div>
          <div class="sel-metric"><span>建模空间</span><b>—</b><div class="sel-bar"><i style="width:0%"></i></div></div>
        </div>`;
      return;
    }
    const p = currentProblem();
    if (els.heroEyebrow) els.heroEyebrow.textContent = `${p.id === recommendedProblem().id ? 'RECOMMENDED' : 'CANDIDATE'} · PROBLEM ${p.id} / ${p.typeEn}`;
    els.heroSelected.innerHTML = `
      <div class="selected-top">
        <span class="selected-code">${p.id}</span>
        <div class="selected-title">
          <span>当前首选 · Problem ${p.id} · ${esc(p.type)}</span>
          <strong>${esc(p.title)}：${esc(p.sub)}</strong>
        </div>
        <div class="selected-score"><strong>${p.score ?? '—'}</strong><span>匹配度</span></div>
      </div>
      <div class="selected-metrics">
        ${p.metrics.map(([label, value]) => `
          <div class="sel-metric">
            <span>${esc(label)}</span><b>${value}</b>
            <div class="sel-bar"><i style="width:${value}%"></i></div>
          </div>`).join('')}
      </div>`;
  }

  function radarSvg(selected = state.problemId, list = PROBLEMS) {
    const cx = 210, cy = 175, R = 132;
    const rings = [132, 99, 66, 33];
    const selectedId = selected;
    const points = list.map(p => ({
      p,
      x: cx + p.radar[0] * R * 0.82,
      y: cy - p.radar[1] * R * 0.82
    })).sort((a, b) => Number(a.p.id === selectedId) - Number(b.p.id === selectedId));
    let s = `<svg viewBox="0 0 420 350" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="选题雷达：点击圆点切换赛题">`;
    s += `<defs>
      <linearGradient id="radarSweep" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#d7ff3f" stop-opacity=".3"/>
        <stop offset="100%" stop-color="#d7ff3f" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="radarCore" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#7aa2ff" stop-opacity=".16"/>
        <stop offset="100%" stop-color="#7aa2ff" stop-opacity="0"/>
      </radialGradient>
    </defs>`;
    s += `<circle cx="${cx}" cy="${cy}" r="150" fill="url(#radarCore)"/>`;
    rings.forEach((r, i) => {
      s += `<circle class="radar-ring${i % 2 ? ' dashed' : ''}" cx="${cx}" cy="${cy}" r="${r}"/>`;
    });
    s += `<line class="radar-axis" x1="${cx - R}" y1="${cy}" x2="${cx + R}" y2="${cy}"/>`;
    s += `<line class="radar-axis" x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy + R}"/>`;
    s += `<line class="radar-axis" x1="${cx - 92}" y1="${cy + 92}" x2="${cx + 92}" y2="${cy - 92}"/>`;
    s += `<path class="radar-sweep" d="M ${cx} ${cy} L ${cx + R} ${cy} A ${R} ${R} 0 0 1 ${(cx + R * Math.cos(Math.PI / 6)).toFixed(1)} ${(cy + R * Math.sin(Math.PI / 6)).toFixed(1)} Z" fill="url(#radarSweep)"/>`;
    s += `<text class="radar-tick" x="${cx + 6}" y="${cy - R + 12}">75</text><text class="radar-tick" x="${cx + 6}" y="${cy - 66 + 12}">50</text><text class="radar-tick" x="${cx + 6}" y="${cy - 33 + 12}">25</text>`;
    s += `<text class="radar-axis-label" x="14" y="22">↑ 建模空间</text>`;
    s += `<text class="radar-axis-label" x="406" y="340" text-anchor="end">数据可得性 →</text>`;
    for (const { p, x, y } of points) {
      const sel = p.id === selectedId;
      s += `<g class="radar-point" data-problem-id="${p.id}" data-selected="${sel}" tabindex="0" role="button" aria-label="Problem ${p.id}，${esc(p.title)}，匹配度 ${p.score ?? '—'}">
        <circle class="pt-halo" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="16"/>
        ${sel ? `<circle class="pt-pulse" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9"/>` : ''}
        ${!live() && p.id === 'C' ? `<circle class="pt-rec" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13"/>` : ''}
        <circle class="dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${sel ? 6 : 4.6}"/>
        <text class="pt-label" x="${(x + 11).toFixed(1)}" y="${(y + (sel ? 4 : 3.6)).toFixed(1)}">${p.id}</text>
        ${!live() && hasProblem() && p.id === recommendedProblem().id ? `<g class="radar-rec-chip" transform="translate(${(x + 13).toFixed(1)} ${(y - 25).toFixed(1)})"><rect width="30" height="14" rx="7"/><text x="15" y="9.6" text-anchor="middle">推荐</text></g>` : ''}
      </g>`;
    }
    if (live() && currentProblem().score == null) s = s.replace(/<text class="radar-(?:tick|axis-label)"[^>]*>.*?<\/text>/g, '');
    return s + '</svg>';
  }

  function renderRadar() {
    els.radarMount.innerHTML = radarSvg();
    const high = PROBLEMS.filter(p => p.score >= 85).length;
    els.radarMeta.textContent = live() && currentProblem().score == null ? PROBLEMS.length + ' 题 · 按题号排列' : `${PROBLEMS.length} 题 · ${high} 高匹配`;
  }

  function agentGlyph(id) {
    if (id === 'hub') {
      return `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="11.5" stroke="currentColor" stroke-width="1.2" stroke-opacity=".55"/><circle cx="16" cy="16" r="6.5" stroke="currentColor" stroke-width="1.2"/><circle cx="16" cy="16" r="2.2" fill="currentColor"/><path d="M16 4.5v5M16 22.5v5M4.5 16h5M22.5 16h5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>`;
    }
    if (id === 'executor') {
      return `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 4.5l9.8 5.6v11.8L16 27.5l-9.8-5.6V10.1L16 4.5z" stroke="currentColor" stroke-width="1.2"/><path d="M16 10.2v11.6M10.2 13.1l11.6 5.8M21.8 13.1l-11.6 5.8" stroke="currentColor" stroke-width="1.1" stroke-opacity=".8"/><circle cx="16" cy="16" r="1.8" fill="currentColor"/></svg>`;
    }
    if (id === 'coder') {
      return `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M11.3 10.4L5.4 16l5.9 5.6M20.7 10.4L26.6 16l-5.9 5.6M17.9 7.4l-3.8 17.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }
    if (id === 'scribe') {
      return `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M6.8 24.8l1.2-5.2L20.5 7a2.4 2.4 0 013.4 0l1.1 1.1a2.4 2.4 0 010 3.4L12.2 24.1l-5.4.7z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M18.5 8.9l4.6 4.6M7.9 19.5l4.4 4.4" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-opacity=".8"/></svg>`;
    }
    return `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 4.6l9.4 3.3v6.5c0 5.2-3.3 9.6-9.4 12.4-6.1-2.8-9.4-7.2-9.4-12.4V7.9L16 4.6z" stroke="currentColor" stroke-width="1.2"/><path d="M11.4 15.8l3.2 3.2 6-6.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function crewAgentState(meta, tasks, p, m) {
    if (!hasProblem()) {
      if (meta.id === 'hub') return { statusLabel: '现在做', prog: 0, taskTitle: '从赛题列表里选一道', idle: false };
      return { statusLabel: '待命', prog: 0, taskTitle: '等待选题后开始', idle: true };
    }
    const own = tasks.filter(t => t.owner === meta.id);
    const active = own.find(t => t.status === 'in_progress') || own.find(t => t.status === 'review') || own.find(t => t.status === 'done') || own[0];
    const execTask = tasks.find(t => t.owner === 'executor' && t.status === 'in_progress') || tasks.find(t => t.owner === 'executor');
    const execProg = execTask ? Math.round(clamp(Number(execTask.progress) || 0, 0, 100)) : 0;
    if (active) {
      const waiting = active.status === 'queued' || active.status === 'blocked';
      return { statusLabel: STATUS_LABEL[active.status] || active.status, prog: Math.round(clamp(Number(active.progress) || 0, 0, 100)), taskTitle: active.title, idle: waiting };
    }
    if (meta.id === 'coder') {
      if (execTask && execTask.status === 'queued') {
        return { statusLabel: '待命', prog: 0, taskTitle: '等待建模师完成方法选择与拍板', idle: true };
      }
      if (execTask) {
        return { statusLabel: execTask.status === 'done' ? '已完成' : '实现中', prog: execTask.status === 'done' ? 100 : clamp(Math.round(execProg * 0.92), 0, 100), taskTitle: `编写 ${m.name} 的复现代码与实验脚本`, idle: false };
      }
      return { statusLabel: '待命', prog: 0, taskTitle: '等待建模师派发实现任务', idle: true };
    }
    return { statusLabel: '待命', prog: 0, taskTitle: '等待选题拆题官派单', idle: true };
  }

  function crewNodeHtml(meta, ord, p, m, tasks) {
    const ag = agentRuntime(meta.id);
    const st = crewAgentState(meta, tasks, p, m);
    const task = TASK_PAGES[AGENT_TASK[meta.id]];
    ord = Number(task.num);
    return `<article class="crew-node" data-agent-role="${meta.id}" style="--accent:${meta.accent};--p:${st.prog}" tabindex="0" role="button" aria-label="${esc(ag.name)}，进入${esc(task.title)}任务页" title="${esc(st.taskTitle)}">
      <span class="crew-orb"><span class="crew-orb-core">${agentGlyph(meta.id)}</span></span>
      <span class="crew-plate">
        <span class="crew-plate-top"><strong>${esc(ag.name)}</strong><em>${pad2(ord)}</em></span>
        <span class="crew-en">${esc(meta.en)}</span>
        <span class="crew-task">${esc(task.num)} · ${esc(task.title)} →</span>
        <span class="crew-meta">
          <span class="crew-state${st.idle ? ' idle' : ''}"><i></i>${esc(st.statusLabel)}</span>
          <span class="crew-progress"><span><i style="width:${st.prog}%"></i></span><b>${st.prog}%</b></span>
        </span>
      </span>
    </article>`;
  }

  function crewStreams() {
    const streams = [
      { key: 'hub', color: '#53e6ff', d: 'M138 84 C250 84 255 135 420 135' },
      { key: 'coder', color: '#5cffb0', d: 'M138 261 C250 261 255 240 420 240' },
      { key: 'executor', color: '#9b8cff', flip: true, d: 'M1062 84 C950 84 945 135 780 135' },
      { key: 'advisor', color: '#ffb648', flip: true, d: 'M1062 261 C950 261 945 240 780 240' }
    ];
    return `<svg class="crew-streams" viewBox="0 0 1200 410" preserveAspectRatio="none" aria-hidden="true">
      <defs>${streams.map(s => `<linearGradient id="crew-stream-${s.key}" x1="${s.flip ? 1 : 0}" y1="0" x2="${s.flip ? 0 : 1}" y2="0"><stop offset="0" stop-color="${s.color}" stop-opacity="0"/><stop offset=".32" stop-color="${s.color}" stop-opacity=".46"/><stop offset="1" stop-color="${s.color}" stop-opacity=".95"/></linearGradient>`).join('')}</defs>
      ${streams.map((s, i) => `<path class="crew-stream" d="${s.d}" fill="none" stroke="url(#crew-stream-${s.key})" stroke-width="2.2" pathLength="100" style="--flow-delay:${(i * 0.42).toFixed(2)}s;color:${s.color}"/>`).join('')}
      <g class="crew-spark" fill="#ffffff">
        <circle cx="0" cy="0" r="2"><animateMotion dur="4.5s" repeatCount="indefinite" path="M138 84 C250 84 255 135 420 135"/></circle>
        <circle cx="0" cy="0" r="2"><animateMotion dur="5.1s" begin="0.8s" repeatCount="indefinite" path="M1062 84 C950 84 945 135 780 135"/></circle>
        <circle cx="0" cy="0" r="1.8"><animateMotion dur="4.8s" begin="1.5s" repeatCount="indefinite" path="M138 261 C250 261 255 240 420 240"/></circle>
        <circle cx="0" cy="0" r="1.8"><animateMotion dur="5.4s" begin="2s" repeatCount="indefinite" path="M1062 261 C950 261 945 240 780 240"/></circle>
      </g>
    </svg>`;
  }

  function crewBoardHtml(p, m, tasks, execProg) {
    if (!hasProblem()) {
      return `<article class="crew-board" aria-label="共享黑板">
        <header class="board-head">
          <span class="board-glyph"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 4.5l10.5 5.6L16 15.7 5.5 10.1 16 4.5z" stroke="currentColor" stroke-width="1.2"/><path d="M5.5 15.8L16 21.4l10.5-5.6M5.5 21.4L16 27l10.5-5.6" stroke="currentColor" stroke-width="1.2" stroke-opacity=".6"/></svg></span>
          <span class="board-title"><strong>共享黑板</strong><em>SHARED BLACKBOARD</em><small>所有 Agent 实时读写 · 唯一事实源</small></span>
          <span class="board-live"><i></i>WAITING</span>
        </header>
        <div class="board-grid">
          <section class="board-doc">
            <div class="board-doc-top"><span>PROBLEM —</span><span>NOT SELECTED</span></div>
            <h4>尚未选择题目</h4>
            <p>先完成第 1 步：从 6 道示例题里选一道。</p>
            <div class="board-method"><span>主线方法</span><b>等待选题</b></div>
            <div class="board-meters">
              <div><span>选题匹配</span><span class="board-meter"><i style="width:0%"></i></span><b>0%</b></div>
              <div><span>任务推进</span><span class="board-meter"><i style="width:0%"></i></span><b>0%</b></div>
            </div>
          </section>
          <section class="board-log">
            <div class="board-log-head"><span>最新写入</span><span>00 LOGS</span></div>
            <p class="board-log-empty">选题后，四个智能体才会开始写入小黑板。</p>
          </section>
        </div>
        <footer class="board-foot"><span class="board-sync"><i></i>实时同步 · v1.3</span><span>更新 —</span><span class="board-count">0 / 4 AGENTS</span></footer>
      </article>`;
    }
    const source = live() ? state.backend.logs : (Array.isArray(state.logs[p.id]) && state.logs[p.id].length) ? state.logs[p.id] : defaultLogs(p);
    const logsFor = source.slice(0, 3);
    const updated = logsFor[0]?.time || nowHM();
    const rows = logsFor.map(l => {
      const a = AGENT_MAP[l.agent] || AGENT_META[0];
      return `<p class="board-log-row"><i style="--dot:${a.accent}"></i><span><b>${esc(a.name)}</b>${esc(l.text)}</span></p>`;
    }).join('');
    const score = Math.round(clamp(Number(p.score) || 0, 0, 100));
    return `<article class="crew-board" aria-label="共享黑板">
      <header class="board-head">
        <span class="board-glyph"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 4.5l10.5 5.6L16 15.7 5.5 10.1 16 4.5z" stroke="currentColor" stroke-width="1.2"/><path d="M5.5 15.8L16 21.4l10.5-5.6M5.5 21.4L16 27l10.5-5.6" stroke="currentColor" stroke-width="1.2" stroke-opacity=".6"/></svg></span>
        <span class="board-title"><strong>共享黑板</strong><em>SHARED BLACKBOARD</em><small>所有 Agent 实时读写 · 唯一事实源</small></span>
        <span class="board-live"><i></i>LIVE</span>
      </header>
      <div class="board-grid">
        <section class="board-doc">
          <div class="board-doc-top"><span>PROBLEM ${esc(p.id)}</span><span>${esc(p.typeEn || p.type || '')}</span></div>
          <h4>${esc(p.title)}</h4>
          <p>${esc(p.sub || '')}</p>
          <div class="board-method"><span>主线方法</span><b>${esc(m.name)}</b></div>
          <div class="board-meters">
            <div><span>选题匹配</span><span class="board-meter"><i style="width:${score}%"></i></span><b>${score}%</b></div>
            <div><span>任务推进</span><span class="board-meter"><i style="width:${execProg}%"></i></span><b>${execProg}%</b></div>
          </div>
        </section>
        <section class="board-log">
          <div class="board-log-head"><span>最新写入</span><span>${pad2(logsFor.length)} LOGS</span></div>
          ${rows || '<p class="board-log-empty">等待第一条推演记录…</p>'}
        </section>
      </div>
      <footer class="board-foot"><span class="board-sync"><i></i>实时同步 · v1.3</span><span>更新 ${esc(updated)}</span><span class="board-count">${CREW_META.length} / ${CREW_META.length} AGENTS</span></footer>
    </article>`;
  }

  function renderAgents() {
    const p = currentProblem();
    const idx = methodIndex(p.id);
    const m = p.methods[idx] || p.methods[0];
    const { tasks } = getCurrentTasks();
    const execTask = tasks.find(t => t.owner === 'executor' && t.status === 'in_progress') || tasks.find(t => t.owner === 'executor');
    const execProg = execTask ? Math.round(clamp(Number(execTask.progress) || 0, 0, 100)) : 0;
    const implementationProgress = live() ? Math.round(tasks.filter(t => ['executor','coder'].includes(t.owner))
      .reduce((sum, task) => sum + task.progress, 0) / 2) : execProg;
    const left = CREW_COLUMNS.left.map((id, i) => crewNodeHtml(CREW_MAP[id], i + 1, p, m, tasks)).join('');
    const right = CREW_COLUMNS.right.map((id, i) => crewNodeHtml(CREW_MAP[id], i + 3, p, m, tasks)).join('');
    els.agentStrip.innerHTML = `${crewStreams()}
      <div class="crew-col crew-col-left">${left}</div>
      ${crewBoardHtml(p, m, tasks, implementationProgress)}
      <div class="crew-col crew-col-right">${right}</div>`;
    if (state.view === 'agent' && state.agentId) renderAgentPage();
  }

  function agentTasksFor(meta, tasks, p, m) {
    const own = tasks.filter(t => t.owner === meta.id);
    if (own.length) {
      return own.map(t => ({
        title: t.title,
        statusLabel: STATUS_LABEL[t.status] || t.status,
        progress: Math.round(clamp(Number(t.progress) || 0, 0, 100)),
        notes: t.notes || '',
        events: Array.isArray(t.events) ? t.events : [],
        idle: false,
        derived: false
      }));
    }
    if (meta.id === 'coder') {
      const execTask = tasks.find(t => t.owner === 'executor' && t.status === 'in_progress') || tasks.find(t => t.owner === 'executor');
      if (execTask) {
        const ep = Math.round(clamp(Number(execTask.progress) || 0, 0, 100));
        const pct = clamp(Math.round(ep * 0.92), 0, 100);
        const events = [];
        if (execTask.title) events.push({ at: 'TASK', detail: `对齐建模师任务：${execTask.title}` });
        events.push({ at: 'NOW', detail: `同步建模师进度 ${ep}%，当前实现约 ${pct}%` });
        events.push({ at: 'NEXT', detail: '输出可复现实验脚本与图表数据，等待审稿官验收' });
        return [{
          title: `实现复现：${m.name}`,
          statusLabel: execTask.status === 'done' ? '已完成' : '实现中',
          progress: pct,
          notes: '跟随建模师的任务节奏，编写可复现代码、实验脚本与图表数据。',
          events,
          idle: false,
          derived: true
        }];
      }
    }
    return [];
  }

  function agentLogsFor(meta, p, tasks, m) {
    const source = live() ? state.backend.logs : (Array.isArray(state.logs[p.id]) && state.logs[p.id].length) ? state.logs[p.id] : defaultLogs(p);
    const items = source.filter(l => l.agent === meta.id).slice(0, 6).map(l => ({ time: l.time || '—', text: l.text || '' }));
    if (items.length) return { items, derived: false };
    if (meta.id === 'coder') {
      const taskList = agentTasksFor(meta, tasks, p, m);
      const ev = taskList[0]?.events || [];
      if (ev.length) return { items: ev.map(e => ({ time: e.at || '—', text: e.detail || '' })), derived: true };
    }
    return { items: [], derived: false };
  }

  function agentCollabText(meta, p, m, tasks) {
    if (meta.id === 'hub') return `当前问题 ${p.id}「${p.title}」已锁定主线「${m.name}」；选题拆题官负责把约束与假设守住，并把任务派给建模师与程序员。`;
    if (meta.id === 'executor') return `正在为「${p.title}」搭建「${m.name}」基线；程序员同步实现，审稿官等待验收。`;
    if (meta.id === 'coder') return `跟随建模师正在实现「${m.name}」；完成后把代码、图表数据写回共享黑板。`;
    const risks = Array.isArray(p.risks) && p.risks.length ? p.risks.join('、') : '关键假设与边界条件';
    return `正在审查「${m.name}」的假设、稳健性与叙事漏洞，重点关注：${risks}。`;
  }

  function renderAgentPage() {
    const meta = CREW_MAP[state.agentId] || CREW_META[0];
    if (!meta) return;
    const ord = CREW_META.findIndex(x => x.id === meta.id) + 1;
    const p = currentProblem();
    const idx = methodIndex(p.id);
    const m = p.methods[idx] || p.methods[0];
    const { tasks } = getCurrentTasks();
    const ag = agentRuntime(meta.id);
    const st = crewAgentState(meta, tasks, p, m);
    const taskList = agentTasksFor(meta, tasks, p, m);
    const logInfo = agentLogsFor(meta, p, tasks, m);
    const tasksHtml = taskList.length ? taskList.map(t => `
      <article class="agent-task-card">
        <div class="agent-task-top"><span class="crew-state${t.idle ? ' idle' : ''}"><i></i>${esc(t.statusLabel)}</span><b>${t.progress}%</b></div>
        <h3>${esc(t.title)}</h3>
        ${t.notes ? `<p>${esc(t.notes)}</p>` : ''}
        <div class="agent-task-meter"><i style="width:${t.progress}%"></i></div>
        ${t.events.length ? `<ul class="agent-task-events">${t.events.map(ev => `<li><span>${esc(ev.at || '—')}</span>${esc(ev.detail || '')}</li>`).join('')}</ul>` : ''}
        ${t.derived ? '<p class="agent-derived-note">由建模师当前任务自动拆出的协作视图</p>' : ''}
      </article>`).join('') : `<p class="agent-empty">目前没有派给${esc(meta.name)}的任务。选题拆题官完成拆题后会在这里生成任务单。</p>`;
    const logsHtml = logInfo.items.length ? logInfo.items.map(l => `
      <div class="agent-log-row"><span class="agent-log-time">${esc(l.time)}</span><div><strong>${esc(meta.name)}</strong><p>${esc(l.text)}</p></div></div>`).join('') : `<p class="agent-empty">共享黑板上还没有${esc(meta.name)}的写入。当前问题切到其他赛题，或等待上一环智能体派单后再来看。</p>`;
    const peers = CREW_META.filter(n => n.id !== meta.id).map(n => `
      <button type="button" class="agent-switch-node" data-agent-open="${n.id}" style="--accent:${n.accent}"><span class="agent-switch-orb">${agentGlyph(n.id)}</span><span><strong>${esc(n.name)}</strong><small>${esc(n.en)}</small></span><em>进入 →</em></button>`).join('');
    els.agentPageMount.innerHTML = `
      <div class="agent-page" style="--accent:${meta.accent};--p:${st.prog}">
        <nav class="agent-crumbs" aria-label="面包屑">
          <button type="button" class="agent-back" data-agent-back><span aria-hidden="true">←</span> 返回四智能体编队</button>
          <span class="agent-crumbs-sep" aria-hidden="true">/</span>
          <span>AGENT CREW</span><span class="agent-crumbs-sep" aria-hidden="true">/</span><strong>${esc(meta.name)}</strong>
          <span class="agent-crumbs-id">AGENT ${pad2(ord)} / ${pad2(CREW_META.length)}</span>
        </nav>
        <section class="agent-hero" aria-labelledby="agentPageTitle">
          <div class="agent-hero-visual">
            <span class="agent-orb-xl"><span class="agent-orb-xl-core">${agentGlyph(meta.id)}</span></span>
            <div class="agent-orbit-caption">AGENT ${pad2(ord)} · ${esc(meta.en)}</div>
          </div>
          <div class="agent-hero-copy">
            <p class="kicker">${esc(meta.en).toUpperCase()} / ${esc(meta.role)}</p>
            <h1 id="agentPageTitle">${esc(meta.name)} <small>${esc(meta.en)}</small></h1>
            <p class="agent-duty">${esc(meta.duty)}</p>
            <div class="agent-hero-chips">
              <span class="crew-state${st.idle ? ' idle' : ''}"><i></i>${esc(st.statusLabel)}</span>
                    <span class="agent-chip">PROBLEM ${esc(p.id)} · ${esc(p.title)}</span>
              <span class="agent-chip">MAIN METHOD · ${esc(m.name)}</span>
            </div>
            <div class="agent-progress-card">
              <div class="agent-progress-top"><span>当前阶段进度</span><b>${st.prog}%</b></div>
              <div class="agent-progress"><i style="width:${st.prog}%"></i></div>
              <p>${esc(st.taskTitle)}</p>
            </div>
            <div class="agent-hero-actions">
              <button type="button" class="btn-lime agent-back-cta" data-agent-back><span>返回四智能体编队</span><span aria-hidden="true">→</span></button>
            </div>
          </div>
        </section>
        <div class="agent-page-grid">
          <section class="agent-panel agent-tasks-panel" aria-labelledby="agentTasksHeading">
            <header><span class="kicker">CURRENT MISSION</span><h2 id="agentTasksHeading">当前任务</h2><span class="agent-panel-count">${pad2(taskList.length)} TASKS</span></header>
            ${tasksHtml}
          </section>
          <section class="agent-panel agent-log-panel" aria-labelledby="agentLogHeading">
            <header><span class="kicker">SHARED BLACKBOARD</span><h2 id="agentLogHeading">最近写入</h2><span class="agent-panel-count">${pad2(logInfo.items.length)} LOGS</span></header>
            ${logInfo.derived ? '<p class="agent-derived-note agent-derived-top">协作轨迹 · 由建模师当前任务自动派生</p>' : ''}
            ${logsHtml}
          </section>
        </div>
        <section class="agent-panel agent-focus-panel" aria-labelledby="agentFocusHeading">
          <header><span class="kicker">ROLE CHARTER</span><h2 id="agentFocusHeading">角色边界</h2></header>
          <div class="agent-focus-grid">
            <div class="agent-focus-col"><span>01</span><h3>主要职责</h3><ul>${meta.focus.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
            <div class="agent-focus-col"><span>02</span><h3>关键产出</h3><ul>${meta.outputs.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
            <div class="agent-focus-col"><span>03</span><h3>当前协作</h3><p>${esc(agentCollabText(meta, p, m, tasks))}</p></div>
          </div>
        </section>
        <section class="agent-switcher" aria-label="其他智能体">
          <p class="kicker">SWITCH AGENT</p>
          <div class="agent-switcher-row">${peers}</div>
        </section>
      </div>`;
  }

  function openAgent(id) {
    const task = AGENT_TASK[id];
    if (task) openTask(task);
  }

  function renderMethods() {
    const p = currentProblem();
    const idx = methodIndex(p.id);
    els.methodTabs.innerHTML = p.methods.map((m, i) => `
      <button type="button" role="tab" aria-selected="${i === idx}" data-method-idx="${i}">
        <span class="mt-letter">${'ABC'[i]}</span><span>${esc(m.name)}</span>
      </button>`).join('');
    const m = p.methods[idx];
    const labels = ['创新性', '可解释性', '落地性'];
    els.methodDetail.innerHTML = `
      <div class="method-copy">
        <span class="method-badge${idx === 0 ? '' : ' alt'}">${live() ? '候选方法 · ' + 'ABC'[idx] : idx === 0 ? '审稿官推荐 · 主方案' : `备选方案 ${'ABC'[idx]} · 可替换`}</span>
        <h3>${esc(m.name)}</h3>
        <p>${esc(m.desc)}</p>
        <div class="metric-bars">
          ${labels.slice(0, m.bars.length).map((label, i) => `
            <div class="metric-row">
              <span>${label}</span>
              <div class="metric-bar"><i style="width:${m.bars[i]}%;animation-delay:${i * 60}ms"></i></div>
              <b>${m.bars[i]}</b>
            </div>`).join('')}
        </div>
        <div class="tag-row">${m.tags.map(tag => `<span>${esc(tag)}</span>`).join('')}</div>
      </div>
      <div class="formula-card">
        <div class="formula-top"><span>核心表达 / CORE FORMULA</span><span class="formula-glyph" aria-hidden="true">∑</span></div>
        <div class="formula">${formula(m)}</div>
        <p class="formula-note">${esc(m.formulaNote)}</p>
      </div>`;
    els.methodReviewChip.textContent = live() ? (hasDecision(p.id) ? '已拍板' : '待拍板') : hasDecision(p.id) ? '已锁定 · 审稿官预审通过 ✓' : '审稿官预审通过 ✓';
  }

  function renderRoute() {
    if (!els.routeSteps) return;
    const p = currentProblem();
    const resolved = hasDecision(p.id);
    const stages = [
      { title: '破题拆解', desc: `锁定“${p.tension}”`, deliver: '问题拆解图', status: 'done' },
      { title: '假设与变量', desc: p.assumptionBrief, deliver: '假设清单 · 符号表', status: 'done' },
      { title: '模型选择', desc: '在三条候选路线中拍板主方案', deliver: '方法对比矩阵', status: resolved ? 'done' : 'active' },
      { title: '求解实验', desc: p.solveBrief, deliver: '基线结果 + 图表', status: resolved ? 'active' : 'pending' },
      { title: '稳健性检验', desc: p.robustBrief, deliver: '敏感性分析', status: 'pending' }
    ];
    if (live()) {
      stages[0].status = stages[1].status = 'pending';
      stages[2].desc = '比较候选方法并拍板';
      stages[3].status = !resolved || !state.backend.tasks.length ? 'pending' : state.backend.deliverable ? 'done' : 'active';
    }
    els.routeSteps.innerHTML = stages.map((s, i) => `
      <li class="route-step" data-status="${s.status}">
        <span class="step-node">${s.status === 'done' ? '✓' : pad2(i + 1)}</span>
        <span class="step-title">${esc(s.title)}</span>
        <span class="step-desc">${esc(s.desc)}</span>
        <span class="step-deliver">${esc(s.deliver)}</span>
      </li>`).join('');
    els.routeProgress.textContent = `${stages.filter(s => s.status === 'done').length} / ${stages.length} 已完成`;
  }

  function renderDecision() {
    const liveDec = getLivePendingDecision();
    if (liveDec) {
      const options = Array.isArray(liveDec.options) ? liveDec.options : [];
      const chosen = state.liveDecisionChoice != null && options.includes(state.liveDecisionChoice)
        ? state.liveDecisionChoice
        : (options[state.backend.method_index] || liveDec.recommended || options[0] || '');
      els.decisionCount.textContent = '1 项待定';
      els.decisionBody.innerHTML = `
        <p class="decision-question">${esc(liveDec.question)}</p>
        <div class="decision-options">
          ${options.map((opt, i) => `
            <button type="button" class="decision-option" data-live-decision-option="${esc(opt)}" aria-pressed="${opt === chosen}">
              <span class="do-radio"></span>
              <span class="do-copy"><strong>${esc(opt)}</strong><small>本机决策 · 点击选择</small></span>
              ${opt === liveDec.recommended ? '<span class="do-rec">推荐</span>' : ''}
            </button>`).join('')}
        </div>
        <button type="button" class="decision-submit" data-live-decision-submit data-decision-id="${esc(liveDec.decision_id)}"><span>拍板并整理资料</span><span>→</span></button>`;
      return;
    }

    const p = currentProblem();
    const idx = methodIndex(p.id);
    if (hasDecision(p.id)) {
      const m = p.methods[idx];
      els.decisionCount.textContent = '已拍板';
      els.decisionBody.innerHTML = `
        <div class="decision-resolved">
          <div class="resolved-head">
            <span class="resolved-check">✓</span>
            <div>
              <strong>已拍板 · 锁定「${esc(m.name)}」</strong>
              <small>主方案已锁定。</small>
            </div>
          </div>
          <div class="resolved-actions">
            <button type="button" data-open-paper>去论文阁看摘要 →</button>
            <button type="button" data-change-decision>更改决定</button>
          </div>
        </div>`;
      return;
    }
    els.decisionCount.textContent = '1 项待定';
    els.decisionBody.innerHTML = `
      <p class="decision-question">是否把「${esc(p.methods[idx].name)}」锁定为主方案，并交给建模师实现？</p>
      <div class="decision-options">
        ${p.methods.map((m, i) => `
          <button type="button" class="decision-option" data-decision-option="${i}" aria-pressed="${i === idx}">
            <span class="do-radio"></span>
            <span class="do-copy"><strong>${esc(m.name)}</strong><small>${esc(m.formulaNote)}</small></span>
            ${!live() && i === 0 ? '<span class="do-rec">审稿官推荐</span>' : ''}
          </button>`).join('')}
      </div>
      <button type="button" class="decision-submit" data-resolve-local><span>拍板并派单</span><span>→</span></button>`;
  }

  function renderTasks() {
    const info = getCurrentTasks();
    const allTasks = info.tasks;
    let tasks = allTasks;
    const local = info.local;
    if (state.view === 'model' && state.taskId === 'build') tasks = tasks.filter(t => t.owner === 'executor' || t.owner === 'coder');
    else if (state.view === 'model' && state.taskId === 'review') tasks = tasks.filter(t => t.owner === 'advisor');
    els.taskCount.textContent = `${tasks.length} 项`;
    if (!tasks.length) {
      els.tasksList.innerHTML = '<p class="tasks-empty">暂无任务。</p>';
      return;
    }
    const inline = (local || state.taskId === 'build') && state.view === 'model' && (state.taskId === 'build' || state.taskId === 'review');
    if (inline) {
      const compactCard = task => {
        const ag = agentRuntime(task.owner);
        const pct = Math.round(clamp(Number(task.progress) || 0, 0, 100));
        const label = STATUS_LABEL[task.status] || task.status;
        const canAdvance = (task.status === 'in_progress' || task.status === 'review') && task.canAdvance !== false;
        const nextLabel = task.status !== 'in_progress' ? '标记完成' : '推进到评审';
        const waitText = task.status === 'queued' ? '等待上一任务完成' : task.status === 'done' ? '已完成' : '等待接手';
        const ownerText = esc(ag.name) + (task.assignees && task.assignees.length ? ' · ' + esc(task.assignees.join(' / ')) : '');
        const blockedText = task.canAdvance === false && task.assignees && task.assignees.length
          ? `由 ${esc(task.assignees.join('、'))} 负责` : waitText;
        return `<article class="task-detail-card" style="--accent:${ag.accent}">
          <div class="task-detail-top"><span class="task-status-pill">${esc(label)}</span><span class="task-detail-owner">${ownerText}</span></div>
          <h3>${esc(task.title)}</h3>
          <div class="task-detail-bar"><i style="width:${pct}%"></i><b>${pct}%</b></div>
          <div class="task-detail-actions">${canAdvance ? `<button type="button" class="btn-lime task-detail-advance" data-advance-task="${esc(task.task_id)}">${nextLabel} →</button>` : `<span class="task-detail-wait">${blockedText}</span>`}</div>
        </article>`;
      };
      els.tasksList.innerHTML = tasks.map(compactCard).join('');
      return;
    }
    let html = tasks.map(task => {
      const ag = agentRuntime(task.owner);
      const pct = Math.round(clamp(Number(task.progress) || 0, 0, 100));
      const label = STATUS_LABEL[task.status] || task.status;
      return `
        <button type="button" class="task-item" style="--accent:${ag.accent}" data-task-id="${esc(task.task_id)}">
          <span class="task-avatar">${esc(ag.name.slice(0, 1))}</span>
          <span class="task-copy">
            <strong>${esc(task.title)}</strong>
            <div class="task-progress"><i style="width:${pct}%"></i></div>
            <div class="task-meta"><span class="task-status">${esc(label)}</span><span>${esc(ag.name)}${task.assignees && task.assignees.length ? ' · ' + esc(task.assignees.join(' / ')) : ''}</span><span class="task-pct">${pct}%</span></div>
          </span>
          <span class="task-time">${esc(String(task.task_id).slice(0, 10))}</span>
        </button>`;
    }).join('');
    if (!local && state.backendMode === 'live') html += '<p class="tasks-source-note">本机任务 · 点击查看任务简报</p>';
    els.tasksList.innerHTML = html;
  }

  function renderLogs() {
    if (!els.logStrip) return;
    const p = currentProblem();
    els.logStrip.innerHTML = '<span class="log-strip-title">推演日志 / LIVE LOG</span>' + logsFor(p).map(l => {
      const ag = agentRuntime(l.agent);
      return `<span class="log-entry"><time>${esc(l.time)}</time><i class="log-dot" style="background:${ag.accent}"></i><span class="log-tag" style="color:${ag.accent}">${esc(ag.name)}</span>${esc(l.text)}</span>`;
    }).join('<span class="log-sep" aria-hidden="true"></span>');
  }

  function renderDraftShortcut() {
    const p = currentProblem();
    const blocked = paperBlockedReason();
    els.draftShortcutMeta.textContent = blocked ? '论文草稿 · 完成前 3 步后可用' : `论文草稿 · Problem ${p.id}`;
    els.draftShortcutTitle.textContent = blocked ? '完成实现与实验后解锁' : p.paperShort;
    els.draftShortcut.disabled = !!blocked;
  }

  /* ------------------------------ workflow guide ------------------------------ */
  let flowSpotTimer = 0;

  function getFlowState() {
    const fresh = !hasProblem();
    const p = currentProblem();
    const idx = methodIndex(p.id);
    const m = p.methods[idx] || p.methods[0];
    const { tasks } = getCurrentTasks();
    const decided = !fresh && hasDecision(p.id);
    const execTask = tasks.find(t => t.owner === 'executor');
    const coderTask = tasks.find(t => t.owner === 'coder');
    const advisorTask = tasks.find(t => t.owner === 'advisor');
    const execDone = !fresh && decided && (!live() || !!state.backend.deliverable) && !!(execTask && execTask.status === 'done' && coderTask && coderTask.status === 'done');
    const advisorDone = !fresh && !!(advisorTask && advisorTask.status === 'done');
    const steps = [
      { key: 'topic', num: '01', title: fresh ? '先选一道题' : '定题', owner: '选题拆题官', desc: fresh ? '从 6 道示例题里挑一道' : `Problem ${p.id} · ${p.title}`, status: fresh ? 'active' : 'done', state: fresh ? '现在做' : '已完成' },
      { key: 'method', num: '02', title: '选路线并拍板', owner: '建模师 + 你', desc: fresh ? '选题后开始' : (decided ? `已锁定：${m.name}` : '比较 3 条候选路线，选一条'), status: fresh ? 'pending' : (decided ? 'done' : 'active'), state: fresh ? '等待中' : (decided ? '已完成' : '现在做') },
      { key: 'build', num: '03', title: '实现与实验', owner: '程序员', desc: fresh ? '选题后开始' : (execDone ? '代码、图表与结果已产出' : (decided ? '正在把主方法写成代码与图表' : '拍板后自动开始')), status: fresh ? 'pending' : (!decided ? 'pending' : execDone ? 'done' : 'active'), state: fresh ? '等待中' : (!decided ? '等待中' : execDone ? '已完成' : '进行中') },
      { key: 'review', num: '04', title: '审稿与成稿', owner: '审稿官 · 论文阁', desc: fresh ? '选题后开始' : (advisorDone ? '审稿完成，去论文阁成稿并导出' : '审稿和成稿都在论文阁完成'), status: fresh ? 'pending' : (!execDone ? 'pending' : advisorDone ? 'done' : 'active'), state: fresh ? '等待中' : (!execDone ? '等待中' : advisorDone ? '已完成' : '进行中') }
    ];
    let next;
    if (fresh) {
      next = { label: '第 1 步：先选一道题', action: 'topic', hint: '先进入定题页，从 6 道示例题里选一道；选好后其余智能体才会开始工作。' };
    } else if (!decided) {
      next = { label: '下一步：去选方法并拍板', action: 'method', hint: '选一条方法路线，在「第 2 步：你来拍板」里点「拍板并交给建模师」。拍板后，建模师、程序员、审稿官会依次接手。' };
    } else if (!execDone) {
      next = { label: '下一步：看实现进度', action: 'build', hint: `方法已锁定为「${m.name}」。把建模师和程序员的任务都推进到已完成，结果表与图表才会生成。` };
    } else if (!advisorDone) {
      next = { label: '下一步：去论文阁审稿与成稿', action: 'review', hint: '审稿和成稿都在论文阁：先完成审稿任务，再检查正文并导出 PDF。' };
    } else {
      next = { label: '下一步：去论文阁成稿', action: 'paper', hint: '四个智能体已完成各自环节；去论文阁检查摘要与正文，然后导出 PDF。' };
    }
    return { p, m, fresh, steps, next };
  }

  function paperBlockedReason() {
    if (!hasProblem()) return '请先完成第 1 步：选一道题';
    const flow = getFlowState();
    if (flow.steps[1].status !== 'done') return '请先完成任务 2：选路线并拍板';
    if (flow.steps[2].status !== 'done') return '请先完成任务 3：实现与实验';
    return '';
  }

  function spotlightSection(el, center = false) {
    if (!el) return;
    document.querySelectorAll('.flow-spotlight').forEach(n => n.classList.remove('flow-spotlight'));
    el.scrollIntoView({ behavior: 'smooth', block: center ? 'center' : 'start' });
    void el.offsetWidth;
    el.classList.add('flow-spotlight');
    clearTimeout(flowSpotTimer);
    flowSpotTimer = setTimeout(() => el.classList.remove('flow-spotlight'), 2300);
  }

  function renderFlowGuide() {
    if (!els.flowTrack) return;
    const flow = getFlowState();
    els.flowTrack.innerHTML = flow.steps.map(s => `
      <li class="flow-step" data-flow-step="${s.key}" data-status="${s.status}">
        <button type="button" class="flow-step-btn" aria-label="第 ${s.num} 步：${esc(s.title)}，${esc(s.state)}">
          <span class="flow-num">${s.status === 'done' ? '✓' : s.num}</span>
          <span class="flow-copy">
            <span class="flow-step-top"><strong>${esc(s.title)}</strong><em>${esc(s.state)}</em></span>
            <small>${esc(s.owner)}</small>
            <span class="flow-desc">${esc(s.desc)}</span>
          </span>
        </button>
      </li>`).join('');
    els.flowHint.textContent = flow.next.hint;
    els.flowNextBtn.innerHTML = `<span>${esc(flow.next.label)}</span><span aria-hidden="true">→</span>`;
    els.flowGuide.dataset.next = flow.next.action;
    const heroBtn = $('#startBriefBtn');
    if (heroBtn) heroBtn.innerHTML = `<span>${esc(flow.next.label)}</span><span class="btn-arrow" aria-hidden="true">→</span>`;
  }

  function focusFlowStep(key) {
    const flow = getFlowState();
    if (key === 'topic') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      spotlightSection(document.querySelector('.brief-hero'), false);
    } else if (key === 'method') {
      spotlightSection(els.decisionPanel, true);
    } else if (key === 'build') {
      spotlightSection(els.tasksPanel, true);
    } else if (key === 'review') {
      if (flow.steps[3].status === 'done') setView('paper');
      else spotlightSection(els.tasksPanel, true);
    }
  }

  function runFlowNext() {
    const action = getFlowState().next.action;
    if (action === 'paper') { setView('paper'); return; }
    openTask(action === 'topic' ? 'topic' : action === 'method' ? 'method' : action === 'build' ? 'build' : 'review');
  }

  function renderTaskHub() {
    const flow = getFlowState();
    const { p, steps, next } = flow;
    const done = steps.filter(s => s.status === 'done').length;
    if (els.taskHubNow) els.taskHubNow.textContent = flow.fresh ? '尚未选择题目 · 先选一道题开始' : `当前题目 · Problem ${p.id} · ${p.title}`;
    if (els.taskHubProgress) els.taskHubProgress.textContent = `${done} / ${TASK_ORDER.length} 已完成`;
    if (els.taskHubBar) els.taskHubBar.style.width = `${Math.round(done / TASK_ORDER.length * 100)}%`;
    if (els.taskHubNext) els.taskHubNext.innerHTML = `<span>${esc(next.label)}</span><span aria-hidden="true">→</span>`;
  }

  function renderTaskPageHead() {
    if (!els.taskPageHead) return;
    if (state.taskId === 'hub') { els.taskPageHead.innerHTML = ''; return; }
    const key = state.taskId;
    const t = TASK_PAGES[key];
    if (!t) { els.taskPageHead.innerHTML = ''; return; }
    const flow = getFlowState();
    const step = flow.steps.find(s => s.key === key) || flow.steps[0];
    const meta = CREW_MAP[t.agentId];
    const p = flow.p;
    const problemLabel = flow.fresh ? 'NOT SELECTED · 尚未选择题目' : `PROBLEM ${p.id} ${p.title}`;
    if (els.tasksKicker) els.tasksKicker.textContent = key === 'build' ? 'STEP 3 · BUILD TASK' : key === 'review' ? 'STEP 4 · REVIEW TASK' : 'STEP 3-4 · TASK FLOW';
    if (els.tasksHeading) els.tasksHeading.textContent = key === 'build' ? '第 3 步：实现与实验' : key === 'review' ? '第 4 步：审稿与成稿' : '第 3-4 步：谁在做什么';
    if (els.tasksHelp) els.tasksHelp.textContent = key === 'build' ? '建模师给出基线，程序员同步实现；把任务推进到已完成。' : key === 'review' ? '审稿官检查假设、稳健性与叙事；完成后去论文阁成稿。' : '点击任务看详情或推进；程序员和审稿官的任务都在这里。';
    let primary = `<button type="button" class="task-page-primary" data-task-open="${t.next}"><span>${esc(t.nextLabel)}</span><span aria-hidden="true">→</span></button>`;
    if (key === 'topic' && flow.fresh) {
      primary = `<span class="task-head-wait">← 先在下方选择一道题</span>`;
    }
    if (key === 'build' && flow.steps[1].status !== 'done') {
      primary = `<button type="button" class="task-page-primary" data-task-open="method"><span>先完成任务 2：选路线并拍板</span><span aria-hidden="true">→</span></button>`;
    } else if (key === 'build' && flow.steps[2].status !== 'done') {
      primary = `<button type="button" class="task-page-primary" data-task-scroll><span>在下方推进两项任务</span><span aria-hidden="true">↓</span></button>`;
    }
    if (key === 'review') {
      if ((live() && flow.steps[2].status === 'done') || flow.steps[3].status === 'done') primary = `<button type="button" class="task-page-primary" data-task-paper><span>去论文阁成稿并导出</span><span aria-hidden="true">→</span></button>`;
      else if (flow.steps[2].status !== 'done') primary = `<button type="button" class="task-page-primary" data-task-open="build"><span>先完成任务 3：实现与实验</span><span aria-hidden="true">→</span></button>`;
      else primary = `<button type="button" class="task-page-primary" data-task-scroll><span>在下方推进审稿任务</span><span aria-hidden="true">↓</span></button>`;
    }
    els.taskPageHead.innerHTML = `
      <div class="task-head-top">
        <button type="button" class="task-back" data-task-back><span aria-hidden="true">←</span> 返回任务总览</button>
        <span class="task-head-crumb">TASKS / ${t.num} / 04</span>
      </div>
      <div class="task-head-main" style="--accent:${meta.accent}">
        <span class="task-head-orb">${agentGlyph(t.agentId)}</span>
        <div class="task-head-copy">
          <p class="kicker">TASK ${t.num} / 04 · ${esc(meta.en).toUpperCase()}</p>
          <h1>${esc(t.title)}</h1>
          <p class="task-head-agent"><strong>${esc(meta.name)}</strong> · <span class="task-head-state">${esc(step.state)}</span> · ${esc(problemLabel)}</p>
          <p class="task-head-desc">${esc(t.desc)}</p>
        </div>
        <div class="task-head-action">${primary}</div>
      </div>`;
  }

  function openTask(id) {
    let task = TASK_ORDER.includes(id) ? id : 'hub';
    if (!hasProblem() && task !== 'hub' && task !== 'topic') {
      showToast('请先完成第 1 步：选一道题');
      task = 'topic';
    }
    if (hasProblem() && task === 'build' && !hasDecision(state.problemId)) {
      showToast('请先完成任务 2：选路线并拍板');
      task = 'method';
    }
    if (task === 'review') { setView('paper'); return; }
    setView('model', { taskId: task });
  }

  function renderModel(opts = {}) {
    renderTeamButton();
    renderProblemList();
    renderHeroSelection();
    if (!opts.keepRadar) renderRadar();
    renderAgents();
    renderMethods();
    renderRoute();
    renderDecision();
    renderTasks();
    renderLogs();
    renderFlowGuide();
    renderTaskHub();
    renderTaskPageHead();
    renderPaperTask();
    renderDeliverable();
    renderDraftShortcut();
  }

  function selectProblem(id) {
    if (!PROBLEMS.some(p => p.id === id) || id === state.problemId) return;
    if (live()) return mutate(() => api.select(id));
    if (state.view === 'paper' && state.paperLoaded) saveDraft(true);
    state.problemId = id;
    persistState();
    renderModel({ keepRadar: false });
    if (state.view === 'paper') loadPaperForProblem(id);
  }

  function selectMethod(idx) {
    const n = Number(idx);
    if (!Number.isInteger(n) || n < 0 || n > 2) return;
    const p = currentProblem();
    if (n === methodIndex(p.id) && hasDecision(p.id)) return;
    if (live()) {
      if (state.backend.deliverable && !confirm('切换方法将清除当前题目的任务、成果、论文和审稿。继续？')) return;
      return mutate(() => api.method(p.id, n));
    }
    const wasResolved = hasDecision(p.id);
    const prevChoice = state.methodChoice[p.id];
    state.methodChoice[p.id] = n;
    if (wasResolved) state.decision[p.id] = n;
    if (wasResolved && n !== prevChoice) {
      const ops = Object.assign({}, state.taskOps[p.id] || {});
      delete ops.T2; delete ops.T5; delete ops.T3; delete ops.T4;
      state.taskOps[p.id] = ops;
      addLog('hub', `主方案切换为「${p.methods[n].name}」：实验结果与审稿结果已失效，需重新推进任务`);
      persistState();
      renderModel({ keepRadar: true });
      showToast(`主方案已切换 · ${p.methods[n].name} · 实验结果已失效`);
      return;
    }
    if (wasResolved) state.decision[p.id] = n;
    addLog('hub', wasResolved ? `主方案调整为「${p.methods[n].name}」并同步记录` : `方法对比聚焦：${p.methods[n].name}`);
    persistState();
    renderModel({ keepRadar: true });
    if (wasResolved) showToast(`主方案已切换 · ${p.methods[n].name}`);
  }

  function resolveLocalDecision() {
    if (live()) return mutate(async () => {
      await api.select(state.problemId);
      const snap = await api.snapshot(state.problemId);
      await api.resolve(state.problemId, snap.decision.decision_id, currentProblem().methods[methodIndex(state.problemId)].name);
    });
    const p = currentProblem();
    const idx = methodIndex(p.id);
    if (hasDecision(p.id)) return;
    state.decision[p.id] = idx;
    addLog('hub', `你拍板：锁定「${p.methods[idx].name}」为主方案`);
    addLog('executor', '收到派单，开始搭建基线并补齐误差分析');
    persistState();
    renderModel({ keepRadar: true });
    showToast(`已拍板并派单 · ${p.methods[idx].name}`);
  }

  function changeDecision() {
    if (live()) {
      if (state.backend.deliverable && !confirm('重新拍板将清除当前题目的任务、成果、论文和审稿。继续？')) return;
      return mutate(() => api.method(state.problemId, methodIndex(state.problemId), true));
    }
    const p = currentProblem();
    if (!hasDecision(p.id)) return;
    delete state.decision[p.id];
    addLog('hub', '重新打开方法决策，等待团队拍板');
    persistState();
    renderModel({ keepRadar: true });
    showToast('已重新打开决策 · 可选择其他路线');
    els.decisionPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function resolveLiveDecision(decisionId) {
    const liveDec = getLivePendingDecision();
    if (!liveDec) return;
    const options = Array.isArray(liveDec.options) ? liveDec.options : [];
    const chosen = state.liveDecisionChoice != null && options.includes(state.liveDecisionChoice)
      ? state.liveDecisionChoice
      : (options[state.backend.method_index] || liveDec.recommended || options[0] || '');
    showToast('正在检索历年题库…');
    await mutate(() => api.resolve(state.problemId, decisionId, chosen));

  }

  /* ------------------------------ task detail ------------------------------ */
  function openTaskDialog(taskId) {
    const info = getCurrentTasks();
    const task = info.tasks.find(t => t.task_id === taskId);
    if (!task) return;
    state.dialogTask = { task, local: info.local };
    const ag = agentRuntime(task.owner);
    const pct = Math.round(clamp(Number(task.progress) || 0, 0, 100));
    const label = STATUS_LABEL[task.status] || task.status;
    const events = (task.events || []).length
      ? `<ul class="td-events">${task.events.map(ev => `<li><time>${esc(ev.at || '—')}</time><span>${esc(ev.detail)}</span></li>`).join('')}</ul>`
      : '<p class="td-notes">暂无时间线记录。</p>';
    els.taskDialogBody.innerHTML = `
      <div class="td-meta" style="--accent:${ag.accent}">
        <span class="td-pill accent">${esc(ag.name)}</span>
        <span class="td-pill">${esc(task.task_id)}</span>
        <span class="td-pill">${esc(label)} · ${pct}%</span>
        ${info.local ? '<span class="td-pill">本机示例任务</span>' : '<span class="td-pill">本机任务</span>'}
      </div>
      <h3 id="taskDialogTitle">${esc(task.title)}</h3>
      <div class="td-progress" style="--accent:${ag.accent}"><i style="width:${pct}%"></i></div>
      <p class="td-notes">${esc(task.notes || '暂无补充说明。')}</p>
      <p class="td-events-title">时间线 / TIMELINE</p>
      ${events}`;
    let foot = '<button type="button" data-copy-task-brief>复制任务简报</button>';
    if ((!live() || task.owner !== 'advisor') && ['in_progress','review'].includes(task.status) && task.canAdvance !== false) {
      const nextLabel = task.status !== 'in_progress' ? '标记完成' : '推进到评审';
      foot += `<button type="button" class="primary" data-advance-task="${esc(task.task_id)}">${nextLabel} →</button>`;
    }
    foot += '<button type="button" data-close-dialog>关闭</button>';
    els.taskDialogFoot.innerHTML = foot;
    els.taskDialog.showModal();
  }

  function advanceTask(taskId) {
    const info = getCurrentTasks();
    const task = info.tasks.find(t => t.task_id === taskId);
    if (live() && task) {
      if (task.status === 'in_progress') showToast(task.owner === 'executor' ? '正在生成建模方案…' : '正在生成程序…');
      const expected = task.status;
      els.taskDialog.close();
      return mutate(() => api.advance(state.problemId, taskId, expected));
    }
    if (!task || !task.baseId) return;
    const next = task.status === 'in_progress' ? 'review' : (task.status === 'review' ? 'done' : null);
    if (!next) return;
    const p = currentProblem();
    state.taskOps[p.id] = state.taskOps[p.id] || {};
    state.taskOps[p.id][task.baseId] = { status: next, progress: next === 'done' ? 100 : Math.max(92, Number(task.progress) || 0) };
    addLog(task.owner, `任务「${task.title.slice(0, 24)}${task.title.length > 24 ? '…' : ''}」推进至 ${STATUS_LABEL[next]}`);
    persistState();
    els.taskDialog.close();
    renderModel({ keepRadar: true });
    showToast(next === 'done' ? '任务已完成 · 进度已更新' : '任务已进入评审 · 进度已更新');
  }

  /* ================================================================
     PAPER VIEW
     ================================================================ */
  function countWords(text) {
    const s = String(text || '');
    const en = (s.match(/[A-Za-z0-9]+(?:['’\-][A-Za-z0-9]+)*/g) || []).length;
    const zh = (s.match(/[\u4e00-\u9fff]/g) || []).length;
    return en + Math.round(zh / 2);
  }
  function getPaperSections() { return $$('.paper-section', els.paperSheet); }
  function findSection(id) { return els.paperSheet.querySelector(`.paper-section[data-section="${id}"]`); }
  function seedForProblem(p) { return p.id === 'C' ? D.buildCPaper() : D.buildLitePaper(p); }

  function applyPaperFontSize() {
    els.paperSheet.style.setProperty('--paper-font-size', `${state.paperFontSize}px`);
    const px = state.paperFontSize;
    $$('#exportDialog input[name="paperFont"]').forEach(r => { r.checked = FONT_PX[r.value] === px; });
    $$('#exportDialog input[name="paperSize"]').forEach(r => { r.checked = r.value === state.paperSize; });
  }

  function applyPrintStyle() {
    let style = document.getElementById('printStyle');
    if (!style) {
      style = document.createElement('style');
      style.id = 'printStyle';
      document.head.appendChild(style);
    }
    style.textContent = state.paperSize === 'a4'
      ? '@page { size: A4 portrait; margin: 18mm 17mm; }'
      : '@page { size: Letter portrait; margin: 0.72in 0.78in; }';
  }

  function setSaveIndicator(text, saving) {
    els.saveState.textContent = text;
    els.saveDot.classList.toggle('is-saving', !!saving);
  }

  function sanitizePaperHtml(html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html || '');
    const blocked = new Set(['SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'STYLE', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'BASE']);
    const walk = node => {
      for (const child of [...node.children]) {
        if (blocked.has(child.tagName)) { child.remove(); continue; }
        for (const attr of [...child.attributes]) {
          const name = attr.name.toLowerCase();
          if (name.startsWith('on')) { child.removeAttribute(attr.name); continue; }
          if (name === 'style' && /url\(|expression\s*\(/i.test(attr.value)) { child.removeAttribute(attr.name); continue; }
          if ((name === 'href' || name === 'src' || name === 'xlink:href') && /^\s*(javascript:|vbscript:|data:text\/html)/i.test(attr.value)) child.removeAttribute(attr.name);
        }
        walk(child);
      }
    };
    walk(tpl.content);
    return tpl.innerHTML;
  }

  function reviewItemsForProblem(p) {
    if (live()) return state.backend.paper?.items || [];
    if (p.id === 'C') return D.REVIEW_ITEMS;
    return [
      { id: 'r1', severity: 'critical', sevLabel: 'CRITICAL', section: 'summary', sectionLabel: 'SUMMARY',
        title: '摘要缺少量化结论',
        detail: `评审找不到「${p.title}」的关键量化结果，摘要需要补一句可核验的结论。`,
        fixText: `Our baseline analysis of ${p.enName} shows a measurable improvement under the recommended strategy; the headline metric and ranking remain stable under the tested perturbations.` },
      { id: 'r2', severity: 'major', sevLabel: 'MAJOR', section: 'model', sectionLabel: 'MODEL',
        title: `关键风险没有处理：${p.risks[0]}`,
        detail: `建模部分需要明确说明「${p.risks[0]}」的来源、影响与处理方式。`,
        fixText: `We explicitly model ${p.risks[0]} and report its impact on the main results, including the assumption used to keep the analysis tractable.` },
      { id: 'r3', severity: 'minor', sevLabel: 'MINOR', section: 'sensitivity', sectionLabel: 'SENSITIVITY',
        title: `稳健性检验缺少：${p.risks[1]}`,
        detail: `建议补充针对「${p.risks[1]}」的敏感性检验，让结论更经得起追问。`,
        fixText: `We vary the parameters associated with ${p.risks[1]} and report whether the headline ranking or recommendation changes; the main conclusion remains stable across the tested range.` },
      { id: 'r4', severity: 'minor', sevLabel: 'MINOR', section: 'memo', sectionLabel: 'LETTER',
        title: '结论与建议还可以更具体',
        detail: '把建议改写成可执行的规则或触发条件，避免泛泛而谈。',
        fixText: 'We translate the findings into an actionable rule with explicit thresholds and review conditions, so the recommendation can be audited and updated.' }
    ];
  }

  function figuresForProblem(p) {
    if (!live() && p.id === 'C') return D.FIGURES;
    const d = live() ? state.backend.deliverable : (D.DELIVERABLES || {})[p.id];
    if (!d) return [];
    const max = Math.max(1, ...d.chart.values);
    const bars = d.chart.labels.map((label, i) => {
      const h = Math.round((d.chart.values[i] / max) * 78) + 8;
      const x = 54 + i * 96;
      return `<rect x="${x}" y="${150 - h}" width="44" height="${h}" rx="4" fill="#1f5a56"/><text x="${x + 22}" y="${142 - h}" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" font-weight="700" fill="#2b271f">${d.chart.values[i]}</text><text x="${x + 22}" y="166" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" fill="#5f574b">${esc(label)}</text>`;
    }).join('');
    const barSvg = () => `<svg viewBox="0 0 460 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(p.title)}: ${esc(d.chart.title)}"><rect width="460" height="200" fill="#fffefb"/><text x="20" y="24" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="#2b271f">${esc(d.chart.title)}</text><line x1="44" y1="160" x2="430" y2="160" stroke="#d8d2c4" stroke-width="1"/>${bars}</svg>`;
    const metricSvg = () => {
      const items = d.metrics.map(([label, value], i) => `<g transform="translate(20 ${40 + i * 38})"><text x="0" y="14" font-family="Arial, sans-serif" font-size="10" fill="#5f574b">${label}</text><text x="220" y="14" text-anchor="end" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#1f5a56">${value}</text><line x1="0" y1="24" x2="220" y2="24" stroke="#ece7dc"/></g>`).join('');
      return `<svg viewBox="0 0 440 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(p.title)}: key metrics"><rect width="440" height="200" fill="#fffefb"/><text x="20" y="22" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="#2b271f">Key results</text>${items}</svg>`;
    };
    return [
      { id: 'pfig1', no: 1, section: 'results', title: `图 1 · ${d.chart.title}`, short: d.chart.title, desc: d.finding, caption: `${d.chart.title} for ${esc(p.enName)}.`, svg: barSvg },
      { id: 'pfig2', no: 2, section: 'results', title: '图 2 · 关键指标', short: '关键指标', desc: d.finding, caption: `Key metrics for ${esc(p.title)}.`, svg: metricSvg }
    ];
  }

  function loadPaperForProblem(pid) {
    const p = PROBLEMS.find(x => x.id === pid);
    if (!p) return;
    REVIEW_ITEMS = reviewItemsForProblem(p);
    FIGURES = figuresForProblem(p);
    dirty = conflict = false;
    revision = state.backend?.paper.updated_at ?? null;
    state.paperProblem = pid;
    state.paperLoaded = false;
    state.paperResolved = [];
    state.activeSection = 'summary';
    state.activeRange = null;
    state.lastEditable = null;
    hideSelToolbar();
    clearTimeout(state.saveTimer);
    clearTimeout(state.statsTimer);

    const saved = live() ? state.backend.paper : readLS(DRAFT_PREFIX + pid, null);
    if (saved && typeof saved.html === 'string' && saved.html.trim()) {
      if (live()) {
        const template = document.createElement('template');
        template.innerHTML = saved.html;
        for (const node of template.content.querySelectorAll('*')) {
          if (!/^(SECTION|P|DIV|H[1-6]|SPAN|BR|B|I|U|EM|STRONG|SUP|SUB|UL|OL|LI|BLOCKQUOTE|TABLE|TBODY|TR|TD|TH|THEAD|FIGURE|FIGCAPTION|FONT)$/.test(node.tagName)) {
            node.replaceWith(node.textContent);
            continue;
          }
          for (const attr of [...node.attributes]) {
            if (!/^(class|contenteditable|data-(section|title|review-fix|scribe-insert|edit|figure))$/.test(attr.name)) node.removeAttribute(attr.name);
          }
        }
        for (const node of template.content.querySelectorAll('figure[data-figure]')) {
          const fig = FIGURES.find(f => f.id === node.dataset.figure);
          if (fig) node.outerHTML = D.figureMarkup(fig);
          else node.remove();
        }
        els.paperSheet.replaceChildren(template.content);
      } else els.paperSheet.innerHTML = sanitizePaperHtml(saved.html);
      state.paperResolved = Array.isArray(saved.resolved) ? saved.resolved.filter(id => REVIEW_ITEMS.some(r => r.id === id)) : [];
      state.paperFontSize = [14, 15.5, 17].includes(Number(saved.fontSize)) ? Number(saved.fontSize) : 15.5;
      state.paperSize = saved.paperSize === 'a4' ? 'a4' : 'letter';
    } else {
      els.paperSheet.innerHTML = seedForProblem(p);
      state.paperResolved = [];
      state.paperFontSize = 15.5;
      state.paperSize = 'letter';
    }
    applyPaperFontSize();
    applyPrintStyle();

    els.paperDraftTag.textContent = sim() ? '模拟稿 · '+pid : live() ? "PROBLEM " + pid + " · DRAFT" : `PROBLEM ${p.id} · DRAFT 0${p.id === 'C' ? 3 : 1}`;
    els.paperDraftTitle.textContent = p.paperShort;
    els.paperDraftSub.textContent = live() ? "MCM/ICM · " + (p.year || pid) : 'MCM/ICM 2027 · Team # 2701234';
    els.paperCrumbProblem.textContent = `Problem ${p.id}`;

    const sections = getPaperSections();
    state.activeSection = sections[0]?.dataset.section || 'summary';
    state.paperLoaded = true;
    renderOutline();
    renderCopilot();
    refreshPaperStats();
    baseline = JSON.stringify(draft());
    setSaveIndicator(live() ? (revision ? '已同步' : '新草稿') : '本机草稿', false);
    els.paperScroll.scrollTop = 0;
  }

  function draft() {
    const clone = els.paperSheet.cloneNode(true);
    clone.querySelectorAll('.is-flash').forEach(el => el.classList.remove('is-flash'));
    if (live()) clone.querySelectorAll('figure[data-figure] svg').forEach(el => el.remove());
    return {html: clone.innerHTML, resolved: REVIEW_ITEMS.filter(r => isReviewApplied(r.id)).map(r => r.id),
      fontSize: state.paperFontSize, paperSize: state.paperSize};
  }

  async function saveDraft() {
    clearTimeout(state.saveTimer);
    state.saveTimer = 0;
    if (!state.paperLoaded) return true;
    if (!live()) {
      const ok = writeLS(DRAFT_PREFIX + state.paperProblem, {...draft(), updatedAt: Date.now()});
      setSaveIndicator(ok ? '本机已保存 ' + nowHM() : '本机保存失败', false);
      return ok;
    }
    if (conflict) return false;
    if (saving) return saving;
    dirty = JSON.stringify(draft()) !== baseline;
    if (!dirty) { setSaveIndicator('已同步', false); return true; }
    saving = (async () => {
      try {
        while (dirty) {
          setSaveIndicator('保存中…', true);
          const value = draft();
          epoch++;
          const result = await api.save(state.paperProblem, value, revision);
          revision = result.updated_at;
          Object.assign(state.backend.paper, value, {updated_at: revision});
          baseline = JSON.stringify(value);
          dirty = JSON.stringify(draft()) !== baseline;
        }
        setSaveIndicator('已保存 ' + nowHM(), false);
        return true;
      } catch (e) {
        conflict = e.status === 409;
        setSaveIndicator(conflict ? '版本冲突 · 请导出副本' : '未保存 · 请重试', false);
        showToast(e.message);
        return false;
      } finally { saving = null; }
    })();
    return saving;
  }

  function scheduleSave() {
    if (!state.paperLoaded) return;
    if (live()) dirty = true;
    if (conflict) return;
    setSaveIndicator('保存中…', true);
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(() => { state.saveTimer = 0; saveDraft(true); }, 520);
    clearTimeout(state.statsTimer);
    state.statsTimer = setTimeout(() => refreshPaperStats(), 170);
  }

  function renderOutline() {
    const sections = getPaperSections();
    if (!sections.length) { els.paperOutline.innerHTML = ''; return; }
    els.paperOutline.innerHTML = sections.map((sec, i) => {
      const id = sec.dataset.section || `sec-${i}`;
      const title = sec.dataset.title || $('.paper-h2', sec)?.textContent || 'Section';
      const wc = countWords(sec.textContent);
      return `
        <button type="button" class="outline-item" data-outline-section="${esc(id)}" aria-current="${id === state.activeSection}">
          <span class="oi-num">${pad2(i + 1)}</span>
          <span class="oi-name">${esc(title)}</span>
          <span class="oi-check">${wc > 24 ? '✓' : '·'}</span>
        </button>`;
    }).join('');
  }

  function updateOutlineActive() {
    $$('.outline-item', els.paperOutline).forEach(btn => {
      btn.setAttribute('aria-current', String(btn.dataset.outlineSection === state.activeSection));
    });
  }

  function refreshPaperStats() {
    if (!state.paperLoaded) return;
    const sections = getPaperSections();
    const words = countWords(els.paperSheet.textContent);
    const figures = $$('.paper-figure', els.paperSheet).length;
    const tables = $$('.paper-table-wrap', els.paperSheet).length;
    const pages = Math.max(1, Math.ceil(words / 430) + Math.ceil(figures / 2) + (tables >= 3 ? 1 : 0));
    state.paperStats = { words, figures, tables, pages };
    els.pageCount.textContent = `≈ ${pages}`;
    els.pageBudgetBar.style.width = `${Math.min(100, (pages / 25) * 100)}%`;
    for (const sec of sections) {
      const btn = $(`[data-outline-section="${sec.dataset.section}"]`, els.paperOutline);
      const check = btn?.querySelector('.oi-check');
      if (check) check.textContent = countWords(sec.textContent) > 24 ? '✓' : '·';
    }
    if (els.exportDialog.open) updateExportStats();
  }

  function updateExportStats() {
    const { words, pages, figures, tables } = state.paperStats;
    els.exportStats.innerHTML = `
      <div class="ex-stat"><span>预估页数</span><b>≈ ${pages} 页</b></div>
      <div class="ex-stat"><span>估算字数</span><b>${words.toLocaleString('en-US')} words</b></div>
      <div class="ex-stat"><span>图表</span><b>${figures} 图 · ${tables} 表</b></div>
      <div class="ex-stat"><span>摘要页</span><b>自动单独起页</b></div>`;
  }

  function isReviewApplied(id) { return !!els.paperSheet.querySelector(`[data-review-fix="${id}"]`); }

  function renderArtifacts() {
    const a = state.backend?.artifacts;
    if (!a) return '';
    const editable = live() && state.backendMode === 'live' && !!state.problemId;
    const text = (role, name, value) => {
      if (!value) return '';
      if (!editable) return `<details class="dp-code"><summary>${name}</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(value)}</pre></details>`;
      if (editingArtifact === role) {
        return `<div class="artifact-editor">
          <div class="artifact-editor-head"><span>${name} · 修改中</span><span><button type="button" class="btn-ink-sm" data-save-artifact="${role}">保存修改</button><button type="button" class="btn-line-sm" data-cancel-artifact="1">取消</button></span></div>
          <textarea id="artifactEditor" spellcheck="false" rows="${role === 'coder' ? 12 : 7}">${esc(value)}</textarea>
        </div>`;
      }
      return `<div class="artifact-block">
        <div class="artifact-bar"><span class="artifact-bar-name">${name}</span><button type="button" class="artifact-edit-btn" data-edit-artifact="${role}">修改</button></div>
        <details class="dp-code"><summary>${role === 'coder' ? '查看源码' : '查看内容'}</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(value)}</pre></details>
      </div>`;
    };
    const links = (a.hub?.sources || []).map(t => `<a href="${esc(t.official)}" target="_blank" rel="noopener noreferrer">${esc(t.id)} · ${esc(t.title)} ↗</a>`).join('　');
    const hub = a.hub ? `<div class="dp-finding"><b>历年题库 · 资料简报</b>${editable ? ' <button type="button" class="artifact-edit-btn" data-edit-artifact="hub">修改</button>' : ''}
      ${editingArtifact === 'hub' ? `<div class="artifact-editor"><textarea id="artifactEditor" spellcheck="false" rows="4">${esc(a.hub.brief || '')}</textarea><div class="artifact-editor-head"><span>资料简报 · 修改中</span><span><button type="button" class="btn-ink-sm" data-save-artifact="hub">保存修改</button><button type="button" class="btn-line-sm" data-cancel-artifact="1">取消</button></span></div></div>` : `<p>${esc(a.hub.brief)}</p>`}${links}</div>` : '';
    return hub + text('executor', '模型与验证方案', a.executor) +
      text('coder', sim() ? '本地情景脚本' : 'Python 源码（已检查语法，未运行）', a.coder);
  }

  async function saveArtifact(role) {
    const ta = $('#artifactEditor');
    if (!ta) return;
    const text = ta.value.trim();
    if (!text) { showToast('内容不能为空'); return; }
    try {
      await api.updateArtifact(state.problemId, role, text);
      editingArtifact = null;
      const data = await api.snapshot();
      if (data.is_demo) throw new Error('工作区已变化，请刷新');
      accept(data, 'live');
      showToast('已保存修改，团队成员都能看到');
    } catch (e) { showToast(e.message || '保存失败'); }
  }

  function renderDeliverable() {
    if (!els.deliverablePanel) return;
    if (state.view !== 'model' || !hasProblem() || !['topic', 'method', 'build'].includes(state.taskId)) {
      els.deliverablePanel.innerHTML = '';
      return;
    }
    const p = currentProblem();
    const idx = methodIndex(p.id);
    const m = p.methods[idx] || p.methods[0];
    if (state.taskId === 'topic') {
      els.deliverablePanel.innerHTML = `
        <div class="dp-head"><span class="dp-kicker">交付成果 · 01</span><h3>拆题简报</h3><span class="dp-badge">已生成</span></div>
        <div class="dp-brief">
          <article><span>核心矛盾</span><p>${esc(p.tension)}</p></article>
          <article><span>关键假设</span><p>${esc(p.assumptionBrief)}</p></article>
          <article><span>求解路径</span><p>${esc(p.solveBrief)}</p></article>
          <article><span>稳健性检验</span><p>${esc(p.robustBrief)}</p></article>
        </div>
        <div class="dp-risks"><span>主要风险</span>${p.risks.map(r => `<em>${esc(r)}</em>`).join('')}</div>`;
      return;
    }
    if (state.taskId === 'method') {
      if (!hasDecision(p.id)) { els.deliverablePanel.innerHTML = ''; return; }
      els.deliverablePanel.innerHTML = `
        <div class="dp-head"><span class="dp-kicker">交付成果 · 02</span><h3>方法决策纪要</h3><span class="dp-badge">已锁定</span></div>
        <div class="dp-method">
          <div><span>锁定路线</span><strong>${esc(m.name)}</strong><p>${esc(m.formulaNote)}</p><div class="dp-tags">${m.tags.map(t => `<em>${esc(t)}</em>`).join('')}</div></div>
          <div class="dp-formula-box"><span>三维评分</span><div class="dp-scores">${(m.bars || []).map((v, i) => `<div><em>${['创新性', '可解释性', '落地性'][i] || '评分' + (i + 1)}</em><span class="dp-score-bar"><i style="width:${v}%"></i></span><b>${v}</b></div>`).join('')}</div></div>
        </div>${renderArtifacts()}`;
      return;
    }
    if (state.taskId === 'build') {
      const d = live() ? state.backend.deliverable : (D.DELIVERABLES || {})[p.id];
      if (!d) {
        const status = state.backend?.generation;
        const text = status === 'failed' ? '计算失败' : status === 'running' || busy ? '处理中…' : '等待两项任务完成';
        els.deliverablePanel.innerHTML = live() ? `<div class="dp-pending">${text}
          ${['failed','running'].includes(status) ? '<button class="btn-ink-sm" data-retry>重试</button>' : ''}</div>${renderArtifacts()}`
          : p.generated ? '<div class="dp-pending">离线演示不运行情景实验；启动本地服务或团队版后可计算生成结果表与图表。</div>' : '';
        return;
      }
      const info = getCurrentTasks();
      const execTask = info.tasks.find(t => t.owner === 'executor');
      const coderTask = info.tasks.find(t => t.owner === 'coder');
      const done = !!(execTask && execTask.status === 'done' && coderTask && coderTask.status === 'done');
      if (!done) {
        const running = (execTask && execTask.status === 'in_progress') || (coderTask && coderTask.status === 'in_progress');
        els.deliverablePanel.innerHTML = `<div class="dp-head"><span class="dp-kicker">交付成果 · 03</span><h3>实验结果</h3><span class="dp-badge">生成中</span></div>
          <div class="dp-pending">${running ? '正在运行建模师与程序员的实验任务，完成两项任务后生成结果表与图表。' : '等待上一任务完成。'}</div>`;
        return;
      }
      const badge = '已完成';
      const max = Math.max(1, ...d.chart.values);
      els.deliverablePanel.innerHTML = `
        <div class="dp-head"><span class="dp-kicker">交付成果 · 03</span><h3>实验结果</h3><span class="dp-badge">${badge}</span></div>
        <p class="dp-finding"><b>${esc(m.name)}</b> · ${esc(d.finding)}</p>
        <div class="dp-metrics">${d.metrics.map(([label, value, note]) => `<div class="dp-metric"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note)}</small></div>`).join('')}</div>
        <div class="dp-two">
          <div class="dp-block"><h4>${esc(d.table.title)}</h4><table class="dp-table"><thead><tr>${d.table.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.table.rows.map(row => `<tr>${row.map(cell => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
          <div class="dp-block"><h4>${esc(d.chart.title)}</h4><div class="dp-chart">${d.chart.labels.map((label, i) => `<div class="dp-chart-col"><b>${esc(d.chart.values[i])}</b><i style="height:${Math.max(6, Math.round(d.chart.values[i] / max * 82))}px"></i><span>${esc(label)}</span></div>`).join('')}</div></div>
        </div>
        <div class="dp-code"><div class="dp-code-head"><span>${esc(d.code.file)}</span><span>${live() ? '本地情景计算 · 复现代码' : '复现代码'}</span></div><pre>${d.code.lines.map(line => esc(line)).join('\n')}</pre></div>${renderArtifacts()}`;
    }
  }

  function renderPaperTask() {
    if (!els.paperReviewTask) return;
    if (!hasProblem()) {
      els.paperReviewTask.innerHTML = `<div class="prt-top"><span>STEP 4 · REVIEW &amp; MANUSCRIPT</span><span class="prt-status">等待选题</span></div>
        <p class="prt-title">先完成第 1 步：选一道题，再进入论文阁。</p>
        <div class="prt-actions"><button type="button" class="prt-btn" data-paper-task-open="hub">去任务总览 →</button></div>`;
      return;
    }
    const info = getCurrentTasks();
    const task = info.tasks.find(t => t.owner === 'advisor');
    const flow = getFlowState();
    if (!task) { els.paperReviewTask.innerHTML = ''; return; }
    const pct = Math.round(clamp(Number(task.progress) || 0, 0, 100));
    const label = STATUS_LABEL[task.status] || task.status;
    let actions = '';
    if (live()) {
      actions = task.status === 'done' ? '<span class="prt-done">审稿已完成</span>'
        : task.canAdvance === false ? `<span class="prt-wait">由 ${esc((task.assignees || []).join('、') || '审稿官')} 提交审稿</span>`
        : '<button type="button" class="prt-btn" data-review-run>开始审稿</button>';
    } else if (info.local && (task.status === 'review' || task.status === 'in_progress')) {
      const nextLabel = task.status === 'in_progress' ? '推进到评审' : '标记审稿完成';
      actions = `<button type="button" class="prt-btn" data-advance-paper-task="1">${nextLabel} →</button><button type="button" class="prt-btn ghost" data-reject-paper-task="1">退回修改</button>`;
    } else if (task.status === 'done') {
      actions = '<span class="prt-done">✓ 审稿已完成，可以检查正文并导出 PDF</span><button type="button" class="prt-btn ghost" data-reject-paper-task="1">退回修改</button>';
    } else if (flow.steps[2].status !== 'done') {
      actions = '<button type="button" class="prt-btn" data-paper-task-open="build">先完成任务 3：实现与实验 →</button>';
    } else {
      actions = '<span class="prt-wait">等待审稿官接手…</span>';
    }
    els.paperReviewTask.innerHTML = `<div class="prt-top"><span>STEP 4 · REVIEW &amp; MANUSCRIPT</span><span class="prt-status">${esc(label)}</span></div>
      <p class="prt-title">${esc(task.title)}</p>
      <div class="prt-meta"><span>审稿官</span><span class="prt-bar"><i style="width:${pct}%"></i></span><b>${pct}%</b></div>
      <div class="prt-actions">${actions}</div>`;
  }

  function renderCopilot() {
    if (!state.paperLoaded) return;
    renderPaperTask();
    state.paperResolved = REVIEW_ITEMS.filter(r => isReviewApplied(r.id)).map(r => r.id);
    const resolvedCount = state.paperResolved.length;
    const score = live() ? state.backend.paper.score : Math.min(98, 86 + resolvedCount * 3);
    els.reviewScore.textContent = String(score ?? '—');
    els.reviewScoreArc.style.strokeDashoffset = String(100 - score);
    els.reviewScoreArc.style.stroke = resolvedCount === REVIEW_ITEMS.length ? '#2c7a58' : '#1c1a17';
    const remaining = REVIEW_ITEMS.length - resolvedCount;
    els.reviewBadge.textContent = live() && score == null ? '—' : remaining > 0 ? String(remaining) : '✓';
    $$('.copilot-tabs [data-copilot-tab]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.copilotTab === state.activeCopilotTab));
    });

    if (state.activeCopilotTab === 'review') {
      const reviewIntro = sim() ? '模拟审稿 · 检查章节、数值、适用范围与验证方案。修改后重新审稿更新评分。'
        : '提交当前正文审稿，评分以最近一次审稿为准。';
      let html = live() ? `<p class="copilot-intro">${reviewIntro}</p><button class="btn-ink-sm" data-review-run ` + (generating ? 'disabled>处理中…' : '>开始审稿') + '</button>' : '<p class="copilot-intro">演示模式 · 审稿官评审已通读摘要与模型。逐条采纳后，评分与页数会实时更新。</p>';
      html += REVIEW_ITEMS.map(item => {
        const done = isReviewApplied(item.id);
        return `
          <article class="review-card" data-resolved="${done}">
            <div class="review-top">
              <span class="sev-badge sev-${item.severity}">${esc(item.sevLabel)}</span>
              <span class="review-sec">${esc(item.sectionLabel)}</span>
            </div>
            <h4>${esc(item.title)}</h4>
            <p>${esc(item.detail)}</p>
            <div class="review-actions">
              ${done
                ? `<button type="button" class="btn-line-sm" data-fix-toggle="${item.id}" data-fix-resolve="0">撤销采纳</button><span class="review-done">✓ 已写入正文</span>`
                : `<button type="button" class="btn-ink-sm" data-fix-toggle="${item.id}" data-fix-resolve="1">采纳建议</button>`}
              <button type="button" class="btn-line-sm" data-focus-section="${esc(item.section)}">定位</button>
            </div>
          </article>`;
      }).join('');
      els.copilotBody.innerHTML = html;
      return;
    }

    if (state.activeCopilotTab === 'scribe') {
      const sections = getPaperSections();
      const stats = sections.map(sec => ({
        id: sec.dataset.section || '',
        title: sec.dataset.title || $('.paper-h2', sec)?.textContent || 'Section',
        wc: countWords(sec.textContent)
      }));
      const maxWc = Math.max(1, ...stats.map(s => s.wc));
      const tip = SCRIBE[state.activeSection] || SCRIBE._default;
      const activeMeta = stats.find(s => s.id === state.activeSection) || stats[0];
      let html = `<div class="scribe-progress"><h4>章节写作进度</h4>${stats.map(s => `
        <div class="scribe-row"><span>${esc(s.title)}</span><div class="sb"><i style="width:${Math.max(4, Math.round((s.wc / maxWc) * 100))}%"></i></div><b>${s.wc}w</b></div>`).join('')}</div>`;
      html += live() ? '<div class="scribe-tip"><h4>续写当前章节</h4><p>根据当前章节与实验资料续写。</p><button class="btn-ink-sm" data-insert-continuation ' + (generating ? 'disabled>生成中…' : '>续写当前章节') + '</button></div>' : `
        <div class="scribe-tip">
          <span class="tip-kicker">当前焦点 · ${esc(activeMeta ? activeMeta.title : 'Summary')}</span>
          <h4>续写建议</h4>
          <p>${esc(tip.tip)}</p>
          <div class="cont-text">${esc(tip.cont)}</div>
          <button type="button" class="btn-ink-sm" data-insert-continuation="1">插入续写段落到本节</button>
        </div>
        <p class="copilot-intro">划选正文可使用规则化「润色 / 扩写 / 精简」。</p>`;
      els.copilotBody.innerHTML = html;
      return;
    }
    if (live() && !FIGURES.length) {
      els.copilotBody.innerHTML = '<p class="copilot-intro">暂无实验图表。示例图表仅在演示模式提供。</p>';
      return;
    }

    // figures
    let html = '<p class="copilot-intro">图表由建模师生成，可直接定位或插入正文；打印时保持矢量清晰。</p>';
    html += FIGURES.map(fig => {
      const exists = !!els.paperSheet.querySelector(`[data-figure="${fig.id}"]`);
      return `
        <article class="fig-card">
          <div class="fig-preview">${fig.svg()}</div>
          <h4>${esc(fig.title)}</h4>
          <p>${esc(fig.desc)}</p>
          <div class="fig-actions">
            <button type="button" class="btn-line-sm" data-focus-section="${esc(fig.section)}">定位章节</button>
            ${exists ? '<span class="review-done">✓ 已插入正文</span>' : `<button type="button" class="btn-ink-sm" data-insert-figure="${fig.id}">插入正文</button>`}
          </div>
        </article>`;
    }).join('');
    els.copilotBody.innerHTML = html;
  }

  function hideSelToolbar(clearRange = true) {
    els.selToolbar.hidden = true;
    els.selToolbar.classList.remove('below');
    if (clearRange) state.activeRange = null;
  }

  function focusSection(id, opts = {}) {
    const sec = findSection(id);
    if (!sec) return;
    state.activeSection = id;
    updateOutlineActive();
    if (opts.flash !== false) {
      sec.classList.remove('is-flash');
      void sec.offsetWidth;
      sec.classList.add('is-flash');
      setTimeout(() => sec.classList.remove('is-flash'), 1650);
    }
    if (opts.scroll !== false) {
      try { sec.scrollIntoView({ behavior: opts.smooth === false ? 'auto' : 'smooth', block: 'start' }); }
      catch { sec.scrollIntoView(); }
    }
    if (state.activeCopilotTab === 'scribe') {
      // Update the tip only when the focus change came from outside the copilot itself.
      if (!opts.fromCopilot) renderCopilot();
    }
  }

  function toggleReviewFix(id, resolve) {
    const item = REVIEW_ITEMS.find(r => r.id === id);
    if (!item) return;
    const sec = findSection(item.section);
    const body = sec?.querySelector('.paper-body');
    if (!body && resolve) return showToast('找不到对应章节');
    if (resolve) {
      if (body && !body.querySelector(`[data-review-fix="${id}"]`)) {
        const p = document.createElement('p');
        p.dataset.reviewFix = id;
        p.textContent = item.fixText;
        body.appendChild(p);
      }
      if (!state.paperResolved.includes(id)) state.paperResolved.push(id);
      focusSection(item.section, { smooth: true });
      showToast('已采纳审稿官建议');
    } else {
      $$(`[data-review-fix="${id}"]`, els.paperSheet).forEach(el => el.remove());
      state.paperResolved = state.paperResolved.filter(x => x !== id);
      showToast('已撤销该条建议');
    }
    renderCopilot();
    refreshPaperStats();
    saveDraft(true);
  }
  async function generate(work) {
    if (generating || busy || conflict || state.backendMode !== 'live') return showToast('请先确认连接和草稿状态');
    generating = true;
    epoch++;
    const buttons = $$('#selToolbar button, #continueBtn, #copilotBody button');
    buttons.forEach(el => el.disabled = true);
    renderAgents();
    renderCopilot();
    showToast('模型处理中…');
    try {
      await work();
    } catch (e) {
      showToast(e.message);
    } finally {
      generating = false;
      buttons.forEach(el => el.disabled = false);
      renderAgents();
      renderCopilot();
    }
  }

  function runReview() {
    return generate(async () => {
      if (!await saveDraft()) return;
      const result = await api.review(state.problemId, revision);
      if (dirty || saving) throw new Error('正文已修改，请重新审稿');
      revision = result.updated_at;
      REVIEW_ITEMS = result.items;
      Object.assign(state.backend.paper, {items: REVIEW_ITEMS, updated_at: revision, score: result.score});
      const snapshot = await api.snapshot();
      if (!dirty && !saving && !snapshot.is_demo) accept(snapshot, 'live');
      renderPaperTask();
      showToast('审稿完成');
    });
  }

  async function suggestion(action, section_id, body, text) {
    if (!await saveDraft()) throw new Error('请先保存草稿');
    const context = body.innerText;
    const value = await api.assist({action, base_updated_at: revision, problem_id: state.problemId, section_id,
      text: text ?? context, selection: text, context});
    if (!body.isConnected || body.innerText !== context || state.view !== 'paper')
      throw new Error('章节已变化，未写入建议');
    return value;
  }

  async function insertContinuation(online = false) {
    if (live() && !online) return generate(() => insertContinuation(true));
    if (!state.paperLoaded) return;
    const sid = state.activeSection;
    const sec = findSection(sid);
    const body = sec?.querySelector('.paper-body');
    if (!body) { showToast('当前焦点不在可写章节，请先点选正文'); return; }
    const tip = SCRIBE[sid] || SCRIBE._default;
    const p = document.createElement('p');
    p.dataset.scribeInsert = '1';
    p.textContent = live() ? await suggestion('continue', sid, body) : tip.cont;
    body.appendChild(p);
    state.lastEditable = body;
    focusSection(sid, { smooth: true, flash: true, fromCopilot: true });
    refreshPaperStats();
    saveDraft(true);
    showToast('已把续写段落插入到本节末尾');
  }

  function insertFigure(figId) {
    const fig = FIGURES.find(f => f.id === figId);
    if (!fig) return;
    const sec = findSection(fig.section);
    const body = sec?.querySelector('.paper-body');
    if (!body) { showToast('未找到可插入的章节'); return; }
    if (!body.querySelector(`[data-figure="${fig.id}"]`)) {
      body.insertAdjacentHTML('beforeend', D.figureMarkup(fig));
    }
    focusSection(fig.section, { smooth: true, flash: true, fromCopilot: true });
    renderCopilot();
    refreshPaperStats();
    saveDraft(true);
    showToast(`已插入 Figure ${fig.no} · ${fig.short}`);
  }

  /* ------------------------------ selection & AI micro-actions ------------------------------ */
  function updateSelectionToolbar() {
    if (state.view !== 'paper' || !state.paperLoaded) { hideSelToolbar(); return; }
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) { hideSelToolbar(); return; }
    const range = sel.getRangeAt(0);
    const node = range.commonAncestorContainer;
    const el = node.nodeType === 1 ? node : node.parentElement;
    const editable = el?.closest?.('#paperSheet [contenteditable="true"]');
    if (!editable || !els.paperSheet.contains(editable)) { hideSelToolbar(); return; }
    const text = sel.toString().trim();
    if (text.length < 4) { hideSelToolbar(); return; }
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) { hideSelToolbar(); return; }
    state.activeRange = range.cloneRange();
    state.lastEditable = editable;
    const below = rect.top < 96;
    els.selToolbar.classList.toggle('below', below);
    els.selToolbar.style.left = `${clamp(rect.left + rect.width / 2, 150, window.innerWidth - 150)}px`;
    els.selToolbar.style.top = below ? `${rect.bottom + 10}px` : `${rect.top - 9}px`;
    els.selToolbar.hidden = false;
  }

  function polishText(text) {
    let out = text;
    const rules = [
      [/\bIn order to\b/g, 'To'], [/\bdue to the fact that\b/gi, 'because'], [/\bit is worth noting that\s*/gi, 'Notably, '],
      [/\ba large number of\b/gi, 'numerous'], [/\bhas the ability to\b/gi, 'can'], [/\bin spite of the fact that\b/gi, 'although'],
      [/\bon the other hand\b/gi, 'by contrast'], [/\ba lot of\b/gi, 'substantial'], [/\bvery important\b/gi, 'central'],
      [/\bbig\b/gi, 'substantial'], [/\bget\b/gi, 'obtain'], [/\bshow that\b/gi, 'demonstrate that'], [/\bcan not\b/gi, 'cannot'],
      [/很多/g, '诸多'], [/但是/g, '然而'], [/所以/g, '因此'], [/而且/g, '并且'], [/可以看出/g, '表明'], [/非常重要的/g, '关键的'], [/越来越/g, '日益']
    ];
    for (const [re, rep] of rules) out = out.replace(re, rep);
    return out.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
  }

  function condenseText(text) {
    let out = text;
    const rules = [
      [/\bIt is worth noting that\s+/gi, ''], [/\bIt should be noted that\s+/gi, ''], [/\bIn other words,\s*/gi, ''],
      [/\bAs a matter of fact,\s*/gi, ''], [/\bvery\s+/gi, ''], [/\breally\s+/gi, ''], [/\bactually\s+/gi, ''], [/\bbasically\s+/gi, ''],
      [/值得注意的是[，,]\s*/g, ''], [/可以看出[，,]\s*/g, ''], [/实际上[，,]\s*/g, ''], [/非常/g, ''], [/十分/g, '']
    ];
    for (const [re, rep] of rules) out = out.replace(re, rep);
    return out.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
  }

  async function applyAiAction(action, online = false) {
    if (live() && !online) return generate(() => applyAiAction(action, true));
    const range = state.activeRange;
    if (!range || !state.lastEditable || !document.contains(range.commonAncestorContainer)) {
      hideSelToolbar();
      return;
    }
    const text = range.toString();
    if (!text.trim()) { hideSelToolbar(); return; }
    const section = state.lastEditable.closest('.paper-section')?.dataset.section || 'summary';
    let out = text;
    let msg = '';
    if (live()) {
      out = await suggestion(action, section, state.lastEditable, text);
      if (!els.paperSheet.contains(range.commonAncestorContainer) || range.toString() !== text)
        throw new Error('选区已变化，未修改原文');
      msg = '已应用建议';
    } else
    if (action === 'polish') {
      out = polishText(text);
      if (out === text) { showToast('这段表达已经很学术，未检测到可替换的口语表达'); hideSelToolbar(); return; }
      msg = '已润色选中文字（演示规则）';
    } else if (action === 'condense') {
      out = condenseText(text);
      if (out === text || !out.trim()) { showToast('没有发现可压缩的冗余表达'); hideSelToolbar(); return; }
      msg = '已精简选中文字';
    } else if (action === 'expand') {
      const tip = SCRIBE[section] || SCRIBE._default;
      out = `${text.replace(/\s+$/, '')} ${tip.cont}`;
      msg = '已扩写选中文字（演示续写）';
    } else {
      hideSelToolbar();
      return;
    }
    range.deleteContents();
    const tn = document.createTextNode(out);
    range.insertNode(tn);
    const next = document.createRange();
    next.setStartAfter(tn);
    next.collapse(true);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(next);
    hideSelToolbar();
    refreshPaperStats();
    scheduleSave();
    showToast(msg);
  }

  /* ------------------------------ formatting toolbar ------------------------------ */
  function placeCaretAtEnd(el) {
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function ensureEditable() {
    let ed = state.lastEditable;
    if (!ed || !els.paperSheet.contains(ed) || !ed.isContentEditable) {
      ed = $('.paper-body[contenteditable="true"]', els.paperSheet) || els.paperSheet;
      state.lastEditable = ed;
    }
    if (!ed.contains(document.activeElement)) {
      ed.focus();
      const sel = window.getSelection();
      const r = state.activeRange;
      if (r && document.contains(r.commonAncestorContainer) && ed.contains(r.commonAncestorContainer)) {
        sel.removeAllRanges();
        sel.addRange(r);
      } else if (sel.rangeCount === 0 || !ed.contains(sel.anchorNode)) {
        placeCaretAtEnd(ed);
      }
    }
    return ed;
  }

  function insertFormula() {
    if (!state.paperLoaded) return;
    hideSelToolbar(false);
    const ed = ensureEditable();
    const p = currentProblem();
    const m = p.methods[methodIndex(p.id)];
    const eq = document.createElement('div');
    eq.className = 'paper-equation';
    eq.setAttribute('contenteditable', 'false');
    const n = $$('.paper-equation', els.paperSheet).length + 1;
    eq.innerHTML = `<span>${formula(m)}</span><span class="eq-no">(${n})</span>`;
    const sel = window.getSelection();
    let anchor = null;
    if (sel.rangeCount) {
      const node = sel.getRangeAt(0).startContainer;
      if (ed.contains(node)) {
        const el = node.nodeType === 1 ? node : node.parentElement;
        anchor = el?.closest?.('p, li, h3, .paper-equation, .paper-figure, .paper-table-wrap');
        if (anchor && (!ed.contains(anchor) || anchor === ed)) anchor = null;
      }
    }
    if (anchor) anchor.insertAdjacentElement('afterend', eq);
    else ed.appendChild(eq);
    try { eq.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch { /* noop */ }
    refreshPaperStats();
    scheduleSave();
    showToast(`已插入核心公式 · ${m.name}`);
  }

  function handleFormat(format) {
    if (!state.paperLoaded) return;
    if (format === 'formula') { insertFormula(); return; }
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      showToast('先划选正文中的文字，再使用 B / I');
      return;
    }
    hideSelToolbar(false);
    ensureEditable();
    try { document.execCommand('styleWithCSS', false, false); } catch { /* noop */ }
    let ok = false;
    try { ok = document.execCommand(format, false, null); } catch { ok = false; }
    if (ok) {
      refreshPaperStats();
      scheduleSave();
    } else {
      showToast('当前浏览器未允许该格式操作');
    }
  }

  /* ------------------------------ export ------------------------------ */
  function openExportDialog() {
    if (!state.paperLoaded) return;
    saveDraft(true);
    refreshPaperStats();
    updateExportStats();
    applyPaperFontSize();
    applyPrintStyle();
    els.exportDialog.showModal();
  }

  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }

  function buildStandaloneHtml() {
    const p = currentProblem();
    const title = $('.paper-title', els.paperSheet)?.textContent?.trim() || p.paperShort;
    const clone = els.paperSheet.cloneNode(true);
    clone.querySelectorAll('.is-flash').forEach(el => el.classList.remove('is-flash'));
    clone.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
    const size = state.paperSize === 'a4' ? 'A4 portrait' : 'Letter portrait';
    const margin = state.paperSize === 'a4' ? '18mm 17mm' : '0.72in 0.78in';
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>@page { size: ${size}; margin: ${margin}; }${EXPORT_CSS}</style>
</head>
<body>
<article class="paper-sheet" data-problem="${p.id}" style="--paper-font-size:${state.paperFontSize}px">${clone.innerHTML}</article>
</body>
</html>`;
  }

  function downloadHtmlCopy() {
    saveDraft(true);
    const p = currentProblem();
    downloadBlob(`MCM-Studio-Problem-${p.id}-Draft.html`, buildStandaloneHtml(), 'text/html;charset=utf-8');
    showToast('已下载独立 HTML 副本 · 可直接打开或打印');
  }

  function printPaper() {
    saveDraft(true);
    applyPrintStyle();
    els.exportDialog.close();
    setTimeout(() => {
      try { window.print(); }
      catch { showToast('当前浏览器不支持直接打印，请使用浏览器菜单中的打印功能'); }
    }, 90);
  }

  /* ------------------------------ copilot tabs ------------------------------ */
  function setCopilotTab(tab) {
    if (!['review', 'scribe', 'figures'].includes(tab)) return;
    state.activeCopilotTab = tab;
    renderCopilot();
  }

  /* ------------------------------ save indicator helper ------------------------------ */
  function initializePaperDraftForCurrentProblem() {
    if (state.paperProblem !== state.problemId || !state.paperLoaded) loadPaperForProblem(state.problemId);
    else { renderOutline(); renderCopilot(); refreshPaperStats(); }
  }

  /* ================================================================
     VIEW SWITCHING & FIELD CANVAS
     ================================================================ */
  function setView(view, opts = {}) {
    let next = view === 'paper' ? 'paper' : view === 'agent' ? 'agent' : 'model';
    if (next === 'paper') {
      const blocked = paperBlockedReason();
      if (blocked) {
        showToast(blocked);
        next = 'model';
        const redirectTask = !hasProblem() ? 'topic' : (!hasDecision(state.problemId) ? 'method' : 'build');
        opts = { taskId: redirectTask, replace: true };
      }
    }
    if (next === 'model') {
      const requested = opts.taskId != null ? opts.taskId : (opts.keepTask ? state.taskId : 'hub');
      state.taskId = TASK_ORDER.includes(requested) ? requested : 'hub';
      if (!hasProblem() && state.taskId !== 'hub' && state.taskId !== 'topic') state.taskId = 'topic';
      else if (hasProblem() && state.taskId === 'build' && !hasDecision(state.problemId)) state.taskId = 'method';
    }
    if (next === 'agent') {
      const requested = opts.agentId || state.agentId;
      state.agentId = CREW_MAP[requested] ? requested : CREW_META[0].id;
    }
    if (state.view === 'model' && next !== 'model') state.modelScroll = window.scrollY || 0;
    if (state.view === 'paper' && next !== 'paper' && state.paperLoaded) saveDraft(true);
    state.view = next;
    document.body.dataset.view = next;
    document.documentElement.dataset.view = next;
    document.body.dataset.task = next === 'model' ? state.taskId : '';
    document.documentElement.dataset.task = next === 'model' ? state.taskId : '';
    els.modelView.hidden = next !== 'model';
    els.paperView.hidden = next !== 'paper';
    els.agentView.hidden = next !== 'agent';
    $$('.view-switch [data-view-btn]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.viewBtn === next)));
    els.viewSwitch.dataset.active = next;
    if (!opts.skipHash) {
      const target = next === 'paper' ? '#paper' : next === 'agent' ? `#agent/${state.agentId}` : state.taskId === 'hub' ? '#model' : `#task/${state.taskId}`;
      if (location.hash !== target) {
        if (opts.replace) history.replaceState(null, '', target);
        else history.pushState(null, '', target);
      }
    }
    document.title = next === 'model' && state.taskId !== 'hub'
      ? `${TASK_PAGES[state.taskId].title} · MCM Studio`
      : next === 'paper'
        ? '论文阁 · 审稿与成稿 · MCM Studio'
        : next === 'agent' && CREW_MAP[state.agentId]
          ? `${CREW_MAP[state.agentId].name} · MCM Studio`
          : 'MCM Studio · 美赛多智能体建模与论文工作台';

    if (next === 'paper') {
      stopField();
      hideSelToolbar();
      initializePaperDraftForCurrentProblem();
      window.scrollTo(0, 0);
    } else if (next === 'agent') {
      stopField();
      hideSelToolbar();
      renderAgentPage();
      window.scrollTo(0, 0);
    } else {
      renderModel({ keepRadar: true });
      if (state.taskId === 'topic') { fieldResize(); startField(); } else stopField();
      window.scrollTo(0, 0);
    }
  }

  function routeFromHash() {
    const taskMatch = /^#task\/([a-z]+)$/.exec(location.hash);
    const agentMatch = /^#agent\/([a-z]+)$/.exec(location.hash);
    const key = taskMatch && TASK_ORDER.includes(taskMatch[1]) ? taskMatch[1] : (agentMatch && AGENT_TASK[agentMatch[1]] ? AGENT_TASK[agentMatch[1]] : null);
    if (key) {
      if (key === 'review') { setView('paper', { skipHash: true }); return; }
      setView('model', { skipHash: true, taskId: key });
      return;
    }
    if (location.hash === '#paper') { setView('paper', { skipHash: true }); return; }
    setView('model', { skipHash: true });
  }

  const field = {
    canvas: null, ctx: null, w: 0, h: 0, dpr: 1, particles: [], raf: 0, reduce: false, ro: null, lineRaf: 0
  };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildFieldParticles() {
    const rng = mulberry32(1122);
    const count = clamp(Math.round((field.w * field.h) / 14500), 18, 56);
    field.particles = Array.from({ length: count }, () => ({
      cx: field.w * (0.1 + 0.8 * rng()),
      cy: field.h * (0.08 + 0.84 * rng()),
      ax: field.w * (0.035 + 0.13 * rng()),
      ay: field.h * (0.025 + 0.1 * rng()),
      phase: rng() * Math.PI * 2,
      speed: 0.00007 + 0.00012 * rng(),
      size: rng() > 0.86 ? 2.1 : 1 + rng() * 0.9,
      accent: rng() > 0.84
    }));
  }

  function drawField(t) {
    const ctx = field.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, field.w, field.h);
    const pts = [];
    for (const p of field.particles) {
      const a = p.phase + t * p.speed;
      pts.push({
        x: p.cx + Math.cos(a) * p.ax,
        y: p.cy + Math.sin(a * 1.27 + p.phase) * p.ay,
        size: p.size,
        accent: p.accent
      });
    }
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y;
        const d = Math.hypot(dx, dy);
        if (d < 112) {
          const alpha = (1 - d / 112) * 0.13;
          ctx.strokeStyle = pts[i].accent || pts[j].accent ? `rgba(215,255,63,${alpha * 1.2})` : `rgba(190,205,230,${alpha})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[j].x, pts[j].y);
          ctx.stroke();
        }
      }
    }
    for (const pt of pts) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fillStyle = pt.accent ? 'rgba(215,255,63,.82)' : 'rgba(205,214,230,.46)';
      ctx.fill();
      if (pt.accent) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size + 3.4, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(215,255,63,.22)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }
  }

  function fieldResize() {
    const c = field.canvas;
    if (!c || !field.ctx) return;
    const rect = c.parentElement.getBoundingClientRect();
    field.w = Math.max(1, rect.width);
    field.h = Math.max(1, rect.height);
    field.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    c.width = Math.round(field.w * field.dpr);
    c.height = Math.round(field.h * field.dpr);
    field.ctx.setTransform(field.dpr, 0, 0, field.dpr, 0, 0);
    buildFieldParticles();
    drawField(performance.now());
  }

  function initFieldCanvas() {
    field.canvas = els.fieldCanvas;
    if (!field.canvas) return;
    field.ctx = field.canvas.getContext('2d');
    field.reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    fieldResize();
    if (window.ResizeObserver) {
      field.ro = new ResizeObserver(() => fieldResize());
      field.ro.observe(field.canvas.parentElement);
    } else {
      window.addEventListener('resize', fieldResize);
    }
  }

  function startField() {
    if (!field.ctx) return;
    if (field.reduce || state.view !== 'model' || document.hidden) {
      drawField(performance.now());
      return;
    }
    if (field.raf) return;
    let last = 0;
    const loop = ts => {
      if (field.reduce || state.view !== 'model' || document.hidden) { field.raf = 0; return; }
      field.raf = requestAnimationFrame(loop);
      if (ts - last < 32) return;
      last = ts;
      drawField(ts);
    };
    field.raf = requestAnimationFrame(loop);
  }

  function stopField() {
    if (field.raf) {
      cancelAnimationFrame(field.raf);
      field.raf = 0;
    }
  }

  /* ================================================================
     BACKEND SYNC
     ================================================================ */
  function updateSourcePill() {
    const mode = state.backendMode;
    els.sourcePill.dataset.mode = mode;
    if (sim() && mode === 'live') {
      els.sourceText.textContent = location.pathname === '/try/' ? '访客模拟 · 请及时导出' : '五角色模拟';
      els.sourcePill.title = '本地规则与情景计算 · 无外部模型调用';
    } else if (mode === 'live') {
      els.sourceText.textContent = '实盘在线';
      els.sourcePill.title = '已连接本机 MCM Studio 实盘后端 · 点击重新检测';
    } else if (mode === 'demo') {
      els.sourceText.textContent = '演示数据';
      els.sourcePill.title = '已连接本机后端（演示模式）· 点击重新检测';
    } else {
      els.sourceText.textContent = '离线演示';
      els.sourcePill.title = '未检测到本机后端 · 当前使用离线示例内容 · 点击重新检测';
    }
  }

  function displaySource() {
    const online = live();
    const problem = currentProblem();
    $('#problemCount').textContent = PROBLEMS.length + (online ? ' 道赛题 · 后端题库' : ' 道示例赛题 · 已扫描');
    els.problemList.setAttribute('aria-label', online ? '赛题' : '示例赛题');
    const note = $('.rail-note');
    note.textContent = online ? '方法为建模建议，须对照题面验证。' : '演示赛题和论文均为示例。';
    if (online && problem.source?.startsWith('https://github.com/')) {
      const link = document.createElement('a');
      link.href = problem.source;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = '查看原题 ↗';
      note.append(link);
    }
    $('.rail-tip p').textContent = sim() ? '五角色本地模拟 · 仅使用内置资料和规则，不调用模型。' : online ? '正文保存在本机。续写、改写和审稿会发送给在线模型处理。' : '演示草稿保存在本机浏览器。';
    $('.rail-demo-note').textContent = sim() ? '模板草稿 · 规则审稿' : online ? '在线写作 · 在线审稿' : '当前为示例草稿';
    $('.copilot-score').title = sim() ? '模拟评分 · 按正文检查项计分' : online ? '最近一次审稿评分' : '示例评分';
    els.resetDraftBtn.hidden = online;
    updateSourcePill();
    renderTeamButton();
  }

  function accept(data, mode) {
    const online = mode === 'live';
    const changed = online !== live() || (online && (data.selected_problem_id !== state.problemId || state.backend?.decision?.decision_id !== data.decision?.decision_id));
    if (changed && !live() && state.paperLoaded) saveDraft();
    const old = state.backend;
    state.backendMode = mode;
    state.backend = online ? data : null;
    PROBLEMS = online ? data.problems : D.PROBLEMS.concat(generatedProblems);
    if (changed) {
      const savedProblem = readLS(STATE_KEY, {})?.problemId;
      state.problemId = online ? data.selected_problem_id : (PROBLEMS.some(pr => pr.id === savedProblem) ? savedProblem : null);
      state.paperLoaded = false;
      state.paperProblem = null;
      clearTimeout(state.saveTimer);
      els.paperSheet.replaceChildren();
      els.copilotBody.replaceChildren();
      els.taskDialog.close();
    }
    if (changed || old?.decision?.decision_id !== data?.decision?.decision_id ||
        old?.method_index !== data?.method_index) state.liveDecisionChoice = null;
    REVIEW_ITEMS = online ? data.paper?.items || [] : (hasProblem() ? reviewItemsForProblem(currentProblem()) : D.REVIEW_ITEMS);
    FIGURES = hasProblem() ? figuresForProblem(currentProblem()) : online ? [] : D.FIGURES;
    displaySource();
    if (changed && state.view === 'paper' && paperBlockedReason()) setView('model', {replace:true});
    if (online && !hasProblem() && old?.selected_problem_id) setView('model', {replace:true});
    const editingPaper = state.view === 'paper' && els.paperSheet && els.paperSheet.contains(document.activeElement);
    if (changed || JSON.stringify(old) !== JSON.stringify(state.backend)) {
      if (editingPaper) renderPaperTask();
      else renderModel();
    }
    if (state.view === 'paper' && !state.paperLoaded && hasProblem()) loadPaperForProblem(state.problemId);
    if (online && state.paperLoaded && revision !== data.paper.updated_at && !dirty && !saving && !conflict) {
      if (!els.paperSheet.contains(document.activeElement) && !state.activeRange) loadPaperForProblem(state.problemId);
      else setSaveIndicator('远端已更新', false);
    }
  }

  async function mutate(write) {
    if (busy || generating || state.backendMode !== 'live') return;
    busy = true;
    epoch++;
    els.decisionBody.inert = true;
    els.tasksList.inert = true;
    const submit = $('[data-live-decision-submit] span', els.decisionBody);
    if (submit) submit.textContent = '处理中…';
    if (state.taskId === 'build') renderDeliverable();
    try {
      if (!await saveDraft()) return;
      await write();
      state.liveDecisionChoice = null;
      const data = await api.snapshot();
      if (data.is_demo || dirty || saving) throw new Error('工作区已变化，请重新同步');
      accept(data, 'live');
      showToast('工作区已同步');
    } catch (e) { showToast(e.message); }
    finally {
      busy = false;
      els.tasksList.inert = els.decisionBody.inert = false;
      renderDecision();
      renderDeliverable();
      syncBackend();
    }
  }

  async function syncBackend(showResult = false) {
    if (polling || busy || (document.hidden && !api.hosted)) return;
    polling = true;
    const token = epoch;
    let data = null, mode = 'offline';
    try {
      data = await api.snapshot();
      mode = data.is_demo ? 'demo' : 'live';
    } catch (e) {
      if (api.hosted && [401,403].includes(e.status) && !dirty && !saving && !conflict) {
        location.replace(MCM_BASE + '/');
        return;
      }
      if (e.status) mode = 'demo';
      if (showResult || (e.status && state.backendMode === 'live')) showToast(e.message);
    } finally { polling = false; }
    if (token !== epoch || busy || saving) return;
    if (api.hosted && mode !== 'live') {
      els.sourceText.textContent = '同步中断';
      if (!live()) {
        els.modelView.inert = true;
        showToast('工作区暂不可用，请刷新或重新登录');
      }
      if (dirty) setSaveIndicator('尚未保存 · 请导出副本', false);
      return;
    }
    if (api.hosted) els.modelView.inert = false;
    if (generating) {
      if (mode === 'live' && live() && data.decision?.decision_id === state.backend.decision?.decision_id) {
        Object.assign(state.backend, {tasks: data.tasks, logs: data.logs, decision: data.decision, method_index: data.method_index});
        renderModel({keepRadar: true});
      }
      return;
    }
    if (live() && mode !== 'live' && !dirty && state.paperLoaded && state.view === 'paper') {
      showToast('本机服务已断开，已切换到独立演示草稿');
    }
    if (live() && (dirty || conflict)) {
      state.backendMode = mode;
      updateSourcePill();
      if (mode === 'live' && !conflict && (showResult || !state.saveTimer)) await saveDraft();
      else if (mode !== 'live') setSaveIndicator('草稿未保存 · 请导出', false);
      return;
    }
    accept(data, mode);
    if (showResult && data) showToast(els.sourceText.textContent);
  }

  /* ================================================================
     TEAM ROLES (shared results live in the team workspace snapshot)
     ================================================================ */
  function teamInfo() {
    const t = state.backend?.team;
    return t && !t.personal ? t : null;
  }
  function renderTeamButton() {
    const btn = $('#teamOpen');
    if (!btn) return;
    const t = teamInfo();
    btn.hidden = !t;
    if (t) btn.textContent = `团队分工 · ${t.members.length}`;
  }
  function renderTeamDialog() {
    const body = $('#teamDialogBody');
    if (!body) return;
    const t = teamInfo();
    if (!t) { body.innerHTML = '<p>当前工作区没有团队。</p>'; return; }
    const meId = t.me?.id;
    const isOwner = t.owner === meId;
    const roleLabels = Object.fromEntries((t.roles || []).map(r => [r.key, r.label]));
    body.innerHTML = `<p class="team-hint">每个人可以认领一个或多个角色，同一角色也可以多人负责。认领后，对应任务由该角色成员推进；任务成果（查题简报、建模方案、代码、情景实验、论文和审稿意见）保存在团队共享工作区，所有成员都能看到。</p>` +
      t.members.map(m => {
        const canEdit = isOwner || m.id === meId;
        return `<div class="team-member">
          <div class="team-member-head"><strong>${esc(m.name)}</strong>${m.owner ? '<span class="team-owner-tag">创建者</span>' : ''}${m.id === meId ? '<span class="team-me-tag">我</span>' : ''}${canEdit ? '' : '<small>仅本人或创建者可修改</small>'}</div>
          <div class="team-roles">${(t.roles || []).map(r => `<label class="team-role${m.roles.includes(r.key) ? ' on' : ''}"><input type="checkbox" data-team-uid="${m.id}" data-team-role="${r.key}" ${m.roles.includes(r.key) ? 'checked' : ''} ${canEdit ? '' : 'disabled'}><span>${esc(r.label)}</span></label>`).join('')}</div>
        </div>`;
      }).join('') +
      `<p class="team-foot">当前分工：${t.members.map(m => `${esc(m.name)}（${m.roles.length ? m.roles.map(r => esc(roleLabels[r] || r)).join('、') : '未认领'}）`).join('　')}</p>`;
  }
  function openTeamDialog() {
    if (!teamInfo()) return;
    renderTeamDialog();
    const dlg = $('#teamDialog');
    if (dlg && !dlg.open) dlg.showModal();
  }
  async function changeTeamRole(input) {
    const t = teamInfo();
    if (!t || teamBusy) return;
    const uid = Number(input.dataset.teamUid), role = input.dataset.teamRole;
    const member = t.members.find(m => m.id === uid);
    if (!member) return;
    const roles = new Set(member.roles);
    if (input.checked) roles.add(role); else roles.delete(role);
    teamBusy = true;
    try {
      const data = await api.setTeamRoles(uid, [...roles]);
      if (data.team && state.backend) state.backend.team = data.team;
      renderTeamDialog();
      renderModel({ keepRadar: true });
      showToast('团队分工已更新');
      if (!window.Research?.active) await syncBackend(true); else window.Research.team(data.team);
    } catch (e) {
      input.checked = !input.checked;
      showToast(e.message || '分工更新失败');
    } finally { teamBusy = false; }
  }

  /* ================================================================
     EVENT BINDINGS
     ================================================================ */
  let archive;
  const libraryBase = () => (live() || api.hosted) ? MCM_BASE + '/library/' : 'library/';
  function saveInterest() { writeLS(INTEREST_KEY, [...interestedTopics]); }
  function saveGenerated() { writeLS(GENERATED_KEY, generatedProblems); }
  function allGenerated() { return PROBLEMS.filter(p => p.generated); }

  /* ---------- 本地推荐引擎（离线静态版使用；线上由服务端 tribody/topics.py 生成） ---------- */
  const TOPIC_CATS = ['predict', 'optim', 'evaluate', 'simulate', 'network', 'ecology', 'policy'];
  const TOPIC_TAG_GROUPS = {
    predict: ['时间序列','逻辑回归','置换检验','计数预测','特征工程','分类','空间预测','不平衡样本','计数回归','预测区间','回归','贝叶斯','参数估计','反问题','相似度','聚类','文本挖掘','滚动验证','人口预测','极值理论','尾部风险'],
    optim: ['多目标优化','优化','几何优化','搜索优化','滚动优化','鲁棒优化','覆盖优化','路径规划','设施选址','调度','物流','无人机','排队','疏散','最优控制','能量约束','充电网络','交通','网络流'],
    evaluate: ['评价','评估','指标评价','评价指标','风险矩阵','空间评价','政策评估','成本收益','折现','优先级','决策分析','可持续性','环境核算','风险','公平','可视化','指标体系','生命周期'],
    simulate: ['系统动力学','仿真','微分方程','种群动力学','种群竞争','随机过程','蒙特卡洛','情景分析','敏感性分析','时空扩散','多跳传播','稳定性','侵蚀','食物网','海面反射','水量平衡','能量平衡'],
    network: ['图论','网络分析','中心性','传球网络','影响网络','多跳传播','交通网络','网络流'],
    ecology: ['生态','多样性','气候','海洋','生态服务','承载力','林业','碳排放','能源','废物管理'],
    policy: ['政策','治理','迁移','旅游','公共卫生','隐私','干预','公平','可持续性','风险']
  };
  const TOPIC_TAG_CATS = {};
  TOPIC_CATS.forEach(cat => (TOPIC_TAG_GROUPS[cat] || []).forEach(tag => { (TOPIC_TAG_CATS[tag] = TOPIC_TAG_CATS[tag] || []).push(cat); }));
  const TOPIC_META = {
    predict: { type: '预测型', typeEn: 'PREDICTIVE', paperShort: 'Explainable Prediction under Distribution Shift', enName: 'explainable prediction and robustness under distribution shift', enTension: 'sparse observations and shifting data-generating processes limit naive extrapolation', score: 85, radar: [0.15, 0.2], metrics: [['数据可得性', 78], ['建模空间', 88], ['叙事张力', 86]], solve: '特征构造 → 基线/进阶模型 → 严格留出验证 → 误差与预测区间报告', robust: '按时间或分组留出验证，并用置换检验或参数扰动检查结论是否稳定', risks: ['特征泄漏或过拟合', '样本外分布漂移'], tasks: ['定义目标变量与特征，说明数据清洗、缺失值与口径处理', '比较至少两种预测模型，并按时间或分组留出验证', '报告预测区间或误差分解，说明模型在什么条件下会失效'], tensionTpl: '把「{a}」中的{ta}问题，与「{b}」的{tb}思路结合，形成可复现的预测与检验任务', secondTpl: '把「{a}」与「{b}」放进同一预测框架：比较{ta}与{tb}两类问题/方法的异同，并给出可检验、可复算的结论' },
    optim: { type: '优化型', typeEn: 'OPTIMIZATION', paperShort: 'Multi-Objective Optimization under Uncertainty', enName: 'multi-objective optimization and resource allocation under uncertainty', enTension: 'competing objectives and uncertain constraints force explicit trade-offs', score: 84, radar: [0.2, 0.15], metrics: [['数据可得性', 72], ['建模空间', 91], ['叙事张力', 84]], solve: '明确决策变量、约束与冲突目标 → 求 Pareto 前沿或最优方案 → 与基线策略对照', robust: '对关键参数做扰动并比较确定性最优与鲁棒方案的代价', risks: ['约束假设与真实系统不一致', '参数不确定性改变最优方案'], tasks: ['明确决策变量、约束与相互冲突的目标，写出数学模型', '设计求解算法或启发式流程，并给出至少一个基线对照', '做参数扰动与情景分析，说明最优方案的适用边界'], tensionTpl: '在「{a}」的{ta}约束下，为「{b}」式目标设计可解释的优化方案', secondTpl: '把「{a}」与「{b}」放进同一优化框架：比较{ta}与{tb}两类约束/目标的异同，并给出可检验、可复算的结论' },
    evaluate: { type: '评价型', typeEn: 'EVALUATION', paperShort: 'Weighted Evaluation and Priority Ranking', enName: 'multi-indicator evaluation and priority ranking', enTension: 'indicators are correlated and weighting choices change the ranking', score: 83, radar: [0.1, 0.1], metrics: [['数据可得性', 76], ['建模空间', 86], ['叙事张力', 83]], solve: '构建指标体系与数据标准化 → 确定权重 → 排序/分级并做敏感性分析', robust: '调整权重、剔除单项指标或更换标准化方法，检查排序是否稳定', risks: ['权重主观性或指标共线性', '评价单元之间可比性不足'], tasks: ['构建评价指标体系，说明指标来源、方向与标准化方法', '给出权重方案并比较至少三种对象或方案的排序结果', '对权重与指标做敏感性分析，说明排序变化的边界'], tensionTpl: '为「{a}」设计可复核的评价口径，并解释它与「{b}」中{tb}结果的差异', secondTpl: '把「{a}」与「{b}」放进同一评价框架：比较{ta}与{tb}两类指标/方法的异同，并给出可检验、可复算的结论' },
    simulate: { type: '仿真型', typeEn: 'SIMULATION', paperShort: 'Scenario Simulation of Coupled Feedbacks', enName: 'scenario simulation of coupled feedbacks', enTension: 'delayed feedbacks and nonlinear responses make short-term extrapolation unreliable', score: 82, radar: [0.15, 0.05], metrics: [['数据可得性', 70], ['建模空间', 89], ['叙事张力', 84]], solve: '界定系统边界与关键反馈 → 写状态方程/转移规则 → 基准与干预情景对比', robust: '对最敏感参数做扫描，比较不同时间步长或随机种子下的结论', risks: ['反馈结构与参数缺乏校验', '情景设定外推过度'], tasks: ['界定系统边界与关键反馈回路，写出状态方程或转移规则', '设置基准情景与至少两个干预情景进行仿真', '识别最敏感参数，说明结论在什么时间尺度与范围内成立'], tensionTpl: '把「{a}」的{ta}机制与「{b}」的{tb}约束放进同一动态系统', secondTpl: '把「{a}」与「{b}」放进同一仿真框架：比较{ta}与{tb}两类机制的异同，并给出可检验、可复算的结论' },
    network: { type: '网络型', typeEn: 'NETWORK', paperShort: 'Network Structure and Diffusion Risk', enName: 'network structure, key nodes and diffusion risk', enTension: 'local interactions aggregate into system-level risk through network structure', score: 84, radar: [0.2, 0], metrics: [['数据可得性', 72], ['建模空间', 90], ['叙事张力', 85]], solve: '定义节点与边 → 计算中心性/社区结构 → 模拟移除或干预后的网络变化', robust: '改变建边阈值或缺失节点比例，检验关键节点与结论的稳定性', risks: ['网络边构建规则主观', '缺失节点导致结构偏差'], tasks: ['把研究对象抽象为节点与边，说明建边规则与数据来源', '计算中心性、社区结构或传播指标，识别关键节点', '模拟节点移除或干预情景，检查结论对建边规则的敏感性'], tensionTpl: '把「{a}」中的{ta}关系抽象成网络，并检验「{b}」的{tb}结论是否依赖网络结构', secondTpl: '把「{a}」与「{b}」放进同一网络框架：比较{ta}与{tb}两类结构的异同，并给出可检验、可复算的结论' },
    ecology: { type: '生态型', typeEn: 'ENVIRONMENTAL', paperShort: 'Ecological Response and Scenario Trade-offs', enName: 'ecological response and scenario trade-offs', enTension: 'ecological responses lag behind drivers while management acts on short horizons', score: 83, radar: [-0.05, 0.15], metrics: [['数据可得性', 74], ['建模空间', 88], ['叙事张力', 85]], solve: '建立驱动力—响应指标 → 拟合/校准响应关系 → 在干预情景下比较生态与管理指标', robust: '对响应参数与观测误差做扰动，比较不同空间或时间尺度的结论', risks: ['观测口径跨区域不一致', '模型外推到其他区域失效'], tasks: ['建立驱动力—响应指标，说明数据口径与空间/时间尺度', '估计响应关系，并在基准与干预情景下给出预测', '评估参数与观测误差的影响，提出可检验的管理建议'], tensionTpl: '量化「{a}」中的{ta}压力如何改变「{b}」的{tb}状态，并比较干预方案', secondTpl: '把「{a}」与「{b}」放进同一生态—经济框架：比较{ta}与{tb}两类响应的异同，并给出可检验、可复算的结论' },
    policy: { type: '政策型', typeEn: 'POLICY', paperShort: 'Policy Evaluation and Governance Scenarios', enName: 'policy evaluation and governance scenarios', enTension: 'confounding factors and uneven implementation complicate policy attribution', score: 82, radar: [-0.1, 0.1], metrics: [['数据可得性', 74], ['建模空间', 87], ['叙事张力', 84]], solve: '构建政策与结果指标 → 识别可比对照或反事实 → 比较政策情景的成本、效果与公平性', robust: '更换对照、时间窗口或指标口径，检验政策结论是否稳健', risks: ['政策内生性与混杂因素', '数据口径跨年份不一致'], tasks: ['明确政策对象、作用机制与结果指标，说明识别策略', '比较至少两种政策情景或地区，给出效果与成本对比', '讨论公平性、适用条件与结论的稳健性'], tensionTpl: '在「{a}」与「{b}」之间比较{tb}政策的效果，并讨论{ta}约束下的取舍', secondTpl: '把「{a}」与「{b}」放进同一治理框架：比较{ta}与{tb}两类政策工具/方法的异同，并给出可检验、可复算的结论' }
  };
  const TOPIC_TITLES = {
    predict: [a => `${a}的可解释预测与稳健性检验`, (a, b) => `${a} × ${b}：跨场景预测与冷启动`],
    optim: [a => `${a}的多目标优化与资源配置`, (a, b) => `${a} × ${b}：协同优化与鲁棒决策`],
    evaluate: [a => `${a}的综合评价与干预优先级`, (a, b) => `${a} × ${b}：统一评价与资源配置`],
    simulate: [a => `${a}的系统演化与情景仿真`, (a, b) => `${a} × ${b}：耦合系统仿真与政策情景`],
    network: [a => `${a}的网络结构与关键节点`, (a, b) => `${a} × ${b}：关联网络与风险传播`],
    ecology: [a => `${a}的生态响应与情景模拟`, (a, b) => `${a} × ${b}：生态—经济权衡与情景分析`],
    policy: [a => `${a}的政策效果评估与方案比较`, (a, b) => `${a} × ${b}：治理比较与政策模拟`]
  };
  const TOPIC_SINGLE_TITLES = {
    predict: [a => `${a}的可解释预测与稳健性检验`, a => `${a}：小样本冷启动与跨场景迁移`],
    optim: [a => `${a}的多目标优化与资源配置`, a => `${a}：不确定条件下的鲁棒方案对比`],
    evaluate: [a => `${a}的综合评价与干预优先级`, a => `${a}：权重敏感性与排序稳健性`],
    simulate: [a => `${a}的系统演化与情景仿真`, a => `${a}：参数扰动与长期情景推演`],
    network: [a => `${a}的网络结构与关键节点`, a => `${a}：关键节点识别与干预策略`],
    ecology: [a => `${a}的生态响应与情景模拟`, a => `${a}：多情景生态—经济权衡`],
    policy: [a => `${a}的政策效果评估与方案比较`, a => `${a}：政策组合比较与执行成本`]
  };
  const TOPIC_SINGLE_FOCUS = {
    predict: ['可解释预测与稳健性检验', '小样本冷启动与跨场景迁移'],
    optim: ['多目标优化与资源配置', '不确定条件下的鲁棒方案对比'],
    evaluate: ['综合评价与干预优先级', '权重敏感性与排序稳健性'],
    simulate: ['系统演化与情景仿真', '参数扰动与长期情景推演'],
    network: ['网络结构与关键节点', '关键节点识别与干预策略'],
    ecology: ['生态响应与情景模拟', '多情景生态—经济权衡'],
    policy: ['政策效果评估与方案比较', '政策组合比较与执行成本']
  };
  const TOPIC_FRESH_SCENES = {
    predict: ['城市共享单车骑行需求', '高校宿舍用电负荷', '医院门诊量', '港口集装箱吞吐量', '图书馆借阅需求', '电商退货率'],
    optim: ['社区快递柜选址', '景区接驳车调度', '校园共享单车投放', '城市充电站选址', '医院床位分配', '港口泊位调度'],
    evaluate: ['城市公园服务', '高校教学质量', '医院科室绩效', '社区养老设施', '新能源补贴政策', '公共图书馆服务'],
    simulate: ['城市热岛效应', '流域水资源', '传染病传播', '城市垃圾产量', '景区客流承载', '湿地生态修复'],
    network: ['城市地铁网络', '科研合作网络', '供应链风险传播', '社交媒体信息扩散', '校园课程关联', '物流配送网络'],
    ecology: ['城市绿地碳汇', '滨海湿地修复', '流域水质变化', '农田生态系统', '渔业资源可持续', '山地森林恢复'],
    policy: ['校园 AI 使用规范', '城市交通限行', '新能源汽车补贴', '在线平台治理', '公共卫生干预', '垃圾分类政策']
  };
  const TOPIC_FRESH_FOCUS = {
    predict: ['可解释预测与不确定性评估', '小样本迁移与滚动预测'],
    optim: ['多目标优化与鲁棒性检验', '预算约束下的优化与方案对比'],
    evaluate: ['指标权重评价与排序稳健性', '综合评价与干预优先级'],
    simulate: ['参数扰动与情景仿真', '耦合反馈与长期演化模拟'],
    network: ['关键节点识别与风险传播', '网络结构优化与干预比较'],
    ecology: ['生态—经济权衡与修复情景', '生态承载与长期响应模拟'],
    policy: ['政策效果评估与方案比较', '多方博弈与政策情景模拟']
  };
  const TOPIC_THEME_SCENES = [
    [['电池', '续航', '电量', '充电'], ['电动车冬季续航', '校园移动设备充电需求']],
    [['太空', '月球', '电梯', '运输'], ['低空无人机应急配送', '港口集装箱多式联运']],
    [['投票', '排名', '体育', '赛事', '赛季'], ['电竞赛事观众投票与排名', '音乐榜单投票数据反演']],
    [['建筑', '遮阳', '太阳', '光伏'], ['老旧小区光伏遮阳改造', '校园建筑夏季能耗']],
    [['教育', '生成式', '职业'], ['在线教育平台选课行为', '高校 AI 辅助学习政策']],
    [['生态', '农业', '食物网', '渔业'], ['城市绿地碳汇', '流域农田生态补偿']],
    [['交通', '可达性', '道路'], ['社区公交微循环', '校园共享单车调度']],
    [['旅游', '承载力'], ['假日景区客流承载', '城市夜间文旅路线']],
    [['网络安全', '隐私', '风险'], ['校园数据隐私治理', '智能设备安全更新策略']]
  ];
  function topiFreshScenes(picked, cat) {
    const blob = picked.map(t => [t.title, (t.tags || []).join(' '), t.note || ''].join(' ')).join(' ');
    let pool = null;
    for (const [words, scenes] of TOPIC_THEME_SCENES) {
      if (words.some(w => blob.includes(w))) { pool = scenes; break; }
    }
    pool = pool || TOPIC_FRESH_SCENES[cat];
    let base = 0;
    picked.forEach(t => { for (const ch of String(t.id || '')) base += ch.codePointAt(0); });
    const out = [];
    for (let i = 0; i < 2; i++) {
      let k = 0;
      while (out.length < 2) {
        const cand = pool[(base + i + k) % pool.length];
        if (!out.includes(cand)) { out.push(cand); break; }
        k++;
      }
    }
    return out;
  }
  const TOPIC_CASE = { predict: 'A', optim: 'B', evaluate: 'C', simulate: 'E', network: 'F', ecology: 'E', policy: 'F' };
  const TOPIC_METHODS = {
    predict: [
      { name: '特征工程 + 逻辑回归 / 计数回归', desc: '从原始记录构造可解释特征，用逻辑回归或计数回归建立基线，并检验系数含义与共线性。', formula: 'logit P(y=1|x) = β<sub>0</sub> + Σ β<sub>j</sub>x<sub>j</sub>', formulaNote: '系数可解释、便于检查特征泄漏', tags: ['特征工程', '逻辑回归', '可解释'], bars: [86, 92, 82] },
      { name: '时间序列 / 状态空间模型 + 滚动回测', desc: '对按时间排列的观测建立趋势与自相关结构，严格按时间切分做滚动回测。', formula: 'y<sub>t</sub> = μ<sub>t</sub> + φ(y<sub>t−1</sub> − μ<sub>t−1</sub>) + ε<sub>t</sub>', formulaNote: '滚动回测模拟真实预测时点可得的信息', tags: ['时间序列', '滚动回测', '预测区间'], bars: [82, 88, 86] },
      { name: '梯度提升树 + 置换检验', desc: '用树模型捕捉非线性与交互，再以置换检验验证关键特征是否真的带来样本外提升。', formula: 'ŷ = Σ<sub>m</sub> α<sub>m</sub> h<sub>m</sub>(x)', formulaNote: 'h 为弱学习器，置换检验检验特征显著性', tags: ['特征工程', '分类', '置换检验'], bars: [84, 82, 84] },
      { name: '贝叶斯层次模型 + 预测区间', desc: '在小样本或多分组场景下引入先验并做部分汇聚，输出带不确定性的后验预测区间。', formula: 'p(θ|D) ∝ p(D|θ) p(θ)', formulaNote: '后验预测区间比单点预测更适合风险沟通', tags: ['贝叶斯', '小样本', '预测区间'], bars: [86, 86, 78] }
    ],
    optim: [
      { name: '多目标优化（Pareto / NSGA-II）', desc: '当两个以上目标相互冲突时，寻找帕累托前沿并量化不同取舍的代价。', formula: 'min F(x) = (f<sub>1</sub>(x), …, f<sub>k</sub>(x)), x ∈ X', formulaNote: '先求 Pareto 前沿，再按成本或公平选点', tags: ['多目标优化', 'Pareto', '权衡'], bars: [88, 82, 86] },
      { name: '鲁棒优化 / 两阶段随机规划', desc: '为参数不确定与极端情景预留余量，比较确定性最优与鲁棒方案的代价。', formula: 'min<sub>x</sub> max<sub>ξ∈Ξ</sub> c(ξ)<sup>⊤</sup>x + Q(x, ξ)', formulaNote: '用情景集或不确定集刻画风险', tags: ['鲁棒优化', '随机规划', '情景'], bars: [86, 82, 84] },
      { name: '混合整数规划 / 网络流', desc: '把选址、分配或调度写成整数与连续变量组成的模型，给出可验证的最优解或下界。', formula: 'min c<sup>⊤</sup>x  s.t.  Ax ≤ b, x<sub>k</sub> ∈ {0,1}', formulaNote: '适合约束清晰、规模可控的调度问题', tags: ['优化', '调度', '网络流'], bars: [82, 88, 80] },
      { name: '启发式搜索（遗传算法 / 模拟退火）', desc: '当精确求解困难时，用搜索算法在大规模组合空间中寻找高质量可行解，并多次运行报告稳定性。', formula: 'x<sub>t+1</sub> = mutate(crossover(x<sub>t</sub>))', formulaNote: '需要固定随机种子并报告多次运行结果', tags: ['搜索优化', '启发式', '调度'], bars: [80, 80, 88] }
    ],
    evaluate: [
      { name: '熵权-TOPSIS 综合评价', desc: '用样本离散度客观确定权重，再按与理想解的贴近度排序候选方案，便于向评委解释。', formula: 'S<sub>i</sub> = Σ<sub>j</sub> w<sub>j</sub> · r<sub>ij</sub>', formulaNote: 'w 由熵权给出，r 为归一化指标，S 越大越优', tags: ['评价', '熵权', 'TOPSIS'], bars: [82, 90, 84] },
      { name: '灰色关联 + 风险矩阵', desc: '在数据较少时用灰色关联度筛选关键因素，再按发生概率与影响分级。', formula: 'γ<sub>i</sub> = (1/n) Σ<sub>k</sub> min<sub>i</sub>Δ + ρ max<sub>i</sub>Δ / (Δ<sub>ik</sub> + ρ max<sub>i</sub>Δ)', formulaNote: 'γ 越大表示序列与目标越相关', tags: ['灰色关联', '风险矩阵', '小样本'], bars: [74, 90, 80] },
      { name: '成本收益 / 生命周期评价', desc: '把投入、运行与外部成本折算到统一口径，比较方案的全生命周期净收益。', formula: 'NPV = Σ<sub>t</sub> (B<sub>t</sub> − C<sub>t</sub>) / (1+r)<sup>t</sup>', formulaNote: '对折现率与外部成本假设做情景分析', tags: ['成本收益', '折现', '生命周期'], bars: [80, 86, 88] },
      { name: '主成分 / 因子分析 + 聚类', desc: '先降维消除指标共线性，再用聚类识别可比对象，避免人为分组带来的偏差。', formula: 'Z = XW,  W<sup>⊤</sup>W = I', formulaNote: '保留解释方差并检查主成分含义', tags: ['指标体系', '聚类', '可视化'], bars: [84, 84, 80] }
    ],
    simulate: [
      { name: '系统动力学仿真', desc: '把关键变量写成带反馈的状态演化方程，通过情景设定比较不同干预的长期效果。', formula: 'X<sub>t+1</sub> = X<sub>t</sub> + Δt · f(X<sub>t</sub>, u<sub>t</sub>)', formulaNote: '用可解释的状态方程刻画反馈回路', tags: ['系统动力学', '情景分析', '敏感性分析'], bars: [80, 88, 82] },
      { name: '微分方程 / 种群动力学模型', desc: '用连续状态方程刻画增长、竞争或扩散过程，分析平衡点与参数阈值。', formula: 'dx/dt = r x (1 − x/K) − a x y', formulaNote: '平衡点与稳定性分析给出长期行为的判据', tags: ['微分方程', '种群动力学', '稳定性'], bars: [84, 86, 78] },
      { name: '蒙特卡洛 + 敏感性分析', desc: '对随机输入反复抽样，得到输出分布与不确定性区间，再定位最敏感的参数。', formula: 'Ŷ = (1/N) Σ<sub>k</sub> f(ξ<sub>k</sub>),  ξ<sub>k</sub> ~ P(ξ)', formulaNote: '固定随机种子保证结果可复现', tags: ['蒙特卡洛', '敏感性分析', '情景分析'], bars: [80, 86, 84] },
      { name: '多情景回放 / 反事实分析', desc: '构造基准、干预与极端情景，回放系统响应并比较与基准的差异。', formula: 'ΔY = Y(do(u)) − Y(u<sub>0</sub>)', formulaNote: '明确情景设定与反事实假设才能解释差异', tags: ['情景分析', '系统动力学', '仿真'], bars: [76, 88, 84] }
    ],
    network: [
      { name: '图论中心性与社区发现', desc: '把对象抽象为节点与边，计算度、介数、接近中心性及社区结构，识别关键节点与薄弱环节。', formula: 'C<sub>B</sub>(v) = Σ<sub>s≠v≠t</sub> σ<sub>st</sub>(v) / σ<sub>st</sub>', formulaNote: '介数中心性刻画节点在传播中的中介作用', tags: ['图论', '中心性', '网络分析'], bars: [84, 88, 82] },
      { name: '多跳传播 / 信息扩散模型', desc: '设定传播概率与阈值，模拟风险或信息沿网络多跳扩散的路径与规模。', formula: 'P<sub>t+1</sub> = 1 − Π<sub>j∈N(i)</sub> (1 − β<sub>ij</sub> P<sub>j,t</sub>)', formulaNote: '传播概率需通过数据或情景假设校准', tags: ['多跳传播', '影响网络', '仿真'], bars: [82, 84, 80] },
      { name: '网络流与关键边分析', desc: '把资源流动写成网络流，识别容量瓶颈与关键边，比较扩容或移除方案。', formula: 'max f  s.t.  Σ<sub>v</sub> f<sub>vu</sub> − Σ<sub>v</sub> f<sub>uv</sub> = b<sub>u</sub>, 0 ≤ f ≤ c', formulaNote: '对偶价格可解释瓶颈边的边际价值', tags: ['网络流', '优化', '调度'], bars: [84, 86, 84] },
      { name: '指数随机图 / 块模型', desc: '检验网络结构是否显著强于随机生成，比较不同块之间的连接倾向。', formula: 'P(Y) ∝ exp(θ<sup>⊤</sup> s(Y))', formulaNote: '用置换基准检验社区或中心性是否显著', tags: ['网络分析', '图论', '中心性'], bars: [80, 82, 78] }
    ],
    ecology: [
      { name: '生态指标评价与驱动因素分析', desc: '建立压力—状态—响应指标，结合相关或回归分析识别主要驱动因素。', formula: 'I = Σ<sub>j</sub> w<sub>j</sub> · z<sub>j</sub>', formulaNote: 'z 为标准化指标，需说明指标方向与权重', tags: ['生态', '评价', '指标评价'], bars: [82, 88, 84] },
      { name: '物种分布 / 栖息地适宜性模型', desc: '用环境变量拟合物种出现或栖息地质量，并做空间外推验证。', formula: 'logit P(present) = β<sub>0</sub> + Σ β<sub>k</sub> env<sub>k</sub>', formulaNote: '留出区域或时间验证外推能力', tags: ['空间预测', '生态', '空间评价'], bars: [86, 84, 80] },
      { name: '承载力量化与情景模拟', desc: '从资源供给与消耗两端估计承载力，并比较不同管理情景下的超载风险。', formula: 'CC = min<sub>j</sub> (S<sub>j</sub> / D<sub>j</sub>)', formulaNote: '短板资源决定综合承载力', tags: ['承载力', '生态', '情景分析'], bars: [80, 84, 82] },
      { name: '碳核算与生命周期评价', desc: '按活动水平与排放因子核算碳足迹，覆盖主要生命周期阶段并做不确定性分析。', formula: 'E = Σ<sub>i</sub> A<sub>i</sub> · EF<sub>i</sub>', formulaNote: '排放因子来源需注明年份与口径', tags: ['碳排放', '生命周期', '环境核算'], bars: [82, 86, 86] }
    ],
    policy: [
      { name: '政策评估（断点回归 / 双重差分思路）', desc: '利用政策实施时点或阈值构造准实验对照，估计政策的净效果并检查平行趋势。', formula: 'ATE = E[Y(1) − Y(0) | D = 1]', formulaNote: '需要检验前趋势与政策外生性假设', tags: ['政策评估', '评估', '政策'], bars: [82, 86, 82] },
      { name: '多指标评价 + 优先级排序', desc: '把政策目标转成可量化指标，按效果、成本与公平性排序或分级。', formula: 'Score<sub>i</sub> = Σ<sub>j</sub> w<sub>j</sub> x<sub>ij</sub>', formulaNote: '权重变化可能改变排序，需做敏感性分析', tags: ['评价', '优先级', '政策'], bars: [80, 88, 84] },
      { name: '博弈论 / 利益相关者分析', desc: '刻画不同群体的策略互动与均衡，解释政策执行中的激励与阻力。', formula: 'max<sub>s<sub>i</sub></sub> u<sub>i</sub>(s<sub>i</sub>, s<sub>−i</sub>)', formulaNote: '需说明参与者收益与信息结构假设', tags: ['治理', '决策分析', '政策'], bars: [84, 82, 78] },
      { name: '系统仿真 + 政策情景对比', desc: '把政策工具写成模型输入，比较不同组合在中长期的系统响应。', formula: 'Y<sub>t</sub> = F(Y<sub>t−1</sub>, u<sub>t</sub>)', formulaNote: '情景设定应覆盖基准与极端政策组合', tags: ['系统动力学', '情景分析', '政策'], bars: [78, 86, 84] }
    ]
  };
  const TOPIC_HINT_WORDS = {
    predict: ['预测','回归','分类','时间序列','统计','机器学习','判别','识别','估计','数据挖掘'],
    optim: ['优化','调度','规划','运筹','分配','路径','选址','配置','整数规划','组合优化'],
    evaluate: ['评价','评估','指标','排名','排序','权重','打分','综合评价'],
    simulate: ['仿真','模拟','动力学','演化','扩散','动态系统','系统动力','情景推演'],
    network: ['网络','图论','节点','传播','图结构','关系网络'],
    ecology: ['生态','环境','气候','湿地','物种','碳','海洋','渔业','植被','水质','农业'],
    policy: ['政策','治理','公平','制度','法规','管理','干预']
  };
  const topiScene = title => {
    const s = String(title || '').trim();
    for (const suffix of ['预测与评估', '综合评价', '预测', '评估', '评价', '估计', '判别', '模型', '分析']) {
      if (s.endsWith(suffix) && s.length > suffix.length + 1) return s.slice(0, -suffix.length).trim();
    }
    return s;
  };
  function topiCatScores(t) {
    const scores = Object.fromEntries(TOPIC_CATS.map(c => [c, 0]));
    (t.tags || []).forEach(tag => (TOPIC_TAG_CATS[tag] || []).forEach(cat => { scores[cat] += 1; }));
    if (!TOPIC_CATS.some(c => scores[c] > 0)) scores.predict = 1;
    return scores;
  }
  function topiRank(picked) {
    const total = Object.fromEntries(TOPIC_CATS.map(c => [c, 0]));
    picked.forEach(t => { const s = topiCatScores(t); TOPIC_CATS.forEach(c => { total[c] += s[c]; }); });
    const order = TOPIC_CATS.slice().sort((a, b) => total[b] - total[a] || TOPIC_CATS.indexOf(a) - TOPIC_CATS.indexOf(b));
    return order.filter(c => total[c] > 0).concat(order.filter(c => total[c] <= 0));
  }
  function topiMethods(primary, secondary, offset) {
    const chosen = [], seen = new Set();
    const take = (cat, start, count) => {
      const cards = TOPIC_METHODS[cat];
      for (let i = 0; i < count && chosen.length < 3; i++) {
        const m = cards[(start + i) % cards.length];
        const key = m.name;
        if (seen.has(key)) continue;
        seen.add(key);
        chosen.push(Object.assign({}, m, { tags: m.tags.slice(), bars: m.bars.slice() }));
      }
    };
    take(primary, offset, 2);
    take(secondary, offset + 1, 1);
    if (chosen.length < 3) take(primary, offset + 2, 3 - chosen.length);
    return chosen;
  }
  function localTopicProposals(ids, topics, hint = '') {
    const byId = Object.fromEntries((topics || []).map(t => [t.id, t]));
    let picked = ids.map(id => byId[id]).filter(Boolean);
    if (!picked.length) return [];
    hint = String(hint || '').trim().slice(0, 300);
    let cats = topiRank(picked);
    let offset = 0;
    if (hint) {
      let target = null;
      for (const cat of TOPIC_CATS) {
        if ((TOPIC_HINT_WORDS[cat] || []).some(w => hint.includes(w))) { target = cat; break; }
      }
      if (target) cats = [target].concat(cats.filter(c => c !== target), TOPIC_CATS.filter(c => c !== target && !cats.includes(c)));
      else if (picked.length > 1) picked = picked.slice(1).concat(picked.slice(0, 1));
      offset = [...hint].reduce((a, ch) => a + ch.codePointAt(0), 0) % TOPIC_METHODS[cats[0]].length;
      if (['简单', '基础', '保守', '容易', '可复算', '别太复杂', '不要太复杂'].some(w => hint.includes(w))) offset = 0;
      else if (['高级', '创新', '复杂', '前沿', '更难'].some(w => hint.includes(w))) offset = 1;
    }
    const slug = picked.map(t => `${t.id}《${t.title}》`);
    const basis = (slug.length <= 3 ? slug : slug.slice(0, 3).concat([`等 ${slug.length} 道`])).join('、');
    return [0, 1].map(index => {
      const primary = cats[0], secondary = cats[1] || primary;
      const meta = TOPIC_META[primary];
      const first = index === 0 ? picked[0] : picked[picked.length - 1];
      const second = index === 0 ? picked[Math.min(1, picked.length - 1)] : picked[0];
      const fresh = topiFreshScenes(picked, primary);
      const scene = fresh[index], focus = TOPIC_FRESH_FOCUS[primary][index];
      const title = index === 0 ? `${scene}的${focus}` : `${scene}：${focus}`;
      let sub = `基于你选的 ${basis} 的衍生练习（非官方题）`;
      if (hint) sub = `${sub} · 思路：${hint.slice(0, 30)}`;
      if (sub.length > 120) sub = sub.slice(0, 118) + '…';
      const ta = (first.tags || ['核心'])[0], tb = (second.tags || ['方法']).slice(-1)[0];
      const tension = `在新场景「${scene}」中，需要把所选原题的${ta}等建模思路迁移过来，重点练习「${focus}」，并重新核对数据口径、假设与验证方式。`;
      const names = picked.map(t => `${t.id}《${t.title}》`).join('、');
      let background = `本题是受你选中的 ${names} 启发的衍生练习（非官方原题，也不代表官方命题方向）：原题涉及相关建模主题，本题换成新场景「${scene}」，重点练习「${focus}」。数据、约束和交付物需要重新设定，不能照搬原题结论或数据。`;
      if (hint) background += ` 本版按你的补充思路「${hint.slice(0, 80)}」调整了方向（${meta.type}）。`;
      return {
        generated: true, source_ids: ids, user_hint: hint,
        type: meta.type, typeEn: meta.typeEn,
        title: title.length > 60 ? title.slice(0, 58) + '…' : title, sub,
        paperShort: meta.paperShort + (index === 1 ? ' II' : ''),
        paperTitle: meta.paperShort + (index === 1 ? ' II' : '') + ': A Derived Extension Study',
        enName: meta.enName, enTension: meta.enTension,
        score: Math.max(80, meta.score - index), radar: meta.radar.slice(),
        metrics: meta.metrics.map(m => m.slice()),
        risks: meta.risks.slice(),
        tension,
        assumptionBrief: '以所选历史题的公开数据口径为参照；允许自行设定假设参数，但必须注明来源、单位与适用范围',
        solveBrief: meta.solve, robustBrief: meta.robust,
        progress: index === 0 ? 42 : 38,
        case: TOPIC_CASE[primary] || 'C',
        background,
        tasks: meta.tasks.slice(),
        dataNeeds: `参照 ${picked.map(t => t.id).join('、')} 的公开数据口径；需说明缺失值、异常值与口径处理`,
        methods: topiMethods(primary, secondary, (index === 0 ? 0 : 2) + offset)
      };
    });
  }

  function addGeneratedProblems(topics) {
    if (!Array.isArray(topics) || !topics.length) return [];
    const existing = new Set(PROBLEMS.map(p => p.id));
    if (live()) {
      const added = topics.filter(t => t && t.id && !existing.has(t.id));
      PROBLEMS = PROBLEMS.concat(added);
      if (state.backend) state.backend.problems = PROBLEMS;
      return added;
    }
    const allIds = new Set([...D.PROBLEMS, ...generatedProblems].map(p => p.id));
    let n = 1;
    const added = [];
    for (const t of topics) {
      if (!t || typeof t !== 'object') continue;
      let id = t.id && !allIds.has(t.id) ? t.id : null;
      if (id) allIds.add(id);
      else { while (allIds.has('N' + n)) n++; id = 'N' + n; allIds.add(id); }
      added.push(Object.assign({}, t, { id, generated: true }));
    }
    generatedProblems = generatedProblems.concat(added);
    saveGenerated();
    PROBLEMS = D.PROBLEMS.concat(generatedProblems);
    return added;
  }

  function renderPicked() {
    const box = $('#kbPicked');
    if (!box) return;
    const ids = [...interestedTopics];
    box.hidden = ids.length === 0;
    if (!ids.length) return;
    const many = allGenerated().length > 0;
    box.innerHTML = `<span class="kb-picked-count">已选 <b>${ids.length}</b> 道感兴趣的历年题</span><span class="kb-picked-ids">${ids.map(esc).join(' · ')} · 将据此生成 2 道衍生练习（非官方题）</span><span class="kb-picked-actions"><button type="button" class="btn-lime-sm" id="kbGenerate">${many ? '按所选再生成 2 道衍生练习 →' : '根据所选生成衍生练习 →'}</button><button type="button" class="btn-line-sm" id="kbClearPick">清空</button></span>`;
  }

  function renderGenBox() {
    const box = $('#kbGenBox');
    if (!box) return;
    const list = allGenerated();
    if (!list.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    const modeLabel = kbGenMode === 'llm' ? '模型生成'
      : kbGenMode === 'simulation' ? '本地模拟生成（未调用模型）'
      : kbGenMode === 'local' ? '离线本地生成（未调用模型）' : '';
    const topicName = id => {
      const t = (archive?.topics || []).find(x => x.id === id);
      return t ? `${id}《${t.title}》` : id;
    };
    const cardHtml = p => {
      if (kbEditTopic === p.id) {
        const methodsEditable = p.id !== state.problemId;
        return `<article class="kb-gen-card kb-gen-editing" data-edit-id="${esc(p.id)}">
          <div class="kb-edit-head"><b>修改 ${esc(p.id)}</b><small>${methodsEditable ? '可直接修改并保存，之后可继续推荐或采用' : '已采用：可改标题、简介、任务与风险；候选方法需换题后才能改'}</small></div>
          <label>标题<input data-edit-field="title" maxlength="60" value="${esc(p.title)}"></label>
          <label>一句话简介<input data-edit-field="sub" maxlength="120" value="${esc(p.sub || '')}"></label>
          <label>背景与任务描述<textarea data-edit-field="background" rows="3" maxlength="1200">${esc(p.background || '')}</textarea></label>
          <label>任务清单（每行一条）<textarea data-edit-field="tasks" rows="3">${esc((p.tasks || []).join('\n'))}</textarea></label>
          <label>风险点（每行一条）<textarea data-edit-field="risks" rows="2">${esc((p.risks || []).join('\n'))}</textarea></label>
          <div class="kb-edit-methods"><span>候选方法（名称 / 说明）</span>
            ${(p.methods || []).map((m, i) => `<div class="kb-edit-method"><input data-edit-method="${i}" data-mf="name" maxlength="60" value="${esc(m.name)}" ${methodsEditable ? '' : 'disabled'}><textarea data-edit-method="${i}" data-mf="desc" rows="2" maxlength="600" ${methodsEditable ? '' : 'disabled'}>${esc(m.desc)}</textarea></div>`).join('')}
          </div>
          <div class="kb-edit-actions"><button type="button" class="btn-lime-sm" data-save-topic="${esc(p.id)}">保存修改</button><button type="button" class="btn-line-sm" data-cancel-topic="1">取消</button></div>
        </article>`;
      }
      return `<article class="kb-gen-card">
        <h3><b>${esc(p.id)}</b> ${esc(p.title)}</h3>
        <small class="kb-gen-sources">依据：${esc((p.source_ids || []).map(topicName).join('、'))}${p.user_hint ? ` · 思路：${esc(p.user_hint)}` : ''}</small>
        <small>${esc(p.type || '')} · ${esc(p.sub || '')}</small>
        <p>${esc(p.background || p.tension || '')}</p>
        ${Array.isArray(p.tasks) && p.tasks.length ? `<ol class="kb-gen-tasks">${p.tasks.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
        <p class="kb-gen-methods">推荐方法：${(p.methods || []).map(m => esc(m.name)).join(' · ')}</p>
        <div class="kb-gen-actions">
          <button type="button" class="btn-lime-sm" data-adopt-topic="${esc(p.id)}">作为练习采用 →</button>
          <button type="button" class="btn-line-sm" data-edit-topic="${esc(p.id)}">修改</button>
          <button type="button" class="btn-line-sm" data-remove-topic="${esc(p.id)}">移除</button>
        </div>
      </article>`;
    };
    box.innerHTML = `<div class="kb-gen-head"><b>基于所选生成的衍生练习（非官方题） · ${list.length}</b>${modeLabel ? `<small>${esc(modeLabel)}</small>` : ''}</div>
      <div class="kb-hint-row">
        <input id="kbHintInput" type="text" maxlength="300" placeholder="不满意？写下你的思路，例如：更偏优化调度 / 方法简单可复算 / 换成海洋渔业场景" value="${esc(kbHint)}">
        <button type="button" class="btn-lime-sm" id="kbRegenerate">按这个思路再生成 →</button>
      </div>` + list.map(cardHtml).join('');
  }

  async function generateTopicsFromPicked(hint = kbHint) {
    if (!archive) return;
    const ids = [...interestedTopics].slice(0, 6);
    if (!ids.length) return;
    hint = String(hint || '').trim();
    kbHint = hint;
    const btn = $('#kbGenerate') || $('#kbRegenerate');
    if (btn) { btn.disabled = true; btn.textContent = '推荐中…'; }
    try {
      let topics = [];
      if (live()) {
        showToast(hint ? '正在按你的思路重新生成衍生练习…' : '正在根据所选历年题生成衍生练习…');
        const data = await api.generateTopics(ids, hint);
        kbGenMode = data.mode || 'llm';
        topics = data.topics || [];
      } else {
        kbGenMode = 'local';
        topics = localTopicProposals(ids, archive.topics, hint);
      }
      const added = addGeneratedProblems(topics);
      renderModel({ keepRadar: true });
      renderGenBox();
      const genBox = $('#kbGenBox');
      if (genBox && added.length) genBox.scrollTop = genBox.scrollHeight;
      showToast(added.length ? `已${hint ? '按你的思路' : ''}生成 ${added.length} 道衍生练习，可在上方修改、采用或重新生成` : '没有生成新的衍生练习，请调整所选历史题后重试');
    } catch (e) {
      showToast(e.message || '生成失败，请重试');
      renderGenBox();
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function applyTopicUpdate(updated) {
    if (!updated || !updated.id) return;
    PROBLEMS = PROBLEMS.map(p => p.id === updated.id ? updated : p);
    if (live()) {
      if (state.backend) state.backend.problems = PROBLEMS;
    } else {
      generatedProblems = generatedProblems.map(p => p.id === updated.id ? updated : p);
      saveGenerated();
    }
  }

  async function saveTopicEdit(id) {
    const p = PROBLEMS.find(x => x.id === id);
    const card = $$('#kbGenBox .kb-gen-card[data-edit-id]').find(el => el.dataset.editId === id);
    if (!p || !card) return;
    const field = f => card.querySelector(`[data-edit-field="${f}"]`)?.value.trim() || '';
    const splitLines = text => text.split('\n').map(s => s.trim()).filter(Boolean);
    const fields = {
      title: field('title'), sub: field('sub'), background: field('background'),
      tasks: splitLines(field('tasks')), risks: splitLines(field('risks'))
    };
    if (!fields.title) return showToast('标题不能为空');
    if (!fields.sub) return showToast('一句话简介不能为空');
    if (!fields.background) return showToast('背景与任务描述不能为空');
    if (!fields.tasks.length || fields.tasks.length > 4) return showToast('任务清单需要 1–4 条（每行一条）');
    if (!fields.risks.length || fields.risks.length > 3) return showToast('风险点需要 1–3 条（每行一条）');
    const methodsEditable = id !== state.problemId;
    if (methodsEditable) {
      fields.methods = (p.methods || []).map((m, i) => ({
        name: (card.querySelector(`[data-edit-method="${i}"][data-mf="name"]`)?.value.trim()) || '',
        desc: (card.querySelector(`[data-edit-method="${i}"][data-mf="desc"]`)?.value.trim()) || ''
      }));
      if (fields.methods.some(m => !m.name || !m.desc)) return showToast('候选方法的名称和说明不能为空');
    }
    try {
      if (live()) {
        const data = await api.updateTopic(id, fields);
        applyTopicUpdate(data.topic);
      } else {
        const merged = Object.assign({}, p, fields);
        if (fields.methods) merged.methods = p.methods.map((m, i) => Object.assign({}, m, fields.methods[i]));
        applyTopicUpdate(merged);
      }
      kbEditTopic = null;
      renderModel({ keepRadar: true });
      renderGenBox();
      showToast('已保存修改');
    } catch (e) { showToast(e.message || '保存失败'); }
  }

  async function removeTopic(id) {
    if (id === state.problemId) return showToast('当前正在使用这道新题，请先切换到其他题再移除');
    if (!confirm(`移除推荐选题 ${id}？`)) return;
    try {
      if (live()) {
        await api.removeTopic(id);
        PROBLEMS = PROBLEMS.filter(p => p.id !== id);
        if (state.backend) state.backend.problems = PROBLEMS;
      } else {
        generatedProblems = generatedProblems.filter(p => p.id !== id);
        saveGenerated();
        PROBLEMS = D.PROBLEMS.concat(generatedProblems);
      }
      if (kbEditTopic === id) kbEditTopic = null;
      renderModel({ keepRadar: true });
      renderGenBox();
      showToast('已移除该推荐');
    } catch (e) { showToast(e.message || '移除失败'); }
  }

  function renderLibrary() {
    if (!archive) return;
    renderPicked();
    const query = $('#kbQuery').value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const year = $('#kbYear').value, mode = $('#kbMode').value;
    const related = archive.related[window.Research?.pid || state.problemId] || [];
    const link = (url, name) => `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(name)} ↗</a>`;
    const cards = [];
    let papers = 0, verified = 0;
    for (const t of archive.topics) {
      if (!t.id.startsWith(year) || (mode === 'related' && !related.includes(t.id))) continue;
      const files = t.files || [], localFiles = t.files_local || [];
      const text = [t.id, t.title, ...(t.tags || []), t.note, ...files.map(f => f.name)].join(' ').toLowerCase();
      const extra = query.filter(q => !text.includes(q));
      const topicPapers = t.papers || [];
      const matches = topicPapers.filter(p => (mode !== 'verified' || p.verified) &&
        extra.every(q => ((p.team || '') + ' ' + (p.summary || '')).toLowerCase().includes(q)));
      if (!matches.length && (extra.length || mode === 'verified')) continue;
      papers += matches.length;
      verified += matches.filter(p => p.verified).length;
      const refs = matches.map(p => `<li>${link(p.url, p.team)} <small>${p.verified ? 'O 奖已核验' : '奖项未核验'}</small>
        ${p.summary ? '<p>摘要笔记 · ' + esc(p.summary) + '</p>' : ''}</li>`).join('');
      const statement = t.statement
        ? `<details class="kb-statement"><summary>原题原文（本地${t.pdf ? ' · PDF' : ' · 文本'}）</summary><pre>${esc(t.statement.slice(0, 4500))}${t.statement.length > 4500 ? '\n…（已截断，完整内容见本地 PDF）' : ''}</pre></details>`
        : '<p class="kb-local-note">本地提供中文主题与建模提示。未收录的原题请通过外部链接查阅。</p>';
      cards.push(`<article>
        <h3><label class="kb-pick"><input type="checkbox" data-interest-id="${esc(t.id)}" ${interestedTopics.has(t.id) ? 'checked' : ''}><span>感兴趣</span></label><b>${esc(t.id)}</b> ${esc(t.title)}</h3>
        ${window.Research?.active ? `<button class="btn-line-sm" data-study="${esc(t.id)}">用这道题建项目</button>` : ''}
        <small>${(t.tags || []).map(esc).join(' · ')}</small><p>建模提示 · ${esc(t.note)}</p>
        ${t.pdf ? `<p class="kb-local-link"><a href="${libraryBase()}${esc(t.pdf)}" target="_blank" rel="noopener">本地原题 PDF · ${esc(t.id)} ↗</a><small>已随题库打包，无需联网</small></p>` : ''}
        ${statement}
        <div>${localFiles.map(f => `<a href="${libraryBase()}${esc(f.local)}" target="_blank" rel="noopener">${esc(f.name)}（本地附件）↗</a>`).join(' ')}
        ${files.map(f => link(f.url, f.name)).join(' ')}
        ${t.problem ? link(t.problem, '原题来源（需联网）') : ''} ${t.official ? link(t.official, 'COMAP 题目目录') : ''}
        ${t.results ? link(t.results, '官方获奖名单') : ''}</div>
        ${refs ? `<details ${extra.length ? 'open' : ''}><summary>参赛论文 · ${matches.length} 篇（索引在本地，原文需联网）</summary><ul>${refs}</ul></details>` : ''}
      </article>`);
    }
    $('#kbCount').textContent = `${cards.length} 道题 · ${papers} 篇论文索引 · ${verified} 个 O 奖队号已核验 · 题库资料已存本地`;
    $('#kbRows').innerHTML = cards.join('') || (mode === 'related' && !related.length ? '请先在工作区选题。' : '没有匹配资料。');
    $('#kbRows').scrollTop = 0;
  }

  async function openLibrary(focus = true) {
    const dlg = $('#library');
    if (dlg && !dlg.open) dlg.showModal();
    if (focus) $('#kbQuery').focus();
    if (!archive) {
      $('#kbCount').textContent = '读取本地题库…';
      try {
        archive = await api.knowledge();
        for (const y of new Set(archive.topics.map(t => t.id.slice(0, 4)))) $('#kbYear').add(new Option(y, y));
      } catch {
        $('#kbCount').textContent = '本地题库暂不可用，请启动 MCM Studio 服务后重试。';
        return;
      }
    }
    renderGenBox();
    renderLibrary();
  }

  function bindLibrary() {
    for (const id of ['#kbQuery', '#kbYear', '#kbMode']) $(id).addEventListener('input', renderLibrary);
    $('#libraryOpen').addEventListener('click', () => openLibrary());
    $('#libraryTop')?.addEventListener('click', () => openLibrary());
    $('#kbRows').addEventListener('change', e => {
      const cb = e.target.closest('[data-interest-id]');
      if (!cb) return;
      if (cb.checked) interestedTopics.add(cb.dataset.interestId); else interestedTopics.delete(cb.dataset.interestId);
      saveInterest();
      renderPicked();
    });
    $('#kbPicked').addEventListener('click', e => {
      if (e.target.closest('#kbGenerate')) { generateTopicsFromPicked(kbHint); return; }
      if (e.target.closest('#kbClearPick')) { interestedTopics.clear(); saveInterest(); renderLibrary(); }
    });
    $('#kbGenBox').addEventListener('input', e => {
      if (e.target.id === 'kbHintInput') kbHint = e.target.value;
    });
    $('#kbGenBox').addEventListener('click', e => {
      if (e.target.closest('#kbRegenerate')) { generateTopicsFromPicked($('#kbHintInput')?.value || kbHint); return; }
      const adopt = e.target.closest('[data-adopt-topic]');
      if (adopt && window.Research?.active) { $('#library').close(); window.Research.adopt(PROBLEMS.find(p=>p.id===adopt.dataset.adoptTopic)); return; }
      if (adopt) { const id = adopt.dataset.adoptTopic; $('#library').close(); selectProblem(id); return; }
      const edit = e.target.closest('[data-edit-topic]');
      if (edit) { kbEditTopic = edit.dataset.editTopic; renderGenBox(); const first = $('#kbGenBox [data-edit-field="title"]'); if (first) { first.focus(); first.select?.(); } return; }
      if (e.target.closest('[data-cancel-topic]')) { kbEditTopic = null; renderGenBox(); return; }
      const save = e.target.closest('[data-save-topic]');
      if (save) { saveTopicEdit(save.dataset.saveTopic); return; }
      const rm = e.target.closest('[data-remove-topic]');
      if (rm) { removeTopic(rm.dataset.removeTopic); }
    });
  }

  function bindEvents() {
    bindLibrary();
    $('#teamOpen')?.addEventListener('click', openTeamDialog);
    $('#teamDialogBody')?.addEventListener('change', e => {
      const cb = e.target.closest('[data-team-role]');
      if (cb) changeTeamRole(cb);
    });
    els.deliverablePanel.addEventListener('click', e => {
      if (live() && e.target.closest('[data-retry]')) { mutate(() => api.retry(state.problemId, state.backend.decision.decision_id)); return; }
      const editArt = e.target.closest('[data-edit-artifact]');
      if (editArt) { e.preventDefault(); editingArtifact = editArt.dataset.editArtifact; renderDeliverable(); const ta = $('#artifactEditor'); if (ta) ta.focus(); return; }
      if (e.target.closest('[data-cancel-artifact]')) { editingArtifact = null; renderDeliverable(); return; }
      const saveArt = e.target.closest('[data-save-artifact]');
      if (saveArt) { saveArtifact(saveArt.dataset.saveArtifact); }
    });
    // view switch & brand
    els.viewSwitch.addEventListener('click', e => {
      const btn = e.target.closest('[data-view-btn]');
      if (btn) setView(btn.dataset.viewBtn);
    });
    $('.brand').addEventListener('click', e => { e.preventDefault(); setView('model'); });
    els.draftShortcut.addEventListener('click', () => setView('paper'));
    window.addEventListener('hashchange', routeFromHash);
    window.addEventListener('popstate', routeFromHash);
    els.sourcePill.addEventListener('click', () => syncBackend(true));

    // model interactions
    els.problemList.addEventListener('click', e => {
      const btn = e.target.closest('[data-problem-id]');
      if (btn) selectProblem(btn.dataset.problemId);
    });
    els.radarMount.addEventListener('click', e => {
      const pt = e.target.closest('[data-problem-id]');
      if (pt) selectProblem(pt.dataset.problemId);
    });
    els.radarMount.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const pt = e.target.closest('[data-problem-id]');
      if (pt) { e.preventDefault(); selectProblem(pt.dataset.problemId); }
    });
    els.agentStrip.addEventListener('click', e => {
      const card = e.target.closest('[data-agent-role]');
      if (!card) return;
      openAgent(card.dataset.agentRole);
    });
    els.agentView.addEventListener('click', e => {
      const open = e.target.closest('[data-agent-open]');
      if (open) { openAgent(open.dataset.agentOpen); return; }
      if (e.target.closest('[data-agent-back]')) setView('model');
    });
    if (els.paperView) els.paperView.addEventListener('click', e => {
      if (live() && e.target.closest('#paperReviewTask [data-review-run]')) return runReview();
      const open = e.target.closest('[data-paper-task-open]');
      if (open) { openTask(open.dataset.paperTaskOpen); return; }
      if (e.target.closest('[data-advance-paper-task]')) { advanceTask('T3'); return; }
      if (e.target.closest('[data-reject-paper-task]')) {
        if (!hasProblem()) return;
        const pid = state.problemId;
        const ops = Object.assign({}, state.taskOps[pid] || {});
        ops.T2 = { status: 'in_progress', progress: 55 };
        ops.T5 = { status: 'in_progress', progress: 48 };
        delete ops.T3;
        delete ops.T4;
        state.taskOps[pid] = ops;
        addLog('advisor', '审稿退回：要求重做实验与稳健性检验后再送审');
        persistState();
        setView('model', { taskId: 'build' });
        showToast('审稿官已退回：请重做实验后再次送审');
        return;
      }
    });
    els.modelView.addEventListener('click', e => {
      const open = e.target.closest('[data-task-open]');
      if (open) { openTask(open.dataset.taskOpen); return; }
      if (e.target.closest('[data-task-paper]')) { setView('paper'); return; }
      if (e.target.closest('[data-task-scroll]')) { spotlightSection(els.tasksPanel, true); return; }
      if (e.target.closest('[data-task-back]')) { openTask('hub'); return; }
    });
    if (els.taskHubNext) els.taskHubNext.addEventListener('click', () => {
      const action = getFlowState().next.action;
      if (action === 'paper') setView('paper');
      else openTask(action === 'topic' ? 'topic' : action === 'method' ? 'method' : action === 'build' ? 'build' : 'review');
    });
    if (els.taskHubReset) els.taskHubReset.addEventListener('click', () => {
      if (live()) {
        if (confirm('清除当前工作区全部选题、任务、成果和草稿？')) return mutate(api.reset);
        return;
      }
      try {
        Object.keys(localStorage).filter(k => k.startsWith('tribody-mcm:v1:')).forEach(k => localStorage.removeItem(k));
      } catch {}
      state.decision = {};
      state.taskOps = {};
      state.logs = {};
      state.methodChoice = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
      state.problemId = null;
      state.liveDecisionChoice = null;
      state.taskId = 'hub';
      state.paperLoaded = false;
      state.paperProblem = null;
      state.paperResolved = [];
      state.activeRange = null;
      state.lastEditable = null;
      state.activeSection = 'summary';
      state.activeCopilotTab = 'review';
      generatedProblems = [];
      writeLS(GENERATED_KEY, []);
      clearTimeout(state.saveTimer);
      clearTimeout(state.statsTimer);
      if (els.paperSheet) els.paperSheet.innerHTML = '';
      if (els.taskDialog && els.taskDialog.open) els.taskDialog.close();
      setView('model', { taskId: 'hub', replace: true });
      showToast('已重置到选题前');
    });
    els.agentStrip.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('[data-agent-role]');
      if (card) { e.preventDefault(); card.click(); }
    });
    els.methodTabs.addEventListener('click', e => {
      const btn = e.target.closest('[data-method-idx]');
      if (btn) selectMethod(btn.dataset.methodIdx);
    });
    if ($('#jumpMethodBtn')) $('#jumpMethodBtn').addEventListener('click', () => {
      const section = document.querySelector('.agent-section');
      spotlightSection(section, true);
    });
    if ($('#startBriefBtn')) $('#startBriefBtn').addEventListener('click', runFlowNext);
    if (els.flowNextBtn) els.flowNextBtn.addEventListener('click', runFlowNext);
    if (els.flowTrack) els.flowTrack.addEventListener('click', e => {
      const step = e.target.closest('[data-flow-step]');
      if (step) focusFlowStep(step.dataset.flowStep);
    });

    els.decisionBody.addEventListener('click', e => {
      const opt = e.target.closest('[data-decision-option]');
      if (opt) { selectMethod(Number(opt.dataset.decisionOption)); return; }
      if (e.target.closest('[data-resolve-local]')) { resolveLocalDecision(); return; }
      if (e.target.closest('[data-change-decision]')) { changeDecision(); return; }
      if (e.target.closest('[data-open-paper]')) { setView('paper'); return; }
      const liveOpt = e.target.closest('[data-live-decision-option]');
      if (liveOpt) {
        state.liveDecisionChoice = liveOpt.dataset.liveDecisionOption;
        renderDecision();
        return;
      }
      const liveSubmit = e.target.closest('[data-live-decision-submit]');
      if (liveSubmit) { resolveLiveDecision(liveSubmit.dataset.decisionId); return; }
    });

    els.tasksList.addEventListener('click', e => {
      const adv = e.target.closest('[data-advance-task]');
      if (adv) { advanceTask(adv.dataset.advanceTask); return; }
      const item = e.target.closest('[data-task-id]');
      if (item) openTaskDialog(item.dataset.taskId);
    });
    els.taskDialogFoot.addEventListener('click', e => {
      if (e.target.closest('[data-copy-task-brief]')) {
        const dt = state.dialogTask;
        if (!dt) return;
        const tk = dt.task;
        const ag = agentRuntime(tk.owner);
        const text = `[${tk.task_id}] ${tk.title}\nAgent: ${ag.name} | Status: ${STATUS_LABEL[tk.status] || tk.status} | Progress: ${Math.round(tk.progress || 0)}%\n${tk.notes || ''}`;
        copyText(text, '任务简报已复制');
        return;
      }
      const adv = e.target.closest('[data-advance-task]');
      if (adv) advanceTask(adv.dataset.advanceTask);
    });

    // global dialog close handlers
    document.addEventListener('click', e => {
      const closeBtn = e.target.closest('[data-close-dialog]');
      if (closeBtn) {
        const dlg = closeBtn.closest('dialog');
        if (dlg) dlg.close();
        return;
      }
      if (e.target instanceof HTMLDialogElement && e.target.classList.contains('studio-dialog')) {
        e.target.close();
      }
    });

    // paper outline, tabs, copilot
    els.paperOutline.addEventListener('click', e => {
      const btn = e.target.closest('[data-outline-section]');
      if (!btn) return;
      hideSelToolbar();
      focusSection(btn.dataset.outlineSection);
    });
    $('.copilot-tabs').addEventListener('click', e => {
      const btn = e.target.closest('[data-copilot-tab]');
      if (btn) setCopilotTab(btn.dataset.copilotTab);
    });
    els.copilotBody.addEventListener('click', e => {
      if (e.target.closest('[data-review-run]') && live()) return runReview();
      const fixBtn = e.target.closest('[data-fix-toggle]');
      if (fixBtn) { toggleReviewFix(fixBtn.dataset.fixToggle, fixBtn.dataset.fixResolve === '1'); return; }
      const focusBtn = e.target.closest('[data-focus-section]');
      if (focusBtn) { focusSection(focusBtn.dataset.focusSection, { fromCopilot: true }); return; }
      if (e.target.closest('[data-insert-continuation]')) { insertContinuation(); return; }
      const figBtn = e.target.closest('[data-insert-figure]');
      if (figBtn) { insertFigure(figBtn.dataset.insertFigure); return; }
    });
    $('#continueBtn').addEventListener('click', () => {
      setCopilotTab('scribe');
      try { $('.paper-copilot').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch { /* noop */ }
      if (live()) return insertContinuation();
      showToast('已打开续写建议');
    });

    // formatting toolbar
    $$('.paper-tools [data-format]').forEach(btn => {
      btn.addEventListener('mousedown', e => e.preventDefault());
      btn.addEventListener('click', () => handleFormat(btn.dataset.format));
    });

    // paper content events
    els.paperSheet.addEventListener('input', () => {
      if (!state.paperLoaded) return;
      scheduleSave();
      scheduleOutlineSpy();
    });
    document.addEventListener('focusin', e => {
      const ed = e.target.closest?.('#paperSheet [contenteditable="true"]');
      if (!ed) return;
      state.lastEditable = ed;
      const sec = ed.closest('.paper-section');
      if (sec && sec.dataset.section && sec.dataset.section !== state.activeSection) {
        state.activeSection = sec.dataset.section;
        updateOutlineActive();
        if (state.activeCopilotTab === 'scribe') renderCopilot();
      }
    });
    const scheduleSelection = () => {
      clearTimeout(state.selTimer);
      state.selTimer = setTimeout(updateSelectionToolbar, 110);
    };
    document.addEventListener('selectionchange', scheduleSelection);
    els.paperSheet.addEventListener('mouseup', scheduleSelection);
    els.paperSheet.addEventListener('keyup', scheduleSelection);
    els.selToolbar.addEventListener('mousedown', e => e.preventDefault());
    els.selToolbar.addEventListener('click', e => {
      const btn = e.target.closest('[data-ai-action]');
      if (btn) applyAiAction(btn.dataset.aiAction);
    });
    document.addEventListener('mousedown', e => {
      if (!els.selToolbar.hidden && !e.target.closest('#selToolbar')) hideSelToolbar();
    });
    els.paperScroll.addEventListener('scroll', () => { hideSelToolbar(); scheduleOutlineSpy(); }, { passive: true });
    window.addEventListener('scroll', () => { if (state.view === 'paper') { hideSelToolbar(); scheduleOutlineSpy(); } }, { passive: true });

    // export dialog
    $('#exportBtn').addEventListener('click', openExportDialog);
    $('#printPaperBtn').addEventListener('click', printPaper);
    $('#downloadHtmlBtn').addEventListener('click', downloadHtmlCopy);
    els.exportDialog.addEventListener('change', e => {
      if (e.target.name === 'paperFont') {
        state.paperFontSize = FONT_PX[e.target.value] || 15.5;
        applyPaperFontSize();
        refreshPaperStats();
        saveDraft(true);
      } else if (e.target.name === 'paperSize') {
        state.paperSize = e.target.value === 'a4' ? 'a4' : 'letter';
        applyPrintStyle();
        saveDraft(true);
      }
    });

    // reset draft (two-step arm)
    let resetArmed = false;
    let resetTimer = 0;
    const disarmReset = () => {
      resetArmed = false;
      clearTimeout(resetTimer);
      delete els.resetDraftBtn.dataset.armed;
      els.resetDraftBtn.textContent = '↺';
    };
    els.resetDraftBtn.addEventListener('click', () => {
      if (!state.paperLoaded) return;
      if (live()) return;
      if (!resetArmed) {
        resetArmed = true;
        els.resetDraftBtn.dataset.armed = 'true';
        els.resetDraftBtn.textContent = '确认重置？';
        resetTimer = setTimeout(disarmReset, 2800);
        return;
      }
      disarmReset();
      const p = currentProblem();
      try { localStorage.removeItem(DRAFT_PREFIX + p.id); } catch { /* ignore */ }
      els.paperSheet.innerHTML = seedForProblem(p);
      state.paperResolved = [];
      state.paperFontSize = 15.5;
      state.paperSize = 'letter';
      state.activeSection = getPaperSections()[0]?.dataset.section || 'summary';
      state.lastEditable = null;
      state.activeRange = null;
      hideSelToolbar();
      applyPaperFontSize();
      applyPrintStyle();
      renderOutline();
      renderCopilot();
      refreshPaperStats();
      saveDraft(true);
      els.paperScroll.scrollTop = 0;
      showToast('已恢复示例草稿');
    });

    if (location.pathname !== '/try/') setInterval(() => { if (!document.hidden) syncBackend(); }, 4000);
    window.addEventListener('beforeunload', e => {
      if (dirty || saving) { e.preventDefault(); e.returnValue = ''; }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopField();
      } else {
        syncBackend();
        if (state.view === 'model') startField();

      }
    });
  }

  function scheduleOutlineSpy() {
    if (state.outlineRaf || state.view !== 'paper' || !state.paperLoaded) return;
    state.outlineRaf = requestAnimationFrame(() => {
      state.outlineRaf = 0;
      const sections = getPaperSections();
      if (!sections.length) return;
      let current = sections[0].dataset.section || state.activeSection;
      const threshold = 300;
      for (const sec of sections) {
        if (sec.getBoundingClientRect().top <= threshold) current = sec.dataset.section || current;
      }
      if (current && current !== state.activeSection) {
        state.activeSection = current;
        updateOutlineActive();
        if (state.activeCopilotTab === 'scribe') renderCopilot();
      }
    });
  }

  /* ================================================================
     INIT
     ================================================================ */
  async function init() {
    if (window.Research && !new URLSearchParams(location.search).has('classic')) {
      bindLibrary();
      $('#teamOpen').addEventListener('click',openTeamDialog);
      $('#teamDialogBody').addEventListener('change',e=>{ if(e.target.matches('[data-team-role]')) changeTeamRole(e.target); });
      document.addEventListener('click',e=>{
        if(e.target.closest('[data-close-dialog]')) e.target.closest('dialog')?.close();
        const id=e.target.closest('[data-study]')?.dataset.study;
        if(id){ $('#library').close(); window.Research.study(archive.topics.find(t=>t.id===id)); }
      });
      return window.Research.start({api,esc,agentGlyph,crewStreams,radarSvg,openLibrary,showToast,CREW_META,
        async connect(){
          const data=await api.snapshot();
          if(!data.is_demo){state.backend=data; PROBLEMS=data.problems; state.problemId=data.selected_problem_id;renderTeamButton();}
          else PROBLEMS=D.PROBLEMS.concat(generatedProblems);
          return data;
        }});
    }
    if (api.hosted) {
      document.querySelector('.rooms-link')?.addEventListener('click', async e => {
        e.preventDefault();
        if (!busy && !generating && await saveDraft()) location.assign(document.querySelector('.rooms-link').href);
      });
      window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    }
    bindEvents();
    initFieldCanvas();
    updateSourcePill();
    renderModel();
    applyPrintStyle();

    await syncBackend(false);
    if (api.hosted && !live()) return;
    const params = new URLSearchParams(location.search);
    const taskMatch = /^#task\/([a-z]+)$/.exec(location.hash);
    const agentMatch = /^#agent\/([a-z]+)$/.exec(location.hash);
    const taskKey = taskMatch && TASK_ORDER.includes(taskMatch[1]) ? taskMatch[1] : (agentMatch && AGENT_TASK[agentMatch[1]] ? AGENT_TASK[agentMatch[1]] : null);
    if (taskKey === 'review') {
      setView('paper', { skipHash: true });
    } else if (taskKey) {
      setView('model', { skipHash: true, taskId: taskKey });
    } else {
      const initialPaper = location.hash === '#paper' || params.get('view') === 'paper';
      setView(initialPaper ? 'paper' : 'model', { skipHash: !initialPaper, replace: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();