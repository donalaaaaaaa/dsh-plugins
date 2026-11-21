# MCP 管理 (`@local/dsh-mcp-manager` v2.2.0)

在 DeepSeek Harness (DSH) 左侧栏统一管理 Streamable HTTP 与 stdio MCP 服务。2.2 版全面升级了 Workbench 工作台界面与后端控制能力，吸收了高星开源项目（`farion1231/cc-switch`、`@modelcontextprotocol/inspector`、`CherryHQ/cherry-studio`）的核心交互设计，支持**智能配置粘贴识别**、**表单 ⇄ JSON 双视图与键值行密钥编辑**、**行内一键启停与无盘重连**、**按需唤醒租约监控**、**可视化工具策略标签**、**多客户端本机发现**、**Codex 插件原位同步更新**，以及由所有者发起的远程 MCP OAuth 授权。

## 安装与升级

2.2 版面向官方 DSH `0.2.2-rc.5`，运行环境为 Node.js 24.9 或以上。插件包名为 `@local/dsh-mcp-manager`，profile 条目 ID 为 `local-mcp-manager`。内置管理器使用 `mcp-manager`。侧栏入口和工具名 `mcp_manager` 延续原有用法。[DSH 官方发布](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.2.2-rc.5)

在 DeepSeek Harness 桌面端 **插件管理 → 添加插件 → Git 仓库** 中可直接粘贴以下任一地址安装：

```text
https://github.com/donalaaaaaaa/dsh-plugins
https://github.com/donalaaaaaaa/dsh-plugins#path:dsh-mcp-manager
```

也可通过 DSH CLI 安装 Git 仓库或本地源码包：

```powershell
dsh plugin --profile desktop add https://github.com/donalaaaaaaa/dsh-plugins
dsh plugin --profile web add file:D:/.agent/dsh-plugins/dsh-mcp-manager
```

**从 1.x 升级时，请先迁移已有覆盖层。** 在插件目录中对使用过的 profile、home 或命令行覆盖文件逐个预览。下面的输出路径应为尚不存在的新文件。

```powershell
node scripts/migrate-profile.mjs "D:/path/to/profile/cordis.patch.yml" --host-root "D:/path/to/dsh"
node scripts/migrate-profile.mjs "D:/path/to/profile/cordis.patch.yml" --host-root "D:/path/to/dsh" --output "D:/path/to/profile/cordis.patch.migrated.yml"
```

工具按包名识别旧条目，生成副本时只修改属于本插件的 ID，保留服务配置、停用状态、凭证、注释与其他插件条目。确认副本后，停止对应宿主、备份原文件、将副本作为该层的配置文件使用，再加载新版。含凭证的备份和副本应保存在同一受保护目录。

## 核心能力与配置保障

- **智能粘贴导入（单条自动填充 / 批量原子写入）**：在“添加”对话框直接粘贴 `{"mcpServers": {...}}`、OpenCode `{"mcp": {...}}`、Zed `{"context_servers": {...}}`、单服务 JSON、命名片段或 Codex `[mcp_servers.*]` TOML（含多行数组与内联表）。单条配置自动填入表单并立即清空明文粘贴框；多条配置进入批量勾选预览并通过 `add_many` 原子写入。
- **右侧滑出式编辑抽屉（Form ⇄ JSON & 键值行密钥编辑）**：配置编辑、导入预览、插件同步与连接测试采用 560px 右侧滑出式工作台抽屉，表头与底部操作栏固定。新建连接可在结构化表单与 JSON 视图间双向切换；请求头与环境变量支持 `键值行`（密码掩码 + 逐行显隐切换）与原始文本双向同步。
- **交互式状态指标条与多维筛选**：顶部 5 项实时指标（已就绪、需要处理、待命、已停用、已注册工具）支持点击直接过滤连接列表，配合 `HTTP / stdio` 传输类型分段筛选与扫描来源胶囊标签快速定位目标服务。
- **行内启停开关、按需唤醒与无盘重连（`restart`）**：卡片右上直接提供无障碍 `switch` 启停开关与按需唤醒快捷按钮；连接异常或远端恢复后可通过菜单执行 **重新连接（`restart`）**，在不额外改写 `cordis.patch.yml` 的前提下安全释放旧实例并拉起新连接。
- **15+ 本机客户端配置自动发现与 Codex 插件原位同步（`sync_plugin`）**：只读扫描 DSH、Claude Code、Claude Desktop、Codex（含插件缓存版本比对）、Cursor、VS Code / Insiders、Antigravity、OpenCode、GitHub Copilot、Windsurf、Trae、Continue、Cline、Roo Code、Gemini CLI、Kimi、Pi、Zed 及工作区配置。已导入的 Codex 插件升级后可通过 `preview_sync` → `sync_plugin` 校验修订签名并原位更新命令、参数与版本，同时保留原有的启用状态与启动方式。
- **可视化工具探索与策略规则芯片**：卡片详情支持一键复制脱敏 `mcpServers` JSON 片段，并以短工具名标签展示已注册工具；工具暴露规则编辑器自动聚合 `probe` 结果与实时原始工具名，点击工具芯片即可加入/移出允许名单或阻止名单。
- **严格的凭证脱敏与并发锁保护**：正确读取 DSH volatile 配置引用；所有写入均在宿主 `ConfigEditor` 锁内基于最新配置原子提交；公开快照、错误诊断与粘贴预览均隐藏密钥值，编辑隐藏字段需显式解锁替换；条件 GET (`ETag` / `304`) 保持轮询轻量高效。

## 使用指南

1. 从左侧栏打开 **MCP**；默认展示 **已配置** 工作台与顶部交互式状态指标。
2. 点击 **添加 +**，可新建远程/本地连接、直接粘贴任意主流客户端的 JSON / TOML 配置，或触发 **扫描本机**。
3. 使用卡片右侧开关一键启用/停用，对按需服务一键唤醒/释放，或在更多菜单中执行编辑、测试连接、重新连接与移除。
4. 展开 **配置详情** 查看来源路径、工作目录、凭证键名、已注册工具标签，或点击 **复制脱敏 JSON** 分享安全配置模板。

### 按需启用

将启动方式设为 **按需启动** 后，已启用的服务处于 **待命**。启动 DSH、查看列表和轮询状态都不会拉起子进程或建立 MCP 连接。助手可通过 `mcp_manager` 的 `list` 找到服务，按 ID 或 `serverName` 调用 `activate`，随后通过宿主正常调用已注册工具。面板卡片上也会实时展示临时唤醒状态与活跃调用计数。

最后一个工具或资源调用结束后开始计算 **5 分钟空闲期**。新调用重新计时，执行中的调用会推迟释放。临时激活与手动重连不改写 profile；重启宿主后回到待命。新的批量导入与粘贴导入默认采用 **按需启动**。

### 诊断与工具规则

**测试连接** 会建立一次单独的测试连接，进行握手、读取工具清单并确认关闭。它能测试停用和待命的配置。允许和禁止列表使用服务公布的**原始工具名**，阻止列表优先；编辑器内可直接点击已发现的工具标签切换策略。DSH 的资源访问还可按 `list_mcp_resources`、`list_mcp_resource_templates`、`read_mcp_resource` 控制。

### OAuth 登录

远程 HTTP 服务可选择 **OAuth**，保存后发起 PKCE S256 授权。回调路径为宿主公开地址下的 `dsh-mcp-manager/oauth/callback`（内置深浅色自适应状态页与跨浏览器手动回调复制支持）。OAuth 与手填的 `Authorization` 请求头互斥，令牌保存在宿主凭证服务中，profile 仅保存认证方式与公开 Client ID。[MCP 授权规范](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization)

## 兼容与限制

- 仅支持 **stdio** 与 **Streamable HTTP**；旧 SSE 或未知传输不会静默转换为 HTTP，扫描与粘贴均会给出明确诊断。
- 扫描遵循严格的文件大小、总字节、目录数、文件数与递归深度预算，跳过符号链接/目录联接且绝不修改原始来源配置。
- UI 设计令牌规范详见 [`DESIGN.md`](./DESIGN.md)。

## 开发检查

不需要为本插件安装新增第三方依赖。客户端源码本身即为 DSH 注册工厂产物；构建脚本验证全部模块语法、注册 ID、语言包及部署资源。

```bash
pnpm run build
pnpm test
pnpm run check
```

在源码目录中运行完整宿主集成测试（含真实 `schemastery`、`cosmokit`、`cordis`、`dsh-mcp-client` 与 MCP SDK）时，指定宿主安装根目录：

```powershell
$env:MCP_MANAGER_TEST_HOST_ROOT = 'D:/path/to/dsh'
$env:MCP_MANAGER_MIGRATION_HOST_ROOT = 'D:/path/to/dsh'
pnpm run check
pnpm run check:host-layout
```

## 生效方式

修改后先执行构建检查，再刷新现有 DSH 页面。后端需要宿主重载此插件；若当前 Desktop 没有生效的后端监听器，请重启 DSH。
