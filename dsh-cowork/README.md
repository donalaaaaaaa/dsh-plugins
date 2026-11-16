# DSH Cowork 0.8.0

本版完成 0.6.1 的备份与恢复修复、0.7 的任务工作区，以及 0.8 的长文档读取、按需 OCR、DOCX 导出和运行诊断。继续使用 DSH 原生 Session / Agent / 工具 / 设置 / 认证；主数据为 DSH JSONL + Zstandard，插件元数据采用原子写入 JSON。

## 新增能力

- Cowork 打开任务工作区，Code 打开原生会话。多文件上传逐项显示成功或错误，同名文件保留已有内容。
- 输入资料与生成结果分区，可索引 12 层以内子目录。外部修改更新大小和修改时间；删除后隐藏活动条目，已有不可变对象引用仍保留。
- 选资料和任务模板后创建原生聊天草稿，用户发送后执行。卡片记录来源会话、输入资料、工具执行状态、成功写入的结果路径，以及覆盖最新任务序号的已完成备份。支持停止、继续、任务及作业历史分页。
- 重叠备份调度只能启动一次处理器；已有快照冻结原触发集合，新任务进入新作业。备份来源绑定入队时的目标。
- 从云端目录发现本地不存在的快照；详情读取清单并显示来源。修改当前备份目标后，已知历史快照仍使用原来源。云端目录默认缓存 60 秒，可手动刷新；“云端可用”和“云端已校验”分开显示。
- 恢复校验与会话迁移使用临时目录及完成标记提交。中断后重新构建未提交阶段，已提交工作区保留续做成果。
- 长 TXT/Markdown/DOCX 支持后续片段读取；PDF 按页定位。概览最多读取 200 页/片段和 200,000 字符，截断会显示提示。
- 扫描 PDF 可按页执行 OCR，支持取消、超时和失败重试。解析先保留原文件；提取文字和页码引用单独缓存。
- Markdown/TXT 可导出 DOCX，保留段落、标题、列表、简单表格及 HTTP 来源地址。导出结果关联原报告，不承诺复杂 Markdown 或原文档版式复刻。
- 面板隐藏时暂停轮询，请求去重，活动作业每 2 秒、空闲每 10 秒刷新。连接中断保留最近数据并显示重试状态。

## 使用流程

1. 打开 Cowork，上传 TXT、Markdown、PDF 或 DOCX，预览提取文本；扫描 PDF 可点击“识别当前页”。
2. “添加到聊天”创建原生工作区聊天或追加到已有聊天；原草稿保留，不自动发送。引用原始不可变文件和提取文本，重命名不会破坏已保存的引用。
3. 让模型阅读文档、通过 EXA 搜索补充资料并把 Markdown 报告写到文档工作区 `results/`；结果自动出现在文件列表，可预览、搜索与下载。
4. 任务结束后产生待备份记录，连续完成任务合并；空闲 60 秒后执行持久化屏障、快照、Google Drive 上传及内容校验。UI 显示等待、上传、校验、完成或错误。
5. 备份“详情”列出文件与大小；“恢复”创建新的工作区和 DSH home，经验证与迁移后打开独立恢复页面，以原会话 ID 继续工作。

归档与回收站仍是独立分类，支持恢复；聊天可重命名。备份作业失败保留本地快照，在 1、5、15 分钟后重试，重启后继续队列。失败作业有手动重试入口。

## 运行环境

远程主机 `instabox-cl`；系统 OpenSSH 和现有 Instabox 证书；开发与测试位于 `/data/claude`。没有安装 Codex，也没有更换系统默认 Node。

本机验证环境为 Node 24.22.3、DSH 0.2.2-rc.3。Python 依赖固定在 `requirements.lock`，独立环境 `/data/claude/tools/cowork-python-v080`。Node 至少 24.9；运行路径通过配置解析，恢复不依赖 npm 临时缓存中的 CLI。

```bash
uv venv /data/claude/tools/cowork-python-v080
uv pip install --python /data/claude/tools/cowork-python-v080/bin/python -r requirements.lock
export COWORK_PYTHON=/data/claude/tools/cowork-python-v080/bin/python
export COWORK_DSH_CLI=/data/claude/tools/cowork-runtime/node_modules/@deepseek-ai/dsh/lib/bin.js
export PATH=/data/claude/tools/node-v24.22.3-linux-x64/bin:/data/claude/bin:$PATH
export DSH_HOME=/data/claude/dsh-isolated
cd /data/claude/dsh-cowork-prototype
node "$COWORK_DSH_CLI" plugin --profile web add file:/data/claude/dsh-cowork-prototype
node "$COWORK_DSH_CLI" --profile web --host 127.0.0.1 --port 8100 --no-open
```

新机器先在独立 runtime 目录安装固定 CLI，例如 `npm install --prefix /path/to/runtime @deepseek-ai/dsh@0.2.2-rc.3`，再将 `COWORK_DSH_CLI` 指向该目录的 `node_modules/@deepseek-ai/dsh/lib/bin.js`。Python 路径由 `COWORK_PYTHON` 指定，未指定时使用平台 Python。运行 `npm run diagnose` 检查 Node、CLI、Python 依赖、rclone、Poppler 和 OCR 语言。诊断不会读取或打印凭据。

OCR 需要 `pdftoppm`、`tesseract` 和语言数据，默认 `chi_sim+eng`，可通过 `COWORK_OCR_LANG` 选择已安装语言。LibreOffice 仅用于导出验收渲染，不是 DOCX 导出本身的依赖。`scripts/start-candidate.py`、`sync-candidate.py`、`deploy-release.py` 是本机开发运维脚本；升级脚本绑定已校验的 0.6 基线，重复运行会拒绝不同版本。通用部署使用上面的明确路径配置。

`COWORK_DOCUMENTS_ROOT` 指定管理的文档工作区（包含 `files/`、`objects/`、`extracted/`、`results/`）；默认是启动目录下的 `workspace/`。`COWORK_BACKUP_REMOTE` 指定 rclone remote，默认 `gdrive:dsh-cowork-backups/instabox-cl`。环境变量覆盖会在设置页标注；不要把凭据写入源码、聊天或备份。

Google Drive OAuth 继续由主机现有 rclone 连接管理。模型、EXA、语音通过环境或 DSH credentials service 解析。Cowork 的自动备份与云端目录设置由 DSH 原生 volatile 配置表单持久化；模型/推理/搜索/语音使用原生 DSH 设置，连接检查展示成功或可操作错误。

## 备份与恢复

快照清单 v2 记录来源目录、运行版本、文件大小及 SHA-256。快照不包含 API Key、DSH 凭据、SSH 配置、锁文件、临时文件或派生会话缓存；文档原件、稳定引用、副本、结果、会话、附件、工作区及回收站记录在备份范围内。复制使用流式 I/O；读取前后检查文件状态及事件版本，发现变化则重试。

直接续做仅对新 v2 快照开放。恢复先下载并静态验证到新目录；原始下载文件保持不变。通过当前 DSH 格式 catalog 验证并重新编码会话头与事件，保留会话 ID、事件序号和父子关系，改写结构化路径。压缩头与事件各自使用带校验的 Zstandard 帧。

恢复页经主 DSH 的 owner 认证代理访问，不公开额外远程端口。恢复实例运行凭据在内存中传递；新的认证 cookie 只在服务器内部使用。用户点击“继续会话”时草稿中提供路径映射。文件工具限定在恢复工作区，命令执行在该实例中关闭。恢复实例默认关闭自动备份，可手动保存新副本。

旧 v1 快照仍可用 `scripts/restore-backup.mjs` 恢复到空目录；直接续做需先创建 v2 备份。

```bash
node scripts/restore-backup.mjs SNAPSHOT_DIRECTORY NEW_DESTINATION
```

`node scripts/backup.mjs` 是离线文件快照入口：应在目标 DSH 停止后使用。在线任务请使用 UI 作业入口以取得空闲检查与持久化屏障。

## 检查与限制

```bash
npm test
npm run diagnose
COWORK_TEST_URL=http://127.0.0.1:8121 COWORK_EVIDENCE_DIR=/path/to/evidence \
  "$COWORK_PYTHON" tests/v080-api-acceptance.py
```

0.8 隔离候选为 `127.0.0.1:8120`，验收认证桥为 `127.0.0.1:8121`；源码目录 `/data/claude/dsh-cowork-v080`，home `/data/claude/dsh-v080`。默认回归自行生成文档夹具。API 验收会上传生成的测试文件，并按自动备份设置触发云端备份。旧 `*v060*` 和 Playwright 脚本保留为历史验收，仍指向旧候选，不应当作 0.8 验收入口。详细证据及未运行的检查见 `VERIFICATION.md`。

OCR 目前验证的是生成的清晰中英文扫描件，不能据此承诺低清、手写或复杂栏位的识别质量。单文件限制 20 MiB。备份覆盖 DSH 会话/附件、指定文档工作区和相关元数据，不自动收集任意 Code 项目 cwd 下的全部文件。物理麦克风授权、拒绝授权、设备缺失和录音取消仍需真实设备验收；语音服务连通检查不能代替这些操作。大规模性能基准、SQLite 搜索索引、XLSX/PPTX 导出和自动清理策略尚未实施。

原生接口与格式依据安装版本源码：<https://github.com/deepseek-ai/deepseek-harness>；Node：<https://nodejs.org/dist/v24.22.3/SHASUMS256.txt>；文档读取：<https://pypdf.readthedocs.io/>、<https://python-docx.readthedocs.io/>。插件按 MIT 许可分发。
