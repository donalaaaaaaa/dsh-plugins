# Cowork 0.8.0 验证记录 — 2026-11-16（Asia/Shanghai）

## 本轮结果

- 在上一轮未完成源码上继续工作，没有重建或丢弃已有实现。源目录 `D:\.gemini\dsh-cowork-development`，隔离候选 `/data/claude/dsh-cowork-v080`，home `/data/claude/dsh-v080`。
- 最终默认检查：**32 passed / 0 failed / 0 skipped**。证据 `/data/claude/cowork-v080-evidence/tests-final.txt`。包含慢速重叠调度、旧快照重试分流、恢复优先执行、异常释放、实际 SIGKILL 后作业恢复、校验/迁移阶段 SIGKILL 后重试、已提交工作区不重建、文件修改/删除/子目录同步、取消与超时、任务事件、续做后备份覆盖范围等。
- 通过 `scripts/diagnose.mjs` 确认 Node 24.22.3、固定 DSH CLI、Python 依赖、rclone、Poppler、Tesseract 及 chi_sim/eng 语言可用。默认文档检查改为运行时生成 TXT/Markdown/PDF/DOCX 夹具，并验证段落—表格—段落顺序。
- 空白候选 home：**0 份本地快照、7 份云端快照**。从云端发现并恢复 `2026-11-15T18-11-38-369Z-b9ff64b9`，作业 `27a392b5-4f25-45f0-9294-c9ef7768fd45` completed。原会话 `session-3605d6cb-0e13-402f-af01-3e3340f07685` 继续执行，文件工具生成 `results/continued-v080.md`，内容“0.8 恢复续做成功”。原会话 ID 与历史保留，命令执行被恢复边界拒绝。证据 `empty-home-restore.json`、`restored-continued.jpg`。
- 原生页面完成双文件选择、上传逐项成功、勾选资料、比较模板、任务草稿及手动发送。中途停止，重启候选服务后状态仍为 stopped；点击“继续任务”生成 `results/wal-vs-rollback-v080-comparison.md`，卡片保持两份资料及结果关联。任务会话 `session-a0b25d84-a8e5-4a9e-aad1-65c84d6b4aca`。自动云端备份随后完成并校验。
- 长文本概览明确截断，后续片段可读取末尾 THE_END。生成的图片型 PDF 先返回 needs-ocr；按页 OCR 后返回 ready，识别出 “COWORK OCR CHECK 2026” 和“中文扫描文档识别测试”，页码引用可读，下载原 PDF 哈希保持一致。
- Markdown 导出 DOCX 后，检查 XML 与 LibreOffice PDF 渲染：中文、简单表格和 HTTP 来源地址保留。首张渲染图经过实际查看，未发现裁切或重叠。证据 `document-acceptance.json`、`exported-report.docx/pdf/png`。
- 当前候选实际连接检查：官方 DeepSeek 932 ms、EXA 4727 ms、ASR 511 ms、Google Drive 1240 ms，均返回 ok。模型检查明确返回实际 native selection `deepseek-official / deepseek-flash`。这些是该次请求耗时，不是性能基准。HMS 当前状态另见部署验收。
- 390×844：页面宽 390，面板 clientWidth/scrollWidth 均 385；768×1024：页面宽 768，面板两者均 707。没有横向溢出，截图已保存；检查后恢复浏览器 viewport。

## 本轮额外修复

- 解析器忽略 SIGTERM 时原超时不能结束，新增 SIGKILL 兜底并停止收集超限输出，取消和超时均有回归。
- DSH 0.2.2-rc.3 空提示只允许特定失败续做。停止/暂停任务改用非空原生提示；停止、等待状态也提供“继续任务”入口。
- 旧备份不能代表续做后的新结果：任务卡片核对触发序号与任务最后序号，不再仅按 sessionId 标记已备份。
- 云端发现数量与本地校验数量分开；顶部统计所有已发现云端快照。

## 证据范围与未完成验收

恢复阶段 SIGKILL 是独立提交模块的实际进程终止测试；没有在完整真实下载/CLI 安装流程的每一个指令间注入 SIGKILL。实际云端恢复和续做另做了完整验收。

OCR 样本是生成的清晰扫描图，并非用户低清/手写文件。复杂 DOCX/Markdown 样式保真、长时间压力与大规模性能基准、真实断网切换、完整跨机器 Windows 服务部署未验收。物理麦克风授权、拒绝授权、设备缺失、录音取消仍需真实设备；已通过的 ASR API 请求不能代替物理录音验收。XLSX/PPTX、SQLite 索引和历史自动清理保留为后续按需求扩展。

## 0.8.0 主部署验收

- 部署到 `/data/claude/dsh-cowork-prototype`、原端口 8100；进程 2400924。主源码逐文件与候选哈希一致，使用稳定 CLI 与独立 Python v080 环境。
- 0.6.0 回退副本：`/data/claude/cowork-release-backup-0.6.0-1794801077082710221`，含源文件、原 profile、作业日志和部署前状态，保存在主机私有目录。原 0.5.0 回退保留。发布包不包含主用户数据、日志或凭据。
- 原 5 个持久 Session 与 7 个上传文件保留；原件和结果逐文件哈希保持一致。文件索引仅按新扫描规则对账，不覆盖文件内容。
- 默认模型保持 `millionseek / deepseek-v4.1-flash-free / high`；部署后用新的原生模型检查实际请求成功，耗时 11604 ms。此结果证明该次 HMS 连接成功，不把此前 524 当作当前状态，也不等同于 HMS 长文档任务已验收。
- 主页面加载任务工作区及原资料，控制台 error/warn 为空；设置对话框由已聚焦的关闭按钮按 Escape 关闭，云端历史第 1/2 页切换正常。截图 `main-workspace.jpg`。本机入口 `http://127.0.0.1:18100/launch` 经现有认证桥与 SSH 转发访问。
- 校验 `source-preservation.json`：恢复下载文件与接手前哈希一致，原 v060 的 brief.md/report.md 与源清单一致，原工作区没有 continued-v080.md。
- 部署过程中旧服务关闭超过初始 10 秒等待，源码尚未替换时已恢复原启动；升级脚本随后补充等待与闲置进程关闭收尾，并读取 0.6 未公开的模型配置作为前后校验依据。最终升级和上述验收均成功。脚本绑定本机 0.6 基线，重复部署不同版本会拒绝覆盖。

下面保留 0.6.0 的历史记录，不能作为本轮新结果。

# 历史：Cowork 0.6.0 验证记录 — 2026-11-16

## 环境与已验证结果

- 候选 `/data/claude/dsh-cowork-v060`，隔离 home `/data/claude/dsh-v060`，Node 24.22.3 官方 tarball hash 校验通过。系统 Node 与 0.5.0 环境保留。
- 默认离线回归 16 组通过，0 skipped：原生导航、聊天归档/回收站、文件存储、四类文档提取、文件 symlink 保护、不可变引用、EXA/ASR、作业去重/合并/重试、真正 SIGKILL 后队列恢复、结构化迁移、恢复路径边界、模块语法与路由。
- TXT、Markdown、文本 PDF、DOCX 文字提取通过；无文字 PDF 返回 needs-ocr。
- 真实 UI 文档预览和添加到聊天通过；后续不可变引用 UI 检查确认追加时保留原草稿；重命名后原引用仍可读取。
- 官方 DeepSeek 完成读取原文、EXA 搜索、生成 results/report.md；下载结果与磁盘文件字节一致。HMS 请求另观察到 Cloudflare 524，保留停止与错误历史，不计为成功。
- 原生任务结束触发自动备份，空闲 60 秒后上传并校验成功。报告快照 `2026-11-15T18-11-38-369Z-b9ff64b9` 包含 9 个数据文件，来源用户任务的 session-3605d6cb-0e13-402f-af01-3e3340f07685，序号 60。
- 新恢复 job f81bae98-7317-44ce-bb0e-49d7b35bb02b 从云端下载该报告快照并验证、迁移、启动；浏览器打开原 session-3605d6cb-0e13-402f-af01-3e3340f07685 并继续工作，在新工作区生成 results/continued.md 内容“恢复续做成功”。原工作区中该文件不存在，pageErrors=[]。
- 设置页 EXA、DeepSeek ASR、Google Drive 实际连接测试通过；原生设置 namespace 为 cowork-code-prototype，自动备份开关可实时持久化，无须重启。
- 文档与设置 UI 390/768 宽度检查，无横向溢出。新增对话框焦点限制与 Escape 关闭。

## 修复时发现的实证问题

- 原生新聊天需登记工作区，已使用 workspace 导航与草稿接口。
- DSH 设置的可编辑字段必须使用 volatile schema，已修复实时设置。
- 恢复日志首帧必须独立存放会话头，已按当前格式编码并重放验证。
- 浏览器恢复代理需保留正确 base URL、内部 Cookie audience 和传输编码，已用真实页面验证。
- 最后新增的文档引用存在漏分号启动失败，已修复，并增加实际模块语法检查；主 0.5 服务未受影响。

## 限制与证据范围

旧 v1 快照支持静态恢复，直接续做只开放 v2。恢复实例默认关闭自动备份和命令执行。扫描 PDF 不做 OCR。HMS 网关本轮源站超时；成功任务使用官方 DeepSeek，不能证明网关已经恢复。物理麦克风仍需实际用户授权。

证据目录 `/data/claude/cowork-v060-evidence`：task-completed.png、restored-continued.png、settings.png、restore-report.json、settings-report.json，以及对应日志。实际终止测试使用子进程 SIGKILL，纯时钟测试仅验证重试与合并逻辑。

## 最终部署

0.6.0 已部署到 `/data/claude/dsh-cowork-prototype` 和原 `127.0.0.1:8100` Web 端口，Node 为 v24.22.3。部署后 HTTP 200，原 5 个持久 Session 与 7 个上传文件仍可发现。原默认 HMS 路由未修改。客户端重命名测试成功后恢复了原标题，并增加 remote.session 注入回归。回退源码 `/data/claude/cowork-release-backup-0.5.0-20261116`。

部署后首份 v2 备份 `2026-11-15T18-57-09-196Z-830fe444` 在 Google Drive 完成上传与下载校验，作业为 completed。主入口继续保留 HMS / High 默认。
