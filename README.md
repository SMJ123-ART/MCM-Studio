> 新版从 Studio.cmd 启动，带 API 讨论用 Discuss.cmd。请先读 [新版使用说明](新版使用说明.md)。以下为原版资料，原版入口在工作台页脚。

# MCM Studio 源码交接

## 当前公网地址（2026-12-23 部署）

- 团队版（推荐，访客可免登录体验）：https://lucas-gap-releases-commons.trycloudflare.com/mcm/
- 同一台阿里云 ECS 的 3000 端口直连：https://yinxing-wen.duckdns.org:3000/mcm/ （海外网络可用；国内网络对 duckdns.org 的 TLS SNI 会被重置，请用上面的 Cloudflare 地址）
- 服务端路径：`/opt/mcm-team` + `mcm-team.service`（`MCM_URL_PREFIX=/mcm`，监听 127.0.0.1:8877）；nginx 在 127.0.0.1:3001（cloudflared 隧道入口）和 0.0.0.0:3000（TLS）按 `/mcm/` 分流，其余路径仍指向 Ginkgo（迁移到 3002 HTTPS / 3003 HTTP）。示例配置见 `deploy/nginx-mcm-subpath.conf.example`。
- Cloudflare 地址复用原来的 `ginkgo-tunnel` 快速隧道（根路径仍是 Ginkgo）；如果重启该隧道，快速隧道域名可能变化，需要重新查看 `/opt/ginkgo/public-url.txt` 并告知团队。
- 旧的固定网址 https://mcm-studio-ginkgo.coralchick4098.chatgpt.site/ 返回 403，已不再使用；它发布的是 public/index.html。该文件可直接打开，内嵌演示数据和题库索引，使用浏览器存储，没有连接服务器。修改 web 或题库后，在项目根目录运行 python build_public.py 重建。重新部署时仅发布 public 目录。不要直接修改打包后的 HTML。

## 本机运行

使用 Python 3.11 或更新版本，在解压根目录运行。

~~~sh
python -m pip install -r deploy/requirements.txt
python -m unittest discover -s tests
python -m tribody.team_server --local
~~~

访问 http://127.0.0.1:8877/try/ 预览团队版访客模拟：访客从空白工作区开始（不预置题目或进度），自己选题、拍板、推进任务。访客草稿是临时的，超时或服务重启后清除。需要测试注册时，另开终端运行 python -m tribody.team_server --local --invite 生成自己的邀请码。部署参考 deploy/部署与使用.md。

若只需五角色单机模拟，运行 python -m tribody.simulation 后打开 http://127.0.0.1:8876/ 。模拟不调用付费 API。外部模型模式参见使用说明.md，凭据仅通过环境变量配置。

## 定位代码

- web/index.html、studio.css、studio.js、studio-data.js 为前端。web/studio-api.js 为后端适配层。静态版由 build_public.py 替换适配层，仅支持演示和题库查询。
- tribody/team.py 和 team_server.py 负责团队与访客服务。server.py 负责单机接口。mcm.py 与 store.py 管理工作流和持久化。
- simulation.py、experiments.py 负责模拟，providers.py 负责外部模型。角色为 DeepSeek 查资料、Claude 建模、Codex 编程、Gemini 写论文、GPT 审稿。
- tribody/catalog.json 为工作题目。tribody/knowledge.json 为历年题库（含本地题面文本 statement）。library/ 随包附带 36 道历年原题 PDF 与附件，由服务端 `/library/` 或静态包 `public/library/` 提供，无需 GitHub；2020、2023 两年只保留本地主题与笔记。COMAP 目录与参赛论文原文仍是外链。
- 结果共享：团队工作区顶栏「团队分工」按五个角色认领任务，任务成果保存在共享工作区；个人区与访客不显示分工。
- 历年题库里勾选感兴趣的题可生成 2 道原创新选题（N1、N2…），之后可正常选题、拍板、实验与审稿；推荐结果支持「按思路再推荐」（输入框 → `topics/generate` 的 `hint`）、「修改」（`topics/update`）和「移除」（`topics/remove`）。
- 交付成果里的资料简报、建模方案与 Python 程序支持手动修改（`artifacts/update`），修改会同步到交付物和共享工作区。
- 未包含生产数据、密钥、账号、邀请码、服务器配置和发布凭据。运行时会创建本地数据目录。


## 代码仓库协作（补充）

- `library/` 中的 COMAP 原题 PDF 与附件不进入仓库，按需单独拷贝；其余代码、测试、文档均在此。
- 本地安装依赖：`python -m pip install -r deploy/requirements.txt`；测试：`python -m unittest discover -s tests`。
- 运行本地工作台：Windows 双击 `Studio.cmd` 或执行 `python -X utf8 launch.py`；团队预览：`python -m tribody.team_server --local`。
- 密钥与本机/线上数据不进入仓库：`data/`、`mcm-guest-*/`、环境变量与服务器 `/var/lib/mcm-team` 均忽略。
