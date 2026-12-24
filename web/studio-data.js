/* TriBody MCM Studio — curated demo data, sample figures and sample manuscript.
 * Everything in this file is illustrative interface content, not official MCM/ICM problems or real data. */
(() => {
  'use strict';

  const AGENT_META = [
    { id: 'hub', name: '选题拆题官', en: 'HUB', accent: '#d7ff3f', defaultModel: 'Gemini 4 Neon', role: '拆题 · 立假设 · 派单验收', duty: '把赛题拆成可验证的建模问题，守住约束与时间预算。' },
    { id: 'executor', name: '建模求解', en: 'EXECUTOR', accent: '#7aa2ff', defaultModel: 'GPT-6.3 Astra', role: '推导 · 求解 · 实验验证', duty: '把方法路线落成公式、代码、图表与可复现的实验。' },
    { id: 'advisor', name: '审稿官评审', en: 'ADVISOR', accent: '#ff8266', defaultModel: 'Claude Opus', role: '质疑 · 取舍 · 风险把关', duty: '在定稿前挑战假设、量纲、稳健性与叙事漏洞。' }
  ];

  const PROBLEMS = [
    {
      id: 'A', type: '连续型', typeEn: 'CONTINUOUS', title: '熔毁边缘', sub: '极端热浪下的城市电网韧性',
      paperShort: 'When the Grid Meets the Heat',
      paperTitle: 'When the Grid Meets the Heat: A Jump-Diffusion Resilience Model for Urban Power Systems',
      enName: 'urban power-grid resilience under extreme heat',
      enTension: 'rising cooling demand and transformer overload reinforce each other during heatwaves',
      score: 84, radar: [-0.55, 0.20],
      metrics: [['数据可得性', 72], ['建模空间', 91], ['叙事张力', 86]],
      risks: ['负荷尾部相关性', '电网拓扑简化'],
      tension: '极端热浪下“降温负荷激增”与“设备过载”的正反馈',
      assumptionBrief: '忽略跨区输电约束，聚焦配网级负荷',
      solveBrief: '蒙特卡洛 + 情景生成，输出失负荷概率',
      robustBrief: '尾部参数与热浪持续时间双扰动',
      progress: 58,
      methods: [
        { name: '随机微分方程 + 极值理论', desc: '用带跳跃项的随机过程刻画热浪冲击下的负荷尖峰，并以广义帕累托分布估计极端失负荷风险。', formula: 'dL<sub>t</sub> = μ(L<sub>t</sub>, t) dt + σ(L<sub>t</sub>, t) dW<sub>t</sub> + J<sub>t</sub> dN<sub>t</sub>', formulaNote: '跳跃扩散刻画“热浪—空调负荷—变压器过载”的尾部反馈', tags: ['跳跃扩散', 'EVT', '蒙特卡洛'], bars: [88, 80, 74] },
        { name: '两阶段随机规划 + 最优切负荷', desc: '先在高概率情景下安排机组出力，再在极端情景中按优先级切除可中断负荷，给出韧性成本曲线。', formula: 'min <i>E</i>[ c<sup>⊤</sup>x + Q(x, ξ) ]', formulaNote: '第一阶段保供、第二阶段止损，权衡韧性投资与失负荷损失', tags: ['随机规划', '切负荷', '韧性曲线'], bars: [84, 86, 82] },
        { name: '极值回归 + 情景回放', desc: '用历史热浪事件拟合负荷—温度非线性响应，回放典型极端日，快速得到可解释的失负荷估计。', formula: 'P(L &gt; l) ≈ (1 + ξ(l − μ)/σ)<sup>−1/ξ</sup>', formulaNote: '小样本下也能给出尾部风险区间，适合作为保守基线', tags: ['极值理论', '情景回放', '可解释'], bars: [70, 88, 86] }
      ]
    },
    {
      id: 'B', type: '离散型', typeEn: 'DISCRETE', title: '最后一公里', sub: '山地景区无人机应急补给调度',
      paperShort: 'The Last Mile Above the Valley',
      paperTitle: 'The Last Mile Above the Valley: Robust Drone Scheduling for Emergency Supplies',
      enName: 'emergency drone rescheduling in mountainous scenic areas',
      enTension: 'many small, time-critical demand points conflict with limited drone endurance',
      score: 88, radar: [0.28, 0.45],
      metrics: [['数据可得性', 82], ['建模空间', 88], ['叙事张力', 90]],
      risks: ['风速不确定性', '多机协同冲突'],
      tension: '景区应急需求“多点、小批量、强时效”与无人机续航受限',
      assumptionBrief: '起降点固定、需求可聚合为小时级',
      solveBrief: '鲁棒优化求基线调度表',
      robustBrief: '风速与需求双情景压力测试',
      progress: 72,
      methods: [
        { name: '鲁棒 VRP + 两阶段随机规划', desc: '在风速与需求扰动下最小化飞行成本，并用条件风险价值约束最坏延误，输出可执行的调度表。', formula: 'min Σ c<sub>ij</sub>x<sub>ij</sub> + λ · CVaR<sub>α</sub>(L)', formulaNote: 'λ 控制成本与应急延误的保守程度，可直接做帕累托扫描', tags: ['鲁棒优化', 'VRP', 'CVaR'], bars: [86, 84, 90] },
        { name: '时空图网络 + 滚动时域', desc: '将起降点与航线建成时空图，用图网络预测需求热度，再以滚动时域方式重排下一小时架次。', formula: 'd̂<sub>i,t+1</sub> = f<sub>θ</sub>(G<sub>t</sub>, X<sub>t</sub>)', formulaNote: '预测与调度解耦，便于用真实数据持续更新', tags: ['图神经网络', '滚动时域', '需求预测'], bars: [90, 74, 70] },
        { name: '多起点贪心 + 局部搜索', desc: '以多起点构造初始航线，再用 2-opt、relocate 与 swap 邻域快速改进，适合作为对照基线。', formula: 'L = L<sub>0</sub> ⊕ 2-opt ⊕ relocate ⊕ swap', formulaNote: '实现成本低、可解释，可作为上界对照验证复杂模型收益', tags: ['构造启发式', '局部搜索', '基线'], bars: [68, 90, 94] }
      ]
    },
    {
      id: 'C', type: '数据型', typeEn: 'DATA-DRIVEN', title: '被平均的城市', sub: '公共充电网络的公平与效率',
      paperShort: 'Beyond the Averaged City',
      paperTitle: 'Beyond the Averaged City: A Fairness–Efficiency Evaluation Framework for Public EV Charging Networks',
      enName: 'fairness and efficiency in public EV charging networks',
      enTension: 'spatial fairness and utilization efficiency do not always move in the same direction',
      score: 92, radar: [0.56, 0.46],
      metrics: [['数据可得性', 88], ['建模空间', 94], ['叙事张力', 90]],
      risks: ['指标共线性', '空间权重敏感性'],
      tension: '充电设施的“空间公平”与“使用效率”并不总是同向',
      assumptionBrief: '以 15 分钟出行圈聚合需求，指标无量纲化',
      solveBrief: '组合赋权评价 + SHAP 归因基线',
      robustBrief: '权重扰动 × 空间平滑双因素检验',
      progress: 68,
      methods: [
        { name: 'EWM–TOPSIS + 可解释 GBDT', desc: '先用熵权-TOPSIS 构造“公平—效率”综合指数，再用梯度提升树识别非线性驱动因素，SHAP 给出可解释归因。', formula: 'S<sub>i</sub> = 100 · <span class="frac"><span class="num">D<sub>i</sub><sup>−</sup></span><span class="den">D<sub>i</sub><sup>−</sup> + D<sub>i</sub><sup>+</sup></span></span>', formulaNote: '组合赋权 · 贴近度排序 · SHAP 归因：评价与解释闭环', tags: ['熵权法', 'TOPSIS', 'XGBoost', 'SHAP'], bars: [84, 92, 88] },
        { name: '空间杜宾模型 + 分位数回归', desc: '直接估计空间溢出与异质性，用边际效应解释邻近城市群对本地公平性的影响，适合作为计量对照。', formula: 'y = ρ W y + Xβ + WXθ + ε', formulaNote: 'ρ 捕捉空间溢出，分位数回归刻画不同效率水平的异质性', tags: ['空间计量', '分位数回归', '溢出效应'], bars: [88, 78, 74] },
        { name: 'AHP + 灰色关联分析', desc: '用专家判断构造权重，再以小样本灰色关联度完成排序，适合在数据不完整时快速形成可辩护的基线。', formula: 'r<sub>i</sub> = (1/n) Σ<sub>k</sub> (min Δ + ρ max Δ) / (Δ<sub>ik</sub> + ρ max Δ)', formulaNote: '专家权重可解释、灰色关联对小样本友好，但创新性有限', tags: ['AHP', '灰色关联', '小样本'], bars: [64, 86, 90] }
      ]
    },
    {
      id: 'D', type: '运筹型', typeEn: 'OPERATIONS', title: '绿色航线', sub: '港口氢能改造的分期投资',
      paperShort: 'Greener Berths',
      paperTitle: 'Greener Berths: A Multi-Objective Investment Roadmap for Port Hydrogen Retrofits',
      enName: 'phased hydrogen retrofits in container ports',
      enTension: 'high upfront investment and long-run savings create a cross-period commitment problem',
      score: 79, radar: [0.36, 0.10],
      metrics: [['数据可得性', 70], ['建模空间', 84], ['叙事张力', 82]],
      risks: ['投资参数主观性', '政策情景跳变'],
      tension: '高碳锁定与绿色改造的“先投—后省”跨期矛盾',
      assumptionBrief: '泊位需求按年粒度聚合，补贴政策外生',
      solveBrief: '多目标 MILP 求 Pareto 前沿',
      robustBrief: '补贴退坡与碳价情景检验',
      progress: 44,
      methods: [
        { name: '多目标混合整数规划', desc: '同时最小化资本开支、碳排放与供能风险，输出分期改造的 Pareto 前沿与推荐投资时点。', formula: 'min (C<sub>capex</sub>, E<sub>carbon</sub>, R<sub>risk</sub>)<sup>⊤</sup> s.t. Ax ≤ b', formulaNote: '离散投资时点 + 连续产能配置，适合给出清晰的分期路线图', tags: ['MILP', 'Pareto', '分期投资'], bars: [86, 84, 82] },
        { name: '系统动力学 + 情景仿真', desc: '把泊位需求、氢价、设备折旧与补贴退坡建成反馈回路，模拟不同政策情景下的长期演化。', formula: 'X<sub>t+1</sub> = X<sub>t</sub> + ∫(inflow − outflow) dt', formulaNote: '擅长刻画反馈与滞后，但最优性不如规划模型直接', tags: ['系统动力学', '情景仿真', '政策评估'], bars: [80, 82, 76] },
        { name: '实物期权 + 延迟决策', desc: '把改造视为可延迟的期权，在高不确定性下评估“等待一年再投”的价值，避免一次性押注。', formula: 'V = max(NPV<sub>now</sub>, e<sup>−rΔt</sup><i>E</i>[V<sub>wait</sub>])', formulaNote: '为“何时投”提供金融直觉，可与 MILP 互相校验', tags: ['实物期权', '不确定性', '择时'], bars: [84, 74, 72] }
      ]
    },
    {
      id: 'E', type: '环境型', typeEn: 'ENVIRONMENT', title: '退潮之后', sub: '滨海湿地修复的生态—经济耦合',
      paperShort: 'After the Tide',
      paperTitle: 'After the Tide: Coupling Ecological Restoration and Economic Value in Coastal Wetlands',
      enName: 'ecological–economic coupling in coastal wetland restoration',
      enTension: 'short-run restoration costs and long-run ecosystem service value are misaligned',
      score: 81, radar: [-0.36, -0.26],
      metrics: [['数据可得性', 78], ['建模空间', 82], ['叙事张力', 85]],
      risks: ['参数多而数据稀', '生态阈值非线性'],
      tension: '短期修复成本与长期生态服务价值之间的错配',
      assumptionBrief: '以水交换周期为时间步，分区管理',
      solveBrief: 'SD 基线 + 情景对照',
      robustBrief: '关键参数拉丁超立方抽样',
      progress: 52,
      methods: [
        { name: '系统动力学 + 情景分析', desc: '将水文交换、植被恢复与生态服务价值纳入存量—流量反馈，比较不同修复强度下的长期轨迹。', formula: 'dE/dt = αR(t) − βD(E) + γS(t)', formulaNote: 'R 为修复投入，D(E) 为退化损失，S(t) 为生态服务补偿', tags: ['系统动力学', '情景分析', '反馈回路'], bars: [82, 84, 80] },
        { name: '元胞自动机 + 生态服务价值核算', desc: '在空间网格上模拟湿地斑块演化，并把面积变化换算为可货币化的生态服务价值。', formula: 'S<sub>i,t+1</sub> = f(S<sub>i,t</sub>, N<sub>i,t</sub>, θ)', formulaNote: '空间格局变化直观可见，适合配合修复分区地图讲故事', tags: ['元胞自动机', '空间模拟', '价值核算'], bars: [86, 78, 74] },
        { name: 'DPSIR 指标框架 + 障碍度模型', desc: '从驱动力—压力—状态—影响—响应五层构造指标体系，用障碍度定位修复瓶颈。', formula: 'O<sub>i</sub> = (1 − w<sub>i</sub>r<sub>i</sub>) / Σ(1 − w<sub>i</sub>r<sub>i</sub>)', formulaNote: '指标诊断强、动态性弱，适合作为政策建议的支撑', tags: ['DPSIR', '障碍度', '指标诊断'], bars: [66, 88, 88] }
      ]
    },
    {
      id: 'F', type: '政策型', typeEn: 'POLICY', title: '算法防线', sub: '生成式 AI 风险传播与监管',
      paperShort: 'The Algorithmic Firewall',
      paperTitle: 'The Algorithmic Firewall: Modeling Risk Contagion and Adaptive Regulation of Generative AI',
      enName: 'risk contagion and adaptive regulation of generative AI',
      enTension: 'the speed of risk diffusion outpaces the speed of regulatory response',
      score: 76, radar: [-0.08, -0.62],
      metrics: [['数据可得性', 68], ['建模空间', 86], ['叙事张力', 88]],
      risks: ['参数主观性', '传播机制简化'],
      tension: '创新收益与风险扩散的“速度差”',
      assumptionBrief: '异构人群分层，监管工具外生',
      solveBrief: '博弈均衡 + 传播仿真基线',
      robustBrief: '监管强度与网络结构双扰动',
      progress: 37,
      methods: [
        { name: '多层网络传播 + 演化博弈', desc: '在“用户—平台—监管”多层网络上耦合风险传播与策略演化，求解监管强度与合规成本的均衡。', formula: 'dx/dt = x(1−x)[ΔU<sub>reg</sub>(y) − C<sub>reg</sub>]', formulaNote: 'x 为监管者严格监管比例，y 为平台合规比例', tags: ['演化博弈', '多层网络', '均衡分析'], bars: [88, 82, 70] },
        { name: 'Agent-Based Model + 政策沙盒', desc: '为开发者、平台、用户与监管者设定行为规则，在沙盒中比较事前许可、事后追责与透明度披露。', formula: 'S<sub>t+1</sub> = F(S<sub>t</sub>, A<sub>i,t</sub>, π)', formulaNote: '能刻画异质主体与涌现现象，但参数校准需要透明说明', tags: ['ABM', '政策沙盒', '涌现'], bars: [90, 72, 68] },
        { name: '风险矩阵 + 系统聚类', desc: '按发生概率与影响强度构造风险矩阵，再用系统聚类划分风险簇，快速形成监管优先级清单。', formula: 'R<sub>ij</sub> = P<sub>i</sub> × I<sub>j</sub> × D<sub>k</sub>', formulaNote: '适合作为政策建议的落地层，可与传播模型组合', tags: ['风险矩阵', '聚类', '优先级'], bars: [64, 90, 90] }
      ]
    }
  ];

  /* ---------------- Sample figures (inline SVG, print-friendly) ---------------- */
  const SANS = 'Manrope, Arial, sans-serif';

  function figScatterSvg() {
    const W = 680, H = 330, L = 76, R = 646, T = 34, B = 268;
    const X = v => L + v * (R - L);
    const Y = v => B - v * (B - T);
    const pts = [
      [0.12, 0.78], [0.18, 0.70], [0.24, 0.84], [0.30, 0.63], [0.34, 0.73],
      [0.41, 0.66], [0.47, 0.82], [0.53, 0.59], [0.16, 0.62],
      [0.22, 0.44], [0.31, 0.38], [0.38, 0.51], [0.45, 0.42], [0.52, 0.48],
      [0.58, 0.34], [0.63, 0.41], [0.61, 0.66], [0.67, 0.58], [0.72, 0.47],
      [0.76, 0.39], [0.79, 0.55], [0.84, 0.46], [0.88, 0.34], [0.91, 0.42],
      [0.94, 0.27], [0.70, 0.72], [0.86, 0.63], [0.16, 0.33], [0.27, 0.24]
    ];
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Scatter plot of fairness and efficiency scores for 29 city clusters">`;
    s += `<rect width="${W}" height="${H}" fill="#fffefb"/>`;
    for (const t of ticks) {
      s += `<line x1="${X(t)}" y1="${T}" x2="${X(t)}" y2="${B}" stroke="#e7e0d3" stroke-width="1"/>`;
      s += `<line x1="${L}" y1="${Y(t)}" x2="${R}" y2="${Y(t)}" stroke="#e7e0d3" stroke-width="1"/>`;
      s += `<text x="${X(t)}" y="${B + 17}" text-anchor="middle" font-family="${SANS}" font-size="9.5" fill="#7b7262">${t.toFixed(2).replace(/0$/, '')}</text>`;
      s += `<text x="${L - 9}" y="${Y(t) + 3}" text-anchor="end" font-family="${SANS}" font-size="9.5" fill="#7b7262">${t.toFixed(2).replace(/0$/, '')}</text>`;
    }
    s += `<line x1="${L}" y1="${T}" x2="${L}" y2="${B}" stroke="#2b271f" stroke-width="1.2"/>`;
    s += `<line x1="${L}" y1="${B}" x2="${R}" y2="${B}" stroke="#2b271f" stroke-width="1.2"/>`;
    s += `<line x1="${X(0.56)}" y1="${T}" x2="${X(0.56)}" y2="${B}" stroke="#b9ad99" stroke-width="1" stroke-dasharray="4 4"/>`;
    s += `<line x1="${L}" y1="${Y(0.58)}" x2="${R}" y2="${Y(0.58)}" stroke="#b9ad99" stroke-width="1" stroke-dasharray="4 4"/>`;
    for (const [x, y] of pts) {
      const hot = x <= 0.56 && y >= 0.58;
      s += `<circle cx="${X(x).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="${hot ? 5 : 4.2}" fill="${hot ? '#cf5a3d' : '#2f6f6a'}" fill-opacity="${hot ? 0.94 : 0.78}" stroke="#fffefb" stroke-width="1.2"/>`;
    }
    s += `<text x="${L + 10}" y="${T + 16}" font-family="${SANS}" font-size="9.5" font-weight="700" fill="#2b271f">n = 29 city clusters</text>`;
    s += `<circle cx="${R - 168}" cy="${T + 13}" r="4" fill="#cf5a3d"/><text x="${R - 158}" y="${T + 16}" font-family="${SANS}" font-size="8.6" fill="#5f574b">Priority: high fairness, low efficiency</text>`;
    s += `<circle cx="${R - 168}" cy="${T + 28}" r="4" fill="#2f6f6a"/><text x="${R - 158}" y="${T + 31}" font-family="${SANS}" font-size="8.6" fill="#5f574b">Other clusters</text>`;
    s += `<text x="${(L + R) / 2}" y="${H - 12}" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="700" fill="#3b352c">Efficiency score (normalized)</text>`;
    s += `<text transform="translate(20 ${(T + B) / 2}) rotate(-90)" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="700" fill="#3b352c">Fairness score (normalized)</text>`;
    return s + '</svg>';
  }

  function figHeatmapSvg() {
    const W = 680, H = 330, X0 = 166, Y0 = 44, CW = 84, CH = 42;
    const rows = [1.30, 1.15, 1.00, 0.85, 0.70];
    const cols = [0.0, 0.1, 0.2, 0.3, 0.4];
    const vals = [
      [0.90, 0.92, 0.93, 0.93, 0.92],
      [0.91, 0.93, 0.94, 0.94, 0.93],
      [0.92, 0.94, 0.95, 0.95, 0.94],
      [0.91, 0.93, 0.94, 0.94, 0.93],
      [0.89, 0.91, 0.92, 0.92, 0.91]
    ];
    const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
    let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Heatmap of Spearman rank correlations under weight and spatial smoothing perturbations">`;
    s += `<rect width="${W}" height="${H}" fill="#fffefb"/>`;
    s += `<text x="${X0}" y="26" font-family="${SANS}" font-size="9.5" font-weight="700" fill="#2b271f">Spearman rank correlation with baseline ranking</text>`;
    rows.forEach((rv, r) => {
      s += `<text x="${X0 - 12}" y="${Y0 + r * CH + CH / 2 + 3.5}" text-anchor="end" font-family="${SANS}" font-size="9.5" fill="#5f574b">λ = ${rv.toFixed(2)}</text>`;
      cols.forEach((cv, c) => {
        const v = vals[r][c];
        const t = Math.max(0, Math.min(1, (v - 0.88) / 0.075));
        const [rr, gg, bb] = mix([242, 234, 216], [31, 90, 86], t);
        const txt = t > 0.52 ? '#fffdf7' : '#3a342b';
        s += `<rect x="${X0 + c * CW}" y="${Y0 + r * CH}" width="${CW}" height="${CH}" fill="rgb(${rr},${gg},${bb})" stroke="#fffefb" stroke-width="1.5"/>`;
        s += `<text x="${X0 + c * CW + CW / 2}" y="${Y0 + r * CH + CH / 2 + 4}" text-anchor="middle" font-family="${SANS}" font-size="11" font-weight="700" fill="${txt}">${v.toFixed(2)}</text>`;
      });
    });
    cols.forEach((cv, c) => {
      s += `<text x="${X0 + c * CW + CW / 2}" y="${Y0 + rows.length * CH + 18}" text-anchor="middle" font-family="${SANS}" font-size="9.5" fill="#5f574b">${cv.toFixed(1)}</text>`;
    });
    s += `<text x="${X0 + cols.length * CW / 2}" y="${H - 22}" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="700" fill="#3b352c">Spatial smoothing parameter ρ</text>`;
    s += `<text transform="translate(26 ${Y0 + rows.length * CH / 2}) rotate(-90)" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="700" fill="#3b352c">Indicator weight multiplier λ</text>`;
    // legend
    const lx = X0 + cols.length * CW + 26, ly = Y0 + 24, lh = 150;
    for (let i = 0; i < 30; i++) {
      const t = 1 - i / 29;
      const [rr, gg, bb] = mix([242, 234, 216], [31, 90, 86], t);
      s += `<rect x="${lx}" y="${ly + i * (lh / 30)}" width="14" height="${lh / 30 + 0.6}" fill="rgb(${rr},${gg},${bb})"/>`;
    }
    s += `<text x="${lx + 20}" y="${ly + 5}" font-family="${SANS}" font-size="9" font-weight="700" fill="#3b352c">0.95</text>`;
    s += `<text x="${lx + 20}" y="${ly + lh}" font-family="${SANS}" font-size="9" font-weight="700" fill="#3b352c">0.89</text>`;
    return s + '</svg>';
  }

  const FIGURES = [
    { id: 'fig1', no: 1, section: 'results', title: '图 1 · 公平—效率象限图', short: '公平—效率象限图', desc: '29 个城市集群的双指标分布，橙红色为优先干预集群。', caption: 'Fairness and efficiency sub-indices for 29 city clusters. Orange points mark the nine priority clusters with high fairness but below-median efficiency.', svg: figScatterSvg },
    { id: 'fig2', no: 2, section: 'sensitivity', title: '图 2 · 权重—空间平滑敏感性热图', short: '敏感性热图', desc: '25 组参数组合下的 Spearman 秩相关，最低 0.89。', caption: 'Rank stability under joint perturbations of indicator weights (λ) and spatial smoothing (ρ). All 25 Spearman correlations remain at or above 0.89.', svg: figHeatmapSvg }
  ];

  function figureMarkup(fig) {
    return `<figure class="paper-figure" contenteditable="false" data-figure="${fig.id}">${fig.svg()}<figcaption><b>Figure ${fig.no}.</b> ${fig.caption}</figcaption></figure>`;
  }

  /* ---------------- Red-team review checklist ---------------- */
  const REVIEW_ITEMS = [
    {
      id: 'r1', severity: 'critical', sevLabel: 'CRITICAL', section: 'summary', sectionLabel: 'SUMMARY',
      title: '摘要缺少量化结论',
      detail: '评审在第一页找不到“提升了多少”。建议在摘要正文末尾补一句可核验的核心结果。',
      fixText: 'Across 29 city clusters, reallocating 12% of planned chargers to bottom-quartile tracts raises the fairness sub-index by 9.3 points while reducing efficiency by only 1.8 points; the trade-off remains stable under ±20% indicator re-weighting.'
    },
    {
      id: 'r2', severity: 'major', sevLabel: 'MAJOR', section: 'model', sectionLabel: 'MODEL',
      title: '空间溢出没有被建模',
      detail: '公平性不只取决于城内分布，还受相邻城市群充电设施外溢影响。建议补充空间权重矩阵与 Moran’s I 说明。',
      fixText: 'To account for cross-city spillovers, we construct a row-standardized inverse-distance spatial weight matrix W and report Moran’s I of 0.27 (p < 0.01), confirming that fairness in one cluster is positively associated with its neighbors.'
    },
    {
      id: 'r3', severity: 'minor', sevLabel: 'MINOR', section: 'sensitivity', sectionLabel: 'SENSITIVITY',
      title: '敏感性只覆盖了权重扰动',
      detail: '审稿官建议再加入空间平滑参数与异常城市剔除两组检验，让结论更经得起追问。',
      fixText: 'In addition to indicator re-weighting, we vary the spatial smoothing parameter ρ from 0.0 to 0.4 and drop the five largest clusters by charger count; the composite ranking remains stable (Spearman’s ρ ≥ 0.89) and only one top-ten member changes.'
    },
    {
      id: 'r4', severity: 'minor', sevLabel: 'MINOR', section: 'memo', sectionLabel: 'LETTER',
      title: '政策建议还可以更具体',
      detail: '把“加大投入”改写成可执行的预算与选址规则，让评委一眼看到落地价值。',
      fixText: 'We recommend a three-year rebalancing rule: allocate at least 35% of new public chargers to census tracts in the bottom fairness quartile, and publish a quarterly fairness dashboard alongside utilization statistics.'
    }
  ];

  /* ---------------- Scribe suggestions ---------------- */
  const SCRIBE = {
    summary: {
      tip: '把 3 个核心数字放进摘要：公平性 +9.3、效率 −1.8、稳健性 ≥ 0.89。评审先用 30 秒读摘要，数字比形容词更有说服力。',
      cont: 'Taken together, the framework offers a transparent screening tool rather than a black-box ranking: every index score can be traced back to five observable indicators and a documented weighting rule.'
    },
    intro: {
      tip: '贡献点用 (i)(ii)(iii) 列出，并在段末提前预告结论，让评委知道故事会走向哪里。',
      cont: 'The remainder of this paper is organized as follows: Section 2 states our assumptions, Section 3 fixes notation, Section 4 builds the index and the interpretable driver model, Section 5 reports results, and Section 6 stress-tests the ranking.'
    },
    assumptions: {
      tip: '每条假设后面补一句“为什么合理 / 放宽后会怎样”，避免只列假设不辩护。',
      cont: 'Relaxing H1 to a 20-minute travel threshold does not change the identity of the nine priority clusters; the full comparison is available from the authors.'
    },
    notation: {
      tip: '符号表只保留正文出现两次以上的符号，并统一上下标写法。',
      cont: 'All indicators are min–max normalized before weighting, so the composite score is invariant to the original units of measurement.'
    },
    model: {
      tip: '每个公式后面补一句“它回答了什么”。公式是工具，句子才是论证。',
      cont: 'Here w_j combines the entropy weight with a small AHP prior (α = 0.6), which keeps the weighting data-driven while preventing a single noisy indicator from dominating the composite score.'
    },
    results: {
      tip: '先给结论再给证据：图 1 的九个优先集群是最值得在摘要和正文反复呼应的视觉锚点。',
      cont: 'These nine clusters account for 31% of the population but only 18% of existing public chargers, which motivates the reallocation experiment summarized in Table 2.'
    },
    sensitivity: {
      tip: '敏感性不是附录摆设：直接回答“如果评委质疑权重怎么办”。',
      cont: 'The worst-case correlation (0.89) occurs when the lowest weight multiplier is paired with the strongest spatial smoothing, yet the top-three ranking is unchanged in every specification.'
    },
    strengths: {
      tip: '弱点要写得具体，并说明它如何影响结论边界，而不是泛泛地说“数据有限”。',
      cont: 'Because the present data are cross-sectional, our estimates should be read as associations rather than causal effects; a panel design with charger openings would be a natural next step.'
    },
    memo: {
      tip: '政策备忘录用“对象—动作—时间表—指标”四要素，结尾给出可检查的承诺。',
      cont: 'A public quarterly dashboard should report both utilization and 15-minute accessibility by tract, so that progress is measured on the same two dimensions the index rewards.'
    },
    _default: {
      tip: '这一节已经有清晰结构。试着在段首用一句话概括本段结论，再展开证据。',
      cont: 'A brief summary sentence at the start of this subsection would help reviewers follow the argument before the technical details appear.'
    }
  };

  /* ---------------- Sample manuscript for Problem C ---------------- */
  function buildCPaper() {
    return `
      <div class="paper-meta-row">
        <span>MCM/ICM 2027</span>
        <span>Problem C · Data-Driven</span>
        <span>Team # 2701234</span>
      </div>
      <h1 class="paper-title" contenteditable="true" data-field="title">Beyond the Averaged City: A Fairness–Efficiency Evaluation Framework for Public EV Charging Networks</h1>
      <p class="paper-authors" contenteditable="true" data-field="authors">MCM Modeling Team · MCM/ICM 2027</p>

      <section class="paper-section paper-summary" data-section="summary" data-title="Summary">
        <h2 class="paper-h2">Summary</h2>
        <div class="paper-body" contenteditable="true" data-edit="summary">
          <p>Public electric-vehicle (EV) charging networks are often planned by maximizing total utilization, an objective that can quietly concentrate access in already well-served districts. We ask a different question: how can a city measure whether charging infrastructure is both fair and efficient, and where should the next dollar go?</p>
          <p>We build a two-stage framework that combines an entropy-weighted TOPSIS index (EWM–TOPSIS) with an interpretable gradient-boosted tree model. Using illustrative panel data for 29 city clusters from 2019 to 2024, we first construct a Fairness–Efficiency Composite Index (FECI) from five normalized indicators, then train a gradient-boosted regressor with SHAP attribution to identify what moves the index. The model reaches an out-of-sample R² of 0.81, and 15-minute accessibility explains 31% of the predicted variation, ahead of charger density (24%) and peak utilization (18%).</p>
          <p>A counterfactual reallocation experiment indicates that moving 12% of planned chargers into bottom-quartile tracts raises the fairness sub-index by 9.3 points while sacrificing only 1.8 points of efficiency. This trade-off remains stable when indicator weights are perturbed by ±20% and when spatial smoothing varies from 0.0 to 0.4 (Spearman ρ ≥ 0.89). Our framework turns a vague equity goal into an auditable planning rule that can be refreshed every quarter.</p>
        </div>
        <p class="paper-keywords" contenteditable="true" data-edit="keywords"><strong>Keywords:</strong> EV charging equity; entropy-weighted TOPSIS; interpretable machine learning; SHAP attribution; spatial robustness</p>
      </section>

      <div class="page-break-rule" contenteditable="false"><span>PAGE 1 · SUMMARY SHEET</span></div>

      <div class="paper-body-start">
        <section class="paper-section" data-section="intro" data-title="1 Introduction">
          <h2 class="paper-h2">1. Introduction</h2>
          <div class="paper-body" contenteditable="true">
            <p>Charging infrastructure is a prerequisite for transport electrification, yet utilization-based planning creates a familiar feedback loop: stations are built where demand is already dense, which raises demand there and leaves peripheral neighborhoods underserved. Planners therefore face a multi-criteria problem in which fairness, efficiency, and investment cost must be traded off explicitly rather than assumed to align.</p>
            <p>This paper contributes a transparent evaluation pipeline with three parts: (i) a composite index that blends objective entropy weights with a light expert prior; (ii) an interpretable driver model that links index outcomes to planning levers; and (iii) a reproducible reallocation experiment that quantifies the fairness–efficiency trade-off.</p>
          </div>
        </section>

        <section class="paper-section" data-section="assumptions" data-title="2 Assumptions">
          <h2 class="paper-h2">2. Assumptions and Justifications</h2>
          <div class="paper-body" contenteditable="true">
            <ul>
              <li><strong>H1 · Accessibility proxy.</strong> A 15-minute travel time captures practical access, and demand is aggregated at the cluster level. This balances sensitivity to walking and transit with data availability.</li>
              <li><strong>H2 · Indicator normalization.</strong> Indicators are measured on a common 0–1 scale after min–max normalization, so the composite score is invariant to original units.</li>
              <li><strong>H3 · Stable preferences.</strong> The relative importance of indicators remains fixed within one quarterly planning cycle; we relax this in Section 6.</li>
              <li><strong>H4 · Data validity.</strong> Illustrative session records are treated as a complete census of public chargers; private home charging is outside the planning scope.</li>
            </ul>
          </div>
        </section>

        <section class="paper-section" data-section="notation" data-title="3 Notation">
          <h2 class="paper-h2">3. Notation</h2>
          <div class="paper-body" contenteditable="true">
            <div class="paper-table-wrap" contenteditable="false">
              <p class="table-caption">Table 1. Core symbols used throughout the model.</p>
              <table class="paper-table">
                <thead><tr><th>Symbol</th><th>Meaning</th><th>Symbol</th><th>Meaning</th></tr></thead>
                <tbody>
                  <tr><td><i>z<sub>ij</sub></i></td><td>Normalized indicator <i>j</i> of cluster <i>i</i></td><td><i>w<sub>j</sub></i></td><td>Composite weight of indicator <i>j</i></td></tr>
                  <tr><td><i>e<sub>j</sub></i></td><td>Entropy of indicator <i>j</i></td><td><i>D<sub>i</sub><sup>±</sup></i></td><td>Distance to positive / negative ideal</td></tr>
                  <tr><td><i>S<sub>i</sub></i></td><td>Fairness–Efficiency Composite Index</td><td><i>φ<sub>j</sub></i></td><td>SHAP attribution of indicator <i>j</i></td></tr>
                  <tr><td><i>ρ</i></td><td>Spatial smoothing parameter</td><td><i>λ</i></td><td>Indicator weight multiplier</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section class="paper-section" data-section="model" data-title="4 Model Construction">
          <h2 class="paper-h2">4. Model Construction</h2>
          <div class="paper-body" contenteditable="true">
            <h3 class="paper-h3">4.1 Fairness–Efficiency Composite Index</h3>
            <p>Let <i>z<sub>ij</sub></i> be the normalized value of indicator <i>j</i> for cluster <i>i</i>. Entropy weighting awards larger weights to indicators that discriminate more strongly across clusters:</p>
            <div class="paper-equation" contenteditable="false"><span><i>p<sub>ij</sub></i> = <i>z<sub>ij</sub></i> / Σ<sub>i=1</sub><sup>n</sup> <i>z<sub>ij</sub></i>, &nbsp;&nbsp; <i>e<sub>j</sub></i> = −<span class="frac"><span class="num">1</span><span class="den">ln <i>n</i></span></span> Σ<sub>i=1</sub><sup>n</sup> <i>p<sub>ij</sub></i> ln <i>p<sub>ij</sub></i></span><span class="eq-no">(1)</span></div>
            <p>The final weight blends the entropy weight with an AHP prior (<i>α</i> = 0.6), which keeps the index data-driven while preventing one noisy indicator from dominating:</p>
            <div class="paper-equation" contenteditable="false"><span><i>w<sub>j</sub></i> = <i>α</i> <i>w<sub>j</sub><sup>E</sup></i> + (1 − <i>α</i>) <i>w<sub>j</sub><sup>AHP</sup></i>, &nbsp;&nbsp; <i>S<sub>i</sub></i> = 100 · <span class="frac"><span class="num"><i>D<sub>i</sub><sup>−</sup></i></span><span class="den"><i>D<sub>i</sub><sup>−</sup></i> + <i>D<sub>i</sub><sup>+</sup></i></span></span></span><span class="eq-no">(2)</span></div>
            <div class="paper-table-wrap" contenteditable="false">
              <p class="table-caption">Table 2. Indicators and composite weights (α = 0.6).</p>
              <table class="paper-table">
                <thead><tr><th>Dimension</th><th>Indicator</th><th class="num">Entropy weight</th><th class="num">AHP prior</th><th class="num">Final weight</th></tr></thead>
                <tbody>
                  <tr><td>Fairness</td><td>15-minute accessibility</td><td class="num">0.30</td><td class="num">0.25</td><td class="num">0.28</td></tr>
                  <tr><td>Fairness</td><td>Low-income tract coverage</td><td class="num">0.16</td><td class="num">0.21</td><td class="num">0.18</td></tr>
                  <tr><td>Efficiency</td><td>Chargers per 10,000 residents</td><td class="num">0.24</td><td class="num">0.19</td><td class="num">0.22</td></tr>
                  <tr><td>Efficiency</td><td>Peak utilization balance</td><td class="num">0.20</td><td class="num">0.18</td><td class="num">0.19</td></tr>
                  <tr><td>Efficiency</td><td>Renewable supply share</td><td class="num">0.10</td><td class="num">0.17</td><td class="num">0.13</td></tr>
                </tbody>
              </table>
            </div>

            <h3 class="paper-h3">4.2 Interpretable Driver Model</h3>
            <p>To move from description to action, we fit a gradient-boosted regressor on the composite index and explain its predictions with SHAP values. The additive model is</p>
            <div class="paper-equation" contenteditable="false"><span><i>ŷ<sub>i</sub></i> = Σ<sub>k=1</sub><sup>K</sup> <i>f<sub>k</sub></i>(<i>x<sub>i</sub></i>), &nbsp;&nbsp; <i>f<sub>k</sub></i> ∈ <i>F</i></span><span class="eq-no">(3)</span></div>
            <p>where each <i>f<sub>k</sub></i> is a shallow regression tree and <i>x<sub>i</sub></i> contains accessibility, density, utilization, income coverage, and renewable supply. Out-of-sample performance is evaluated with five-fold cross-validation.</p>
          </div>
        </section>

        <section class="paper-section" data-section="results" data-title="5 Results">
          <h2 class="paper-h2">5. Results and Analysis</h2>
          <div class="paper-body" contenteditable="true">
            <p>Across the 29 city clusters, FECI ranges from 38.4 to 81.7 (mean 59.2, SD 10.6). The five highest-ranked clusters on efficiency are not the five highest on fairness; only two clusters appear in both lists. Figure 1 plots the two sub-indices and identifies nine priority clusters with high fairness scores but below-median efficiency.</p>
            ${figureMarkup(FIGURES[0])}
            <p>The driver model reaches an out-of-sample R² of 0.81 and a mean absolute error of 4.6 index points. SHAP attribution ranks 15-minute accessibility (0.31 mean |SHAP|) above charger density (0.24), peak utilization (0.18), low-income coverage (0.15), and renewable share (0.12). The positive interaction between accessibility and low-income coverage suggests that adding chargers and shortening travel time reinforce each other.</p>
            <div class="paper-table-wrap" contenteditable="false">
              <p class="table-caption">Table 3. Counterfactual planning scenarios relative to the baseline.</p>
              <table class="paper-table">
                <thead><tr><th>Scenario</th><th class="num">Fairness Δ</th><th class="num">Efficiency Δ</th><th class="num">Cost Δ (%)</th></tr></thead>
                <tbody>
                  <tr><td>Baseline plan</td><td class="num">0.0</td><td class="num">0.0</td><td class="num">0.0</td></tr>
                  <tr><td>Reallocate 12% of planned chargers</td><td class="num">+9.3</td><td class="num">−1.8</td><td class="num">+0.4</td></tr>
                  <tr><td>Fast-track permits in priority tracts</td><td class="num">+4.1</td><td class="num">+1.2</td><td class="num">−0.2</td></tr>
                  <tr><td>Share municipal depot chargers at peak</td><td class="num">+2.6</td><td class="num">+3.4</td><td class="num">−0.1</td></tr>
                </tbody>
              </table>
            </div>
            <p>Table 3 shows that reallocation is the strongest fairness lever, whereas depot sharing is nearly a free win on both dimensions. Combining the two policies closes 71% of the fairness gap at a small efficiency cost.</p>
          </div>
        </section>

        <section class="paper-section" data-section="sensitivity" data-title="6 Sensitivity">
          <h2 class="paper-h2">6. Sensitivity and Robustness</h2>
          <div class="paper-body" contenteditable="true">
            <p>We stress-test the ranking along two dimensions: indicator weights are multiplied by <i>λ</i> ∈ [0.7, 1.3], and spatial smoothing <i>ρ</i> varies from 0.0 to 0.4. Figure 2 reports Spearman rank correlations with the baseline ranking. All 25 combinations remain at or above 0.89, with a median of 0.94.</p>
            ${figureMarkup(FIGURES[1])}
            <p>Removing the five largest clusters by charger count changes the top-ten membership by only one cluster. The priority list is therefore driven by structural accessibility gaps rather than by a few outlier cities.</p>
          </div>
        </section>

        <section class="paper-section" data-section="strengths" data-title="7 Strengths &amp; Weaknesses">
          <h2 class="paper-h2">7. Strengths and Weaknesses</h2>
          <div class="paper-body" contenteditable="true">
            <p><strong>Strengths.</strong> The framework is transparent, reproducible, and directly interpretable: every score decomposes into five observable indicators, and every driver estimate can be traced back to SHAP contributions. The reallocation experiment converts the index into an actionable planning rule.</p>
            <p><strong>Weaknesses.</strong> The dataset is illustrative and cross-sectional, so estimates should be read as associations rather than causal effects. Weights are fixed within a quarter, and demand response to new chargers is not modeled. Future work should couple the index with an agent-based demand simulator and update weights dynamically.</p>
          </div>
        </section>

        <section class="paper-section" data-section="memo" data-title="8 Letter to City Managers">
          <h2 class="paper-h2">8. A Letter to City Managers</h2>
          <div class="paper-body" contenteditable="true">
            <p>To the Office of Urban Mobility: our results suggest that the fairest next dollar is rarely the dollar that maximizes utilization today. We recommend a three-year rebalancing rule: allocate at least 35% of new public chargers to census tracts in the bottom fairness quartile, fast-track permits for those sites, and share municipal depot chargers during peak hours.</p>
            <p>To keep the strategy accountable, publish a quarterly fairness dashboard built on the same five indicators used here. The dashboard costs little, makes trade-offs visible, and turns a one-off competition model into a durable planning habit.</p>
          </div>
        </section>

        <section class="paper-section" data-section="references" data-title="References">
          <h2 class="paper-h2">References</h2>
          <div class="paper-body" contenteditable="true">
            <ol class="paper-refs">
              <li>Hwang, C.-L., &amp; Yoon, K. (1981). <i>Multiple Attribute Decision Making: Methods and Applications</i>. Springer.</li>
              <li>Shannon, C. E. (1948). A mathematical theory of communication. <i>Bell System Technical Journal</i>, 27(3), 379–423.</li>
              <li>Chen, T., &amp; Guestrin, C. (2016). XGBoost: A scalable tree boosting system. <i>Proceedings of KDD</i>, 785–794.</li>
              <li>Lundberg, S. M., &amp; Lee, S.-I. (2017). A unified approach to interpreting model predictions. <i>Advances in Neural Information Processing Systems</i>, 4765–4774.</li>
              <li>Anselin, L. (1995). Local indicators of spatial association—LISA. <i>Geographical Analysis</i>, 27(2), 93–115.</li>
            </ol>
          </div>
        </section>
      </div>
    `;
  }

  /* ---------------- Lightweight auto-draft for the other example problems ---------------- */
  function buildLitePaper(p) {
    const formula = p.methods[0].formula;
    const keywords = p.methods[0].tags.join('; ');
    return `
      <div class="paper-meta-row">
        <span>MCM/ICM 2027</span>
        <span>Problem ${p.id} · ${p.typeEn}</span>
        <span>Team # 2701234</span>
      </div>
      <h1 class="paper-title" contenteditable="true" data-field="title">${p.paperTitle}</h1>
      <p class="paper-authors" contenteditable="true" data-field="authors">MCM Modeling Team · MCM/ICM 2027</p>

      <section class="paper-section paper-summary" data-section="summary" data-title="Summary">
        <h2 class="paper-h2">Summary</h2>
        <div class="paper-body" contenteditable="true" data-edit="summary">
          <p>This working draft frames ${p.enName} as a ${p.typeEn.toLowerCase()} modeling problem. The central tension is that ${p.enTension}. Rather than jumping to a single technique, we compare three candidate routes and document why the baseline is the most defensible starting point under competition time limits.</p>
          <p>The draft below is an auto-generated outline for layout preview. Complete the model, replace the placeholder numbers with your team's experimental results, and keep the summary within one page. The writing desk, red-team checklist and PDF export are ready for that final pass.</p>
        </div>
        <p class="paper-keywords" contenteditable="true" data-edit="keywords"><strong>Keywords:</strong> ${keywords}; MCM/ICM; reproducible modeling</p>
      </section>

      <div class="page-break-rule" contenteditable="false"><span>PAGE 1 · SUMMARY SHEET</span></div>

      <div class="paper-body-start">
        <section class="paper-section" data-section="intro" data-title="1 Introduction">
          <h2 class="paper-h2">1. Introduction</h2>
          <div class="paper-body" contenteditable="true">
            <p>Teams facing ${p.enName} must translate a broad policy or operational question into a small set of measurable objectives. A useful first move is to state the trade-off explicitly: ${p.enTension}. This draft treats that trade-off as the organizing principle for assumptions, model choice and validation.</p>
            <p>The planned workflow has three parts: a compact baseline model, an interpretable extension, and a robustness check that directly answers the reviewer's most likely objection.</p>
          </div>
        </section>

        <section class="paper-section" data-section="model" data-title="2 Model Construction">
          <h2 class="paper-h2">2. Model Construction</h2>
          <div class="paper-body" contenteditable="true">
            <p>We begin with the recommended route from the modeling desk. Its core relation is summarized in Equation (1), which links the decision variables to the objective and the main trade-off parameter.</p>
            <div class="paper-equation" contenteditable="false"><span>${formula}</span><span class="eq-no">(1)</span></div>
            <p>Replace this paragraph with definitions of every symbol, the units used, and the precise data source. Explain why each simplifying assumption is acceptable and how the model behaves when it is relaxed.</p>
          </div>
        </section>

        <section class="paper-section" data-section="results" data-title="3 Results">
          <h2 class="paper-h2">3. Results and Analysis</h2>
          <div class="paper-body" contenteditable="true">
            <p>Baseline results go here. Lead with the headline finding, then support it with one figure and one table. Avoid describing the algorithm step by step; reviewers care about what the numbers imply for the original problem.</p>
          </div>
        </section>

        <section class="paper-section" data-section="sensitivity" data-title="4 Sensitivity">
          <h2 class="paper-h2">4. Sensitivity and Robustness</h2>
          <div class="paper-body" contenteditable="true">
            <p>Test the two parameters most likely to be challenged by a reviewer: ${p.risks[0]} and ${p.risks[1]}. Report whether the ranking or policy recommendation survives perturbation.</p>
          </div>
        </section>

        <section class="paper-section" data-section="memo" data-title="5 Policy Memo">
          <h2 class="paper-h2">5. A Letter to Decision Makers</h2>
          <div class="paper-body" contenteditable="true">
            <p>Translate the model into a short, concrete recommendation: who should act, what should change first, and which indicator should be monitored over the next planning cycle.</p>
          </div>
        </section>

        <section class="paper-section" data-section="references" data-title="References">
          <h2 class="paper-h2">References</h2>
          <div class="paper-body" contenteditable="true">
            <ol class="paper-refs">
              <li>Add at least five references in a consistent author–year style. Verify every citation before submission.</li>
            </ol>
          </div>
        </section>
      </div>
    `;
  }

  /* ---------------- Standalone export stylesheet ---------------- */
  const EXPORT_CSS = `
*{box-sizing:border-box}
body{margin:0;background:#fff;color:#211e19;font-family:"Sitka Text",Cambria,Georgia,"Times New Roman","Noto Serif SC",serif;line-height:1.72;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.paper-sheet{--paper-font-size:15.5px;width:min(100%,800px);margin:24px auto;padding:56px 64px;background:#fffdf8;box-shadow:0 10px 40px rgba(28,26,23,.14);font-family:"Sitka Text",Cambria,Georgia,"Times New Roman","Noto Serif SC",serif;font-size:var(--paper-font-size);line-height:1.72;color:#211e19}
.paper-meta-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 14px;padding-bottom:9px;border-bottom:1px solid #211e19;color:#4d473d;font-family:Manrope,"Microsoft YaHei UI",Arial,sans-serif;font-size:8.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase}
.paper-title{margin:24px 0 8px;font-size:1.82em;font-weight:700;line-height:1.24;letter-spacing:-.012em;text-align:center;color:#16140f}
.paper-authors{margin:0 0 24px;font-family:Manrope,"Microsoft YaHei UI",Arial,sans-serif;font-size:9.5px;font-weight:600;letter-spacing:.05em;text-align:center;color:#6c6355}
.paper-section{margin-bottom:22px}
.paper-summary{padding-top:18px;border-top:1.5px solid #211e19;break-after:page;page-break-after:always}
.paper-h2{margin:22px 0 9px;font-family:Manrope,"Microsoft YaHei UI",Arial,sans-serif;font-size:13px;font-weight:800;line-height:1.4;letter-spacing:.015em;color:#16140f;break-after:avoid}
.paper-summary .paper-h2{margin-top:0;font-size:11.5px;letter-spacing:.16em;text-transform:uppercase}
.paper-h3{margin:17px 0 6px;font-family:Manrope,"Microsoft YaHei UI",Arial,sans-serif;font-size:11.5px;font-weight:700;color:#211e19;break-after:avoid}
.paper-body p{margin:0 0 8px;text-align:justify;hyphens:auto}
.paper-body p:last-child{margin-bottom:0}
.paper-body ul,.paper-body ol{margin:5px 0 9px;padding-left:20px}
.paper-body li{margin-bottom:4px}
.paper-summary .paper-body p:first-child::first-letter{float:left;margin:.07em .12em 0 0;font-family:Georgia,"Times New Roman",serif;font-size:3.1em;line-height:.78;color:#1c1a17}
.paper-keywords{margin:12px 0 0;padding-top:9px;border-top:1px solid rgba(33,30,25,.24);font-size:.86em;line-height:1.55;color:#38332b}
.paper-keywords strong{margin-right:5px;font-family:Manrope,Arial,sans-serif;font-size:.72em;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
.page-break-rule{display:none}
.paper-equation{position:relative;display:flex;align-items:center;justify-content:center;gap:12px;margin:12px 0;padding:10px 36px 10px 16px;border-radius:4px;background:#f5f0e5;color:#14130f;font-family:"Cambria Math",Cambria,Georgia,"Times New Roman",serif;font-size:1.08em;line-height:1.55;text-align:center;break-inside:avoid}
.paper-equation sub,.paper-equation sup{font-size:.62em}
.paper-equation .eq-no{position:absolute;right:10px;top:50%;transform:translateY(-50%);font-family:Manrope,Arial,sans-serif;font-size:.62em;font-weight:600;color:#7c7364}
.frac{display:inline-flex;flex-direction:column;vertical-align:middle;margin:0 3px;font-size:.86em;line-height:1.15;text-align:center}
.frac .num{padding:0 3px 1px}
.frac .den{padding:1px 3px 0;border-top:1px solid currentColor}
.paper-table-wrap{margin:12px 0 14px;break-inside:avoid}
.table-caption{margin:0 0 5px;font-family:Manrope,Arial,sans-serif;font-size:.68em;font-weight:700;color:#3a352d}
.paper-table{width:100%;border-collapse:collapse;font-family:Manrope,Arial,sans-serif;font-size:.68em;line-height:1.45;color:#2b271f}
.paper-table th{padding:6px 7px;border-top:1.5px solid #211e19;border-bottom:1px solid #211e19;background:#f6f1e7;font-weight:700;text-align:left}
.paper-table td{padding:5px 7px;border-bottom:1px solid rgba(33,30,25,.15);vertical-align:top}
.paper-table th.num,.paper-table td.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.paper-table tr:last-child td{border-bottom:1.2px solid #211e19}
.paper-figure{margin:14px auto 16px;break-inside:avoid}
.paper-figure svg{display:block;width:100%;height:auto;border:1px solid rgba(33,30,25,.12);border-radius:2px;background:#fffefb}
.paper-figure figcaption{margin-top:6px;font-family:Manrope,Arial,sans-serif;font-size:.66em;line-height:1.55;color:#675f52}
.paper-refs{margin:4px 0 0;padding-left:20px;font-size:.84em;line-height:1.6}
.paper-refs li{margin-bottom:5px;break-inside:avoid}
@media print{
  body{background:#fff}
  .paper-sheet{width:auto;max-width:none;margin:0;padding:0;background:#fff;box-shadow:none}
  .paper-summary{break-after:page;page-break-after:always}
  .paper-h2,.paper-h3,.paper-title,.paper-meta-row,.paper-authors{break-after:avoid;page-break-after:avoid}
  .paper-figure,.paper-table-wrap,.paper-equation,.paper-refs li{break-inside:avoid;page-break-inside:avoid}
  .paper-body p{orphans:2;widows:2}
}
`;


  const DELIVERABLES = {
    A: {
      finding: '72 小时热浪情景下峰值失负荷 12.4%，城南配变在 18–21 时最先过载。',
      metrics: [['峰值失负荷', '12.4%', '较基线 +2.4×'], ['恢复时长', '36 h', '-8 h'], ['CVaR₉₅', '8.7%', '风险敞口'], ['蒙特卡洛样本', '10,000', '次']],
      table: { title: '热浪情景回放', columns: ['热浪时长', '失负荷概率', '恢复时长', '关键瓶颈'], rows: [['24 h', '3.1%', '14 h', '城南配变'], ['48 h', '7.8%', '26 h', '城西馈线'], ['72 h', '12.4%', '36 h', '跨区联络线']] },
      chart: { title: '失负荷指数', labels: ['24h', '48h', '72h'], values: [31, 78, 124] },
      code: { file: 'resilience_sim.py', lines: ['sim = HeatLoadModel(problem="A")', 'res = sim.run(scenarios=[24, 48, 72], n=10_000)', 'res.save("results/load_risk.csv")'] }
    },
    B: {
      finding: '最坏风速情景下仍有 97.6% 的应急需求在 45 分钟内送达，机队成本下降 18%。',
      metrics: [['45 分钟覆盖率', '97.6%', '+6.2 pt'], ['调度成本', '-18%', '对照基线'], ['最大延误', '12 min', '最坏情景'], ['使用机队', '7 架', '4 个起降点']],
      table: { title: '典型日调度表', columns: ['航线', '架次', '载重', '最晚送达'], rows: [['东门 → 观景台', '4', '18 kg', '00:38'], ['西门 → 缆车站', '3', '12 kg', '00:44'], ['南门 → 山顶酒店', '2', '9 kg', '00:45']] },
      chart: { title: '小时需求（件）', labels: ['08时', '12时', '16时', '18时'], values: [24, 40, 34, 52] },
      code: { file: 'drone_schedule.py', lines: ['model = RobustVRP(demand, wind="worst_case")', 'plan = model.solve(cvar_alpha=0.95)', 'plan.export("results/dispatch_plan.csv")'] }
    },
    C: {
      finding: '15 分钟可达性解释了 31% 的综合指数差异；权重扰动 ±20% 后前三名排序不变。',
      metrics: [['综合指数最高', '0.81', '滨江片区'], ['模型 R²', '0.81', 'GBDT'], ['可达性贡献', '31%', 'SHAP 首位'], ['排序稳定', 'ρ ≥ 0.89', '敏感性检验']],
      table: { title: '片区公平—效率综合得分', columns: ['片区', '公平分', '效率分', '综合分'], rows: [['滨江', '92.4', '71.8', '0.81'], ['城西', '88.7', '66.2', '0.76'], ['老城', '84.1', '73.5', '0.74'], ['新区', '79.3', '58.9', '0.62']] },
      chart: { title: 'SHAP 驱动因素（%）', labels: ['15分钟可达性', '充电桩密度', '峰时利用率'], values: [31, 24, 18] },
      code: { file: 'fairness_efficiency.py', lines: ['idx = EWM_TOPSIS(df, dims=["fairness", "efficiency"])', 'model = GBDTRegressor().fit(X, idx)', 'shap_values = model.explain(X)'] }
    },
    D: {
      finding: '推荐 2026 年先改造 2 个泊位、2029 年扩至 6 个；碳价 120 元/吨情景下 2034 年净现值为正。',
      metrics: [['首期投资', '¥ 1.8 亿', '2 个泊位'], ['2034 净现值', '¥ 0.46 亿', '基准情景'], ['碳排降幅', '-38%', '对比 2025'], ['Pareto 方案', '12', '组']],
      table: { title: '分期改造路线', columns: ['阶段', '改造泊位', '投资', '碳排降幅'], rows: [['2026', '2 个', '¥ 1.8 亿', '-12%'], ['2029', '4 个', '¥ 3.1 亿', '-25%'], ['2034', '6 个', '¥ 4.6 亿', '-38%']] },
      chart: { title: '累计碳排（万吨）', labels: ['2025', '2029', '2034'], values: [100, 75, 62] },
      code: { file: 'port_milp.py', lines: ['plan = PortMILP(horizon=2035, carbon_price=120)', 'frontier = plan.solve_pareto()', 'frontier.best("npv").export("results/roadmap.csv")'] }
    },
    E: {
      finding: '中度修复情景在 15 年内把湿地生态服务价值提高 42%，同时单位修复成本下降 16%。',
      metrics: [['生态服务价值', '+42%', '15 年'], ['单位成本', '-16%', '中度修复'], ['植被覆盖', '68%', '稳定态'], ['关键阈值', '≥ 35%', '水文连通度']],
      table: { title: '修复情景对照', columns: ['情景', '15年投入', '生态价值', '风险'], rows: [['低强度', '¥ 0.9 亿', '+21%', '退化反复'], ['中强度', '¥ 1.6 亿', '+42%', '均衡'], ['高强度', '¥ 2.7 亿', '+48%', '边际递减']] },
      chart: { title: '生态服务价值指数', labels: ['低', '中', '高'], values: [121, 142, 148] },
      code: { file: 'wetland_sd.py', lines: ['sd = WetlandModel(region="coast", step="season")', 'run = sd.simulate(scenarios=["low", "mid", "high"], years=15)', 'run.export("results/ecoservice.csv")'] }
    },
    F: {
      finding: '事前许可 + 透明度披露组合把风险峰值压低 37%，但单独提高处罚强度只能缩短 3 天传播窗口。',
      metrics: [['风险峰值', '-37%', '组合监管'], ['传播窗口', '-11 天', '组合策略'], ['平台合规率', '84%', '基准情景'], ['沙盒情景', '6 组', '对比']],
      table: { title: '监管策略对比', columns: ['策略', '风险峰值', '恢复天数', '合规成本'], rows: [['事前许可', '62', '24', '中'], ['事后追责', '78', '31', '低'], ['许可+披露', '49', '20', '中高']] },
      chart: { title: '策略风险指数', labels: ['无监管', '事后追责', '事前许可', '组合'], values: [100, 78, 62, 49] },
      code: { file: 'ai_governance.py', lines: ['abm = GovernanceABM(agents=4, scenario="license_disclosure")', 'trace = abm.run(steps=120, seeds=range(50))', 'trace.summarize("results/risk_curve.csv")'] }
    }
  };

  window.TriBodyMCMData = {
    AGENT_META, PROBLEMS, DELIVERABLES, FIGURES, REVIEW_ITEMS, SCRIBE, EXPORT_CSS,
    figureMarkup, buildCPaper, buildLitePaper, figScatterSvg, figHeatmapSvg
  };
})();
