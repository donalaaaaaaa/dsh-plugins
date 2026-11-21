# DSH Plugins & MCP Tooling (DeepSeek Harness)

DeepSeek Harness Desktop (DSH `0.2.2-rc.x`) 扩展插件与 MCP 部署工具集。仓库根目录已声明为标准 DSH 组合包（`@local/dsh-mcp-manager` v2.2.0），支持直接在 DSH 插件管理器通过 Git 仓库地址一键安装。

## 快速安装（DSH 插件管理）

在 DeepSeek Harness 桌面端打开 **设置 → 插件管理 → 添加插件 → 安装第三方插件（Git 仓库）**，直接填入以下任一地址即可安装 `@local/dsh-mcp-manager`：

- **仓库根地址（推荐）**：
  ```text
  https://github.com/donalaaaaaaa/dsh-plugins
  ```
- **指定子目录地址**：
  ```text
  https://github.com/donalaaaaaaa/dsh-plugins#path:dsh-mcp-manager
  ```

或者通过 DSH CLI 安装：

```powershell
dsh plugin --profile desktop add https://github.com/donalaaaaaaa/dsh-plugins
```

## 模块目录

### 1. [`dsh-mcp-manager/`](./dsh-mcp-manager/README.md)（仓库默认组合包）
左侧栏 Streamable HTTP 与 stdio MCP 连接工作台（v2.2.0）：支持智能 JSON/TOML 粘贴导入、Form ⇄ JSON 双视图、键值行密钥编辑、行内一键启停与无盘重连、按需唤醒租约监控、15+ 客户端只读配置发现、Codex 插件原位同步与远程 MCP OAuth PKCE 授权。

### 2. `dsh-session-overview/`
会话环境、交付文件、MCP 连接器、上下文用量与文件变更侧边栏面板（可通过 `#path:dsh-session-overview` 独立安装）。

### 3. `mcp-deploy/`
本地与云端 MCP 服务（Colab、Paper Search、Exa、Context7 等）部署脚本、Caddyfile 与环境管理。

### 4. `mcp-manager-optimization-20261109/`
MCP 管理面板早期优化片段与宿主运行时巡检脚本归档。

### 5. `dsh-cowork/`
原生 DSH 会话协同、文档工作区、OCR、DOCX 导出与持久化备份恢复原型。
