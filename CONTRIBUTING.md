# 参与贡献

欢迎一起改进 MCM Studio。无论是修 bug、补题库、完善文档还是加新功能，都建议先开 Issue 说明，再提 Pull Request。

## 本地开发

1. Fork 或 clone 仓库：

```bash
git clone https://github.com/SMJ123-ART/MCM-Studio.git
cd MCM-Studio
```

2. 准备环境（Python 3.11+）：

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
source .venv/bin/activate
python -m pip install -r deploy/requirements.txt
```

3. 运行与检查：

```bash
python -X utf8 launch.py                 # 本地工作台 http://127.0.0.1:8878/
python -m tribody.team_server --local    # 团队版预览 http://127.0.0.1:8877/try/
python -m unittest discover -s tests -v  # Python 测试
node tests/research_solver.cjs
node tests/research_sync.cjs
node tests/research_ui.cjs
```

如果本地没有 `library/` 里的题库 PDF，3 项 PDF 测试会自动跳过，这是正常的。

## 开发约定

- **不提交** `data/`、`mcm-guest-*/`、`public/library/`、`library/` 里的 COMAP PDF/附件、任何 `.env`、API Key、账号密码、`session.key` 或服务器运行数据。
- 前端主要改 `web/research.js`、`web/research.css`；改完先在本地跑一次页面和 Node 测试。旧版 `web/studio.js` 只在兼容修复时改动。
- 后端入口在 `tribody/mcm.py`；模型连接/提供商在 `tribody/connections.py`、`tribody/providers.py`；团队权限在 `tribody/team.py`。
- 新功能请补测试（Python 在 `tests/test_*.py`，求解器/同步/UI 测试在 `tests/research_*.cjs`）。
- 改 `web/` 或题库后，如果 README/离线预览需要，运行 `python build_public.py` 重新生成 `public/index.html`（生成文件可提交）。
- API Key 只在内存中保存；不要将密钥写入日志、错误提示、测试或截图。
- 演示数据必须如实标注“示例/演示”，不要把示例结果写成真实实验结果。

## 分支与 PR

- 协作者建议从 `main` 拉分支：`feat/xxx`、`fix/xxx`、`docs/xxx`。
- 外部贡献者可以 Fork 后从自己的分支向 `main` 提 Pull Request。
- 提交信息简短说明改了什么，例如：
  - `fix: C题Q1推荐不再套用A题模型`
  - `feat: 论文数字溯源支持旧值并排对比`
  - `docs: 更新部署说明`
- PR 描述里写清楚：改了什么、为什么改、怎么验证的（跑了哪些命令/页面路径）。涉及界面变化时附截图更好。
- 合并前请确认 CI（`.github/workflows/tests.yml`）通过；如果测试因没有 PDF 跳过，请在 PR 里说明。

## 提交前自检清单

- [ ] Python 测试通过（`python -m unittest discover -s tests`）
- [ ] 3 个 Node 测试通过
- [ ] 没有提交密钥、账号、服务器数据、`library/` PDF
- [ ] 新功能有测试或可复现的验证步骤
- [ ] 页面改动已在桌面浏览器检查过（窄屏可选）
- [ ] 文档/README 如有必要已更新
