# MCP 密钥投放（自己上传）

把上游 API 密钥放到这个目录，然后执行：

```bash
sudo mcp-apply-secrets
sudo mcp-apply-secrets --status
```

不要把密钥发到聊天里。本目录权限是 `0700`，只有 `admin` 能读。

## 文件

| 文件 | 内容 |
|---|---|
| `exa.env` | `EXA_API_KEY=...` |
| `github.env` | `GITHUB_TOKEN=...`（可读写；classic PAT 或 fine-grained） |
| `context7.env` | `CONTEXT7_API_KEY=...`（可选；没有也能连，容易被限流） |
| `papersearch.env` | 可选，例如 `PAPER_SEARCH_MCP_UNPAYWALL_EMAIL=` |
| `MAGPIE_MCP_GATEWAY_KEY` | 客户端连网关用的 Magpie key（部署时生成，不要改名） |

Windows 上传示例：

```bash
scp -i C:/Users/c8588/.ssh/cli.pem exa.env admin@8.220.222.141:~/mcp-secrets/exa.env
ssh -i C:/Users/c8588/.ssh/cli.pem admin@8.220.222.141 "sudo mcp-apply-secrets"
```

## 客户端（Cursor / Claude / DSH）

统一入口（需要 `MAGPIE_MCP_GATEWAY_KEY`）：

```json
{
  "mcpServers": {
    "magpie-hub": {
      "url": "https://magpie.cl-ai.app/mcp/magpie/hub",
      "headers": {
        "Authorization": "Bearer <MAGPIE_MCP_GATEWAY_KEY>"
      }
    }
  }
}
```

Magpie 内置（同样带网关鉴权）：

- `https://magpie.cl-ai.app/mcp/magpie/web-search`
- `https://magpie.cl-ai.app/mcp/magpie/vision`
- `https://magpie.cl-ai.app/mcp/magpie/image`
