# MCM Studio

美赛（MCM/ICM）多智能体建模与论文工作台。把「定题拆题 → 比较建模 → 求解验证 → 论文审稿」串成一条可协作、可回退、可追溯的工作流。

[![Tests](https://github.com/SMJ123-ART/MCM-Studio/actions/workflows/tests.yml/badge.svg)](https://github.com/SMJ123-ART/MCM-Studio/actions/workflows/tests.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB)
![Flask](https://img.shields.io/badge/Flask-3.1-000000)

**在线体验（稳定 HTTPS，独立公网地址，不走隧道）：** https://8.162.1.248/mcm/

> 访客直接进入 `/mcm/try/`，从空白工作区开始；团队注册/登录在 `/mcm/login`。服务器使用 Let's Encrypt 签发的 IP HTTPS 证书（到期自动续期），直接访问阿里云服务器 443 端口，不再依赖 Cloudflare 临时隧道。旧的 trycloudflare 地址仅作历史备查。

**离线备份：**
- 访客版页面右下角有「离线备份」入口，或直接打开 `/mcm/offline/` 使用单文件离线版（不依赖服务器，数据存浏览器本地）。
- 完整离线包（含题库 PDF）：`/mcm/offline/MCM-Studio-offline.zip`（约 32MB）。
- 静态镜像已准备在 `gh-pages` 分支；在仓库 **Settings → Pages** 选择 `gh-pages` 分支后，可通过 `https://smj123-art.github.io/MCM-Studio/` 访问稳定离线页。

## 功能截图

| 首页 · 当前重点与角色状态 | 选题雷达 · 推荐理由 |
| --- | --- |
| ![首页](docs/screenshots/home.jpg) | ![选题雷达](docs/screenshots/picker.jpg) |

| 拆题卡 · 明确交付物 | 方案横向对比 · 并列候选 |
| --- | --- |
| ![拆题卡](docs/screenshots/tasks.jpg) | ![方案对比](docs/screenshots/method.jpg) |

| 调权重看排名翻转（C 题演示） | 论文 · 敏感性与验证 / 引用溯源 |
| --- | --- |
| ![权重演示](docs/screenshots/tradeoff.jpg) | ![论文](docs/screenshots/paper.jpg) |

## 核心功能

### 1. 四步研究工作台
- **定题拆题**：本地规则或 AI 拆题，每张任务卡写明“做完要交什么”。
- **比较与建模**：按当前这一问匹配候选方案，支持并排卡片 + 横向对比表。
- **求解与验证**：解析推导、题面参数、观测数据、情景仿真四条路径；支持 CSV/TSV 导入、表达式试算与独立复算。
- **论文与审稿**：从模型、公式、结果、验证自动关联到论文对应章节，引用过期标黄提醒。

### 2. 按问推荐，不再“一套方案打天下”
以 C 题为例：
- Q1（量化各区域公平与效率）→ **分区域公平—效率对照** / **综合评价排序（熵权–TOPSIS）**；当前偏好下同分时显示**并列候选**，不硬标首选。
- Q2（识别充电服务缺口及驱动因素）→ **服务缺口四象限识别** / **空间回归与分位数回归归因**。
- Q3（预算约束下的新增站点）→ **预算约束集合覆盖选址（MILP）** / **贪心边际效益选址（基线）**。
- 偏好（综合/易实现/可解释/创新）会改变权重与推荐；同分统一按“并列候选”处理。
- 除 C 题外，A/B/D/E/F 练习题也已补充按子问题细化的本地推荐方案（结合题目方法与每问交付物给出针对性验证重点/输入要求）；自定义题仍可用种子方法或接入 AI。

### 3. “调权重，看排名翻转”交互演示
- C 题项目在「求解与验证」底部提供公平性 ↔ 效率滑杆，实时显示候选站点排名。
- 名次变化站点高亮（↑/↓），并给出首选翻转阈值，例如当前示例数据下 41%/47%/64% 的切换点。
- 一键把当前权重、排名图和参数文字插入论文 **Sensitivity & Validation** 章节；后续改权重或候选数据会提示旧引用过期。
- 候选站点数据可直接在演示面板里编辑（名称、公平分、效率分，可增删替）；默认示例数据会标注“示例”，改成自己的实测数据后滑杆、首选区间、排名和插入论文的图表/英文表都会按新数据重算。

### 4. 审稿官数字追问与版本回退
- 论文右侧「审稿官追问 · 本章数字」会列出正文里的全部数字：点击任意数字可查已绑定结论、已核验/历史实验记录、项目数据表或题面来源，不再只限于已插入的引用。
- 如果数字匹配不到任何项目记录（手写估算、AI 改写或外部数字），会明确提示人工核对，不会自动当成实验结论。
- 重跑实验或改参数后提示“仍引用上一版结果”，弹窗**并排对比旧值/最新结果**，由作者决定「更新」或「保留上一版」。
- 版本与记录保留最近 35 个阶段版本，可「从此版本继续」回退到中间某一步，不必删题重做。

### 5. 四个角色，各自独立的模型 API
- 角色：**选题拆题官 / 建模师 / 程序员 / 审稿官**，每个角色可独立配置服务商、API Key、模型和接口地址。
- 支持服务商：DeepSeek、Kimi、智谱、MiniMax、GLM、千问、混元、Claude、OpenAI、Gemini。
- **接口地址（选填）**：可填自己的 OpenAI 兼容中转站（`https://…/v1`）；官方地址在部分网络下不可直连时，填中转即可。
- 安全限制：仅允许 `https://`、443 端口和公网地址（拒绝 localhost、内网 IP、保留地址等）。
- 团队版的 API 配置按工作区持久化在服务器数据目录 `connections/`（文件权限 0600，不写入项目数据、不返回给浏览器）；服务重启后自动恢复，无需重新填写。
- 团队工作区：创建者可配置全部角色；成员认领自己的角色后，可配置自己负责角色的 API（不能改他人角色、不能清除全部密钥）。

### 6. 团队协作与权限
- 访客从空白工作区开始；团队支持房间、邀请码、成员角色、共享笔记同步与冲突合并。
- 团队成员可认领角色（选题拆题官/建模师/程序员/审稿官），对应角色可推进任务、修改成果、配置自己的模型 API。
- 个人工作区与团队工作区数据隔离；关键操作保留版本与用量记录。

### 7. 题库与离线能力
- 内置 2018–2026 共 54 道历年题（题面文本与元数据在 `tribody/knowledge.json`），不依赖 GitHub 即可浏览。
- 36 份 COMAP 原题 PDF 与附件**不随代码仓库分发**（体积约 72MB 且有版权）；需要本地查看 PDF 时放入 `library/`，说明见 [library/README.md](library/README.md)。
- 离线单文件预览由 `python build_public.py` 生成 `public/index.html`。

## 快速开始

环境要求：Python 3.11+；Node.js（仅跑前端/求解器测试时需要）；Windows / macOS / Linux 均可。

```bash
git clone https://github.com/SMJ123-ART/MCM-Studio.git
cd MCM-Studio
python -m venv .venv
# Windows: .venv\Scripts\activate
source .venv/bin/activate
python -m pip install -r deploy/requirements.txt
```

### 本地工作台（推荐）

```bash
python -X utf8 launch.py
```

打开 http://127.0.0.1:8878/ （Windows 也可双击 `Studio.cmd`；如果本机 `py` 启动器不可用，直接用上面的 `python` 命令）。
- `python -X utf8 launch.py --discuss` 或 `Discuss.cmd`：启动时选择服务商、模型和 Key，进入外部讨论模式。
- 不配置任何 API 也可用本地规则完成拆题、建模、试算、论文与审稿。
- 模型配置也可在打开的工作台右上角「⚙ API 设置」按四个角色分别填写。

### 团队版预览

```bash
python -m tribody.team_server --local
# 另开终端生成一次性注册码
python -m tribody.team_server --local --invite
```

访问 http://127.0.0.1:8877/try/ 体验访客空白工作区；访问 `/login` 用邀请码注册团队账号。

### 测试

```bash
python -m unittest discover -s tests -v
node tests/research_solver.cjs
node tests/research_sync.cjs
node tests/research_ui.cjs
```

- 当前 Python 测试 **109 项**；仓库不含题库 PDF 时，3 项 PDF 相关测试自动跳过。
- Node 测试 **3 项**：求解器回归、团队同步冲突、工作流 UI mock。
- CI 配置见 [.github/workflows/tests.yml](.github/workflows/tests.yml)。

### 离线单文件预览

```bash
python build_public.py
# 生成 public/index.html（可连同 public/fonts、public/library 一起拷走）
```

> 重建后不要直接改生成的 HTML；改 `web/` 源文件后重新运行脚本。

## 目录结构

```text
.
├── web/                      前端工作台（research.js/css 为主，studio.js 为旧版保留）
├── tribody/                  后端：mcm、team、connections、providers、simulation、store 等
├── tests/                    Python + Node 测试
├── deploy/                   依赖、Docker、nginx、部署文档
├── launch.py                 本机单机工作台启动器（studio 8878 端口）
├── build_public.py           离线单页构建脚本
├── assets/                   图标与 README 截图（docs/screenshots）
├── library/                  题库 PDF 占位说明（PDF 需另行放入）
├── docs/screenshots/         README 截图
└── public/                   生成产物（index.html、fonts；library 副本不入库）
```

### 主要模块

| 模块 | 作用 |
| --- | --- |
| `web/research.js` | 新研究工作台：四步流程、方案对比、权重演示、论文联动、审稿官数字追问、版本与协作记录 |
| `web/studio.js` | 旧版工作台（保留兼容，`?classic=1` 进入） |
| `tribody/mcm.py` | 工作流 API：拆题、方案、求解、论文、引用、notebook 同步、coach 讨论 |
| `tribody/connections.py` / `providers.py` | 四角色独立模型连接、10 家服务商、自定义中转、SSRF 校验、用量统计 |
| `tribody/team.py` / `team_server.py` | 团队/访客服务：房间、邀请码、成员角色权限、共享笔记 |
| `tribody/simulation.py` / `experiments.py` | 无 API 时的本地规则与模拟求解 |
| `tribody/knowledge.json` | 历年题库元数据与题面文本 |

## 模型 API 配置说明

- 入口：工作台右上角 **⚙ API 设置** → 四个角色标签分别配置。
- 每个角色支持：选服务商 → 填 API Key →（可选）获取模型列表/手填模型 ID → 测试连接 → 应用到当前角色。勾选「同时应用到其余三个角色」可一次配好全部（团队中仅创建者可用）。
- 自定义中转：填 OpenAI 兼容 Base URL，例如 `https://relay.example.com/v1`（也接受完整 `/chat/completions`，会自动规范化）。
- 服务器端也可通过环境变量预设（初始时赋给四个角色，实际以界面配置为准）：
  `DEEPSEEK_API_KEY`、`MOONSHOT_API_KEY`、`ZHIPU_API_KEY`、`MINIMAX_API_KEY`、`GLM_API_KEY`、`DASHSCOPE_API_KEY`、`HUNYUAN_API_KEY`、`ANTHROPIC_API_KEY`、`OPENAI_API_KEY`、`GEMINI_API_KEY`（配套 `*_MODEL` 可选）。
- 国内 7 家在本服务器网络下可直连；Claude / OpenAI / Gemini 官方地址在部分网络下不可直连，建议在「接口地址」填写自己的中转站。
- 模型返回需为单个 JSON 对象；格式不符会提示“输出格式无效，请更换模型重试”。

## 部署

- 服务器依赖仅 `deploy/requirements.txt`（Flask 3.1 + waitress 3.0）；Python 3.10+ 可运行。
- 团队服务入口：`python -m tribody.team_server`，监听 `127.0.0.1:8877`；使用反向代理提供 HTTPS。
- 子路径部署（例如 `/mcm`）设置 `MCM_URL_PREFIX=/mcm`；数据目录 `MCM_TEAM_DATA=/var/lib/mcm-team`。
- 完整步骤、nginx/cloudflared/Docker 示例与升级备份说明见 [deploy/部署与使用.md](deploy/部署与使用.md)。
- 注意：团队版要调用外部模型 API 时，需要允许服务进程出站访问公网（不要给 systemd 单元设置 `IPAddressDeny=any`）；否则 API 设置会一直超时。

## 已知限制与后续方向

- 权重滑杆默认仍提供示例候选站点（会明确标注“示例”），但已支持在演示面板里直接编辑/增删候选站点的公平分与效率分，按自定义数据重算排名、首选区间和论文英文表；暂不支持 CSV 批量导入候选站点表。
- 本地规则的分问方案已覆盖 C 题与 A/B/D/E/F 练习题（按子问题和题目方法细化）；自定义新题仍依赖种子方法或接入 AI 生成。
- 审稿官数字追问已覆盖正文里的全部数字，并从已绑定结论、实验记录、项目数据表和题面查找来源；项目里完全不存在的数字只会提示人工核对，不会编造来源。
- 团队版 API 配置持久化在服务器数据目录 `connections/`（0600 权限）；租户/工作区隔离依赖服务器文件系统权限，部署时需保护好数据目录。
- 题库 PDF 与附件不随仓库分发；公开部署请仅提供你有权分发的资料。
- 旧版工作台（`?classic=1`）保留用于兼容与部分旧功能，新功能优先在 `web/research.js` 迭代。

## 参与贡献

欢迎提 Issue 和 Pull Request。协作流程、分支命名、测试要求与禁止提交的内容见 [CONTRIBUTING.md](CONTRIBUTING.md)。仓库协作者可直接推送分支；非协作者可 Fork 后发起 PR。

## 文档索引

- [新版使用说明](新版使用说明.md) — 当前研究工作台的使用手册
- [使用说明](使用说明.md) — 旧版工作台说明（历史参考）
- [HANDOFF](HANDOFF.md) / [00-开发交接](00-开发交接.md) — 开发交接记录（历史参考）
- [deploy/部署与使用.md](deploy/部署与使用.md) — 服务器部署、nginx、Docker、运维

## 许可与数据来源

- 代码采用 [MIT License](LICENSE)。
- 题库元数据参考 COMAP 官方题目目录与公开整理仓库 `dick20/MCM-ICM`；COMAP 原题 PDF 与附件的版权归 COMAP 所有，不包含在本仓库中。
