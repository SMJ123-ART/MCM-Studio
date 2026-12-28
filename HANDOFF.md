> 新版从 Studio.cmd 启动，带 API 讨论用 Discuss.cmd。请先读 [新版使用说明](新版使用说明.md)。原版工作台入口与旧版视图已移除，当前统一使用新版研究工作台。

# MCM Studio 开发交接说明

这份包包含 MCM Studio 的完整前后端源码、离线题库、测试和部署示例，不包含服务器上的运行数据、密钥、账号和发布凭据。线上站点：<https://8.162.1.248/mcm/>（服务器 443 端口 + Let's Encrypt IP HTTPS 证书，自动续期，不依赖隧道）。

## 目录

| 路径 | 内容 |
|---|---|
| `web/` | 前端：原生 HTML/CSS/JS，无构建步骤。`index.html`、`studio.css`、`studio.js`（主逻辑）、`studio-data.js`（离线演示数据）、`studio-api.js`（唯一后端适配层）、字体与图标 |
| `tribody/` | 后端 Python 包：`team.py` + `team_server.py`（团队/访客 Flask 服务，端口 8877）、`server.py` + `__main__.py`（单机服务，8876）、`mcm.py`（工作流核心 `Studio.handle`）、`store.py`（任务/决策 JSON）、`simulation.py`（五角色本地模拟）、`experiments.py`（A–F 简化情景函数）、`topics.py`（新选题推荐）、`providers.py`（外部模型适配）、`knowledge.json`（48 题历年题库）、`catalog.json`（A–F 工作题目）、`team_templates/portal.html` |
| `library/` | 36 道历年原题 PDF + 18 份附件；本地服务通过 `/library/<文件>` 提供（本轻量包不含此目录） |
| `public/` | 离线静态包。`index.html` 由 `build_public.py` 生成；`public/library/` 为 PDF 副本，可由脚本重建 |
| `deploy/` | `requirements.txt`、`部署与使用.md`、`nginx-mcm-subpath.conf.example`、Dockerfile、compose.yaml |
| `tests/` | 85 项 unittest 用例（后端、团队、选题、角色、旧页面回归） |
| `scripts/`、`templates/`、`assets/` | 原有脚本、模板、图标，保留未删 |

## 本地跑起来

需要 Python 3.10+（服务器用 3.10，Windows 用 3.12 均可）。

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate    Linux/macOS: source .venv/bin/activate
python -m pip install -r deploy/requirements.txt
python -m unittest discover -s tests        # 85 项应全部通过
python -m tribody.team_server --local       # 团队/访客版 http://127.0.0.1:8877/try/
```

- 访客：打开 `/try/`，**从空白工作区开始**（不预置题目/进度），数据在临时目录，2 小时不活跃或服务重启后清除；最多 128 个并发访客。
- 注册账号需要邀请码：另开终端执行 `python -m tribody.team_server --local --invite` 生成一次性注册码；登录后在首页创建团队、生成团队邀请码给队友。
- 单机演示（预置跑完的 A 题）：`python -m tribody.simulation` → <http://127.0.0.1:8876/>。
- 重建静态离线包：`python build_public.py`（会重写 `public/index.html` 并把 `library/*.pdf` 复制到 `public/library/`）。
- 运行数据默认在 `data/`（已 gitignore），不要提交；线上数据在服务器 `/var/lib/mcm-team`。

## 功能与代码入口

- **访客/团队/分工**：`tribody/team.py`。Cookie 会话、CSRF、登录限流、邀请码（注册码与团队邀请码）、个人区与团队房间、角色表 `roles`、创建者权限、任务/审稿的角色限制、论文 409 版本冲突都在这里；数据目录用 `MCM_TEAM_DATA` 指定。
- **工作流 API**（`Studio.handle`，`tribody/mcm.py`）：`state`、`problem/select`、`method/select`、`decision/resolve`、`task/advance`、`retry`、`paper`、`assist`、`review`、`topics/generate`（可带 `hint`）、`topics/update`、`topics/remove`、`artifacts/update`、`reset`、`knowledge`。
- **新选题推荐**：`tribody/topics.py`；前端离线镜像在 `web/studio.js` 的 `localTopicProposals`。按所选历史题的标签归类到 7 个方向（预测/优化/评价/仿真/网络/生态/政策），各有标题模板、任务、方法库、风险；`hint` 关键词可改方向/难度；LLM 路径为 `ask_llm`（提示词 + 字段校验）。
- **本地模拟**：`tribody/simulation.py` 负责五角色文案、草稿、续写/改写的模板与审稿规则；`tribody/experiments.py` 提供 A–F 六个可执行的小情景函数（假设参数，非实测数据）。
- **前端主流程**：`web/studio.js`。题库/推荐在 `renderLibrary`、`renderGenBox`、`generateTopicsFromPicked`、`saveTopicEdit`、`removeTopic`；交付成果编辑在 `renderArtifacts`、`saveArtifact`；团队分工在 `openTeamDialog`、`changeTeamRole`。
- **部署**：`deploy/部署与使用.md`、`deploy/nginx-mcm-subpath.conf.example`。线上用子路径 `/mcm/`：`mcm-team.service` 设 `MCM_URL_PREFIX=/mcm`、`MCM_TEAM_DATA=/var/lib/mcm-team`；nginx 在 `127.0.0.1:3001`（cloudflared 入口）和 `0.0.0.0:3000` 按 `/mcm/` 分流，其余给同机 Ginkgo（已迁到 3002 HTTPS / 3003 HTTP）。

## 现状与边界（改之前先知道）

1. **团队版目前固定走本地模拟**（不调用外部模型、无需密钥、不产生费用）。真实模型适配在 `tribody/providers.py`，调用分支在 `tribody/mcm.py`；只有单机版 `server.py` 会在配置密钥时自动走真实 API。要让团队版接 API，需把 `team.py` 中创建 `Studio(..., simulation=simulation)` 的逻辑改为“有密钥则 `simulation=None`，否则回退模拟”，并在 systemd/环境变量里配置 `DEEPSEEK_API_KEY`、`ANTHROPIC_API_KEY`、`OPENAI_API_KEY`、`GEMINI_API_KEY`（模型名可用 `*_MODEL` 覆盖，见 `使用说明.md`）。
2. 外部 API 模式下，模型生成的 Python 代码只做语法检查，不会自动执行；数值结果仍来自 `experiments.py` 的本地简化实验，页面有“假设输入”标注。
3. 题库 48 题中 36 题有本地原题 PDF 和提取的题面文本；2020、2023 共 12 题因 COMAP 迁到会员页没有 PDF，只保留本地中文主题/建模提示；220 篇论文索引本地可查，论文原文和 COMAP 目录仍是外链（需联网）。
4. 本地规则推荐是关键词/标签驱动，不是语义理解；接入 DeepSeek 后会走 `ask_llm` 语义生成。
5. 访客数据不落盘（内存 + 临时目录）；团队/个人区数据落盘 JSON；不要同时启动两个进程写同一数据目录。
6. 题库测试与部分脚本在 Windows 上会用到 `py` 启动器；本机若 `py` 不可用，直接用 `python` 即可。
7. 线上地址依赖同机的 `ginkgo-tunnel` Cloudflare 快速隧道（根路径是银杏祈福树）；隧道重启可能换域名，记录在服务器 `/opt/ginkgo/public-url.txt`。旧 `mcm-studio-ginkgo.coralchick4098.chatgpt.site` 已 403，不再使用。

## 建议的下一步

- 把团队版切成“有 API 密钥用模型、没密钥用本地模拟”的两用模式（含错误重试与费用提示）。
- 提升本地推荐质量（把 `topics.py` 的规则扩展成可配置词表，或接本地小模型/embedding）。
- 补全 2020、2023 缺失的原题文本/PDF；论文原文按需缓存。
- 加数据导出/备份、账号注销、访客定期清理、CI。
- 初始化 Git 仓库并把 `data/`、`.venv/` 加入忽略（`.gitignore` 已写好）。
