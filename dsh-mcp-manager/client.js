/* @local/dsh-mcp-manager — browser client. No host-side configuration is modified. */
window.__ModuleLoader__.load({
  id: '@local/dsh-mcp-manager',
  factory: function (require) {
    'use strict'
    var React = require('react')
    var h = React.createElement
    var useState = React.useState, useEffect = React.useEffect, useRef = React.useRef
    var NS = 'mcpManager', ID = 'mcp-manager'
    var zh = {
      pluginSource:'Codex 插件', pluginChange:'来源配置有变化', savedVersion:'已导入版本', scannedVersion:'扫描版本',
      savedValue:'已保存', incomingValue:'来源配置', unrestrictedValue:'不限', transport:'传输方式',
      authMode:'认证方式', manualAuth:'手动配置', oauthAuth:'使用 OAuth', oauthClientId:'OAuth 客户端 ID', oauthClientHint:'可选。若服务商要求预注册，填写公开客户端 ID。',
      oauthHeaderConflict:'OAuth 会生成 Authorization 请求头。请显式替换已保存的请求头，移除 Authorization 后再保存。',
      oauthAuthorize:'去授权', oauthReauthorize:'重新授权', oauthDisconnect:'断开账号', oauthDisconnectHint:'将移除此连接在宿主中的授权，并取消待完成的授权流程。',
      oauthSignedOut:'未授权', oauthPending:'等待浏览器授权', oauthAuthorized:'已授权', oauthUnavailable:'OAuth 不可用', oauthRequired:'需重新授权', oauthOpen:'打开授权页面', oauthOpening:'正在打开授权页面…', oauthInvalidLink:'宿主返回的授权地址无效。', oauthFailed:'OAuth 操作失败，请刷新账号状态后重试。',
      oauthContinue:'查看授权进度', pasteCallback:'粘贴回调链接完成授权', callbackUrl:'回调链接', completeOAuth:'完成授权',
      oauthUrlError:'OAuth 地址须为 HTTPS 或回环 HTTP，且不能包含用户名、密码或片段。', oauthClientError:'请输入有效的公开 OAuth 客户端 ID。', callbackInvalid:'回调链接与当前 DSH 宿主不匹配或格式无效。', oauthConfigRequired:'请先保存使用 OAuth 的远程配置。',
      oauthClientNeeded:'服务商需要预注册客户端。请编辑连接，填写公开 OAuth 客户端 ID 后重新授权。', oauthExpired:'此次授权已过期或已使用，请重新发起。', oauthDenied:'服务商未批准授权。', oauthDiscovery:'未能读取 OAuth 服务信息，请检查 MCP 地址和服务商配置。',
      oauthLocalOnly:'本地账号已断开。服务商未提供撤销端点，可在其账号设置中管理第三方授权。', oauthRevokeUnknown:'本地账号已断开，但未确认服务商已撤销授权。请在其账号设置中核对。',
      scanUnsupportedPolicy:'来源的权限或超时规则需要手动迁移。', scanPluginPath:'找不到插件路径或包内组件。', scanPluginComponent:'此宿主专属组件需要独立的 MCP 服务。', scanOAuthSignIn:'请在 DSH 添加 OAuth 连接并重新授权。',
      activationMode:'启动方式', always:'随配置启动', on_demand:'按需启动', standby:'待命', activate:'临时启动', release:'释放连接',
      toolPolicy:'工具暴露规则', toolScope:'允许范围', allTools:'全部工具', selectedTools:'仅允许名单中的工具', enabledTools:'允许名单', disabledTools:'阻止名单',
      toolNamesHint:'每行一个 MCP 原始工具名，区分大小写。阻止名单优先。', emptyAllowHint:'允许名单留空时，不暴露任何工具。', toolListError:'工具名必须唯一，且不能包含控制字符。',
      probe:'测试连接', probeSaved:'测试已保存的连接', probePending:'正在测试连接…', probeOK:'连接测试通过', probeFailed:'连接测试失败', probeStage:'阶段', probeServer:'服务端', probeTools:'返回的工具名',
      probeHint:'使用已保存的配置建立一次临时连接，并读取服务端工具列表。', probeTruncated:'工具列表已截断。', cleanupUnconfirmed:'临时连接清理未确认', cleanupOK:'临时连接已关闭',
      editTools:'编辑工具规则', availableTool:'测试返回的工具', pickTool:'选择工具', addAllowedTool:'加入允许名单', addBlockedTool:'加入阻止名单',
      selectImport:'选择导入', previewSelection:'预览所选', clearSelection:'清除选择', previewImport:'导入预览', confirmImport:'确认导入', previewReadyOnly:'仅预览可导入项',
      refreshPreview:'重新预览', previewChanged:'来源或目标配置已变化，请重新预览后再导入。', importReady:'可导入', importDuplicate:'已存在', importBlocked:'不可导入', targetName:'目标名称',
      selectionLimit:'每批最多选择 100 项。', invalidSelection:'请选择 1 至 100 个不同的来源。', probeUnavailable:'当前宿主无法执行连接测试。', serverBusy:'此连接正在执行其他操作。', serverDisabled:'此配置已停用。', activationUnavailable:'当前宿主无法临时启动此连接。', notOnDemand:'此配置未使用按需启动。', probeConnectStage:'建立连接', probeListStage:'读取工具列表',
      runtimeTimeout:'未能确认此次连接操作的结果。请刷新后查看连接状态与清理诊断。',
      allStatuses:'全部状态', statusFilter:'筛选连接状态', inProgress:'连接中 / 重连中',
      pages:'结果分页', prevPage:'上一页', nextPage:'下一页',
      title:'MCP 管理', subtitle:'管理 Streamable HTTP 与 stdio 连接，支持智能粘贴、按需唤醒与本机扫描导入。', refresh:'刷新', refreshing:'刷新中…', remote:'远程', local:'本地',
      remoteTitle:'远程 MCP', remoteHint:'通过 URL 连接远程 MCP 服务器。', addTitle:'添加远程 MCP', name:'名称', url:'URL', headers:'请求头', headersHint:'每行一个 Header: value。提交后仅显示键名。', add:'添加并连接', adding:'正在添加…',
      remoteEmpty:'还没有远程 MCP', localTitle:'已导入的本地 MCP', localEmpty:'还没有导入本地 MCP', scan:'扫描本机', scanning:'正在扫描…', scanResults:'扫描结果', neverScanned:'尚未扫描本机，点击“扫描本机”自动发现 Claude、Codex、Cursor、VS Code、Antigravity、OpenCode 等已有配置。', notFound:'没有找到可导入的 MCP 配置', lastScan:'上次扫描',
      source:'来源', tools:'工具', envKeys:'环境变量键', headerKeys:'请求头键', enable:'启用', disable:'停用', remove:'移除', import:'导入', imported:'已导入', active:'已在 DSH', originalDisabled:'原配置已停用',
      connected:'已连接', connecting:'连接中', reconnecting:'正在重连', waiting_credentials:'等待凭证', error:'出错', disabled:'已停用', idle:'未连接',
      clientWarning:'内置 MCP 客户端未加载：配置可以保存，但无法连接。', requestFailed:'请求失败', loading:'正在加载…', retry:'重试',
      urlError:'请输入有效的 HTTP 或 HTTPS URL。', duplicate:'名称已存在，请使用其他名称。', headerError:'请求头格式无效：每行应为 Header: value，且键名不能重复。', tooLarge:'请求超过 64KB，请减少输入内容。',
      search:'搜索名称、地址、参数或工具…', noResults:'没有匹配的 MCP', actions:'更多操作', close:'关闭', cancel:'取消', addShort:'添加', confirmRemove:'确定移除这个 MCP？此操作不可撤销。', location:'位置', command:'命令', emptyValue:'—',
      chooseTitle:'添加 MCP 连接',
      chooseCloud:'云端', chooseCloudHint:'通过 Streamable HTTP 连接到远程 MCP 服务。', chooseLocal:'本地', chooseLocalHint:'在本机启动 stdio 子进程。',
      unavailable:'此 MCP 不支持该方式', continue:'继续', connect:'连接', connectingBtn:'正在连接…',
      customCloud:'自定义云端 MCP', customLocal:'自定义本地 MCP', token:'令牌 / 密钥', path:'根目录', args:'参数', env:'环境变量', optional:'可选',
      pathError:'请填写本地根目录。', commandError:'请填写命令。', envError:'环境变量格式无效。',
      scanResultsTitle:'本机已有',
      connectedTab:'已配置', publicTab:'连接模板', cloud:'远程', localMode:'本地',
      nameHint:'1–32 位；支持字母、数字、下划线和连字符。', nameError:'名称仅支持字母、数字、下划线和连字符，长度为 1–32。',
      edit:'编辑配置', editTitle:'编辑 MCP', label:'显示名称', save:'保存配置', saving:'正在保存…',
      configuredEmpty:'还没有配置 MCP', configuredEmptyHint:'添加远程或本地连接，直接粘贴 JSON / TOML 配置，或扫描导入本机已有配置。', browseTemplates:'浏览连接模板',
      tools_registered:'工具已注册', ready:'已就绪（无工具）', statusHint:'状态来自宿主 MCP 客户端。宿主未提供连接状态时，依据启动结果和工具注册情况显示。',
      argsHint:'使用 JSON 字符串数组，也可每行一个参数。路径中的空格不会被拆分。', argsError:'参数须为 JSON 字符串数组，或每行一个参数；不能含空字符。',
      cwd:'工作目录', cwdHint:'可选。仅作为进程的工作目录，不会自动附加到参数。', connectionString:'数据库连接串',
      envHint:'每行 KEY=value；保留值中的空格与等号，不允许重复的键。',
      secretsSaved:'已保存的密钥不会回显；默认保留原有值。', replaceSecrets:'替换已保存的请求头 / 环境变量',
      replaceSecretsHint:'替换会覆盖原有全部键。留空将清空；不是追加。', clearSecrets:'这会清空已保存的全部请求头或环境变量，确定继续吗？',
      redactedHint:'以下字段含敏感信息。勾选需要重新填写的字段，其余字段会保留已保存的值。',
      tokenHint:'令牌会写入 Authorization 请求头，或此模板指定的环境变量；不会回显。', tokenConflict:'令牌和请求头 / 环境变量重复，请只填写一处。',
      offerCloudHint:'精选远程 Streamable HTTP 连接模板；部分服务需要令牌或 OAuth 授权。', offerLocalHint:'精选本地 stdio 进程模板；请确认命令来源可信并已安装运行环境。',
      details:'配置详情', scanWarnings:'部分配置未导入', persistenceUnavailable:'当前配置无法持久保存；添加、编辑和移除已停用。',
      inventoryUnavailable:'暂时无法读取宿主的 MCP 名称列表，请刷新后重试。', persistenceFailed:'配置保存失败，原有配置未更改。', unsupportedTransport:'仅支持 stdio 与 Streamable HTTP；旧 SSE 不能直接转换。',
      savedRefreshFailed:'配置已保存，提交后读取状态失败。管理页已重新请求最新状态。',
      kindError:'连接类型与传输方式不匹配。', cwdError:'工作目录无效。', enabledError:'启用状态须为布尔值。', fieldError:'配置包含不支持的字段。', invalidServer:'MCP 配置格式无效。',
      unknownServer:'此 MCP 已不存在，请刷新后重试。', unknownAction:'此操作不受支持。', alreadyImported:'此配置已经导入。', pluginDisposed:'插件已重载，请刷新后重试。',
      requestTimeout:'请求超时，请刷新状态后再试。', actionTimeout:'操作结果尚未确认。配置可能已保存，请先刷新核对，不要重复提交。', invalidSnapshot:'服务器返回的配置数据无效。',
      removeTitle:'移除 MCP', removeHint:'只移除此插件中的配置，不会删除原始配置文件。', closeError:'关闭错误提示',
      replaceRequired:'请重新填写已隐藏的连接字段。', saved:'配置已保存。', countReady:'已就绪', countErrors:'需要处理', countDisabled:'已停用', countTools:'已注册工具',
      bodyReadError:'无法读取请求内容。', invalidJson:'请求内容不是有效 JSON。', invalidBody:'请求内容须为 JSON 对象。',
      configurationIssues:'已保存配置需要修复', lifecycleIssues:'连接清理未确认', schemaIssue:'宿主配置 Schema 未加载', scanJsonParse:'JSON / JSONC 格式无效，此文件未导入。', scanTomlParse:'Codex TOML 无效或包含不支持的语法，此文件未导入。', scanInvalidServer:'MCP 配置无效，已跳过此定义。',
      scanUnsupportedTransport:'传输方式不受支持；仅支持 stdio 和 Streamable HTTP。', scanUnsupportedAuth:'此来源的凭证或变量引用需要手动迁移，未自动展开。', scanUnreadable:'无法读取配置文件或目录。', scanChanged:'文件在扫描期间改变，请重新扫描。', scanNotRegular:'配置路径不是普通文件，已跳过。', scanTooLarge:'配置文件超过大小上限。',
      scanLimit:'已达到扫描资源上限，结果可能不完整。', scanServiceUnavailable:'无法读取可选的 DSH 发现服务。', forbidden:'请求未通过认证或来源检查，请重新打开已登录的 DSH 页面。',
      restart:'重新连接', syncPlugin:'同步来源更新', syncReady:'确认同步更新',
      allTransports:'全部类型', httpTransport:'HTTP 远程', stdioTransport:'stdio 本地', allSources:'全部来源',
      smartPasteTitle:'粘贴配置导入', smartPasteHint:'支持 mcpServers JSON、OpenCode JSON、单服务 JSON 或 Codex [mcp_servers.*] TOML。',
      smartPastePlaceholder:'粘贴 {"mcpServers": {...}}、"name": {...} 或 [mcp_servers.name]…',
      smartPasteParse:'识别并继续', smartPasteError:'未能识别有效的 MCP 配置，请检查 JSON 或 Codex TOML 格式。',
      smartPasteRecognized:'已从粘贴内容填充配置，原明文粘贴框已自动清空。',
      pasteBatchTitle:'批量粘贴导入', confirmPasteImport:'导入所选配置',
      formMode:'表单视图', jsonMode:'JSON 视图', kvMode:'键值行', rawMode:'文本行',
      addKvRow:'+ 添加键值', kvKeyPlaceholder:'键名', kvValPlaceholder:'值', showSecret:'显示值', hideSecret:'隐藏值',
      copyConfig:'复制脱敏 JSON', copiedConfig:'已复制 JSON', copyTool:'已复制工具名',
      quickToolsHint:'点击下方工具标签可快速切换允许 / 阻止状态：',
      clearFilter:'清除筛选', activeCalls:'调用中', leaseActive:'已临时唤醒', toggleServer:'切换启用状态',
    }
    var en = {
      pluginSource:'Codex plugin', pluginChange:'Source configuration changed', savedVersion:'Imported version', scannedVersion:'Scanned version',
      savedValue:'Saved', incomingValue:'Source configuration', unrestrictedValue:'Unrestricted', transport:'Transport',
      authMode:'Authentication', manualAuth:'Manual configuration', oauthAuth:'Use OAuth', oauthClientId:'OAuth client ID', oauthClientHint:'Optional. Enter the public client ID if your provider requires preregistration.',
      oauthHeaderConflict:'OAuth supplies the Authorization header. Explicitly replace saved headers and remove Authorization before saving.',
      oauthAuthorize:'Authorize', oauthReauthorize:'Reauthorize', oauthDisconnect:'Disconnect account', oauthDisconnectHint:'Removes this connection’s local grant and cancels any pending sign-in.',
      oauthSignedOut:'Signed out', oauthPending:'Waiting for browser authorization', oauthAuthorized:'Authorized', oauthUnavailable:'OAuth unavailable', oauthRequired:'Reauthorization required', oauthOpen:'Open authorization page', oauthOpening:'Opening authorization page…', oauthInvalidLink:'The host returned an invalid authorization URL.', oauthFailed:'OAuth failed. Refresh account status before retrying.',
      oauthContinue:'View sign-in progress', pasteCallback:'Complete sign-in with a callback URL', callbackUrl:'Callback URL', completeOAuth:'Complete sign-in',
      oauthUrlError:'Use HTTPS or loopback HTTP without user info or a fragment for OAuth.', oauthClientError:'Enter a valid public OAuth client ID.', callbackInvalid:'The callback is invalid or belongs to another DSH host.', oauthConfigRequired:'Save a remote configuration using OAuth first.',
      oauthClientNeeded:'This provider requires preregistration. Edit the connection, enter its public OAuth client ID and authorize again.', oauthExpired:'This sign-in expired or was already used. Start it again.', oauthDenied:'The provider did not approve authorization.', oauthDiscovery:'OAuth metadata could not be read. Check the MCP endpoint and provider configuration.',
      oauthLocalOnly:'Disconnected locally. The provider did not advertise revocation. Manage its third-party grant in your provider account.', oauthRevokeUnknown:'Disconnected locally. Provider revocation was unconfirmed. Check the grant in your provider account.',
      scanUnsupportedPolicy:'Migrate the source permission or timeout rules manually.', scanPluginPath:'The plugin path or package component is missing.', scanPluginComponent:'This host-specific component needs an independent MCP service.', scanOAuthSignIn:'Add an OAuth connection in DSH and authorize it again.',
      activationMode:'Startup mode', always:'Start automatically', on_demand:'Start on demand', standby:'Standby', activate:'Activate temporarily', release:'Release connection',
      toolPolicy:'Tool exposure rules', toolScope:'Allowed tools', allTools:'All tools', selectedTools:'Allowlist only', enabledTools:'Allowlist', disabledTools:'Blocklist',
      toolNamesHint:'Enter one raw, case-sensitive MCP tool name per line. Blocked tools take precedence.', emptyAllowHint:'An empty allowlist exposes no tools.', toolListError:'Tool names must be unique and free of control characters.',
      probe:'Test connection', probeSaved:'Test saved connection', probePending:'Testing connection…', probeOK:'Connection test passed', probeFailed:'Connection test failed', probeStage:'Stage', probeServer:'Server', probeTools:'Reported tool names',
      probeHint:'Opens a temporary connection using the saved configuration and reads the server’s tool list.', probeTruncated:'The tool list was truncated.', cleanupUnconfirmed:'Temporary connection cleanup is unconfirmed', cleanupOK:'Temporary connection closed',
      editTools:'Edit tool rules', availableTool:'Tool from the test', pickTool:'Choose a tool', addAllowedTool:'Add to allowlist', addBlockedTool:'Add to blocklist',
      selectImport:'Select for import', previewSelection:'Preview selected', clearSelection:'Clear selection', previewImport:'Import preview', confirmImport:'Confirm import', previewReadyOnly:'Preview ready entries only',
      refreshPreview:'Refresh preview', previewChanged:'The source or destination changed. Preview the entries again before importing.', importReady:'Ready to import', importDuplicate:'Already present', importBlocked:'Unavailable', targetName:'Destination name',
      selectionLimit:'Select up to 100 entries per batch.', invalidSelection:'Choose 1 to 100 distinct sources.', probeUnavailable:'Connection testing is unavailable on this host.', serverBusy:'Another operation is running for this connection.', serverDisabled:'This configuration is disabled.', activationUnavailable:'This host cannot activate the connection.', notOnDemand:'This configuration does not use on-demand startup.', probeConnectStage:'Connect', probeListStage:'List tools',
      runtimeTimeout:'The connection operation is unconfirmed. Refresh to check connection status and cleanup diagnostics.',
      allStatuses:'All statuses', statusFilter:'Filter by connection status', inProgress:'Connecting / reconnecting',
      pages:'Result pages', prevPage:'Previous', nextPage:'Next',
      title:'MCP manager', subtitle:'Manage Streamable HTTP and stdio servers with smart paste, on-demand leases, and local discovery.', refresh:'Refresh', refreshing:'Refreshing…', remote:'Remote', local:'Local',
      remoteTitle:'Remote MCPs', remoteHint:'Connect to a remote MCP server using its URL.', addTitle:'Add remote MCP', name:'Name', url:'URL', headers:'Headers',
      headersHint:'One Header: value per line. Only keys are shown after submission.', add:'Add and connect', adding:'Adding…',
      remoteEmpty:'No remote MCPs yet', localTitle:'Imported local MCPs', localEmpty:'No local MCPs imported yet', scan:'Scan this machine', scanning:'Scanning…', scanResults:'Scan results',
      neverScanned:'Not scanned yet. Select “Scan this machine” to discover configs from Claude, Codex, Cursor, VS Code, Antigravity, OpenCode and more.', notFound:'No importable MCP configurations found', lastScan:'Last scan',
      source:'Source', tools:'Tools', envKeys:'Environment keys', headerKeys:'Header keys', enable:'Enable', disable:'Disable', remove:'Remove', import:'Import', imported:'Imported', active:'Already in DSH',
      originalDisabled:'Disabled in original configuration',
      connected:'Connected', connecting:'Connecting', reconnecting:'Reconnecting', waiting_credentials:'Waiting for credentials', error:'Error', disabled:'Disabled', idle:'Not connected',
      clientWarning:'The built-in MCP client is not loaded: configuration can be saved, but connections cannot be established.', requestFailed:'Request failed', loading:'Loading…', retry:'Retry',
      urlError:'Enter a valid HTTP or HTTPS URL.', duplicate:'This name already exists. Choose another.', headerError:'Invalid headers: use one Header: value per line, with unique names.', tooLarge:'The request exceeds 64KB. Reduce the input.',
      search:'Search names, URLs, args or tools…', noResults:'No matching MCPs', actions:'More actions', close:'Close', cancel:'Cancel', addShort:'Add', confirmRemove:'Remove this MCP? This cannot be undone.', location:'Location', command:'Command', emptyValue:'—',
      chooseTitle:'Add MCP connection',
      chooseCloud:'Cloud', chooseCloudHint:'Connect over Streamable HTTP to a remote MCP server.', chooseLocal:'Local', chooseLocalHint:'Start a local stdio process on this machine.',
      unavailable:'Not available for this MCP', continue:'Continue', connect:'Connect', connectingBtn:'Connecting…',
      customCloud:'Custom cloud MCP', customLocal:'Custom local MCP', token:'Token / secret', path:'Root path', args:'Arguments', env:'Environment', optional:'optional',
      pathError:'Enter a local root path.', commandError:'Enter a command.', envError:'Invalid environment variables.',
      scanResultsTitle:'Already on this machine',
      connectedTab:'Configured', publicTab:'Connection templates', cloud:'Remote', localMode:'Local',
      nameHint:'1–32 letters, numbers, underscores or hyphens.', nameError:'Use 1–32 letters, numbers, underscores or hyphens.',
      edit:'Edit configuration', editTitle:'Edit MCP', label:'Display name', save:'Save configuration', saving:'Saving…',
      configuredEmpty:'No configured MCPs', configuredEmptyHint:'Add a remote or local connection, paste JSON / TOML directly, or scan existing configurations.', browseTemplates:'Browse templates',
      tools_registered:'Tools registered', ready:'Ready (no tools)', statusHint:'Uses the host MCP connection status when available, with startup and tool registration as a fallback.',
      argsHint:'Use a JSON string array, or one argument per line. Spaces in paths are preserved.', argsError:'Use a JSON string array, or one argument per line, without null characters.',
      cwd:'Working directory', cwdHint:'Optional. Used only as the process working directory; never appended to arguments.', connectionString:'Database connection string',
      envHint:'One KEY=value per line. Spaces and equals signs in values are preserved; keys must be unique.',
      secretsSaved:'Saved secrets are never shown. Existing values are kept by default.', replaceSecrets:'Replace saved headers / environment',
      replaceSecretsHint:'Replaces all existing keys, rather than merging. Leaving it empty clears them.', clearSecrets:'This clears all saved headers or environment variables. Continue?',
      redactedHint:'Select the hidden fields you want to replace. Other fields keep their saved values.',
      tokenHint:'Stored as Authorization or the environment variable specified by this template. Never shown after saving.', tokenConflict:'Enter the token in only one place: token, headers or environment.',
      offerCloudHint:'Curated Streamable HTTP templates. Some services require a token or OAuth authorization.', offerLocalHint:'Curated local stdio templates. Verify the command source and install its runtime first.',
      details:'Configuration details', scanWarnings:'Some configurations were not imported', persistenceUnavailable:'Configuration cannot be persisted here. Add, edit and remove are disabled.',
      inventoryUnavailable:'The host MCP namespace list is unavailable. Refresh and try again.', persistenceFailed:'Could not save configuration. Existing configuration was not changed.', unsupportedTransport:'Only stdio and Streamable HTTP are supported; legacy SSE cannot be silently converted.',
      savedRefreshFailed:'Configuration was saved. The status returned after saving was unavailable, so the manager requested a fresh snapshot.',
      kindError:'Connection kind does not match its transport.', cwdError:'Invalid working directory.', enabledError:'Enabled must be a boolean.', fieldError:'Unsupported configuration field.', invalidServer:'Invalid MCP configuration.',
      unknownServer:'This MCP no longer exists. Refresh and try again.', unknownAction:'Unsupported action.', alreadyImported:'This configuration was already imported.', pluginDisposed:'The plugin was reloaded. Refresh and try again.',
      requestTimeout:'Request timed out. Refresh the status and try again.', actionTimeout:'The result is not confirmed. Configuration may have been saved; refresh before submitting again.',
      invalidSnapshot:'Invalid configuration snapshot returned by the server.',
      removeTitle:'Remove MCP', removeHint:'Removes only the configuration in this plugin, not the original configuration file.', closeError:'Dismiss error',
      replaceRequired:'Re-enter the hidden connection fields.', saved:'Configuration saved.', countReady:'Ready', countErrors:'Needs attention', countDisabled:'Disabled', countTools:'Registered tools',
      bodyReadError:'Could not read the request body.', invalidJson:'Request body is not valid JSON.', invalidBody:'Request body must be a JSON object.',
      configurationIssues:'Saved configuration needs repair', lifecycleIssues:'Connection cleanup not confirmed', schemaIssue:'Host configuration Schema is unavailable', scanJsonParse:'Invalid JSON / JSONC. This file was not imported.',
      scanTomlParse:'Invalid or unsupported Codex TOML. This file was not imported.', scanInvalidServer:'Invalid MCP configuration. This definition was skipped.',
      scanUnsupportedTransport:'Unsupported transport. Only stdio and Streamable HTTP are supported.', scanUnsupportedAuth:'Credentials or variables in this source require manual migration; references were not expanded.',
      scanUnreadable:'Could not read a configuration file or directory.', scanChanged:'The file changed during the scan. Scan again.', scanNotRegular:'Configuration path is not a regular file. It was skipped.',
      scanTooLarge:'Configuration file exceeds the size limit.', scanLimit:'A scan resource limit was reached. Results may be incomplete.', scanServiceUnavailable:'An optional DSH discovery service could not be read.',
      forbidden:'Authentication or origin verification failed. Reopen the authenticated DSH page.',
      restart:'Reconnect', syncPlugin:'Sync plugin update', syncReady:'Apply plugin update',
      allTransports:'All types', httpTransport:'HTTP', stdioTransport:'stdio', allSources:'All sources',
      smartPasteTitle:'Paste JSON / TOML config', smartPasteHint:'Supports mcpServers JSON, OpenCode JSON, single server JSON, or Codex [mcp_servers.*] TOML.',
      smartPastePlaceholder:'Paste {"mcpServers": {...}}, "name": {...}, or [mcp_servers.name]…',
      smartPasteParse:'Recognize & continue', smartPasteError:'Could not recognize a valid MCP configuration. Check JSON or Codex TOML syntax.',
      smartPasteRecognized:'Populated fields from pasted snippet and cleared raw clipboard input.',
      pasteBatchTitle:'Batch paste import', confirmPasteImport:'Import selected',
      formMode:'Form', jsonMode:'JSON', kvMode:'Key-Value', rawMode:'Raw text',
      addKvRow:'+ Add row', kvKeyPlaceholder:'Key', kvValPlaceholder:'Value', showSecret:'Show value', hideSecret:'Hide value',
      copyConfig:'Copy safe JSON', copiedConfig:'Copied JSON', copyTool:'Copied tool name',
      quickToolsHint:'Click a discovered tool badge below to toggle it in your rule list:',
      clearFilter:'Clear filter', activeCalls:'Active calls', leaseActive:'On-demand active', toggleServer:'Toggle enabled state',
    }
    var SCAN_KEYS={'unsupported-policy':'scanUnsupportedPolicy','plugin-path':'scanPluginPath','plugin-component':'scanPluginComponent','oauth-reauthorize':'scanOAuthSignIn','json-parse':'scanJsonParse','toml-parse':'scanTomlParse','invalid-server':'scanInvalidServer','unsupported-transport':'scanUnsupportedTransport','unsupported-auth':'scanUnsupportedAuth','unreadable-file':'scanUnreadable','changed-file':'scanChanged','not-regular-file':'scanNotRegular','file-too-large':'scanTooLarge','scan-limit':'scanLimit','unavailable-service':'scanServiceUnavailable'}
    var ERROR_KEYS = {
      oauth_unavailable:'oauthUnavailable', oauth_header_conflict:'oauthHeaderConflict', invalid_auth_mode:'invalidServer', invalid_oauth_client:'oauthClientError', oauth_callback_invalid:'callbackInvalid', oauth_required:'oauthConfigRequired', oauth_failed:'oauthFailed',
      oauth_client_id_required:'oauthClientNeeded', oauth_invalid_state:'oauthExpired', oauth_denied:'oauthDenied', oauth_discovery_failed:'oauthDiscovery', oauth_invalid_endpoint:'oauthUrlError',
      probe_unavailable:'probeUnavailable', probe_cleanup_failed:'cleanupUnconfirmed', disposal_failed:'cleanupUnconfirmed', server_busy:'serverBusy', server_disabled:'serverDisabled', not_on_demand:'notOnDemand', activation_unavailable:'activationUnavailable',
      preview_changed:'previewChanged', invalid_selection:'invalidSelection', import_blocked:'importBlocked', invalid_paste:'smartPasteError', invalid_tool_policy:'toolListError', invalid_activation_mode:'invalidServer',
      authentication_unavailable:'forbidden', cross_origin_denied:'forbidden', json_required:'invalidJson', invalid_name:'nameError', duplicate_name:'duplicate', invalid_url:'urlError', invalid_headers:'headerError', invalid_env:'envError', unsupported_transport:'unsupportedTransport', invalid_command:'commandError', invalid_args:'argsError', invalid_kind:'kindError', invalid_cwd:'cwdError', invalid_enabled:'enabledError', invalid_field:'fieldError', invalid_server:'invalidServer', inventory_unavailable:'inventoryUnavailable', persistence_unavailable:'persistenceUnavailable', persistence_failed:'persistenceFailed', unknown_server:'unknownServer', unknown_action:'unknownAction', not_found:'notFound', original_disabled:'originalDisabled', already_imported:'alreadyImported', plugin_disposed:'pluginDisposed', body_too_large:'tooLarge', invalid_json:'invalidJson', invalid_body:'invalidBody', body_read_error:'bodyReadError', forbidden:'forbidden' }
    var CSS = `
/* Hallmark · genre: modern-minimal · macrostructure: Workbench · design-system: DESIGN.md · designed-as-app */
.mcp-manager{
  --mcp-bg:var(--dsw-alias-bg-base);
  --mcp-surface:var(--dsw-alias-bg-layer-1);
  --mcp-surface-raised:var(--dsw-alias-bg-layer-2);
  --mcp-surface-subtle:var(--dsw-alias-card-fill);
  --mcp-hover:var(--dsw-alias-interactive-bg-hover);
  --mcp-hover-solid:var(--dsw-alias-interactive-bg-hover-solid);
  --mcp-ink:var(--dsw-alias-label-primary);
  --mcp-ink-2:var(--dsw-alias-label-secondary);
  --mcp-ink-3:var(--dsw-alias-label-tertiary);
  --mcp-ink-inv:var(--dsw-alias-label-primary-inverted);
  --mcp-border:var(--dsw-alias-border-l2);
  --mcp-border-strong:var(--dsw-alias-border-l3);
  --mcp-accent:var(--dsw-alias-brand-primary);
  --mcp-ok:var(--dsw-alias-state-success-primary);
  --mcp-warn:var(--dsw-alias-state-warn-primary);
  --mcp-err:var(--dsw-alias-state-error-primary);
  --mcp-thumb:var(--dsw-alias-switch-thumb,#ffffff);
  --mcp-ease:cubic-bezier(0.16,1,0.3,1);
  --mcp-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
  height:100%;min-width:0;overflow:auto;box-sizing:border-box;
  background:var(--mcp-bg);color:var(--mcp-ink);
  font:13.5px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;
}
body[data-ds-dark-theme] .mcp-manager{color-scheme:dark}
.mcp-manager *,.mcp-manager *::before,.mcp-manager *::after{box-sizing:border-box}
.mcp-manager-inner{container:mcp-panel / inline-size;max-width:1240px;margin:0 auto;padding:clamp(18px,3%,32px) clamp(16px,3%,36px) 72px}
.mcp-manager :is(button,input,textarea,select){font:inherit}
.mcp-manager button,.mcp-manager summary,.mcp-filter{cursor:pointer}
.mcp-manager button:disabled{opacity:.42;cursor:not-allowed}
.mcp-manager :is(button,input,textarea,summary,select,[role=button]):focus-visible{outline:2px solid var(--mcp-accent);outline-offset:2px}

.mcp-head,.mcp-toolbar,.mcp-view-bar,.mcp-tabs,.mcp-view-options,.mcp-pager{display:flex;align-items:center;gap:8px}
.mcp-head{justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px}
.mcp-title-block{min-width:0}
.mcp-manager h1{font-size:clamp(20px,2.6cqi,25px);line-height:1.2;letter-spacing:-.03em;font-weight:680;margin:0}
.mcp-subtitle{margin:4px 0 0;color:var(--mcp-ink-2);font-size:13px;line-height:1.45}
.mcp-toolbar{margin-left:auto;flex:none;align-self:center}

.mcp-button,.mcp-icon-button,.mcp-filter,.mcp-search{
  border:1px solid var(--mcp-border);border-radius:8px;min-height:32px;
  background:var(--mcp-surface);color:var(--mcp-ink);
  transition:background-color 150ms var(--mcp-ease),border-color 150ms var(--mcp-ease),color 150ms var(--mcp-ease),opacity 150ms var(--mcp-ease);
}
.mcp-button{padding:5px 12px;white-space:nowrap;font-weight:550;font-size:13px}
.mcp-button-sm{min-height:26px;padding:2px 9px;font-size:12px;border-radius:6px}
.mcp-icon-button{width:32px;height:32px;padding:0;display:grid;place-items:center;color:var(--mcp-ink-2);flex:none}
.mcp-button:hover:not(:disabled),.mcp-icon-button:hover:not(:disabled),.mcp-filter:hover{background:var(--mcp-hover-solid);border-color:var(--mcp-border-strong);color:var(--mcp-ink)}
.mcp-primary,.mcp-primary:hover:not(:disabled){background:var(--mcp-ink);color:var(--mcp-ink-inv);border-color:transparent}
.mcp-primary:hover:not(:disabled){opacity:.88}
.mcp-danger{color:var(--mcp-err)}
.mcp-button.mcp-danger:hover:not(:disabled){background:color-mix(in srgb,var(--mcp-err) 10%,var(--mcp-surface));border-color:color-mix(in srgb,var(--mcp-err) 38%,var(--mcp-border));color:var(--mcp-err)}
@keyframes mcp-spin{to{transform:rotate(360deg)}}
.mcp-spin svg{animation:mcp-spin .75s linear infinite}

.mcp-summary{
  display:grid;grid-template-columns:repeat(5,minmax(0,1fr));margin-top:16px;
  border:1px solid var(--mcp-border);border-radius:10px;background:var(--mcp-surface);overflow:hidden;
}
.mcp-stat{
  min-width:0;display:flex;align-items:baseline;justify-content:space-between;gap:8px;
  padding:10px 14px;color:var(--mcp-ink-2);font-size:12.5px;user-select:none;
  transition:background-color 150ms var(--mcp-ease),color 150ms var(--mcp-ease);
}
.mcp-stat+.mcp-stat{border-left:1px solid var(--mcp-border)}
.mcp-stat[role=button]{cursor:pointer}
.mcp-stat[role=button]:hover{background:var(--mcp-hover);color:var(--mcp-ink)}
.mcp-stat[aria-pressed=true]{background:color-mix(in srgb,var(--mcp-accent) 9%,var(--mcp-surface));color:var(--mcp-ink);box-shadow:inset 0 -2px 0 var(--mcp-accent)}
.mcp-stat strong{font-size:19px;line-height:1.15;letter-spacing:-.025em;color:var(--mcp-ink);font-variant-numeric:tabular-nums;font-weight:650}
.mcp-stat-alert strong{color:var(--mcp-err)}

.mcp-view-bar{justify-content:space-between;align-items:stretch;flex-wrap:wrap;column-gap:14px;row-gap:8px;border-bottom:1px solid var(--mcp-border);margin-top:16px}
.mcp-tabs{align-self:stretch;gap:18px}
.mcp-tab{align-self:stretch;min-height:38px;border:0;border-bottom:2px solid transparent;padding:6px 2px;background:transparent;color:var(--mcp-ink-2);font-weight:550;font-size:13.5px;white-space:nowrap;font-variant-numeric:tabular-nums}
.mcp-tab[aria-selected=true]{color:var(--mcp-ink);border-bottom-color:var(--mcp-ink);font-weight:650}
.mcp-tab:hover{color:var(--mcp-ink)}
.mcp-view-options{min-width:0;padding-bottom:7px;flex-wrap:wrap;gap:6px}
.mcp-segmented{display:inline-flex;align-items:center;padding:2px;border:1px solid var(--mcp-border);border-radius:8px;background:var(--mcp-surface-subtle);gap:2px}
.mcp-seg-btn{border:0;border-radius:6px;min-height:26px;padding:2px 9px;background:transparent;color:var(--mcp-ink-2);font-size:12px;font-weight:550;white-space:nowrap;transition:background-color 140ms var(--mcp-ease),color 140ms var(--mcp-ease)}
.mcp-seg-btn:hover:not(:disabled){color:var(--mcp-ink)}
.mcp-seg-btn[aria-pressed=true]{background:var(--mcp-surface);color:var(--mcp-ink);box-shadow:0 1px 2px rgb(0 0 0 / .08)}

.mcp-search{display:flex;align-items:center;gap:6px;min-width:0;width:clamp(160px,22cqi,260px);padding:0 8px;color:var(--mcp-ink-2)}
.mcp-search:focus-within{border-color:var(--mcp-accent);outline:2px solid color-mix(in srgb,var(--mcp-accent) 24%,transparent);outline-offset:0}
.mcp-search svg{flex:none}
.mcp-search input{width:100%;min-width:0;border:0;outline:0!important;background:transparent;color:var(--mcp-ink);font-size:13px}
.mcp-search input::placeholder,.mcp-field input::placeholder,.mcp-field textarea::placeholder{color:var(--mcp-ink-3)}
.mcp-filter{padding:4px 8px;max-width:11.5em;font-size:12.5px;text-overflow:ellipsis}

.mcp-source-pills{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px;grid-column:1/-1}
.mcp-pill{border:1px solid var(--mcp-border);border-radius:999px;min-height:26px;padding:2px 10px;background:var(--mcp-surface);color:var(--mcp-ink-2);font-size:12px;font-weight:550;white-space:nowrap;font-variant-numeric:tabular-nums}
.mcp-pill:hover:not(:disabled){border-color:var(--mcp-border-strong);color:var(--mcp-ink)}
.mcp-pill[aria-pressed=true]{background:var(--mcp-ink);color:var(--mcp-ink-inv);border-color:transparent}

.mcp-alert{padding:10px 13px;border:1px solid color-mix(in srgb,var(--mcp-warn) 55%,var(--mcp-border));background:color-mix(in srgb,var(--mcp-warn) 7%,var(--mcp-surface));border-radius:9px;margin:12px 0 0;overflow-wrap:anywhere;font-size:13px}
.mcp-alert-info{border-color:var(--mcp-border-strong);background:var(--mcp-surface-subtle)}
.mcp-alert-error{border-color:color-mix(in srgb,var(--mcp-err) 55%,var(--mcp-border));background:color-mix(in srgb,var(--mcp-err) 7%,var(--mcp-surface))}
.mcp-section{margin-top:22px}
.mcp-section-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}
.mcp-section h2{margin:0;font-size:15.5px;letter-spacing:-.015em;line-height:1.35;font-weight:650}
.mcp-hint{margin:3px 0 0;color:var(--mcp-ink-2);font-size:12.5px;line-height:1.45}
.mcp-source-group{grid-column:1/-1;margin:12px 0 0;font-size:13px;font-weight:650;color:var(--mcp-ink-2);overflow-wrap:anywhere}

.mcp-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:10px;margin-top:10px}
.mcp-configured .mcp-list{margin-top:14px}
.mcp-card{
  position:relative;min-width:0;padding:14px 15px;
  border:1px solid var(--mcp-border);border-radius:11px;background:var(--mcp-surface);
  transition:border-color 150ms var(--mcp-ease),background-color 150ms var(--mcp-ease);
}
.mcp-card:hover{border-color:var(--mcp-border-strong)}
.mcp-card-disabled{opacity:.78;background:color-mix(in srgb,var(--mcp-surface) 72%,var(--mcp-bg))}
.mcp-card:has(.mcp-menu[open]){z-index:5}
.mcp-card-top{display:grid;grid-template-columns:36px minmax(0,1fr) auto;align-items:start;gap:11px}
.mcp-card-icon{width:36px;height:36px;display:grid;place-items:center;border-radius:9px;color:var(--mcp-ink);background:var(--mcp-surface-subtle);border:1px solid var(--mcp-border)}
.mcp-card-icon:has([data-brand]){background:#ffffff;color:#141517}
.mcp-card-icon svg{max-width:22px;max-height:22px}
.mcp-card-body{min-width:0}
.mcp-card-title-row{display:flex;align-items:center;gap:7px;min-width:0}
.mcp-card-name,.mcp-address,.mcp-card-desc{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.mcp-card-name{font-size:14.5px;line-height:1.35;font-weight:650}
.mcp-card-slug{flex:none;max-width:11em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:1px 6px;border-radius:4px;background:var(--mcp-surface-subtle);color:var(--mcp-ink-2);font:11px/1.45 var(--mcp-mono)}
.mcp-address{margin:3px 0 0;color:var(--mcp-ink-2);font:12px/1.45 var(--mcp-mono)}
.mcp-card-desc{color:var(--mcp-ink-2);font-size:13px;margin-top:3px}

.mcp-card-controls{display:flex;align-items:center;gap:6px;flex:none}
.mcp-switch{
  position:relative;width:34px;height:20px;padding:2px;border:1px solid transparent;border-radius:999px;
  background:color-mix(in srgb,var(--mcp-ink-3) 38%,var(--mcp-surface-subtle));
  display:inline-flex;align-items:center;flex:none;
  transition:background-color 160ms var(--mcp-ease);
}
.mcp-switch[aria-checked=true]{background:var(--mcp-accent)}
.mcp-switch-thumb{
  width:14px;height:14px;border-radius:50%;background:var(--mcp-thumb);
  box-shadow:0 1px 2px rgb(0 0 0 / .2);
  transition:transform 160ms var(--mcp-ease);
}
.mcp-switch[aria-checked=true] .mcp-switch-thumb{transform:translateX(14px)}

.mcp-meta{display:flex;flex-wrap:wrap;align-items:center;gap:5px 7px;color:var(--mcp-ink-2);font-size:12px;margin-top:8px;font-variant-numeric:tabular-nums}
.mcp-chip{display:inline-flex;align-items:center;gap:4px;min-height:21px;padding:1px 7px;border-radius:5px;background:var(--mcp-surface-subtle);color:var(--mcp-ink-2);font-size:11.5px;white-space:nowrap}
.mcp-status{--mcp-state:var(--mcp-ink-3);display:inline-flex;align-items:center;gap:5px;min-height:21px;padding:1px 7px;border-radius:5px;color:var(--mcp-ink);font-weight:550;font-size:11.5px;background:color-mix(in srgb,var(--mcp-state) 12%,transparent)}
.mcp-dot{width:6px;height:6px;border-radius:50%;background:var(--mcp-state);flex:none}
.mcp-tools_registered,.mcp-ready{--mcp-state:var(--mcp-ok)}
.mcp-connecting,.mcp-reconnecting,.mcp-waiting_credentials{--mcp-state:var(--mcp-warn)}
.mcp-standby{--mcp-state:var(--mcp-accent)}
.mcp-error{--mcp-state:var(--mcp-err)}
.mcp-quick-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.mcp-error-text,.mcp-detail{overflow-wrap:anywhere;margin-top:6px;font-size:12.5px;color:var(--mcp-ink-2)}
.mcp-error-text{color:var(--mcp-err);white-space:pre-wrap}

.mcp-menu{position:relative}
.mcp-menu summary{list-style:none;display:grid;place-items:center;padding:0;width:28px;height:28px;border-radius:7px;color:var(--mcp-ink-2);transition:background-color 140ms var(--mcp-ease),color 140ms var(--mcp-ease)}
.mcp-menu summary::-webkit-details-marker,.mcp-server-details summary::-webkit-details-marker{display:none}
.mcp-menu summary:hover,.mcp-menu[open] summary{background:var(--mcp-hover);color:var(--mcp-ink)}
.mcp-menu-panel{position:absolute;right:0;top:32px;z-index:10;min-width:152px;padding:4px;border:1px solid var(--mcp-border-strong);border-radius:9px;background:var(--mcp-surface-raised);box-shadow:0 8px 24px rgb(0 0 0 / .16)}
.mcp-menu-panel button{display:block;width:100%;padding:6px 10px;border:0;border-radius:6px;text-align:left;background:transparent;color:var(--mcp-ink);font-size:13px;white-space:nowrap}
.mcp-menu-panel button:hover:not(:disabled){background:var(--mcp-hover)}
.mcp-menu-panel button.mcp-danger{color:var(--mcp-err)}
.mcp-menu-sep{height:1px;margin:3px 4px;background:var(--mcp-border)}

.mcp-import{font-size:18px!important;line-height:1;font-weight:500}
.mcp-badge{max-width:11em;border-radius:6px;padding:3px 8px;background:var(--mcp-surface-subtle);font-size:12px;color:var(--mcp-ink-2);overflow-wrap:anywhere}
.mcp-badge-accent{color:var(--mcp-accent);border-color:color-mix(in srgb,var(--mcp-accent) 40%,var(--mcp-border))}

.mcp-pager{grid-column:1/-1;justify-content:flex-end;color:var(--mcp-ink-2);font-size:12.5px;font-variant-numeric:tabular-nums}
.mcp-pager span{margin-right:auto}
.mcp-pager button{min-height:28px;padding:3px 10px}

.mcp-batch-bar,.mcp-policy-actions,.mcp-preview-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.mcp-batch-bar{grid-column:1/-1;justify-content:flex-end;padding:8px 12px;border:1px solid var(--mcp-border);border-radius:9px;background:var(--mcp-surface-subtle)}
.mcp-import-check{display:grid;place-items:center;min-height:34px}.mcp-import-check input{width:16px;height:16px;accent-color:var(--mcp-accent)}

.mcp-server-details{margin-top:8px;color:var(--mcp-ink-2);font-size:12px}
.mcp-server-details summary{display:inline-flex;align-items:center;gap:6px;min-height:22px;list-style:none;font-weight:550}
.mcp-server-details summary::before{content:'';width:5px;height:5px;flex:none;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(-45deg);transition:transform 140ms var(--mcp-ease)}
.mcp-server-details[open] summary::before{transform:rotate(45deg)}
.mcp-server-details summary:hover{color:var(--mcp-ink)}
.mcp-detail-body{margin-top:6px;padding:8px 0 2px;border-top:1px solid var(--mcp-border)}
.mcp-detail-actions{display:flex;justify-content:flex-end;margin-bottom:4px}
.mcp-detail-body .mcp-detail{display:grid;gap:2px;margin-top:5px;font-size:12px}
.mcp-detail-body strong{font-weight:550;color:var(--mcp-ink-2)}
.mcp-detail-body code,.mcp-tool-list code{font:11.5px/1.45 var(--mcp-mono);color:var(--mcp-ink);white-space:pre-wrap;overflow-wrap:anywhere}
.mcp-tool-list{display:flex;flex-wrap:wrap;gap:5px;list-style:none;margin:8px 0 0;padding:7px;max-height:180px;overflow:auto;background:var(--mcp-surface-subtle);border-radius:7px}
.mcp-tool-list li{margin:0;padding:2px 7px;border:1px solid var(--mcp-border);border-radius:5px;background:var(--mcp-surface)}

.mcp-overlay{
  position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:16px;
  background:var(--dsw-alias-bg-mask-1,color-mix(in srgb,var(--mcp-ink) 28%,transparent));
  backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
}
.mcp-overlay-drawer{justify-content:flex-end;padding:12px}
@keyframes mcp-drawer-in{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:translateX(0)}}
@keyframes mcp-modal-in{from{opacity:0;transform:scale(.98)}to{opacity:1;transform:scale(1)}}
.mcp-dialog{
  display:flex;flex-direction:column;width:min(100%,460px);max-height:calc(100vh - 32px);overflow:hidden;
  border:1px solid var(--mcp-border);border-radius:14px;background:var(--mcp-surface);
  box-shadow:0 20px 60px rgb(0 0 0 / .22);animation:mcp-modal-in 160ms var(--mcp-ease);
}
.mcp-dialog-drawer{
  width:min(100%,560px);height:calc(100vh - 24px);max-height:calc(100vh - 24px);
  border-radius:14px;animation:mcp-drawer-in 180ms var(--mcp-ease);
}
.mcp-dialog-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:18px 22px 14px;border-bottom:1px solid var(--mcp-border);flex:none}
.mcp-dialog h2{font-size:18px;letter-spacing:-.02em;line-height:1.3;margin:0;font-weight:680}
.mcp-dialog-scroll{flex:1;min-height:0;overflow:auto;padding:18px 22px;scrollbar-width:thin}
.mcp-dialog-footer{display:flex;justify-content:flex-end;align-items:center;gap:8px;flex-wrap:wrap;padding:13px 22px;border-top:1px solid var(--mcp-border);background:var(--mcp-surface);flex:none}
.mcp-form-shell{display:flex;flex-direction:column;flex:1;min-height:0}

.mcp-fields{display:grid;gap:14px;margin-top:12px}
.mcp-field{display:flex;flex-direction:column;gap:5px;font-size:13px;font-weight:600}
.mcp-field-bar{display:flex;align-items:center;justify-content:space-between;gap:8px}
.mcp-field small{font-size:12px;font-weight:400;line-height:1.4;color:var(--mcp-ink-2)}
.mcp-field input,.mcp-field textarea,.mcp-field select,.mcp-kv-row input{
  width:100%;min-width:0;border:1px solid var(--mcp-border);border-radius:8px;padding:7px 10px;
  font-size:13.5px;font-weight:400;background:var(--mcp-bg);color:var(--mcp-ink);
  transition:border-color 140ms var(--mcp-ease);
}
.mcp-field input:focus,.mcp-field textarea:focus,.mcp-field select:focus,.mcp-kv-row input:focus{border-color:var(--mcp-accent);outline:none}
.mcp-field select{min-height:34px}
.mcp-field textarea{min-height:74px;resize:vertical;font:12.5px/1.5 var(--mcp-mono)}
.mcp-field input:disabled,.mcp-field textarea:disabled{opacity:.55;cursor:not-allowed}

.mcp-kv-list{display:grid;gap:6px}
.mcp-kv-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) auto auto;gap:6px;align-items:center}
.mcp-kv-row input{font:12.5px/1.4 var(--mcp-mono)}

.mcp-paste-box{padding:12px;border:1px dashed var(--mcp-border-strong);border-radius:10px;background:var(--mcp-surface-subtle);margin-top:10px;display:grid;gap:8px}
.mcp-paste-box textarea{width:100%;min-height:68px;border:1px solid var(--mcp-border);border-radius:8px;padding:8px 10px;background:var(--mcp-bg);color:var(--mcp-ink);font:12px/1.45 var(--mcp-mono);resize:vertical}
.mcp-paste-actions{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}

.mcp-policy,.mcp-probe-result{border:1px solid var(--mcp-border);padding:11px 12px;border-radius:9px}
.mcp-policy>summary{cursor:pointer;font-weight:600;font-size:13px;list-style:none;display:flex;align-items:center;justify-content:space-between}
.mcp-policy>summary::-webkit-details-marker{display:none}
.mcp-policy>summary::after{content:'';width:6px;height:6px;border-right:1.5px solid var(--mcp-ink-2);border-bottom:1.5px solid var(--mcp-ink-2);transform:rotate(-45deg);transition:transform 140ms var(--mcp-ease)}
.mcp-policy[open]>summary::after{transform:rotate(45deg)}
.mcp-policy .mcp-fields{margin-top:12px}
.mcp-policy-actions{justify-content:flex-start}
.mcp-probe-result{display:grid;gap:6px;margin-top:10px;background:var(--mcp-surface-subtle);font-variant-numeric:tabular-nums}
.mcp-tool-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;max-height:140px;overflow:auto}
.mcp-tool-chip{border:1px solid var(--mcp-border);border-radius:6px;padding:2px 8px;background:var(--mcp-bg);color:var(--mcp-ink-2);font:11.5px/1.4 var(--mcp-mono)}
.mcp-tool-chip[data-state=allow]{border-color:var(--mcp-ok);color:var(--mcp-ok);background:color-mix(in srgb,var(--mcp-ok) 9%,var(--mcp-bg))}
.mcp-tool-chip[data-state=deny]{border-color:var(--mcp-err);color:var(--mcp-err);background:color-mix(in srgb,var(--mcp-err) 9%,var(--mcp-bg));text-decoration:line-through}

.mcp-preview-list{margin:0;list-style:none;padding:0}
.mcp-preview-list li{padding:11px 0;border-top:1px solid var(--mcp-border);overflow-wrap:anywhere}
.mcp-preview-list li:first-child{border-top:0}
.mcp-preview-heading span{font-size:12px;color:var(--mcp-ink-2);padding:1px 7px;border-radius:5px;background:var(--mcp-surface-subtle)}
.mcp-preview-list .mcp-detail strong{margin-right:6px}
.mcp-preview-comparison{margin-top:6px;padding:8px 10px;border-radius:7px;background:var(--mcp-surface-subtle);display:grid;gap:4px}

.mcp-choice{display:flex;flex-direction:column;gap:8px;margin-top:6px}
.mcp-choice button{display:flex;flex-direction:column;align-items:flex-start;gap:3px;width:100%;padding:11px 13px;border:1px solid var(--mcp-border);border-radius:10px;background:var(--mcp-surface);color:inherit;text-align:left;transition:border-color 140ms var(--mcp-ease),background-color 140ms var(--mcp-ease)}
.mcp-choice button:hover:not(:disabled){border-color:var(--mcp-accent);background:var(--mcp-hover)}
.mcp-choice small{font-weight:400;color:var(--mcp-ink-2);font-size:12px}

.mcp-empty,.mcp-loading{grid-column:1/-1;padding:36px 16px;text-align:center;color:var(--mcp-ink-2);border:1px dashed var(--mcp-border);border-radius:11px;margin-top:14px}
.mcp-list .mcp-empty{margin-top:0}
.mcp-empty-actions{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:14px}
.mcp-feedback{display:flex;align-items:flex-start;gap:10px}.mcp-feedback>span{flex:1;min-width:0}.mcp-feedback .mcp-icon-button{width:24px;height:24px;flex:none}
.mcp-check{display:flex;align-items:flex-start;gap:8px;margin-top:8px;font-size:12.5px;color:var(--mcp-ink);font-weight:500}.mcp-check input{width:15px;height:15px;flex:none;margin:2px 0 0;accent-color:var(--mcp-accent)}
.mcp-scan-warnings{margin-top:24px;padding:12px 15px;border:1px solid var(--mcp-border);border-radius:10px;color:var(--mcp-ink-2);font-size:12.5px}.mcp-scan-warnings summary{cursor:pointer;font-weight:600}.mcp-scan-warnings li{margin-top:10px;overflow-wrap:anywhere}

@container mcp-panel (min-width:960px){.mcp-section .mcp-list{grid-template-columns:repeat(3,minmax(0,1fr))}}
@container mcp-panel (max-width:680px){
  .mcp-list{grid-template-columns:minmax(0,1fr)}
  .mcp-summary{grid-template-columns:repeat(3,minmax(0,1fr))}
  .mcp-stat:nth-child(4){border-left:0}.mcp-stat:nth-child(n+4){border-top:1px solid var(--mcp-border)}
}
@container mcp-panel (max-width:520px){
  .mcp-toolbar{gap:5px}.mcp-toolbar .mcp-button{padding-inline:9px}
  .mcp-view-bar{display:grid;gap:7px;margin-top:12px}.mcp-tabs{gap:16px}
  .mcp-view-options{width:100%;padding:0 0 8px}.mcp-search{flex:1;width:auto}
  .mcp-card{padding:12px}.mcp-list{gap:8px}
  .mcp-summary{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:12px}
  .mcp-stat{padding:7px 10px;font-size:12px}.mcp-stat strong{font-size:16px}
  .mcp-stat:nth-child(odd){border-left:0}.mcp-stat:nth-child(even){border-left:1px solid var(--mcp-border)}
  .mcp-stat:nth-child(n+3){border-top:1px solid var(--mcp-border)}
}
@media(max-width:600px){
  .mcp-overlay,.mcp-overlay-drawer{padding:0;align-items:flex-end}
  .mcp-dialog,.mcp-dialog-drawer{width:100%;height:auto;max-height:92vh;border-radius:16px 16px 0 0}
  .mcp-dialog-head,.mcp-dialog-scroll,.mcp-dialog-footer{padding-inline:16px}
}
@media(prefers-reduced-motion:reduce){.mcp-dialog,.mcp-dialog-drawer,.mcp-spin svg{animation:none!important}}
@media(prefers-reduced-transparency:reduce){.mcp-overlay{backdrop-filter:none;-webkit-backdrop-filter:none}}
`
    // MCP logomark from the project's official favicon; currentColor follows the DSH theme.
    function Icon(props) { return h('svg',{width:props.size||20,height:props.size||20,viewBox:'0 0 180 180',fill:'none',stroke:'currentColor',strokeWidth:12,strokeLinecap:'round','aria-hidden':true},
      h('path',{d:'M18 84.8528L85.8822 16.9706C95.2548 7.59798 110.451 7.59798 119.823 16.9706C129.196 26.3431 129.196 41.5391 119.823 50.9117L68.5581 102.177'}),
      h('path',{d:'M69.2652 101.47L119.823 50.9117C129.196 41.5391 144.392 41.5391 153.765 50.9117L154.118 51.2652C163.491 60.6378 163.491 75.8338 154.118 85.2063L92.7248 146.6C89.6006 149.724 89.6006 154.789 92.7248 157.913L105.331 170.52'}),
      h('path',{d:'M102.853 33.9411L52.6482 84.1457C43.2756 93.5183 43.2756 108.714 52.6482 118.087C62.0208 127.459 77.2168 127.459 86.5894 118.087L136.794 67.8822'})) }

    function SvgGlyph(props) {
      var kind = props.name, s = props.size || 15
      var base = { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
      if (kind === 'refresh') return h('svg', base, h('path', { d: 'M21 12a9 9 0 1 1-2.64-6.36' }), h('path', { d: 'M21 3v6h-6' }))
      if (kind === 'close') return h('svg', base, h('path', { d: 'M18 6 6 18' }), h('path', { d: 'm6 6 12 12' }))
      if (kind === 'more') return h('svg', base, h('circle', { cx: 5, cy: 12, r: 1.2, fill: 'currentColor' }), h('circle', { cx: 12, cy: 12, r: 1.2, fill: 'currentColor' }), h('circle', { cx: 19, cy: 12, r: 1.2, fill: 'currentColor' }))
      if (kind === 'plus') return h('svg', base, h('path', { d: 'M12 5v14' }), h('path', { d: 'M5 12h14' }))
      if (kind === 'eye') return h('svg', base, h('path', { d: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z' }), h('circle', { cx: 12, cy: 12, r: 3 }))
      if (kind === 'eye-off') return h('svg', base, h('path', { d: 'm3 3 18 18' }), h('path', { d: 'M10.6 10.6a2 2 0 0 0 2.8 2.8' }), h('path', { d: 'M9.9 5.2A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a16.8 16.8 0 0 1-3.2 4.3' }), h('path', { d: 'M6.6 6.6C4 8.4 2 12 2 12s3.5 7 10 7a10.5 10.5 0 0 0 5.4-1.4' }))
      if (kind === 'play') return h('svg', base, h('polygon', { points: '6 4 20 12 6 20 6 4' }))
      if (kind === 'stop') return h('svg', base, h('rect', { x: 6, y: 6, width: 12, height: 12, rx: 2 }))
      return null
    }

    // Local vector artwork: Simple Icons, Font Awesome Free, Upstash, dashboard-icons. No external icon service is contacted.
    var BRAND_ICONS = {"github":{"viewBox":"0 0 24 24","color":"currentColor","paths":["M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"]},"gitlab":{"viewBox":"0 0 24 24","color":"#FC6D26","paths":["m23.6004 9.5927-.0337-.0862L20.3.9814a.851.851 0 0 0-.3362-.405.8748.8748 0 0 0-.9997.0539.8748.8748 0 0 0-.29.4399l-2.2055 6.748H7.5375l-2.2057-6.748a.8573.8573 0 0 0-.29-.4412.8748.8748 0 0 0-.9997-.0537.8585.8585 0 0 0-.3362.4049L.4332 9.5015l-.0325.0862a6.0657 6.0657 0 0 0 2.0119 7.0105l.0113.0087.03.0213 4.976 3.7264 2.462 1.8633 1.4995 1.1321a1.0085 1.0085 0 0 0 1.2197 0l1.4995-1.1321 2.4619-1.8633 5.006-3.7489.0125-.01a6.0682 6.0682 0 0 0 2.0094-7.003z"]},"notion":{"viewBox":"0 0 24 24","color":"currentColor","paths":["M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z"]},"dropbox":{"viewBox":"0 0 24 24","color":"#0061FF","paths":["M6 1.807L0 5.629l6 3.822 6.001-3.822L6 1.807zM18 1.807l-6 3.822 6 3.822 6-3.822-6-3.822zM0 13.274l6 3.822 6.001-3.822L6 9.452l-6 3.822zM18 9.452l-6 3.822 6 3.822 6-3.822-6-3.822zM6 18.371l6.001 3.822 6-3.822-6-3.822L6 18.371z"]},"stripe":{"viewBox":"0 0 24 24","color":"#635BFF","paths":["M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z"]},"supabase":{"viewBox":"0 0 24 24","color":"#3FCF8E","paths":["M11.9 1.036c-.015-.986-1.26-1.41-1.874-.637L.764 12.05C-.33 13.427.65 15.455 2.409 15.455h9.579l.113 7.51c.014.985 1.259 1.408 1.873.636l9.262-11.653c1.093-1.375.113-3.403-1.645-3.403h-9.642z"]},"docker":{"viewBox":"0 0 24 24","color":"#2496ED","paths":["M13.983 11.078h2.119a.186.186 0 00.186-.185V9.006a.186.186 0 00-.186-.186h-2.119a.185.185 0 00-.185.185v1.888c0 .102.083.185.185.185m-2.954-5.43h2.118a.186.186 0 00.186-.186V3.574a.186.186 0 00-.186-.185h-2.118a.185.185 0 00-.185.185v1.888c0 .102.082.185.185.185m0 2.716h2.118a.187.187 0 0 0 .186-.186V6.29a.186.186 0 0 0-.186-.185h-2.118a.185.185 0 0 0-.185.185v1.887c0 .102.082.185.185.186m-2.93 0h2.12a.186.186 0 0 0 .184-.186V6.29a.185.185 0 0 0-.185-.185H8.1a.185.185 0 0 0-.185.185v1.887c0 .102.083.185.185.186m-2.964 0h2.119a.186.186 0 0 0 .185-.186V6.29a.185.185 0 0 0-.185-.185H5.136a.186.186 0 0 0-.186.185v1.887c0 .102.084.185.186.186m5.893 2.715h2.118a.186.186 0 0 0 .186-.185V9.006a.186.186 0 0 0-.186-.186h-2.118a.185.185 0 0 0-.185.185v1.888c0 .102.082.185.185.185m-2.93 0h2.12a.185.185 0 0 0 .184-.185V9.006a.185.185 0 0 0-.184-.186h-2.12a.185.185 0 0 0-.184.185v1.888c0 .102.083.185.185.185m-2.964 0h2.119a.185.185 0 0 0 .185-.185V9.006a.185.185 0 0 0-.184-.186h-2.12a.186.186 0 0 0-.186.186v1.887c0 .102.084.185.186.185m-2.92 0h2.12a.185.185 0 0 0 .184-.185V9.006a.185.185 0 0 0-.184-.186h-2.12a.185.185 0 0 0-.184.185v1.888c0 .102.082.185.185.185M23.763 9.89c-.065-.051-.672-.51-1.954-.51-.338.001-.676.03-1.01.087-.248-1.7-1.653-2.53-1.716-2.566l-.344-.199-.226.327c-.284.438-.49.922-.612 1.43-.23.97-.09 1.882.403 2.661-.595.332-1.55.413-1.744.42H.751a.751.751 0 00-.75.748 11.376 11.376 0 00.692 4.062c.545 1.428 1.355 2.48 2.41 3.124 1.18.723 3.1 1.137 5.275 1.137.983.003 1.963-.086 2.93-.266a12.248 12.248 0 003.823-1.389c.98-.567 1.86-1.288 2.61-2.136 1.252-1.418 1.998-2.997 2.553-4.4h.221c1.372 0 2.215-.549 2.68-1.009.309-.293.55-.65.707-1.046l.098-.288Z"]},"kubernetes":{"viewBox":"0 0 24 24","color":"#326CE5","paths":["M10.204 14.35l.007.01-.999 2.413a5.171 5.171 0 0 1-2.075-2.597l2.578-.437.004.005a.44.44 0 0 1 .484.606zm-.833-2.129a.44.44 0 0 0 .173-.756l.002-.011L7.585 9.7a5.143 5.143 0 0 0-.73 3.255l2.514-.725.002-.009zm1.145-1.98a.44.44 0 0 0 .699-.337l.01-.005.15-2.62a5.144 5.144 0 0 0-3.01 1.442l2.147 1.523.004-.002zm.76 2.75l.723.349.722-.347.18-.78-.5-.623h-.804l-.5.623.179.779zm1.5-3.095a.44.44 0 0 0 .7.336l.008.003 2.134-1.513a5.188 5.188 0 0 0-2.992-1.442l.148 2.615.002.001zm10.876 5.97l-5.773 7.181a1.6 1.6 0 0 1-1.248.594l-9.261.003a1.6 1.6 0 0 1-1.247-.596l-5.776-7.18a1.583 1.583 0 0 1-.307-1.34L2.1 5.573c.108-.47.425-.864.863-1.073L11.305.513a1.606 1.606 0 0 1 1.385 0l8.345 3.985c.438.209.755.604.863 1.073l2.062 8.955c.108.47-.005.963-.308 1.34z"]},"postgresql":{"viewBox":"0 0 24 24","color":"#4169E1","paths":["M23.5594 14.7228a.5269.5269 0 0 0-.0563-.1191c-.139-.2632-.4768-.3418-1.0074-.2321-1.6533.3411-2.2935.1312-2.5256-.0191 1.342-2.0482 2.445-4.522 3.0411-6.8297.2714-1.0507.7982-3.5237.1222-4.7316a1.5641 1.5641 0 0 0-.1509-.235C21.6931.9086 19.8007.0248 17.5099.0005c-1.4947-.0158-2.7705.3461-3.1161.4794a9.449 9.449 0 0 0-.5159-.0816 8.044 8.044 0 0 0-1.3114-.1278c-1.1822-.0184-2.2038.2642-3.0498.8406-.8573-.3211-4.7888-1.645-7.2219.0788C.9359 2.1526.3086 3.8733.4302 6.3043c.0409.818.5069 3.334 1.2423 5.7436.4598 1.5065.9387 2.7019 1.4334 3.582.553.9942 1.1259 1.5933 1.7143 1.7895.4474.1491 1.1327.1441 1.8581-.7279.8012-.9635 1.5903-1.8258 1.9446-2.2069.4351.2355.9064.3625 1.39.3772a11.0312 11.0312 0 0 0-.2472.3054c-.3389.4302-.4094.5197-1.5002.7443-.3102.064-1.1344.2339-1.1464.8115-.0025.1224.0329.2309.0919.3268.2269.4231.9216.6097 1.015.6331 1.3345.3335 2.5044.092 3.3714-.6787-.017 2.231.0775 4.4174.3454 5.0874.2212.5529.7618 1.9045 2.4692 1.9043.2505 0 .5263-.0291.8296-.0941 1.7819-.3821 2.5557-1.1696 2.855-2.9059.1503-.8707.4016-2.8753.5388-4.1012.0169-.0703.0357-.1207.057-.1362.0007-.0005.0697-.0471.4272.0307l.2688.0233c.8468.0384 1.9114-.1426 2.5312-.4308.6438-.2988 1.8057-1.0323 1.5951-1.6698z"]},"redis":{"viewBox":"0 0 24 24","color":"#DC382D","paths":["M22.71 13.145c-1.66 2.092-3.452 4.483-7.038 4.483-3.203 0-4.397-2.825-4.48-5.12.701 1.484 2.073 2.685 4.214 2.63 4.117-.133 6.94-3.852 6.94-7.239 0-4.05-3.022-6.972-8.268-6.972-3.752 0-8.4 1.428-11.455 3.685C2.59 6.937 3.885 9.958 4.35 9.626c2.648-1.904 4.748-3.13 6.784-3.744C8.12 9.244.886 17.05 0 18.425c.1 1.261 1.66 4.648 2.424 4.648.232 0 .431-.133.664-.365a100.49 100.49 0 0 0 5.54-6.765c.222 3.104 1.748 6.898 6.014 6.898 3.819 0 7.604-2.756 9.33-8.965.2-.764-.73-1.361-1.261-.73z"]},"mongodb":{"viewBox":"0 0 24 24","color":"#47A248","paths":["M17.193 9.555c-1.264-5.58-4.252-7.414-4.573-8.115-.28-.394-.53-.954-.735-1.44-.036.495-.055.685-.523 1.184-.723.566-4.438 3.682-4.74 10.02-.282 5.912 4.27 9.435 4.888 9.884l.07.05A73.49 73.49 0 0111.91 24h.481c.114-1.032.284-2.056.51-3.07.417-.296.604-.463.85-.693a11.342 11.342 0 003.639-8.464c.01-.814-.103-1.662-.197-2.218zm-5.336 8.195s0-8.291.275-8.29c.213 0 .49 10.695.49 10.695-.381-.045-.765-1.76-.765-2.405z"]},"linear":{"viewBox":"0 0 24 24","color":"#5E6AD2","paths":["M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z"]},"sentry":{"viewBox":"0 0 24 24","color":"#9B4DCA","paths":["M13.91 2.505c-.873-1.448-2.972-1.448-3.844 0L6.904 7.92a15.478 15.478 0 0 1 8.53 12.811h-2.221A13.301 13.301 0 0 0 5.784 9.814l-2.926 5.06a7.65 7.65 0 0 1 4.435 5.848H2.194a.365.365 0 0 1-.298-.534l1.413-2.402a5.16 5.16 0 0 0-1.614-.913L.296 19.275a2.182 2.182 0 0 0 .812 2.999 2.24 2.24 0 0 0 1.086.288h6.983a9.322 9.322 0 0 0-3.845-8.318l1.11-1.922a11.47 11.47 0 0 1 4.95 10.24h5.915a17.242 17.242 0 0 0-7.885-15.28l2.244-3.845a.37.37 0 0 1 .504-.13c.255.14 9.75 16.708 9.928 16.9a.365.365 0 0 1-.327.543h-2.287c.029.612.029 1.223 0 1.831h2.297a2.206 2.206 0 0 0 1.922-3.31z"]},"cloudflare":{"viewBox":"0 0 24 24","color":"#F38020","paths":["M16.5088 16.8447c.1475-.5068.0908-.9707-.1553-1.3154-.2246-.3164-.6045-.499-1.0615-.5205l-8.6592-.1123a.1559.1559 0 0 1-.1333-.0713c-.0283-.042-.0351-.0986-.021-.1553.0278-.084.1123-.1484.2036-.1562l8.7359-.1123c1.0351-.0489 2.1601-.8868 2.5537-1.9136l.499-1.3013c.0215-.0561.0293-.1128.0147-.168-.5625-2.5463-2.835-4.4453-5.5499-4.4453-2.5039 0-4.6284 1.6177-5.3876 3.8614-.4927-.3658-1.1187-.5625-1.794-.499-1.2026.119-2.1665 1.083-2.2861 2.2856-.0283.31-.0069.6128.0635.894C1.5683 13.171 0 14.7754 0 16.752c0 .1748.0142.3515.0352.5273.0141.083.0844.1475.1689.1475h15.9814c.0909 0 .1758-.0645.2032-.1553l.12-.4268zm2.7568-5.5634c-.0771 0-.1611 0-.2383.0112-.0566 0-.1054.0415-.127.0976l-.3378 1.1744c-.1475.5068-.0918.9707.1543 1.3164.2256.3164.6055.498 1.0625.5195l1.8437.1133c.0557 0 .1055.0263.1329.0703.0283.043.0351.1074.0214.1562-.0283.084-.1132.1485-.204.1553l-1.921.1123c-1.041.0488-2.1582.8867-2.5527 1.914l-.1406.3585c-.0283.0713.0215.1416.0986.1416h6.5977c.0771 0 .1474-.0489.169-.126.1122-.4082.1757-.837.1757-1.2803 0-2.6025-2.125-4.727-4.7344-4.727"]},"figma":{"viewBox":"0 0 24 24","color":"#F24E1E","paths":["M15.852 8.981h-4.588V0h4.588c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.491-4.49 4.491zM12.735 7.51h3.117c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-3.117V7.51zm0 1.471H8.148c-2.476 0-4.49-2.014-4.49-4.49S5.672 0 8.148 0h4.588v8.981zm-4.587-7.51c-1.665 0-3.019 1.355-3.019 3.019s1.354 3.02 3.019 3.02h3.117V1.471H8.148zm4.587 15.019H8.148c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h4.588v8.98zM8.148 8.981c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h3.117V8.981H8.148zM8.172 24c-2.489 0-4.515-2.014-4.515-4.49s2.014-4.49 4.49-4.49h4.588v4.441c0 2.503-2.047 4.539-4.563 4.539zm-.024-7.51a3.023 3.023 0 0 0-3.019 3.019c0 1.665 1.365 3.019 3.044 3.019 1.705 0 3.093-1.376 3.093-3.068v-2.97H8.148zm7.704 0h-.098c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h.098c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.49-4.49 4.49z"]},"elasticsearch":{"viewBox":"0 0 24 24","color":"#00BFB3","paths":["M13.394 0C8.683 0 4.609 2.716 2.644 6.667h15.641a4.77 4.77 0 0 0 3.073-1.11c.446-.375.864-.785 1.247-1.243l.001-.002A11.974 11.974 0 0 0 13.394 0zM1.804 8.889a12.009 12.009 0 0 0 0 6.222h14.7a3.111 3.111 0 1 0 0-6.222zm.84 8.444C4.61 21.283 8.684 24 13.395 24c3.701 0 7.011-1.677 9.212-4.312l-.001-.002a9.958 9.958 0 0 0-1.247-1.243 4.77 4.77 0 0 0-3.073-1.11z"]},"googlecalendar":{"viewBox":"0 0 24 24","color":"#4285F4","paths":["M18.316 5.684H24v12.632h-5.684V5.684zM5.684 24h12.632v-5.684H5.684V24zM18.316 5.684V0H1.895A1.894 1.894 0 0 0 0 1.895v16.421h5.684V5.684h12.632z"]},"googlesheets":{"viewBox":"0 0 24 24","color":"#34A853","paths":["M11.318 12.545H7.91v-1.909h3.41v1.91zM14.728 0v6h6l-6-6zm1.363 10.636h-3.41v1.91h3.41v-1.91zm0 3.273h-3.41v1.91h3.41v-1.91zM20.727 6.5v15.864c0 .904-.732 1.636-1.636 1.636H4.909a1.636 1.636 0 0 1-1.636-1.636V1.636C3.273.732 4.005 0 4.909 0h9.318v6.5h6.5zm-3.273 2.773H6.545v7.909h10.91v-7.91z"]},"cursor":{"viewBox":"0 0 24 24","color":"currentColor","paths":["M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23"]},"brave":{"viewBox":"0 0 24 24","color":"#FB542B","paths":["M15.68 0l2.096 2.38s1.84-.512 2.709.358c.868.87 1.584 1.638 1.584 1.638l-.562 1.381.715 2.047s-2.104 7.98-2.35 8.955c-.486 1.919-.818 2.66-2.198 3.633-1.38.972-3.884 2.66-4.293 2.916-.409.256-.92.692-1.38.692-.46 0-.97-.436-1.38-.692a185.796 185.796 0 01-4.293-2.916c-1.38-.973-1.712-1.714-2.197-3.633-.247-.975-2.351-8.955-2.351-8.955l.715-2.047-.562-1.381s.716-.768 1.585-1.638c.868-.87 2.708-.358 2.708-.358L8.321 0h7.36z"]},"anthropic":{"viewBox":"0 0 24 24","color":"currentColor","paths":["M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z"]},"youtube":{"viewBox":"0 0 24 24","color":"#FF0000","paths":["M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"]},"trello":{"viewBox":"0 0 24 24","color":"#0052CC","paths":["M21.147 0H2.853A2.86 2.86 0 000 2.853v18.294A2.86 2.86 0 002.853 24h18.294A2.86 2.86 0 0024 21.147V2.853A2.86 2.86 0 0021.147 0zM10.34 17.287a.953.953 0 01-.953.953h-4a.954.954 0 01-.954-.953V5.38a.953.953 0 01.954-.953h4a.954.954 0 01.953.953zm9.233-5.467a.944.944 0 01-.953.947h-4a.947.947 0 01-.953-.947V5.38a.953.953 0 01.953-.953h4a.954.954 0 01.953.953z"]},"grafana":{"viewBox":"0 0 24 24","color":"#F46800","paths":["M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 15a5 5 0 1 1 5-5 5 5 0 0 1-5 5z"]},"prometheus":{"viewBox":"0 0 24 24","color":"#E6522C","paths":["M12 0C5.373 0 0 5.372 0 12c0 6.627 5.373 12 12 12s12-5.373 12-12c0-6.628-5.373-12-12-12zm0 22.46c-1.885 0-3.414-1.26-3.414-2.814h6.828c0 1.553-1.528 2.813-3.414 2.813zm5.64-3.745H6.36v-2.046h11.28v2.046z"]},"shopify":{"viewBox":"0 0 24 24","color":"#7AB55C","paths":["M15.337 23.979l7.216-1.561s-2.604-17.613-2.625-17.73c-.018-.116-.114-.192-.211-.192s-1.929-.136-1.929-.136-1.275-1.274-1.439-1.411l-.914 21.104h.023zM15.009 24l.927-21.166c-.423-1.233-1.176-2.37-2.508-2.37h-.115C12.135.209 11.669 0 11.265 0 8.159 0 6.675 3.877 6.21 5.846l-2.16.674c-.675.213-.694.232-.772.87-.075.462-1.83 14.063-1.83 14.063L15.009 24z"]},"deepseek":{"viewBox":"0 0 24 24","color":"#4D6BFE","paths":["M23.748 4.651c-.254-.124-.364.113-.512.233-.051.04-.094.09-.137.137-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.155-.708-.311-.955-.65-.172-.24-.219-.509-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.094.172.187.129.323-.082.28-.18.553-.266.833-.055.179-.137.218-.328.14a5.5 5.5 0 0 1-1.737-1.179c-.857-.828-1.631-1.743-2.597-2.46a12 12 0 0 0-.689-.47c-.985-.957.13-1.743.387-1.836.27-.098.094-.433-.778-.428-.872.003-1.67.295-2.687.685a3 3 0 0 1-.465.136 9.6 9.6 0 0 0-2.883-.101c-1.885.21-3.39 1.1-4.497 2.622C.082 8.776-.231 10.854.152 13.02c.403 2.284 1.568 4.175 3.36 5.653 1.857 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.132-.284 4.994-1.86.47.234.962.328 1.78.398.629.058 1.235-.031 1.705-.129.735-.155.684-.836.418-.961-2.155-1.004-1.682-.595-2.112-.926 1.095-1.295 2.768-3.598 3.284-6.733.05-.346.115-.834.108-1.114-.004-.171.035-.238.23-.257a4.2 4.2 0 0 0 1.545-.475c1.397-.763 1.96-2.016 2.093-3.517.02-.23-.004-.467-.247-.588"]},"n8n":{"viewBox":"0 0 24 24","color":"#EA4B71","paths":["M21.4737 5.6842c-1.1772 0-2.1663.8051-2.4468 1.8947h-2.8955c-1.235 0-2.289.893-2.492 2.111l-.1038.623a1.263 1.263 0 0 1-1.246 1.0555H11.289c-.2805-1.0896-1.2696-1.8947-2.4468-1.8947s-2.1663.8051-2.4467 1.8947H4.973c-.2805-1.0896-1.2696-1.8947-2.4468-1.8947C1.1311 9.4737 0 10.6047 0 12s1.131 2.5263 2.5263 2.5263c1.1772 0 2.1663-.8051 2.4468-1.8947h1.4223c.2804 1.0896 1.2696 1.8947 2.4467 1.8947 1.1772 0 2.1663-.8051 2.4468-1.8947h1.0008a1.263 1.263 0 0 1 1.2459 1.0555l.1038.623c.203 1.218 1.257 2.111 2.492 2.111h.3692c.2804 1.0895 1.2696 1.8947 2.4468 1.8947 1.3952 0 2.5263-1.131 2.5263-2.5263s-1.131-2.5263-2.5263-2.5263c-1.1772 0-2.1664.805-2.4468 1.8947h-.3692a1.263 1.263 0 0 1-1.246-1.0555l-.1037-.623A2.52 2.52 0 0 0 13.9607 12a2.52 2.52 0 0 0 .821-1.4794l.1038-.623a1.263 1.263 0 0 1 1.2459-1.0555h2.8955c.2805 1.0896 1.2696 1.8947 2.4468 1.8947 1.3952 0 2.5263-1.131 2.5263-2.5263s-1.131-2.5263-2.5263-2.5263"]},"zapier":{"viewBox":"0 0 24 24","color":"#FF4F00","paths":["M4.157 0A4.151 4.151 0 0 0 0 4.161v15.678A4.151 4.151 0 0 0 4.157 24h15.682A4.152 4.152 0 0 0 24 19.839V4.161A4.152 4.152 0 0 0 19.839 0H4.157Z"]},"slack":{"viewBox":"0 0 448 512","color":"#4A154B","paths":["M94.12 315.1c0 25.9-21.16 47.06-47.06 47.06S0 341 0 315.1c0-25.9 21.16-47.06 47.06-47.06h47.06v47.06zm23.72 0c0-25.9 21.16-47.06 47.06-47.06s47.06 21.16 47.06 47.06v117.84c0 25.9-21.16 47.06-47.06 47.06s-47.06-21.16-47.06-47.06V315.1zm47.06-188.98c-25.9 0-47.06-21.16-47.06-47.06S139 32 164.9 32s47.06 21.16 47.06 47.06v47.06H164.9zm0 23.72c25.9 0 47.06 21.16 47.06 47.06s-21.16 47.06-47.06 47.06H47.06C21.16 243.96 0 222.8 0 196.9s21.16-47.06 47.06-47.06H164.9zm188.98 47.06c0-25.9 21.16-47.06 47.06-47.06 25.9 0 47.06 21.16 47.06 47.06s-21.16 47.06-47.06 47.06h-47.06V196.9zm-23.72 0c0 25.9-21.16 47.06-47.06 47.06-25.9 0-47.06-21.16-47.06-47.06V79.06c0-25.9 21.16-47.06 47.06-47.06 25.9 0 47.06 21.16 47.06 47.06V196.9zM283.1 385.88c25.9 0 47.06 21.16 47.06 47.06 0 25.9-21.16 47.06-47.06 47.06-25.9 0-47.06-21.16-47.06-47.06v-47.06h47.06zm0-23.72c-25.9 0-47.06-21.16-47.06-47.06 0-25.9 21.16-47.06 47.06-47.06h117.84c25.9 0 47.06 21.16 47.06 47.06 0 25.9-21.16 47.06-47.06 47.06H283.1z"]},"aws":{"viewBox":"0 0 640 512","color":"#FF9900","paths":["M180.41 203.01c-.72 22.65 10.6 32.68 10.88 39.05a8.164 8.164 0 0 1-4.1 6.27l-12.8 8.96a10.66 10.66 0 0 1-5.63 1.92c-.43-.02-8.19 1.83-20.48-25.61a78.608 78.608 0 0 1-62.61 29.45c-16.28.89-60.4-9.24-58.13-56.21-1.59-38.28 34.06-62.06 70.93-60.05 7.1.02 21.6.37 46.99 6.27v-15.62c2.69-26.46-14.7-46.99-44.81-43.91-2.4.01-19.4-.5-45.84 10.11-7.36 3.38-8.3 2.82-10.75 2.82-7.41 0-4.36-21.48-2.94-24.2 5.21-6.4 35.86-18.35 65.94-18.18a76.857 76.857 0 0 1 55.69 17.28 70.285 70.285 0 0 1 17.67 52.36l-.01 69.29z"]},"gmail":{"viewBox":"0 0 512 512","paths":[["#4285f4","M34.9 448h81.5V250.2L0 163v250.2C0 432.5 15.7 448 34.9 448"],["#34a853","M395.6 448h81.5c19.3 0 34.9-15.7 34.9-34.9V163l-116.4 87.3"],["#fbbc04","M395.6 99v151.3L512 163v-46.5c0-43.2-49.3-67.8-83.8-41.9"],["#ea4335","M116.4 250.2V99L256 203.7 395.6 99v151.3L256 355"],["#c5221f","M0 116.4V163l116.4 87.3V99L83.8 74.5C49.2 48.6 0 73.2 0 116.4"]]},"googledrive":{"viewBox":"0 0 256.002 228.731","paths":[["#0066da","m19.354 196.034 11.29 19.5c2.346 4.106 5.718 7.332 9.677 9.678 11.34-14.394 19.232-25.44 23.68-33.137 4.513-7.811 10.06-20.03 16.641-36.655-17.736-2.335-31.176-3.502-40.32-3.502-8.777 0-22.217 1.167-40.322 3.502 0 4.545 1.173 9.09 3.519 13.196z"],["#ea4335","M215.681 225.212c3.96-2.346 7.332-5.572 9.677-9.677l4.692-8.064 22.434-38.855a26.566 26.566 0 0 0 3.518-13.196c-18.21-2.335-31.625-3.502-40.247-3.502-9.266 0-22.682 1.167-40.248 3.502 6.503 16.716 11.977 28.935 16.422 36.655 4.483 7.789 12.4 18.834 23.752 33.137z"],["#00832d","M128.001 73.311c13.12-15.845 22.162-28.064 27.125-36.655 3.997-6.918 8.396-17.964 13.196-33.137C164.363 1.173 159.818 0 155.126 0h-54.25C96.184 0 91.64 1.32 87.68 3.519c6.106 17.402 11.288 29.787 15.544 37.154 4.704 8.142 12.963 19.021 24.777 32.638z"],["#2684fc","M175.36 155.42H80.642l-40.32 69.792c3.958 2.346 8.503 3.519 13.195 3.519h148.968c4.692 0 9.238-1.32 13.196-3.52z"],["#00ac47","M128.001 73.311 87.681 3.52c-3.96 2.346-7.332 5.571-9.678 9.677L3.519 142.224A26.567 26.567 0 0 0 0 155.42h80.642z"],["#ffba00","m215.242 77.71-37.243-64.514c-2.345-4.106-5.718-7.331-9.677-9.677l-40.32 69.792 47.358 82.109h80.496c0-4.546-1.173-9.09-3.519-13.196z"]]},"context7":{"viewBox":"0 0 28 28","rect":["#000000",28,28,4],"paths":[["#ffffff","M10.5724 15.2565C10.5724 17.5025 9.6613 19.3778 8.17805 21.1047H11.6319L11.6319 22.7786H6.33459V21.1895C7.95557 19.3566 8.58065 17.8628 8.58065 15.2565L10.5724 15.2565Z"],["#ffffff","M17.4276 15.2565C17.4276 17.5025 18.3387 19.3778 19.822 21.1047H16.3681V22.7786H21.6654V21.1895C20.0444 19.3566 19.4194 17.8628 19.4194 15.2565H17.4276Z"],["#ffffff","M10.5724 12.7435C10.5724 10.4975 9.66131 8.62224 8.17807 6.89532L11.6319 6.89532V5.22137L6.33461 5.22137V6.81056C7.95558 8.64343 8.58066 10.1373 8.58066 12.7435L10.5724 12.7435Z"],["#ffffff","M17.4276 12.7435C17.4276 10.4975 18.3387 8.62224 19.822 6.89532L16.3681 6.89532L16.3681 5.22138L21.6654 5.22138V6.81056C20.0445 8.64343 19.4194 10.1373 19.4194 12.7435H17.4276Z"]]},"playwright":{"viewBox":"0 0 24 24","color":"#2EAD33","paths":["M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l7 4.5-7 4.5z"]},"exa":{"viewBox":"0 0 24 24","color":"#1F40ED","paths":["M4 4h16v3.2H7.6v3.2h9.6v3.2H7.6v3.2H20V20H4V4z"]}}
    var BRAND_ALIASES = {github:'github',gitlab:'gitlab',slack:'slack',notion:'notion',context7:'context7',gmail:'gmail',googledrive:'googledrive',gdrive:'googledrive',googlecalendar:'googlecalendar',gcal:'googlecalendar',googlesheets:'googlesheets',gsheets:'googlesheets',dropbox:'dropbox',stripe:'stripe',supabase:'supabase',docker:'docker',kubernetes:'kubernetes',k8s:'kubernetes',postgres:'postgresql',postgresql:'postgresql',redis:'redis',mongodb:'mongodb',mongo:'mongodb',linear:'linear',sentry:'sentry',cloudflare:'cloudflare',figma:'figma',elasticsearch:'elasticsearch',elastic:'elasticsearch',cursor:'cursor',brave:'brave',bravesearch:'brave',anthropic:'anthropic',youtube:'youtube',trello:'trello',grafana:'grafana',prometheus:'prometheus',shopify:'shopify',deepseek:'deepseek',n8n:'n8n',zapier:'zapier',aws:'aws',playwright:'playwright',exa:'exa',exasearch:'exa'}
    var BRAND_PACKAGES = {'@upstash/context7-mcp':'context7','@modelcontextprotocol/server-github':'github','@github/github-mcp-server':'github','@modelcontextprotocol/server-gitlab':'gitlab','@modelcontextprotocol/server-slack':'slack','@modelcontextprotocol/server-gdrive':'googledrive','@modelcontextprotocol/server-postgres':'postgresql','@supabase/mcp-server-supabase':'supabase','@playwright/mcp':'playwright','@modelcontextprotocol/server-brave-search':'brave','exa-mcp-server':'exa'}
    var CATALOG = [
      { id:'github', name:'GitHub', descZh:'Issues、PR、CI 与仓库协作', descEn:'Issues, PRs, CI and repositories',
        cloud:{ url:'https://api.githubcopilot.com/mcp/', tokenHeader:'Authorization' },
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-github'], envKey:'GITHUB_PERSONAL_ACCESS_TOKEN' } },
      { id:'context7', name:'Context7', descZh:'为库和框架拉取最新文档', descEn:'Up-to-date library documentation',
        cloud:{ url:'https://mcp.context7.com/mcp/' },
        local:{ command:'npx', args:['-y','@upstash/context7-mcp'] } },
      { id:'playwright', name:'Playwright', descZh:'结构化浏览器自动化与页面快照', descEn:'Browser automation and accessibility snapshots',
        local:{ command:'npx', args:['-y','@playwright/mcp@latest'] } },
      { id:'exa', name:'Exa Search', descZh:'语义网页与代码实时检索', descEn:'Real-time web and code search',
        cloud:{ url:'https://mcp.exa.ai/mcp', tokenHeader:'Authorization' },
        local:{ command:'npx', args:['-y','exa-mcp-server'], envKey:'EXA_API_KEY' } },
      { id:'figma', name:'Figma', descZh:'设计稿结构、组件与变量读取', descEn:'Inspect Figma frames, variables and components',
        cloud:{ url:'https://mcp.figma.com/mcp', tokenHeader:'Authorization' } },
      { id:'notion', name:'Notion', descZh:'读取和更新 Notion 工作区', descEn:'Read and update Notion workspaces',
        cloud:{ url:'https://mcp.notion.com/mcp/', tokenHeader:'Authorization' } },
      { id:'linear', name:'Linear', descZh:'议题、项目与工作流', descEn:'Issues, projects and workflows',
        cloud:{ url:'https://mcp.linear.app/mcp/', tokenHeader:'Authorization' } },
      { id:'sentry', name:'Sentry', descZh:'错误、性能与追踪', descEn:'Errors, performance and traces',
        cloud:{ url:'https://mcp.sentry.dev/mcp/', tokenHeader:'Authorization' } },
      { id:'supabase', name:'Supabase', descZh:'查询和管理数据库', descEn:'Manage and query databases',
        cloud:{ url:'https://mcp.supabase.com/mcp', tokenHeader:'Authorization' },
        local:{ command:'npx', args:['-y','@supabase/mcp-server-supabase'] } },
      { id:'stripe', name:'Stripe', descZh:'支付、客户与账单', descEn:'Payments, customers and billing',
        cloud:{ url:'https://mcp.stripe.com/', tokenHeader:'Authorization' } },
      { id:'cloudflare', name:'Cloudflare', descZh:'Workers、KV 与账号资源', descEn:'Workers, KV and account resources',
        cloud:{ url:'https://bindings.mcp.cloudflare.com/mcp' } },
      { id:'gitlab', name:'GitLab', descZh:'合并请求、议题与流水线', descEn:'Merge requests, issues and pipelines',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-gitlab'], envKey:'GITLAB_PERSONAL_ACCESS_TOKEN' } },
      { id:'brave', name:'Brave Search', descZh:'Brave Web 与本地搜索 API', descEn:'Web and local search via Brave API',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-brave-search'], envKey:'BRAVE_API_KEY' } },
      { id:'slack', name:'Slack', descZh:'频道消息与工作区协作', descEn:'Channel messages and workspace actions',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-slack'], envKey:'SLACK_BOT_TOKEN' } },
      { id:'googledrive', name:'Google Drive', descZh:'云端硬盘文件读写', descEn:'Drive, Docs, Sheets or Slides',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-gdrive'] } },
      { id:'postgresql', name:'PostgreSQL', descZh:'查询 Postgres 数据库', descEn:'Query a Postgres database',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-postgres'], extraArg:'connectionString' } },
      { id:'filesystem', name:'Filesystem', descZh:'读写本机工作区文件', descEn:'Read and write local workspace files',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-filesystem'], extraArg:'path' } },
      { id:'memory', name:'Memory', descZh:'跨会话记住结构化笔记', descEn:'Keep structured notes across sessions',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-memory'] } },
      { id:'fetch', name:'Fetch', descZh:'抓取网页并转为可读文本', descEn:'Fetch web pages as readable text',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-fetch'] } },
      { id:'git', name:'Git', descZh:'查询本地仓库历史与差异', descEn:'Inspect local git history and diffs',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-git'], extraArg:'path' } },
    ]
    function identifyBrand(record){
      var matches=new Set()
      function checkToken(raw){
        if(!raw)return
        var n=raw.toLowerCase().replace(/[^a-z0-9]/g,'')
        if(n.startsWith('mcp'))n=n.slice(3)
        if(n.endsWith('mcpserver'))n=n.slice(0,-9);else if(n.endsWith('mcp'))n=n.slice(0,-3)
        if(Object.prototype.hasOwnProperty.call(BRAND_ALIASES,n))matches.add(BRAND_ALIASES[n])
      }
      function addName(value){
        if(typeof value!=='string')return
        checkToken(value.trim())
        if(matches.size===0)value.trim().split(/[^A-Za-z0-9]+/).forEach(checkToken)
      }
      addName(record.serverName);addName(record.name);addName(record.label)
      ;[record.command].concat(record.args||[]).forEach(function(arg){if(typeof arg!=='string')return;var val=arg.toLowerCase().trim().replace(/@[^/@]+$/,'');if(Object.prototype.hasOwnProperty.call(BRAND_PACKAGES,val))matches.add(BRAND_PACKAGES[val])})
      if(matches.size===0&&typeof record.url==='string'){try{new URL(record.url).hostname.split('.').forEach(checkToken)}catch(_){}}
      return matches.size===1?Array.from(matches)[0]:null
    }
    function ServerIcon(props){var key=identifyBrand(props.server), data=key&&BRAND_ICONS[key];if(!data)return h(Icon,{size:22});var paths=data.paths.map(function(path,i){return Array.isArray(path)?h('path',{key:i,fill:path[0],d:path[1]}):h('path',{key:i,fill:data.color,d:path})});if(data.rect)paths.unshift(h('rect',{key:'bg',fill:data.rect[0],width:data.rect[1],height:data.rect[2],rx:data.rect[3]}));return h('svg',{width:22,height:22,viewBox:data.viewBox,fill:'none','aria-hidden':true,'data-brand':key},paths)}
    function localError(key) { var error=new Error(key); error.localKey=key; return error }
    function request(path, body, signal, etag) {
      var controller=new AbortController(), timedOut=false
      var options={credentials:'same-origin',cache:'no-store',signal:controller.signal}
      if(body) {
        var encoded=JSON.stringify(body)
        if(new TextEncoder().encode(encoded).length>65536)return Promise.reject(localError('tooLarge'))
        options.method='POST';options.headers={'Content-Type':'application/json'};options.body=encoded
      }else if(etag){options.headers={'If-None-Match':etag}}
      var abort=function(){controller.abort()}
      if(signal){if(signal.aborted)controller.abort();else signal.addEventListener('abort',abort,{once:true})}
      var timer=setTimeout(function(){timedOut=true;controller.abort()},body?90000:15000)
      return fetch(path,options).then(async function(res){
        if(!body&&etag&&res.status===304)return {data:null,etag:etag}
        var data
        try{data=await res.json()}catch(_){throw new Error('HTTP '+res.status)}
        if(!res.ok||!data||data.ok===false){
          var error=new Error(data&&typeof data.error==='string'?data.error:'HTTP '+res.status)
          error.localKey=data&&ERROR_KEYS[data.errorCode]
          if(['oauth_start','oauth_complete','oauth_disconnect'].includes(body?.action)&&!error.localKey)error.localKey='oauthFailed'
          if(body&&data&&data.persisted===true&&data.errorCode==='saved_refresh_failed'){
            error.persisted=true;error.localKey='savedRefreshFailed'
          }
          throw error
        }
        if(!Array.isArray(data.servers))throw localError('invalidSnapshot')
        return {data:data,etag:res.headers?.get('etag')||''}
      }).catch(function(error){
        if(!timedOut)throw error
        var action=body&&body.action
        if(['probe','activate','release','restart','oauth_start','oauth_complete','oauth_disconnect'].includes(action))throw localError('runtimeTimeout')
        throw localError(!body||['discover','preview_import','preview_sync','parse_paste'].includes(action)?'requestTimeout':'actionTimeout')
      }).finally(function(){clearTimeout(timer);if(signal)signal.removeEventListener('abort',abort)})
    }
    function parseHeaders(text) {
      var out=Object.create(null),seen=new Set()
      String(text||'').split(/\r?\n/).forEach(function(line){
        if(!line.trim())return
        var pos=line.indexOf(':'),key=line.slice(0,pos).trim(),value=line.slice(pos+1).trim()
        if(pos<1||!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(key)||seen.has(key.toLowerCase())||/[^\t\x20-\x7e\x80-\xff]/.test(value))throw localError('headerError')
        seen.add(key.toLowerCase());out[key]=value
      })
      return out
    }
    function parseEnv(text) {
      var out=Object.create(null),seen=new Set()
      String(text||'').split(/\r?\n/).forEach(function(line){
        if(!line.trim())return
        var pos=line.indexOf('='),key=line.slice(0,pos).trim(),value=line.slice(pos+1)
        if(pos<1||!key||/[\s=\u0000-\u001f\u007f]/.test(key)||seen.has(key)||/[\u0000-\u001f\u007f]/.test(value))throw localError('envError')
        seen.add(key);out[key]=value
      })
      return out
    }
    function parseArgs(text) {
      var raw=String(text||''),list
      if(!raw.trim())return []
      if(raw.trim().startsWith('[')){try{list=JSON.parse(raw)}catch(_){throw localError('argsError')}}
      else list=raw.split(/\r?\n/).filter(function(line){return line.trim()!==''})
      if(!Array.isArray(list)||list.some(function(value){return typeof value!=='string'||value.indexOf('\u0000')>=0}))throw localError('argsError')
      return list
    }
    function tokenHeaders(headers,key,token) {
      if(!token)return headers
      if(Object.keys(headers).some(function(name){return name.toLowerCase()===key.toLowerCase()}))throw localError('tokenConflict')
      headers[key]=token.indexOf(' ')>=0?token:'Bearer '+token
      return headers
    }
    function isPlainObject(v){return !!v&&typeof v==='object'&&!Array.isArray(v)}
    function stripJsonComments(text){
      var s=String(text||'').replace(/^\uFEFF/,''),out=[],start=0,q=false
      for(var i=0;i<s.length;i++){
        if(q){if(s[i]==='\\')i++;else if(s[i]==='"')q=false;continue}
        if(s[i]==='"'){q=true;continue}
        if(s[i]!=='/'||(s[i+1]!=='/'&&s[i+1]!=='*'))continue
        var end=s[i+1]==='/'?(function(){var k=i+2;while(k<s.length&&s[k]!=='\r'&&s[k]!=='\n')k++;return k})():(function(){var c=s.indexOf('*/',i+2);return c<0?-1:c+2})()
        if(end<0)return null
        out.push(s.slice(start,i),s.slice(i,end).replace(/[^\r\n]/g,' '));start=end;i=end-1
      }
      out.push(s.slice(start))
      var joined=out.join(''),clean=[],st=0,inQ=false,prev=''
      for(var j=0;j<joined.length;j++){
        var ch=joined[j]
        if(inQ){if(ch==='\\')j++;else if(ch==='"'){inQ=false;prev='"'}continue}
        if(ch==='"')inQ=true
        if(ch===','){
          var nx=j+1;while(nx<joined.length&&/[ \t\r\n]/.test(joined[nx]))nx++
          if((joined[nx]==='}'||joined[nx]===']')&&prev&&!'[{: ,'.includes(prev)){clean.push(joined.slice(st,j),' ');st=j+1}
        }
        if(!/[ \t\r\n]/.test(ch))prev=ch
      }
      clean.push(joined.slice(st))
      try{return JSON.parse(clean.join(''))}catch(_){return null}
    }
    function sanitizeSlug(raw,used){
      var set=new Set(used||[])
      var base=String(raw||'').replace(/[^A-Za-z0-9_-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,32)||'server'
      var candidate=base
      for(var n=2;set.has(candidate);n++){var sfx='_'+n;candidate=base.slice(0,32-sfx.length)+sfx}
      set.add(candidate);return candidate
    }
    function normalizePastedSpec(raw){
      if(!isPlainObject(raw))return null
      var spec=Object.assign({},raw)
      if(Array.isArray(spec.command)){
        if(!spec.command.length||spec.command.some(function(x){return typeof x!=='string'}))return null
        spec={transport:'stdio',command:spec.command[0],args:spec.command.slice(1),cwd:spec.cwd||spec.workingDirectory||'',env:spec.env||spec.environment||{},enabled:spec.enabled}
      }else if(isPlainObject(spec.command)&&typeof spec.command.path==='string'){
        spec={transport:'stdio',command:spec.command.path,args:Array.isArray(spec.command.args)?spec.command.args:[],env:spec.command.env||spec.env||{},cwd:spec.cwd||'',enabled:spec.enabled}
      }else if(spec.type==='remote'||(typeof spec.url==='string'&&spec.command===undefined)||(typeof spec.httpUrl==='string'&&spec.command===undefined)){
        spec={transport:'streamable-http',url:spec.url||spec.httpUrl,headers:spec.headers||spec.http_headers||{},enabled:spec.enabled,authMode:spec.authMode,oauthClientId:spec.oauthClientId}
      }else if(typeof spec.command==='string'){
        spec={transport:'stdio',command:spec.command,args:Array.isArray(spec.args)?spec.args:[],cwd:spec.cwd||spec.workingDirectory||'',env:spec.env||spec.environment||{},enabled:spec.enabled}
      }else{return null}
      if(Array.isArray(raw.enabledTools||raw.enabled_tools))spec.enabledTools=raw.enabledTools||raw.enabled_tools
      if(Array.isArray(raw.disabledTools||raw.disabled_tools))spec.disabledTools=raw.disabledTools||raw.disabled_tools
      return spec
    }
    function parseSimpleCodexToml(text){
      var src=String(text||'').replace(/^\uFEFF/,''),lines=[],buf='',depth=0,inStr=''
      for(var c=0;c<src.length;c++){
        var ch=src[c]
        if(inStr){buf+=ch;if(ch==='\\'&&inStr==='"'){if(c+1<src.length)buf+=src[++c]}else if(ch===inStr)inStr='';continue}
        if(ch==='"'||ch==="'"){inStr=ch;buf+=ch;continue}
        if(ch==='#'){while(c<src.length&&src[c]!=='\n')c++;if(depth===0){lines.push(buf);buf=''}continue}
        if(ch==='['&&buf.trim()!==''){depth++;buf+=ch;continue}
        if(ch===']'&&depth>0){depth--;buf+=ch;continue}
        if((ch==='\r'||ch==='\n')&&depth===0){lines.push(buf);buf='';continue}
        buf+=(ch==='\r'||ch==='\n')?' ':ch
      }
      if(depth!==0||inStr)return null
      if(buf.trim())lines.push(buf)
      var servers=Object.create(null),current=null,sub=null
      for(var i=0;i<lines.length;i++){
        var line=lines[i].trim()
        if(!line)continue
        var sec=line.match(/^\[mcp_servers\.("([^"]+)"|'([^']+)'|([A-Za-z0-9_-]+))(?:\.(env|http_headers|headers))?\]$/)
        if(sec){current=sec[2]||sec[3]||sec[4];sub=sec[5]||null;if(!servers[current])servers[current]={};if(sub&&!servers[current][sub])servers[current][sub]={};continue}
        if(line.startsWith('[')){current=null;sub=null;continue}
        if(!current)continue
        var eq=line.indexOf('=');if(eq<1)return null
        var k=line.slice(0,eq).trim().replace(/^["']|["']$/g,''),vRaw=line.slice(eq+1).trim()
        var val
        if(vRaw.startsWith('[')){
          var cleanArr=vRaw.replace(/,\s*\]$/,']').replace(/'([^']*)'/g,function(_,s){return JSON.stringify(s)})
          try{val=JSON.parse(cleanArr)}catch(_){return null}
        }else if(vRaw.startsWith('{')&&vRaw.endsWith('}')){
          var tbl=Object.create(null),inner=vRaw.slice(1,-1).trim()
          if(inner){
            var parts=inner.split(',')
            for(var p=0;p<parts.length;p++){
              var peq=parts[p].indexOf('=');if(peq<1)return null
              var pk=parts[p].slice(0,peq).trim().replace(/^["']|["']$/g,''),pv=parts[p].slice(peq+1).trim()
              tbl[pk]=pv.startsWith('"')?JSON.parse(pv):pv.replace(/^'|'$/g,'')
            }
          }
          val=tbl
        }else if(vRaw.startsWith('"')){try{val=JSON.parse(vRaw)}catch(_){return null}}
        else if(vRaw.startsWith("'")&&vRaw.endsWith("'"))val=vRaw.slice(1,-1)
        else if(vRaw==='true'||vRaw==='false')val=vRaw==='true'
        else return null
        if(sub)servers[current][sub][k]=String(val)
        else servers[current][k]=val
      }
      return Object.keys(servers).length?servers:null
    }
    function recognizePaste(text,existingNames){
      var trimmed=String(text||'').trim()
      if(!trimmed)return null
      var rawItems=[]
      if(/^\s*\[mcp_servers\./m.test(trimmed)){
        var toml=parseSimpleCodexToml(trimmed)
        if(!toml)return {ok:false}
        Object.keys(toml).forEach(function(k){rawItems.push({name:k,raw:toml[k]})})
      }else{
        var parsed=stripJsonComments(trimmed)
        if(!isPlainObject(parsed)&&/^["'][A-Za-z0-9_.-]+["']\s*:/.test(trimmed)){
          parsed=stripJsonComments('{'+trimmed.replace(/,\s*$/,'')+'}')
        }
        if(!isPlainObject(parsed))return {ok:false}
        var bucket=parsed.mcpServers||parsed.servers||parsed.mcp_servers||(isPlainObject(parsed.mcp)&&!parsed.mcp.command&&!parsed.mcp.url?(parsed.mcp.servers||parsed.mcp.mcpServers||parsed.mcp):null)||parsed.context_servers
        if(isPlainObject(bucket)){
          Object.keys(bucket).forEach(function(k){if(isPlainObject(bucket[k]))rawItems.push({name:k,raw:bucket[k]})})
        }else if(parsed.command!==undefined||parsed.url!==undefined||parsed.httpUrl!==undefined){
          rawItems.push({name:parsed.serverName||parsed.name||'',raw:parsed})
        }else{
          var keys=Object.keys(parsed)
          if(keys.length&&keys.every(function(k){return isPlainObject(parsed[k])&&(parsed[k].command!==undefined||parsed[k].url!==undefined||parsed[k].httpUrl!==undefined)})){
            keys.forEach(function(k){rawItems.push({name:k,raw:parsed[k]})})
          }
        }
      }
      if(!rawItems.length||rawItems.length>50)return {ok:false}
      var used=(existingNames||[]).slice(),items=[]
      for(var idx=0;idx<rawItems.length;idx++){
        var spec=normalizePastedSpec(rawItems[idx].raw)
        if(!spec)return {ok:false}
        var slug=sanitizeSlug(rawItems[idx].name||(spec.transport==='stdio'?spec.command:'remote'),used)
        used.push(slug)
        items.push(Object.assign({serverName:slug,label:rawItems[idx].name||slug,kind:spec.transport==='stdio'?'local':'remote'},spec))
      }
      return {ok:true,items:items}
    }
    function formatSafeSnippet(s){
      var entry=s.transport==='stdio'
        ?Object.assign({command:s.command},s.args&&s.args.length?{args:s.args}:{},s.cwd?{cwd:s.cwd}:{},s.envKeys&&s.envKeys.length?{env:Object.fromEntries(s.envKeys.map(function(k){return [k,'<YOUR_'+k+'>']}))}:{})
        :Object.assign({type:'streamable-http',url:s.url},s.headerKeys&&s.headerKeys.length?{headers:Object.fromEntries(s.headerKeys.map(function(k){return [k,'<YOUR_SECRET>']}))}:{})
      var wrapper={mcpServers:{}};wrapper.mcpServers[s.serverName]=entry
      return JSON.stringify(wrapper,null,2)
    }
    function shortToolName(fullName,serverName){
      var prefix='mcp__'+serverName+'__'
      return typeof fullName==='string'&&fullName.startsWith(prefix)?fullName.slice(prefix.length):fullName
    }
    function isOffered(item,servers) { return (servers||[]).some(function(s){return s.serverName===item.id||s.label===item.name}) }
    function parseToolList(text){
      var names=String(text||'').split(/\r?\n/).filter(function(line){return line!==''})
      if(names.some(function(name){return !name.trim()||/[\u0000-\u001f\u007f]/.test(name)})||new Set(names).size!==names.length)throw localError('toolListError')
      return names
    }
    function secureOAuthUrl(url){
      var loopback=['localhost','127.0.0.1','[::1]'].includes(url.hostname)
      return !url.username&&!url.password&&!url.hash&&(url.protocol==='https:'||url.protocol==='http:'&&loopback)
    }
    function textToKvRows(text,sep){
      var rows=String(text||'').split(/\r?\n/).filter(function(l){return l.trim()!==''}).map(function(line){
        var pos=line.indexOf(sep)
        if(pos<0)return {key:line.trim(),value:''}
        return {key:line.slice(0,pos).trim(),value:sep===':'?line.slice(pos+1).trim():line.slice(pos+1)}
      })
      return rows.length?rows:[{key:'',value:''}]
    }
    function kvRowsToText(rows,sep){
      return rows.filter(function(r){return r.key.trim()||r.value}).map(function(r){
        return sep===':'?(r.key.trim()+': '+r.value):(r.key.trim()+'='+r.value)
      }).join('\n')
    }
    var PAGE_SIZE=20
    function RecordDetails(props){
      var pair=useState(false),open=pair[0],setOpen=pair[1]
      return h('details',{className:'mcp-server-details',onToggle:function(e){setOpen(e.currentTarget.open)}},
        h('summary',null,props.label),open?h('div',{className:'mcp-detail-body'},props.content()):null)
    }
    function Panel(props) {
      var t=props.t||function(key){return zh[key]||key}
      var snapPair=useState(null),snap=snapPair[0],setSnap=snapPair[1]
      var tabPair=useState('connected'),tab=tabPair[0],setTab=tabPair[1]
      var errPair=useState(''),error=errPair[0],setError=errPair[1]
      var noticePair=useState(''),notice=noticePair[0],setNotice=noticePair[1]
      var readErrPair=useState(''),readError=readErrPair[0],setReadError=readErrPair[1]
      var formErrPair=useState(''),formError=formErrPair[0],setFormError=formErrPair[1]
      var busyPair=useState(''),busy=busyPair[0],setBusy=busyPair[1]
      var namePair=useState(''),name=namePair[0],setName=namePair[1]
      var labelPair=useState(''),label=labelPair[0],setLabel=labelPair[1]
      var urlPair=useState(''),url=urlPair[0],setUrl=urlPair[1]
      var headPair=useState(''),headers=headPair[0],setHeaders=headPair[1]
      var commandPair=useState('npx'),command=commandPair[0],setCommand=commandPair[1]
      var argsPair=useState(''),args=argsPair[0],setArgs=argsPair[1]
      var tokenPair=useState(''),token=tokenPair[0],setToken=tokenPair[1]
      var pathPair=useState(''),path=pathPair[0],setPath=pathPair[1]
      var cwdPair=useState(''),cwd=cwdPair[0],setCwd=cwdPair[1]
      var envPair=useState(''),envText=envPair[0],setEnvText=envPair[1]
      var activationPair=useState('always'),activationMode=activationPair[0],setActivationMode=activationPair[1]
      var authPair=useState('manual'),authMode=authPair[0],setAuthMode=authPair[1]
      var clientIdPair=useState(''),oauthClientId=clientIdPair[0],setOauthClientId=clientIdPair[1]
      var pendingPopup=useRef(null)
      var callbackPair=useState(''),callbackUrl=callbackPair[0],setCallbackUrl=callbackPair[1]
      var scopePair=useState('all'),toolScope=scopePair[0],setToolScope=scopePair[1]
      var allowPair=useState(''),allowText=allowPair[0],setAllowText=allowPair[1]
      var denyPair=useState(''),denyText=denyPair[0],setDenyText=denyPair[1]
      var probePair=useState(null),probeResult=probePair[0],setProbeResult=probePair[1]
      var toolPair=useState(''),pickedTool=toolPair[0],setPickedTool=toolPair[1]
      var selectionPair=useState([]),selectedKeys=selectionPair[0],setSelectedKeys=selectionPair[1]
      var secretPair=useState(false),replaceSecrets=secretPair[0],setReplaceSecrets=secretPair[1]
      var redactPair=useState([]),replaceRedacted=redactPair[0],setReplaceRedacted=redactPair[1]
      var searchPair=useState(''),search=searchPair[0],setSearch=searchPair[1]
      var filterPair=useState('all'),statusFilter=filterPair[0],setStatusFilter=filterPair[1]
      var transportFilterPair=useState('all'),transportFilter=transportFilterPair[0],setTransportFilter=transportFilterPair[1]
      var sourceFilterPair=useState('all'),sourceFilter=sourceFilterPair[0],setSourceFilter=sourceFilterPair[1]
      var configuredPagePair=useState(0),configuredPage=configuredPagePair[0],setConfiguredPage=configuredPagePair[1]
      var discoveredPagePair=useState(0),discoveredPage=discoveredPagePair[0],setDiscoveredPage=discoveredPagePair[1]
      var sheetPair=useState(null),sheet=sheetPair[0],setSheet=sheetPair[1]
      var editorViewPair=useState('form'),editorView=editorViewPair[0],setEditorView=editorViewPair[1]
      var jsonDraftPair=useState(''),jsonDraft=jsonDraftPair[0],setJsonDraft=jsonDraftPair[1]
      var secretInputModePair=useState('raw'),secretInputMode=secretInputModePair[0],setSecretInputMode=secretInputModePair[1]
      var kvRowsPair=useState([{key:'',value:''}]),kvRows=kvRowsPair[0],setKvRows=kvRowsPair[1]
      var kvRevealPair=useState({}),kvReveal=kvRevealPair[0],setKvReveal=kvRevealPair[1]
      var pasteInputPair=useState(''),pasteInput=pasteInputPair[0],setPasteInput=pasteInputPair[1]
      var pasteBannerPair=useState(''),pasteBanner=pasteBannerPair[0],setPasteBanner=pasteBannerPair[1]
      var copiedIdPair=useState(''),copiedId=copiedIdPair[0],setCopiedId=copiedIdPair[1]
      var dialogRef=useRef(null),focusReturn=useRef(null),sheetRef=useRef(null)
      var control=useRef({alive:true,epoch:0,mutation:false,reading:null,action:null,etag:''})
      var snapRef=useRef(null);snapRef.current=snap;sheetRef.current=sheet
      var oauthTarget=sheet?.type==='oauth'&&snap?.servers.find(function(row){return row.id===sheet.server.id&&row.authMode==='oauth'&&row.url===sheet.server.url})
      var trackedStatus=oauthTarget?.oauth?.status
      useEffect(function(){
        if(sheet?.type==='oauth'&&trackedStatus!=='pending'){
          setCallbackUrl('')
          if(sheet.authorizationUrl)setSheet(Object.assign({},sheet,{authorizationUrl:undefined}))
        }
      },[sheet,trackedStatus])
      var canMutate=!!snap&&(!snap.capabilities||snap.capabilities.canPersist!==false)
      function message(e){return e.localKey?t(e.localKey):e.message||t('requestFailed')}
      function adopt(data,compare){
        var next=Object.assign({},snapRef.current||{},data)
        delete next.server
        delete next.persisted
        delete next.probe
        delete next.preview
        delete next.previewRevision
        delete next.imported
        delete next.paste
        delete next.authorizationUrl
        delete next.revocation
        if(!Array.isArray(next.discovered))next.discovered=[]
        if(!Array.isArray(next.sources))next.sources=[]
        if(!Array.isArray(next.scanWarnings))next.scanWarnings=[]
        if(!Array.isArray(next.configurationErrors))next.configurationErrors=[]
        if(!Array.isArray(next.lifecycleErrors))next.lifecycleErrors=[]
        if(compare&&JSON.stringify(next)===JSON.stringify(snapRef.current))return
        snapRef.current=next;setSnap(next)
      }
      function read(manual){
        var c=control.current
        if(c.mutation||c.reading||!c.alive)return
        var controller=new AbortController(),epoch=c.epoch
        c.reading=controller
        if(manual)setBusy('refresh')
        return request('dsh-mcp-manager/snapshot',null,controller.signal,c.etag).then(function(result){
          if(!c.alive||epoch!==c.epoch)return
          if(result.data){adopt(result.data,!result.etag);c.etag=result.etag}
          setReadError('')
        }).catch(function(e){if(c.alive&&epoch===c.epoch&&!controller.signal.aborted)setReadError(message(e))}).finally(function(){
          if(c.reading===controller)c.reading=null
          if(c.alive&&manual)setBusy(function(value){return value==='refresh'?'':value})
        })
      }
      function act(body,tag,onSuccess,onFailure){
        var c=control.current
        if(c.mutation||!c.alive)return
        var writes=['add','add_many','update','enable','disable','remove','import_many','sync_plugin'].includes(body.action)
        if(writes&&!canMutate){setError(t('persistenceUnavailable'));return}
        c.mutation=true;c.epoch++;c.etag=''
        if(c.reading){c.reading.abort();c.reading=null}
        var controller=new AbortController(),epoch=c.epoch;c.action=controller
        setBusy(tag);setError('');setNotice('')
        return request('dsh-mcp-manager/action',body,controller.signal).then(function(result){
          if(!c.alive||epoch!==c.epoch)return
          var data=result.data
          adopt(data)
          if(writes&&data.persisted===false){setError(t('persistenceUnavailable'));return}
          if(onSuccess)onSuccess(data)
        }).catch(function(e){
          if(!c.alive||epoch!==c.epoch||controller.signal.aborted)return
          if(e.persisted&&onSuccess)onSuccess()
          else if(onFailure)onFailure(e)
          setError(message(e))
        }).finally(function(){
          if(c.action===controller)c.action=null
          c.mutation=false
          if(c.alive){setBusy('');read(false)}
        })
      }
      useEffect(function(){
        var c=control.current;c.alive=true;read(false)
        var timer=setInterval(function(){if(document.visibilityState!=='hidden')read(false)},4000)
        var visibility=function(){if(document.visibilityState==='visible')read(false)}
        document.addEventListener('visibilitychange',visibility)
        return function(){c.alive=false;c.epoch++;if(c.reading)c.reading.abort();if(c.action)c.action.abort();c.reading=null;closePendingPopup();clearInterval(timer);document.removeEventListener('visibilitychange',visibility)}
      },[])
      useEffect(function(){
        if(!sheet)return
        var root=dialogRef.current
        if(!root)return
        if(!focusReturn.current)focusReturn.current=document.activeElement
        var focusables=function(){return Array.from(root.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href],summary,[tabindex="0"]')).filter(function(node){return node.getClientRects().length>0})}
        var first=root.querySelector('input:not([disabled]),textarea:not([disabled])')||focusables()[0]
        if(first)first.focus()
        var onKey=function(e){
          if(e.key==='Escape'&&!control.current.mutation){e.preventDefault();closeSheet()}
          if(e.key==='Tab'){
            var list=focusables(),index=list.indexOf(document.activeElement)
            if(!list.length){e.preventDefault();return}
            if(index<0){e.preventDefault();list[e.shiftKey?list.length-1:0].focus()}
            else if(e.shiftKey&&index===0){e.preventDefault();list[list.length-1].focus()}
            else if(!e.shiftKey&&index===list.length-1){e.preventDefault();list[0].focus()}
          }
        }
        document.addEventListener('keydown',onKey)
        return function(){
          document.removeEventListener('keydown',onKey)
          if(!sheetRef.current){var previous=focusReturn.current;focusReturn.current=null;if(previous&&previous.isConnected)previous.focus()}
        }
      },[sheet])
      useEffect(function(){
        function dismiss(e){document.querySelectorAll('.mcp-manager details.mcp-menu[open]').forEach(function(menu){if(!menu.contains(e.target))menu.open=false})}
        function escape(e){if(e.key==='Escape')document.querySelectorAll('.mcp-manager details.mcp-menu[open]').forEach(function(menu){menu.open=false})}
        document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',escape)
        return function(){document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape)}
      },[])
      function closeSheet(force){
        if(control.current.mutation&&force!==true)return
        setSheet(null);resetForm()
      }
      function resetForm(){
        setName('');setLabel('');setUrl('');setHeaders('');setCommand('npx');setArgs('[]');setToken('');setPath('');setCwd('');setEnvText('');setReplaceSecrets(false);setReplaceRedacted([]);setFormError('')
        setActivationMode('always');setAuthMode('manual');setOauthClientId('');setCallbackUrl('');setToolScope('all');setAllowText('');setDenyText('');setProbeResult(null);setPickedTool('')
        setEditorView('form');setJsonDraft('');setSecretInputMode('raw');setKvRows([{key:'',value:''}]);setKvReveal({});setPasteInput('');setPasteBanner('')
      }
      function openForm(mode,item,custom){
        resetForm();setError('')
        var preset=item&&(mode==='cloud'?item.cloud:item.local)
        setName(item?item.id:'');setLabel(item?item.name:'')
        setUrl(preset&&preset.url||'');setCommand(preset&&preset.command||'npx')
        setArgs(JSON.stringify(preset&&preset.args||[],null,2))
        setSheet({type:'form',mode:mode,item:item||null,custom:!!custom})
      }
      function openEdit(server,fromProbe){
        resetForm();setError('')
        var hidden=server.redactedFields||[]
        setName(server.serverName);setLabel(hidden.includes('label')?'':server.label||server.serverName)
        setUrl(hidden.includes('url')?'':server.url||'')
        setCommand(hidden.includes('command')?'':server.command||'')
        setArgs(hidden.includes('args')?'':JSON.stringify(server.args||[],null,2))
        setCwd(hidden.includes('cwd')?'':server.cwd||'')
        setActivationMode(server.activationMode||'always')
        setAuthMode(server.authMode||'manual');setOauthClientId(hidden.includes('oauthClientId')?'':server.oauthClientId||'')
        setToolScope(Array.isArray(server.enabledTools)?'selected':'all')
        setAllowText(hidden.includes('enabledTools')?'':(server.enabledTools||[]).join('\n'))
        setDenyText(hidden.includes('disabledTools')?'':(server.disabledTools||[]).join('\n'))
        if(fromProbe)setProbeResult(fromProbe)
        setSheet({type:'form',mode:server.transport==='stdio'?'local':'cloud',server:server,custom:true,showPolicy:!!fromProbe})
      }
      function applyRecognizedPaste(rawText){
        setFormError('')
        var existing=(snapRef.current&&snapRef.current.servers||[]).map(function(s){return s.serverName})
        var parsed=recognizePaste(rawText,existing)
        if(!parsed||!parsed.ok){setFormError(t('smartPasteError'));return false}
        setPasteInput('')
        if(parsed.items.length===1){
          var item=parsed.items[0]
          resetForm()
          setName(item.serverName);setLabel(item.label||item.serverName)
          setActivationMode('on_demand')
          if(item.transport==='streamable-http'){
            setUrl(item.url||'')
            setAuthMode(item.authMode==='oauth'?'oauth':'manual')
            setOauthClientId(item.oauthClientId||'')
            var hLines=Object.entries(item.headers||{}).map(function(kv){return kv[0]+': '+kv[1]}).join('\n')
            setHeaders(hLines)
            setPasteBanner(t('smartPasteRecognized'))
            setSheet({type:'form',mode:'cloud',item:null,custom:true})
          }else{
            setCommand(item.command||'npx')
            setArgs(JSON.stringify(item.args||[],null,2))
            setCwd(item.cwd||'')
            var eLines=Object.entries(item.env||{}).map(function(kv){return kv[0]+'='+kv[1]}).join('\n')
            setEnvText(eLines)
            setPasteBanner(t('smartPasteRecognized'))
            setSheet({type:'form',mode:'local',item:null,custom:true})
          }
          if(Array.isArray(item.enabledTools)){setToolScope('selected');setAllowText(item.enabledTools.join('\n'))}
          if(Array.isArray(item.disabledTools)&&item.disabledTools.length)setDenyText(item.disabledTools.join('\n'))
          return true
        }
        setActivationMode('on_demand')
        setSheet({type:'paste-batch',items:parsed.items.map(function(it,idx){return Object.assign({include:true,key:'paste-'+idx},it)})})
        return true
      }
      function switchFormView(next){
        if(next===editorView||!sheet||sheet.type!=='form')return
        setFormError('')
        if(next==='json'){
          try{
            var mergedHeaders=sheet.mode==='cloud'&&authMode!=='oauth'?tokenHeaders(parseHeaders(headers),sheet.item&&sheet.item.cloud&&sheet.item.cloud.tokenHeader||'Authorization',token.trim()):{}
            var spec=sheet.mode==='cloud'
              ?Object.assign({transport:'streamable-http',url:url.trim()},authMode==='oauth'?{authMode:'oauth',oauthClientId:oauthClientId.trim()||undefined}:{headers:mergedHeaders})
              :Object.assign({transport:'stdio',command:command.trim(),args:parseArgs(args)},cwd.trim()?{cwd:cwd.trim()}:{},{env:parseEnv(envText)})
            if(sheet.mode==='cloud'&&token.trim()){setToken('');setHeaders(Object.entries(mergedHeaders).map(function(kv){return kv[0]+': '+kv[1]}).join('\n'))}
            setJsonDraft(JSON.stringify(spec,null,2))
            setEditorView('json')
          }catch(e){setFormError(message(e))}
          return
        }
        var obj=stripJsonComments(jsonDraft)
        var norm=normalizePastedSpec(obj)
        if(!norm){setFormError(t('smartPasteError'));return}
        if(norm.transport==='streamable-http'){
          setUrl(norm.url||'')
          if(norm.headers)setHeaders(Object.entries(norm.headers).map(function(kv){return kv[0]+': '+kv[1]}).join('\n'))
          setSheet(Object.assign({},sheet,{mode:'cloud'}))
        }else{
          setCommand(norm.command||'')
          setArgs(JSON.stringify(norm.args||[],null,2))
          setCwd(norm.cwd||'')
          if(norm.env)setEnvText(Object.entries(norm.env).map(function(kv){return kv[0]+'='+kv[1]}).join('\n'))
          setSheet(Object.assign({},sheet,{mode:'local'}))
        }
        setSecretInputMode('raw')
        setEditorView('form')
      }
      function toggleSecretMode(nextMode,isCloud){
        if(nextMode===secretInputMode)return
        var sep=isCloud?':':'='
        if(nextMode==='kv'){
          setKvRows(textToKvRows(isCloud?headers:envText,sep))
          setKvReveal({})
          setSecretInputMode('kv')
        }else{
          ;(isCloud?setHeaders:setEnvText)(kvRowsToText(kvRows,sep))
          setSecretInputMode('raw')
        }
      }
      function updateKv(index,field,val,isCloud){
        var sep=isCloud?':':'='
        setKvRows(function(prev){
          var next=prev.map(function(row,i){return i===index?Object.assign({},row,field==='key'?{key:val}:{value:val}):row})
          ;(isCloud?setHeaders:setEnvText)(kvRowsToText(next,sep))
          return next
        })
      }
      function addKv(isCloud){
        setKvRows(function(prev){return prev.concat({key:'',value:''})})
      }
      function removeKv(index,isCloud){
        var sep=isCloud?':':'='
        setKvRows(function(prev){
          var next=prev.filter(function(_,i){return i!==index})
          if(!next.length)next=[{key:'',value:''}]
          ;(isCloud?setHeaders:setEnvText)(kvRowsToText(next,sep))
          return next
        })
        setKvReveal({})
      }
      function changeSearch(value){setSearch(value);setConfiguredPage(0);setDiscoveredPage(0)}
      function added(data){
        closeSheet(true);changeSearch('');setStatusFilter('all');setTransportFilter('all');setTab('connected')
        if(data&&data.server){
          var index=data.servers.findIndex(function(server){return server.id===data.server.id})
          if(index>=0)setConfiguredPage(Math.floor(index/PAGE_SIZE))
        }
      }
      function scan(){changeSearch('');setSourceFilter('all');setSelectedKeys([]);setTab('public');act({action:'discover'},'scan')}
      function openChoose(item){setError('');setSheet({type:'choose',item:item})}
      function afterChoose(mode){
        var item=sheet&&sheet.item,preset=item&&(mode==='cloud'?item.cloud:item.local)
        if(!preset||busy)return
        openForm(mode,item,false)
      }
      function connectionLocked(key){return !!(sheet&&sheet.server&&(sheet.server.redactedFields||[]).includes(key)&&!replaceRedacted.includes(key))}
      function submit(e){
        e.preventDefault();setFormError('')
        if(control.current.mutation||!sheet)return
        var activeUrl=url,activeHeaders=headers,activeCommand=command,activeArgs=args,activeCwd=cwd,activeEnv=envText,activeMode=sheet.mode
        if(editorView==='json'){
          var parsedJson=normalizePastedSpec(stripJsonComments(jsonDraft))
          if(!parsedJson){setFormError(t('smartPasteError'));return}
          activeMode=parsedJson.transport==='streamable-http'?'cloud':'local'
          if(activeMode==='cloud'){
            activeUrl=parsedJson.url||''
            activeHeaders=Object.entries(parsedJson.headers||{}).map(function(kv){return kv[0]+': '+kv[1]}).join('\n')
          }else{
            activeCommand=parsedJson.command||''
            activeArgs=JSON.stringify(parsedJson.args||[])
            activeCwd=parsedJson.cwd||''
            activeEnv=Object.entries(parsedJson.env||{}).map(function(kv){return kv[0]+'='+kv[1]}).join('\n')
          }
        }
        var n=name.trim(),editing=sheet.server,original=editing||{},patch={}
        function changed(key,value,initial){
          if(!editing)return true
          if((original.redactedFields||[]).includes(key))return replaceRedacted.includes(key)
          return value!==initial
        }
        if(changed('serverName',n,original.serverName)){
          if(!/^[A-Za-z0-9_-]{1,32}$/.test(n)){setFormError(t('nameError'));return}
          if(snapRef.current&&snapRef.current.servers.some(function(s){return s.serverName===n&&s.id!==original.id})){setFormError(t('duplicate'));return}
          patch.serverName=n
        }
        try{
          var secretsAllowed=!editing||replaceSecrets
          var preset=sheet.item&&(activeMode==='cloud'?sheet.item.cloud:sheet.item.local)
          if(sheet.item&&isOffered(sheet.item,snapRef.current.servers))throw localError('duplicate')
          if(activationMode!==(original.activationMode||'always'))patch.activationMode=activationMode
          var allowed=toolScope==='selected'?parseToolList(allowText):null,denied=parseToolList(denyText)
          var hiddenPolicy=original.redactedFields||[]
          if(!connectionLocked('enabledTools')&&(hiddenPolicy.includes('enabledTools')||JSON.stringify(allowed)!==JSON.stringify(original.enabledTools??null)))patch.enabledTools=allowed
          if(!connectionLocked('disabledTools')&&(hiddenPolicy.includes('disabledTools')||JSON.stringify(denied)!==JSON.stringify(original.disabledTools||[])))patch.disabledTools=denied
          if(changed('label',label,original.label||original.serverName))patch.label=label.trim()||n
          if(activeMode==='cloud'){
            if(authMode!==(original.authMode||'manual'))patch.authMode=authMode
            var clientId=authMode==='oauth'?oauthClientId.trim():''
            if(!connectionLocked('oauthClientId')&&(clientId!==(original.oauthClientId||'')||replaceRedacted.includes('oauthClientId')))patch.oauthClientId=clientId
            if(changed('url',activeUrl,original.url)){var parsed=new URL(activeUrl.trim());if(!/^https?:$/.test(parsed.protocol)||/[\u0000-\u0020\u007f]/.test(activeUrl.trim()))throw localError('urlError');patch.url=activeUrl.trim()}
            if(authMode==='oauth'&&!connectionLocked('url')&&!secureOAuthUrl(new URL(activeUrl.trim())))throw localError('oauthUrlError')
            if(secretsAllowed)patch.headers=tokenHeaders(parseHeaders(activeHeaders),preset&&preset.tokenHeader||'Authorization',authMode==='oauth'?'':token.trim())
            var headerKeys=secretsAllowed?Object.keys(patch.headers):original.headerKeys||[]
            if(authMode==='oauth'&&headerKeys.some(function(key){return key.toLowerCase()==='authorization'}))throw localError('oauthHeaderConflict')
          }else{
            if(changed('command',activeCommand,original.command)){if(!activeCommand.trim())throw localError('commandError');patch.command=activeCommand.trim()}
            if(!connectionLocked('args')){
              var nextArgs=parseArgs(activeArgs)
              if(changed('args',JSON.stringify(nextArgs),JSON.stringify(original.args||[])))patch.args=nextArgs
            }
            if(changed('cwd',activeCwd,original.cwd||''))patch.cwd=activeCwd.trim()
            if(secretsAllowed)patch.env=parseEnv(activeEnv)
            if(preset&&preset.envKey&&token.trim()){
              if(Object.hasOwn(patch.env,preset.envKey))throw localError('tokenConflict')
              patch.env[preset.envKey]=token.trim()
            }
            if(preset&&preset.extraArg){
              if(!path.trim())throw localError('pathError')
              patch.args.push(path.trim())
            }
          }
          if(editing){
            var recordKey=activeMode==='cloud'?'headers':'env'
            if(replaceSecrets&&Object.keys(patch[recordKey]).length===0){
              var latest=snapRef.current.servers.find(function(server){return server.id===editing.id})||editing
              var savedKeys=activeMode==='cloud'?latest.headerKeys:latest.envKeys
              if(!(savedKeys||[]).length)delete patch[recordKey]
              else if(!window.confirm(t('clearSecrets')))return
            }
            if(!Object.keys(patch).length){closeSheet();return}
            act({action:'update',id:editing.id,patch:patch},'save',function(){closeSheet(true)})
          }else{
            act(Object.assign({action:'add',kind:activeMode==='cloud'?'remote':'local',transport:activeMode==='cloud'?'streamable-http':'stdio',enabled:true},patch),'add',added)
          }
        }catch(e){setFormError(e.localKey?message(e):activeMode==='cloud'?t('urlError'):message(e))}
      }
      function confirmPasteBatch(){
        if(!sheet||sheet.type!=='paste-batch')return
        var chosen=sheet.items.filter(function(it){return it.include}).map(function(it){
          var payload={serverName:it.serverName,label:it.label,kind:it.kind,transport:it.transport,enabled:it.enabled!==false,activationMode:activationMode}
          if(it.transport==='streamable-http'){payload.url=it.url;if(it.headers)payload.headers=it.headers;if(it.authMode)payload.authMode=it.authMode;if(it.oauthClientId)payload.oauthClientId=it.oauthClientId}
          else{payload.command=it.command;payload.args=it.args||[];if(it.cwd)payload.cwd=it.cwd;if(it.env)payload.env=it.env}
          if(Array.isArray(it.enabledTools))payload.enabledTools=it.enabledTools
          if(Array.isArray(it.disabledTools))payload.disabledTools=it.disabledTools
          return payload
        })
        if(!chosen.length)return
        act({action:'add_many',servers:chosen,activationMode:activationMode},'add_many',added)
      }
      function btn(text,fn,options){options=options||{};return h('button',{key:options.key||text,type:'button',className:'mcp-button'+(options.small?' mcp-button-sm':'')+(options.primary?' mcp-primary':'')+(options.danger?' mcp-danger':''),disabled:!!(busy||options.disabled||options.mutation&&!canMutate),onClick:fn},text)}
      function feedback(text,onDismiss,info){return text?h('div',{className:'mcp-alert mcp-feedback'+(info?' mcp-alert-info':' mcp-alert-error'),role:info?'status':'alert'},h('span',null,text),onDismiss?h('button',{type:'button',className:'mcp-icon-button','aria-label':t(info?'close':'closeError'),onClick:onDismiss},h(SvgGlyph,{name:'close',size:14})):null):null}
      function copyTextSafe(value,idKey,noticeKey){
        try{
          if(typeof navigator!=='undefined'&&navigator.clipboard&&navigator.clipboard.writeText){
            navigator.clipboard.writeText(value).then(function(){
              if(!control.current.alive)return
              setCopiedId(idKey)
              setTimeout(function(){if(control.current.alive)setCopiedId(function(cur){return cur===idKey?'':cur})},1800)
            }).catch(function(){})
            return
          }
        }catch(_){}
        if(noticeKey)setNotice(t(noticeKey))
      }
      function testConnection(server,insideForm){
        setProbeResult(null);setPickedTool('')
        if(!insideForm)setSheet({type:'probe',server:server})
        act({action:'probe',id:server.id},'probe',function(data){
          var result=data&&data.probe
          if(!result||typeof result.ok!=='boolean'){setError(t('invalidSnapshot'));return}
          setProbeResult(result)
        })
      }
      function previewImport(keys,refresh,requestedMode){
        if(!keys.length||keys.length>100){setError(t('invalidSelection'));return}
        var mode=requestedMode||(refresh?activationMode:'on_demand')
        setActivationMode(mode)
        if(refresh)setSheet(Object.assign({},sheet,{stale:true}))
        act({action:'preview_import',keys:keys,activationMode:mode},'preview',function(data){
          var rows=data&&data.preview,revision=data&&data.previewRevision
          if(typeof revision!=='string'||!revision||!Array.isArray(rows)||rows.length!==keys.length||
            rows.some(function(row,index){return !row||row.key!==keys[index]||!['ready','duplicate','blocked'].includes(row.status)})){
            setError(t('invalidSnapshot'));return
          }
          setSheet({type:'preview',keys:keys.slice(),rows:rows,revision:revision,importMode:mode,stale:false})
        })
      }
      function previewPluginSync(key){
        act({action:'preview_sync',key:key},'preview_sync',function(data){
          var rows=data&&data.preview,revision=data&&data.previewRevision
          if(typeof revision!=='string'||!revision||!Array.isArray(rows)||rows.length!==1){setError(t('invalidSnapshot'));return}
          setSheet({type:'sync',key:key,rows:rows,revision:revision,stale:false})
        })
      }
      function confirmPluginSync(){
        if(!sheet||sheet.type!=='sync'||sheet.stale||sheet.rows[0]?.status!=='ready')return
        act({action:'sync_plugin',key:sheet.key,previewRevision:sheet.revision},'sync_plugin',
          function(data){added(data)},
          function(){setSheet(Object.assign({},sheet,{stale:true}))})
      }
      function confirmImport(){
        if(!sheet||sheet.type!=='preview'||sheet.stale||sheet.rows.some(function(row){return row.status!=='ready'}))return
        act({action:'import_many',keys:sheet.keys,activationMode:sheet.importMode,previewRevision:sheet.revision},'import_many',
          function(data){setSelectedKeys([]);added(data)},
          function(error){if(!error.localKey||['previewChanged','actionTimeout','importBlocked'].includes(error.localKey))setSheet(Object.assign({},sheet,{stale:true}))})
      }
      function chooseImport(key,checked){
        setSelectedKeys(function(previous){return checked?(previous.length<100?Array.from(new Set(previous.concat(key))):previous):previous.filter(function(value){return value!==key})})
      }
      function oauthStatus(s){return s?.oauth?.status||'unavailable'}
      function oauthLabel(s){
        var labels={signed_out:'oauthSignedOut',pending:'oauthPending',authorized:'oauthAuthorized',reauth_required:'oauthRequired'}
        return t(labels[oauthStatus(s)]||'oauthUnavailable')
      }
      function closePendingPopup(){
        var popup=pendingPopup.current;pendingPopup.current=null
        try{if(popup&&!popup.closed&&popup.location.href==='about:blank')popup.close()}catch(_){}
      }
      function oauthProgress(s){
        setCallbackUrl('');setError('');setSheet({type:'oauth',server:s})
      }
      function startOAuth(s){
        if(!control.current.alive||control.current.mutation)return
        oauthProgress(s)
        try{
          var popup=window.open?.('about:blank','_blank')
          if(popup){pendingPopup.current=popup;popup.opener=null;popup.document.body.textContent=t('oauthOpening')}
        }catch(_){closePendingPopup()}
        act({action:'oauth_start',id:s.id},'oauth_start',function(data){
          var url
          try{
            url=new URL(data.authorizationUrl)
            if(!secureOAuthUrl(url))throw localError('oauthInvalidLink')
          }catch(_){closePendingPopup();setError(t('oauthInvalidLink'));return}
          var fallback=url.href,tab=pendingPopup.current
          try{
            if(tab&&!tab.closed&&tab.location.href==='about:blank'){
              var link=tab.document.createElement('a')
              link.href=url.href;link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';link.target='_self'
              tab.document.body.appendChild(link);link.click();fallback=undefined
            }
          }catch(_){closePendingPopup()}
          pendingPopup.current=null
          setSheet({type:'oauth',server:s,authorizationUrl:fallback})
        },closePendingPopup)
      }
      function oauthMenu(s){
        if(s.transport!=='streamable-http'||s.authMode!=='oauth')return null
        var status=oauthStatus(s),pending=status==='pending',hasGrant=status==='authorized'||status==='reauth_required'
        return [h('button',{key:'authorize',type:'button',disabled:!!busy||status==='unavailable',onClick:function(e){
          e.currentTarget.closest('details').open=false;if(pending)oauthProgress(s);else startOAuth(s)
        }},t(pending?'oauthContinue':hasGrant?'oauthReauthorize':'oauthAuthorize')),
        pending||hasGrant?h('button',{key:'disconnect',type:'button',disabled:!!busy,onClick:function(e){
          e.currentTarget.closest('details').open=false;setError('');setSheet({type:'disconnect',server:s})
        }},t('oauthDisconnect')):null]
      }
      function actionMenu(s){return h('details',{className:'mcp-menu mcp-card-action'},
        h('summary',{'aria-label':t('actions')+' '+(s.label||s.serverName)},h(SvgGlyph,{name:'more',size:16})),
        h('div',{className:'mcp-menu-panel'},
          h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(e){e.currentTarget.closest('details').open=false;openEdit(s)}},t('edit')),
          h('button',{type:'button',disabled:!!busy||snap.capabilities?.canProbe===false,onClick:function(e){e.currentTarget.closest('details').open=false;testConnection(s,false)}},t('probe')),
          s.enabled?h('button',{type:'button',disabled:!!busy||snap.capabilities?.canConnect===false||(s.authMode==='oauth'&&oauthStatus(s)!=='authorized'),onClick:function(e){
            e.currentTarget.closest('details').open=false;act({action:'restart',id:s.id},s.id)
          }},t('restart')):null,
          oauthMenu(s),
          s.activationMode==='on_demand'&&s.enabled?h('button',{type:'button',disabled:!!busy||(!s.demandActive&&snap.capabilities?.canConnect===false),onClick:function(e){
            e.currentTarget.closest('details').open=false;act({action:s.demandActive?'release':'activate',id:s.id},s.id)
          }},t(s.demandActive?'release':'activate')):null,
          h('div',{className:'mcp-menu-sep','aria-hidden':true}),
          h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(e){e.currentTarget.closest('details').open=false;act({action:s.enabled?'disable':'enable',id:s.id},s.id)}},s.enabled?t('disable'):t('enable')),
          h('button',{type:'button',className:'mcp-danger',disabled:!!busy||!canMutate,onClick:function(e){e.currentTarget.closest('details').open=false;setError('');setSheet({type:'remove',server:s})}},t('remove'))))}
      function detail(label,value){return value?h('div',{className:'mcp-detail',key:label},h('strong',null,label),h('code',null,value)):null}
      function statusOf(s){var status=s.status==='connected'?'tools_registered':s.status;return ['tools_registered','ready','connecting','reconnecting','waiting_credentials','error','disabled','idle','standby'].includes(status)?status:'idle'}
      function statusGroup(s){
        var status=statusOf(s)
        if(status==='tools_registered'||status==='ready')return 'ready'
        if(status==='error'||status==='waiting_credentials')return 'attention'
        if(status==='connecting'||status==='reconnecting')return 'pending'
        return status
      }
      function statusNode(s){var status=statusOf(s);return h('span',{className:'mcp-status mcp-'+status,title:t('statusHint')},h('span',{className:'mcp-dot'}),t(status))}
      function card(s){
        var local=s.transport==='stdio',address=local?[s.command].concat(s.args||[]).join(' '):s.url
        var displayLabel=s.label||s.serverName,showSlug=s.label&&s.label!==s.serverName
        return h('article',{className:'mcp-card'+(s.enabled===false?' mcp-card-disabled':''),key:s.id},h('div',{className:'mcp-card-top'},
        h('div',{className:'mcp-card-icon','aria-hidden':true},h(ServerIcon,{server:s})),
        h('div',{className:'mcp-card-body'},
          h('div',{className:'mcp-card-title-row'},
            h('div',{className:'mcp-card-name',title:displayLabel},displayLabel),
            showSlug?h('span',{className:'mcp-card-slug',title:s.serverName},s.serverName):null),
          h('div',{className:'mcp-address',title:address},address),
          h('div',{className:'mcp-meta'},
            statusNode(s),
            h('span',{className:'mcp-chip'},t(local?'local':'remote')),
            s.activationMode==='on_demand'?h('span',{className:'mcp-chip'},s.demandActive?(s.demandCalls?t('activeCalls')+' ('+s.demandCalls+')':t('leaseActive')):t('on_demand')):null,
            h('span',{className:'mcp-chip'},t('tools')+': '+(s.tools||[]).length),
            s.authMode==='oauth'?h('span',{className:'mcp-chip'},'OAuth · '+oauthLabel(s)):null),
          s.authMode==='oauth'&&oauthStatus(s)==='pending'?h('div',{className:'mcp-quick-row'},btn(t('pasteCallback'),function(){oauthProgress(s)},{small:true})):null,
          s.error&&['error','reconnecting','waiting_credentials'].includes(s.status)?h('div',{className:s.status==='error'?'mcp-error-text':'mcp-detail',role:s.status==='error'?'alert':'status'},s.error):null,
          h(RecordDetails,{label:t('details'),content:function(){return [
            h('div',{className:'mcp-detail-actions',key:'actions'},
              btn(copiedId===s.id?t('copiedConfig'):t('copyConfig'),function(){copyTextSafe(formatSafeSnippet(s),s.id,'copiedConfig')},{small:true,key:'copy-'+s.id})),
            detail(t('name'),s.serverName),detail(t(local?'command':'url'),local?s.command:s.url),
            local&&(s.args||[]).length?detail(t('args'),JSON.stringify(s.args)):null,
            detail(t('activationMode'),t(s.activationMode==='on_demand'?'on_demand':'always')),
            Array.isArray(s.enabledTools)?detail(t('enabledTools'),JSON.stringify(s.enabledTools)):null,
            (s.disabledTools||[]).length?detail(t('disabledTools'),JSON.stringify(s.disabledTools)):null,
            detail(t('source'),s.source),detail(t('location'),s.sourcePath),detail(t('cwd'),s.cwd),
            detail(t('envKeys'),(s.envKeys||[]).join(', ')),detail(t('headerKeys'),(s.headerKeys||[]).join(', ')),
            (s.tools||[]).length?h('ul',{className:'mcp-tool-list',key:'tools','aria-label':t('tools')},s.tools.map(function(tool){
              var shortName=shortToolName(tool,s.serverName)
              return h('li',{key:tool,title:tool},h('code',null,shortName))
            })):null
          ]}})),
        h('div',{className:'mcp-card-controls'},
          s.activationMode==='on_demand'&&s.enabled?h('button',{type:'button',className:'mcp-icon-button',title:t(s.demandActive?'release':'activate'),'aria-label':t(s.demandActive?'release':'activate')+' '+displayLabel,disabled:!!busy||(!s.demandActive&&snap.capabilities?.canConnect===false),onClick:function(){act({action:s.demandActive?'release':'activate',id:s.id},s.id)}},h(SvgGlyph,{name:s.demandActive?'stop':'play',size:14})):null,
          h('button',{type:'button',role:'switch',className:'mcp-switch','aria-checked':s.enabled!==false,'aria-label':t('toggleServer')+' '+displayLabel,title:t(s.enabled?'disable':'enable'),disabled:!!busy||!canMutate,onClick:function(){act({action:s.enabled?'disable':'enable',id:s.id},s.id)}},h('span',{className:'mcp-switch-thumb'})),
          actionMenu(s))))}
      function offerCard(item){
        var configured=servers.find(function(s){return s.serverName===item.id||s.label===item.name})
        return h('article',{className:'mcp-card',key:item.id},h('div',{className:'mcp-card-top'},
          h('div',{className:'mcp-card-icon','aria-hidden':true},h(ServerIcon,{server:{serverName:item.id,name:item.name,command:item.local&&item.local.command,args:item.local&&item.local.args}})),
          h('div',{className:'mcp-card-body'},h('div',{className:'mcp-card-name'},item.name),h('div',{className:'mcp-card-desc'},t('cloud')===zh.cloud?item.descZh:item.descEn),configured?h('div',{className:'mcp-meta'},statusNode(configured)):null),
          configured?actionMenu(configured):h('button',{type:'button',className:'mcp-icon-button mcp-card-action mcp-import',disabled:!!busy||!canMutate,'aria-label':t('addShort')+' '+item.name,onClick:function(){openChoose(item)}},'+')))
      }
      function pluginComparison(row){
        const update=row.pluginUpdate
        if(!update)return null
        const display=value=>value===null?t('unrestrictedValue'):Array.isArray(value)?JSON.stringify(value):String(value||'—')
        return h('div',{className:'mcp-preview-comparison',key:'comparison'},
          detail(t('savedVersion'),update.previousVersion),detail(t('scannedVersion'),update.currentVersion),
          (update.changes||[]).map(change=>h('div',{key:change.field},h('strong',null,t(change.field)),
            detail(t('savedValue'),display(change.previous)),detail(t('incomingValue'),display(change.current)))))
      }
      function discoveredCard(d){
        var changed=d.pluginUpdate&&(d.pluginUpdate.changes.length||d.pluginUpdate.previousVersion!==d.pluginUpdate.currentVersion)
        var badge=d.importBlock?t('importBlocked'):changed?t('pluginChange'):d.imported?t('imported'):d.alreadyActive?t('active'):d.disabled?t('originalDisabled'):null
        return h('article',{className:'mcp-card',key:d.key},h('div',{className:'mcp-card-top'},
          h('label',{className:'mcp-import-check'},h('input',{type:'checkbox','aria-label':t('selectImport')+' '+d.name,checked:selectedKeys.includes(d.key),disabled:!!busy||selectedKeys.length>=100&&!selectedKeys.includes(d.key),onChange:function(e){chooseImport(d.key,e.target.checked)}})),
          h('div',{className:'mcp-card-body'},h('div',{className:'mcp-card-name'},d.name),
            h('div',{className:'mcp-card-desc'},d.transport==='stdio'?[d.command].concat(d.args||[]).join(' '):d.url),
            h('div',{className:'mcp-meta'},h('span',{className:'mcp-chip'},d.source),d.transport?h('span',{className:'mcp-chip'},t(d.transport==='stdio'?'local':'remote')):null),
            h(RecordDetails,{label:t('details'),content:function(){return [
              detail(t(d.transport==='stdio'?'command':'url'),d.transport==='stdio'?d.command:d.url),
              (d.args||[]).length?detail(t('args'),JSON.stringify(d.args)):null,detail(t('location'),d.sourcePath),
              detail(t('envKeys'),(d.envKeys||[]).join(', ')),detail(t('headerKeys'),(d.headerKeys||[]).join(', ')),pluginComparison(d)
            ]}})),
          h('button',{type:'button',className:badge?('mcp-button mcp-badge mcp-card-action'+(changed?' mcp-badge-accent':'')):'mcp-icon-button mcp-card-action mcp-import',disabled:!!busy,
            'aria-label':t(badge?'previewImport':'import')+' '+d.name,title:t('previewImport'),onClick:function(){previewImport([d.key],false)}},badge||'+')))
      }
      function groupedDiscovered(d,index,page){
        const card=discoveredCard(d)
        if(!d.pluginId||page[index-1]?.pluginId===d.pluginId)return card
        return [h('h3',{className:'mcp-source-group',key:'group-'+d.key},d.pluginId+' · '+d.pluginVersion),card]
      }
      var servers=snap&&snap.servers||[],discovered=snap&&snap.discovered||[],q=search.trim().toLocaleLowerCase()
      function matches(values){return !q||values.some(function(value){return typeof value==='string'&&value.toLocaleLowerCase().indexOf(q)>=0})}
      function empty(text,hint,actions){return h('div',{className:'mcp-empty'},h('div',null,text),hint?h('p',{className:'mcp-hint'},hint):null,actions?h('div',{className:'mcp-empty-actions'},actions):null)}
      function section(title,hint,nodes){return h('section',{className:'mcp-section'},h('div',{className:'mcp-section-head'},h('div',null,h('h2',null,title),hint?h('p',{className:'mcp-hint'},hint):null)),h('div',{className:'mcp-list'},nodes))}
      function pagedCards(rows,requested,setPage,renderCard){
        if(rows.length<=PAGE_SIZE)return rows.map(renderCard)
        var last=Math.ceil(rows.length/PAGE_SIZE)-1,page=Math.min(requested,last),start=page*PAGE_SIZE
        var items=rows.slice(start,start+PAGE_SIZE)
        var navigation=h('nav',{className:'mcp-pager',key:'pages','aria-label':t('pages')},
          h('span',{'aria-live':'polite'},(start+1)+'–'+(start+items.length)+' / '+rows.length),
          btn(t('prevPage'),function(){setPage(page-1)},{disabled:page===0}),
          btn(t('nextPage'),function(){setPage(page+1)},{disabled:page===last}))
        return [navigation].concat(items.map(renderCard))
      }
      function publicView(){
        var offers=CATALOG.filter(function(item){return matches([item.name,item.id,item.descZh,item.descEn])})
        var cloudOffers=offers.filter(function(item){return item.cloud}),localOffers=offers.filter(function(item){return item.local})
        var sources=Array.from(new Set(discovered.map(function(d){return d.source}).filter(Boolean)))
        var filteredDiscovered=discovered.filter(function(d){
          return (sourceFilter==='all'||d.source===sourceFilter)&&(!q||matches([d.name,d.source,d.pluginId,d.pluginVersion,d.url,d.command,d.sourcePath])||matches(d.args||[]))
        })
        var scanFirst=busy==='scan'||!!snap.scannedAt
        var sourceBar=sources.length>1?h('div',{className:'mcp-source-pills',key:'sources'},
          h('button',{type:'button',className:'mcp-pill','aria-pressed':sourceFilter==='all',onClick:function(){setSourceFilter('all');setDiscoveredPage(0)}},t('allSources')+' ('+discovered.length+')'),
          sources.map(function(src){
            var cnt=discovered.filter(function(d){return d.source===src}).length
            return h('button',{key:src,type:'button',className:'mcp-pill','aria-pressed':sourceFilter===src,onClick:function(){setSourceFilter(src);setDiscoveredPage(0)}},src+' ('+cnt+')')
          })):null
        var selection=selectedKeys.length?h('div',{className:'mcp-batch-bar',key:'selection'},selectedKeys.length>=100?h('span',{role:'status'},t('selectionLimit')):null,btn(t('clearSelection'),function(){setSelectedKeys([])}),
          btn(t('previewSelection')+' ('+selectedKeys.length+')',function(){previewImport(selectedKeys,false)},{primary:true})):null
        var results=section(t('scanResultsTitle'),snap.scannedAt?t('lastScan')+': '+new Date(snap.scannedAt).toLocaleString():null,[sourceBar,selection,
          busy==='scan'?h('p',{className:'mcp-hint',role:'status'},t('scanning')):!snap.scannedAt?empty(t('neverScanned')):!discovered.length?empty(t('notFound')):!filteredDiscovered.length?empty(t('noResults')):pagedCards(filteredDiscovered,discoveredPage,setDiscoveredPage,groupedDiscovered)])
        return h('div',null,scanFirst?results:null,
          section(t('cloud'),t('offerCloudHint'),cloudOffers.length?cloudOffers.map(offerCard):empty(t('noResults'))),
          section(t('localMode'),t('offerLocalHint'),localOffers.length?localOffers.map(offerCard):empty(t('noResults'))),
          scanFirst?null:results)
      }
      function connectedView(){
        if(!servers.length)return empty(t('configuredEmpty'),t('configuredEmptyHint'),[
          btn(t('addShort'),function(){resetForm();setError('');setSheet({type:'choose-custom'})},{primary:true,mutation:true}),
          btn(t('browseTemplates'),function(){setTab('public')})
        ])
        var filtered=statusFilter==='all'&&transportFilter==='all'&&!q?servers:servers.filter(function(s){
          return (statusFilter==='all'||statusGroup(s)===statusFilter)
            &&(transportFilter==='all'||s.transport===transportFilter)
            &&(!q||matches([s.label,s.serverName,s.url,s.command,s.source,s.sourcePath])||matches(s.args||[])||matches(s.tools||[]))
        })
        return filtered.length?h('section',{className:'mcp-configured','aria-label':t('connectedTab')},
          h('div',{className:'mcp-list'},pagedCards(filtered,configuredPage,setConfiguredPage,card))):empty(t('noResults'),null,
            statusFilter!=='all'||transportFilter!=='all'||q?[btn(t('clearFilter'),function(){setStatusFilter('all');setTransportFilter('all');changeSearch('')})]:null)
      }
      function viewOptions(){
        return h('div',{className:'mcp-view-options'},
          tab==='connected'&&servers.length>1?h('div',{className:'mcp-segmented',role:'group','aria-label':t('transport')},
            [['all','allTransports'],['streamable-http','httpTransport'],['stdio','stdioTransport']].map(function(opt){
              return h('button',{key:opt[0],type:'button',className:'mcp-seg-btn','aria-pressed':transportFilter===opt[0],onClick:function(){setTransportFilter(opt[0]);setConfiguredPage(0)}},t(opt[1]))
            })):null,
          h('label',{className:'mcp-search'},
            h('svg',{width:15,height:15,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.75,'aria-hidden':true},h('circle',{cx:11,cy:11,r:7}),h('path',{d:'m16 16 4 4'})),
            h('input',{type:'search',value:search,onChange:function(e){changeSearch(e.target.value)},placeholder:t('search'),'aria-label':t('search')})),
          tab==='connected'&&servers.length?h('select',{className:'mcp-filter','aria-label':t('statusFilter'),value:statusFilter,onChange:function(e){setStatusFilter(e.target.value);setConfiguredPage(0)}},
            [['all','allStatuses'],['ready','countReady'],['attention','countErrors'],['pending','inProgress'],['standby','standby'],['idle','idle'],['disabled','disabled']].map(function(option){
              return h('option',{key:option[0],value:option[0]},t(option[1]))
            })):null)
      }
      function changeTab(e){
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
        e.preventDefault()
        var next=e.key==='Home'?'connected':e.key==='End'?'public':tab==='public'?'connected':'public'
        setTab(next);var button=e.currentTarget.parentElement.querySelector('#mcp-tab-'+next);if(button)button.focus()
      }
      function selectField(key,value,change,choices,locked){
        return h('label',{className:'mcp-field',key:key},t(key),
          h('select',{value:value,disabled:!!busy||!!locked,onChange:function(e){change(e.target.value)}},choices.map(function(choice){
            return h('option',{key:choice[0],value:choice[0]},choice[1])
          })))
      }
      function activationField(change){
        return selectField('activationMode',activationMode,change,[['always',t('always')],['on_demand',t('on_demand')]])
      }
      function toolTextField(key,value,setter,hint){
        return h('label',{className:'mcp-field',key:key},t(key),
          h('textarea',{value:value,disabled:!!busy||connectionLocked(key),spellCheck:false,onChange:function(e){setter(e.target.value)}}),
          hint?h('small',null,hint):null)
      }
      function renderProbe(result){
        if(!result)return busy==='probe'?h('p',{role:'status'},t('probePending')):null
        var names=Array.isArray(result.toolNames)?result.toolNames:[],info=result.serverInfo
        var stage=result.stage==='connect'?t('probeConnectStage'):result.stage==='list'?t('probeListStage'):result.stage
        return h('div',{className:'mcp-probe-result'},
          h('strong',{role:'status'},t(result.ok?'probeOK':'probeFailed'),typeof result.durationMs==='number'?' · '+result.durationMs+' ms':''),
          info&&typeof info==='object'?detail(t('probeServer'),[info.name,info.version].filter(function(v){return typeof v==='string'}).join(' ')):null,
          !result.ok?detail(t('probeStage'),stage):null,result.error?feedback(result.error):null,
          result.closeConfirmed===false||result.cleanupError!==undefined?feedback(t('cleanupUnconfirmed')+(result.cleanupError?' · '+result.cleanupError:'')):result.closeConfirmed===true?h('small',null,t('cleanupOK')):null,
          h('details',{open:names.length>0&&names.length<=12||undefined},h('summary',null,t('probeTools')+' ('+names.length+')'),
            h('ul',{className:'mcp-tool-list'},names.map(function(name,index){return h('li',{key:index},h('code',null,name))}))),
          result.truncated?h('small',null,t('probeTruncated')):null)
      }
      function appendTool(value,setter){
        if(pickedTool&&!value.split(/\r?\n/).includes(pickedTool))setter(value+(value&&!value.endsWith('\n')?'\n':'')+pickedTool)
      }
      function toggleChipTool(toolName){
        if(toolScope==='selected'&&!connectionLocked('enabledTools')){
          var lines=allowText.split(/\r?\n/).filter(Boolean)
          var next=lines.includes(toolName)?lines.filter(function(x){return x!==toolName}):lines.concat(toolName)
          setAllowText(next.join('\n'))
        }else if(!connectionLocked('disabledTools')){
          var dLines=denyText.split(/\r?\n/).filter(Boolean)
          var dNext=dLines.includes(toolName)?dLines.filter(function(x){return x!==toolName}):dLines.concat(toolName)
          setDenyText(dNext.join('\n'))
        }
      }
      function policyEditor(){
        var probed=probeResult&&Array.isArray(probeResult.toolNames)?probeResult.toolNames:[]
        var liveRaw=sheet.server&&Array.isArray(sheet.server.rawTools)?sheet.server.rawTools:[]
        var names=Array.from(new Set(probed.concat(liveRaw)))
        var allowedSet=new Set(allowText.split(/\r?\n/).filter(Boolean))
        var deniedSet=new Set(denyText.split(/\r?\n/).filter(Boolean))
        return h('details',{className:'mcp-policy',key:'tool-policy',open:sheet.showPolicy||undefined},
          h('summary',null,t('toolPolicy')),
          h('div',{className:'mcp-fields'},
            selectField('toolScope',toolScope,setToolScope,[['all',t('allTools')],['selected',t('selectedTools')]],connectionLocked('enabledTools')),
            toolScope==='selected'?toolTextField('enabledTools',allowText,setAllowText,t('emptyAllowHint')):null,
            toolTextField('disabledTools',denyText,setDenyText,t('toolNamesHint')),
            sheet.server?h('div',null,btn(t('probeSaved'),function(){testConnection(sheet.server,true)},{disabled:snap.capabilities?.canProbe===false}),
              h('p',{className:'mcp-hint'},t('probeHint')),renderProbe(probeResult)):null,
            names.length?h('div',null,
              h('small',{className:'mcp-hint'},t('quickToolsHint')),
              h('div',{className:'mcp-tool-chips'},names.map(function(tName){
                var st=deniedSet.has(tName)?'deny':(toolScope==='selected'&&allowedSet.has(tName))?'allow':'neutral'
                return h('button',{key:'chip-'+tName,type:'button',className:'mcp-tool-chip','data-state':st,disabled:!!busy,onClick:function(){toggleChipTool(tName)}},tName)
              }))):null,
            probed.length?selectField('availableTool',pickedTool,setPickedTool,[['',t('pickTool')]].concat(probed.map(function(name){return [name,name]}))):null,
            probed.length?h('div',{className:'mcp-policy-actions'},
              btn(t('addAllowedTool'),function(){appendTool(allowText,setAllowText)},{disabled:!pickedTool||toolScope!=='selected'||connectionLocked('enabledTools')}),
              btn(t('addBlockedTool'),function(){appendTool(denyText,setDenyText)},{disabled:!pickedTool||connectionLocked('disabledTools')})):null))
      }
      function previewRow(row){
        var reasonKey=ERROR_KEYS[row.reasonCode]||SCAN_KEYS[row.reasonCode]
        return h('li',{key:row.key},h('div',{className:'mcp-preview-heading'},h('strong',null,row.name||row.serverName),
          h('span',null,t(row.status==='ready'?'importReady':row.status==='duplicate'?'importDuplicate':'importBlocked'))),
          row.serverName?detail(t('targetName'),row.serverName):null,
          detail(t('source'),row.source),detail(t('location'),row.sourcePath),
          row.pluginId?detail(t('pluginSource'),row.pluginId+' · '+row.pluginVersion):null,pluginComparison(row),
          row.transport==='stdio'?detail(t('command'),row.command):detail(t('url'),row.url),
          (row.args||[]).length?detail(t('args'),JSON.stringify(row.args)):null,
          detail(t('cwd'),row.cwd),
          (row.envKeys||[]).length?detail(t('envKeys'),row.envKeys.join(', ')):null,
          (row.headerKeys||[]).length?detail(t('headerKeys'),row.headerKeys.join(', ')):null,
          Array.isArray(row.enabledTools)?detail(t('enabledTools'),JSON.stringify(row.enabledTools)):null,
          (row.disabledTools||[]).length?detail(t('disabledTools'),JSON.stringify(row.disabledTools)):null,
          row.reason?h('div',{className:'mcp-detail'},reasonKey?t(reasonKey):row.reason):null)
      }
      function renderPasteBox(){
        return h('div',{className:'mcp-paste-box',key:'smart-paste'},
          h('div',null,h('strong',null,t('smartPasteTitle')),h('p',{className:'mcp-hint'},t('smartPasteHint'))),
          h('textarea',{value:pasteInput,placeholder:t('smartPastePlaceholder'),'aria-label':t('smartPasteTitle'),spellCheck:false,disabled:!!busy||!canMutate,onChange:function(e){setPasteInput(e.target.value)}}),
          formError?h('div',{className:'mcp-error-text',role:'alert'},formError):null,
          h('div',{className:'mcp-paste-actions'},
            btn(t('smartPasteParse'),function(){applyRecognizedPaste(pasteInput)},{primary:true,mutation:true,disabled:!pasteInput.trim()})))
      }
      var modal=null
      if(sheet){
        var isDrawer=['form','preview','sync','paste-batch','probe'].includes(sheet.type)
        var titles={probe:'probe',preview:'previewImport',sync:'syncPlugin','paste-batch':'pasteBatchTitle',remove:'removeTitle',oauth:'oauthAuth',disconnect:'oauthDisconnect'}
        var title=sheet.type==='form'?(sheet.server?t('editTitle'):sheet.custom?(sheet.mode==='cloud'?t('customCloud'):t('customLocal')):sheet.item.name):t(titles[sheet.type]||'chooseTitle')
        var content,footer
        if(sheet.type==='choose'){
          content=h('div',{className:'mcp-dialog-scroll'},h('p',{className:'mcp-hint'},sheet.item.name),h('div',{className:'mcp-choice'},
            h('button',{type:'button',disabled:!!busy||!sheet.item.cloud,onClick:function(){afterChoose('cloud')}},h('strong',null,t('chooseCloud')),h('small',null,sheet.item.cloud?t('chooseCloudHint'):t('unavailable'))),
            h('button',{type:'button',disabled:!!busy||!sheet.item.local,onClick:function(){afterChoose('local')}},h('strong',null,t('chooseLocal')),h('small',null,sheet.item.local?t('chooseLocalHint'):t('unavailable')))))
          footer=btn(t('cancel'),closeSheet)
        }else if(sheet.type==='choose-custom'){
          content=h('div',{className:'mcp-dialog-scroll'},
            h('div',{className:'mcp-choice'},
              h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(){openForm('cloud',null,true)}},h('strong',null,t('customCloud')),h('small',null,t('chooseCloudHint'))),
              h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(){openForm('local',null,true)}},h('strong',null,t('customLocal')),h('small',null,t('chooseLocalHint'))),
              h('button',{type:'button',disabled:!!busy,onClick:function(){closeSheet();scan()}},h('strong',null,t('scan')),h('small',null,t('scanResultsTitle')))),
            renderPasteBox())
          footer=btn(t('cancel'),closeSheet)
        }else if(sheet.type==='paste-batch'){
          var selectedCount=sheet.items.filter(function(it){return it.include}).length
          content=h('div',{className:'mcp-dialog-scroll'},
            h('div',{className:'mcp-fields'},
              activationField(setActivationMode),
              h('ul',{className:'mcp-preview-list'},sheet.items.map(function(it,idx){
                return h('li',{key:it.key},
                  h('label',{className:'mcp-check'},
                    h('input',{type:'checkbox',checked:it.include,disabled:!!busy,onChange:function(e){
                      var chk=e.target.checked
                      setSheet(Object.assign({},sheet,{items:sheet.items.map(function(row,rIdx){return rIdx===idx?Object.assign({},row,{include:chk}):row})}))
                    }}),
                    h('strong',null,it.label||it.serverName),
                    h('span',{className:'mcp-card-slug'},it.serverName)),
                  detail(t(it.transport==='stdio'?'command':'url'),it.transport==='stdio'?[it.command].concat(it.args||[]).join(' '):it.url))
              }))))
          footer=[btn(t('cancel'),closeSheet),btn(t('confirmPasteImport')+' ('+selectedCount+')',confirmPasteBatch,{primary:true,mutation:true,disabled:!selectedCount})]
        }else if(sheet.type==='oauth'){
          var oauthPending=trackedStatus==='pending'
          content=h('div',{className:'mcp-dialog-scroll'},h('div',{className:'mcp-fields'},h('strong',null,sheet.server.label||sheet.server.serverName),h('p',{role:'status'},busy==='oauth_start'?t('oauthOpening'):oauthLabel(oauthTarget)),
            oauthPending&&sheet.authorizationUrl?h('a',{href:sheet.authorizationUrl,target:'_blank',rel:'noopener noreferrer',referrerPolicy:'no-referrer'},t('oauthOpen')):null,
            oauthPending?h('form',{className:'mcp-fields',onSubmit:function(e){
              e.preventDefault();if(!callbackUrl.trim()||control.current.mutation)return
              act({action:'oauth_complete',callbackUrl:callbackUrl.trim()},'oauth_complete');setCallbackUrl('')
            }},h('label',{className:'mcp-field'},t('pasteCallback'),h('input',{type:'password',value:callbackUrl,placeholder:t('callbackUrl'),required:true,
              autoComplete:'off',spellCheck:false,disabled:!!busy,onChange:function(e){setCallbackUrl(e.target.value)}})),
              h('button',{type:'submit',className:'mcp-button',disabled:!!busy||!callbackUrl.trim()},t('completeOAuth'))):null))
          footer=btn(t('close'),closeSheet)
        }else if(sheet.type==='disconnect'){
          content=h('div',{className:'mcp-dialog-scroll'},h('p',null,sheet.server.label||sheet.server.serverName),h('p',{className:'mcp-hint'},t('oauthDisconnectHint')))
          footer=[btn(t('cancel'),closeSheet),btn(t('oauthDisconnect'),function(){
            act({action:'oauth_disconnect',id:sheet.server.id},'oauth_disconnect',function(data){
              if(data?.revocation==='local_only')setNotice(t('oauthLocalOnly'))
              if(data?.revocation==='unconfirmed')setNotice(t('oauthRevokeUnknown'))
              closeSheet(true)
            })
          },{danger:true})]
        }else if(sheet.type==='probe'){
          content=h('div',{className:'mcp-dialog-scroll'},h('p',null,sheet.server.label||sheet.server.serverName),renderProbe(probeResult))
          footer=[btn(t('close'),closeSheet),btn(t('editTools'),function(){
            var current=servers.find(function(row){return row.id===sheet.server.id})
            if(current)openEdit(current,probeResult)
          },{mutation:true,disabled:!probeResult||!servers.some(function(row){return row.id===sheet.server.id})})]
        }else if(sheet.type==='sync'){
          var syncRow=sheet.rows[0]
          content=h('div',{className:'mcp-dialog-scroll'},h('ul',{className:'mcp-preview-list'},sheet.rows.map(previewRow)))
          footer=[btn(t('cancel'),closeSheet),
            sheet.stale?btn(t('refreshPreview'),function(){previewPluginSync(sheet.key)}):null,
            btn(t('syncReady'),confirmPluginSync,{primary:true,mutation:true,disabled:sheet.stale||syncRow?.status!=='ready'})]
        }else if(sheet.type==='preview'){
          var readyKeys=sheet.rows.filter(function(row){return row.status==='ready'}).map(function(row){return row.key})
          var singlePluginChanged=sheet.rows.length===1&&sheet.rows[0].pluginUpdate&&(sheet.rows[0].pluginUpdate.changes.length||sheet.rows[0].pluginUpdate.previousVersion!==sheet.rows[0].pluginUpdate.currentVersion)&&!sheet.rows[0].importBlock
          content=h('div',{className:'mcp-dialog-scroll'},h('div',{className:'mcp-fields'},activationField(function(mode){previewImport(sheet.keys,true,mode)}),
            h('ul',{className:'mcp-preview-list',tabIndex:0,'aria-label':t('previewImport')},sheet.rows.map(previewRow))))
          footer=[btn(t('cancel'),closeSheet),
            singlePluginChanged?btn(t('syncPlugin'),function(){previewPluginSync(sheet.rows[0].key)},{primary:true,mutation:true}):null,
            readyKeys.length&&readyKeys.length!==sheet.keys.length?btn(t('previewReadyOnly'),function(){previewImport(readyKeys,true)}):null,
            sheet.stale?btn(t('refreshPreview'),function(){previewImport(sheet.keys,true)}):null,
            !singlePluginChanged?btn(t('confirmImport'),confirmImport,{primary:true,mutation:true,disabled:sheet.stale||!readyKeys.length||readyKeys.length!==sheet.keys.length}):null]
        }else if(sheet.type==='remove'){
          content=h('div',{className:'mcp-dialog-scroll'},h('p',null,sheet.server.label||sheet.server.serverName),h('p',{className:'mcp-hint'},t('confirmRemove')),h('p',{className:'mcp-hint'},t('removeHint')))
          footer=[btn(t('cancel'),closeSheet),btn(t('remove'),function(){act({action:'remove',id:sheet.server.id},sheet.server.id,function(){closeSheet(true)})},{danger:true,mutation:true})]
        }else if(sheet.type==='form'){
          var editing=!!sheet.server,secretsAllowed=!editing||replaceSecrets,isCloud=sheet.mode==='cloud'
          var redactable=isCloud?{label:setLabel,url:setUrl,oauthClientId:setOauthClientId}:{label:setLabel,command:setCommand,cwd:setCwd,args:setArgs}
          redactable.enabledTools=function(){setAllowText('');setToolScope(Array.isArray(sheet.server.enabledTools)?'selected':'all')}
          redactable.disabledTools=setDenyText
          var hidden=(editing&&sheet.server.redactedFields||[]).filter(function(key){return Object.hasOwn(redactable,key)})
          var fields=[]
          function inputField(key,text,value,setter,options){options=options||{};return h('label',{className:'mcp-field',key:key},text,h('input',Object.assign({value:value,onChange:function(e){setter(e.target.value)},autoComplete:'off',disabled:!!busy||connectionLocked(key)},options)),options.hint?h('small',null,options.hint):null)}
          if(pasteBanner)fields.push(h('div',{className:'mcp-alert mcp-alert-info',key:'paste-ok',role:'status'},pasteBanner))
          if(sheet.custom||!sheet.item)fields.push(inputField('serverName',t('name'),name,setName,{required:true,maxLength:32,hint:t('nameHint')}),inputField('label',t('label')+' ('+t('optional')+')',label,setLabel))
          if(!editing&&sheet.custom){
            fields.push(h('div',{className:'mcp-field-bar',key:'view-switch'},
              h('span',{className:'mcp-hint'},t(isCloud?'chooseCloudHint':'chooseLocalHint')),
              h('div',{className:'mcp-segmented',role:'group'},
                h('button',{type:'button',className:'mcp-seg-btn','aria-pressed':editorView==='form',onClick:function(){switchFormView('form')}},t('formMode')),
                h('button',{type:'button',className:'mcp-seg-btn','aria-pressed':editorView==='json',onClick:function(){switchFormView('json')}},t('jsonMode')))))
          }
          if(hidden.length)fields.push(h('div',{className:'mcp-hint',key:'redacted',role:'group','aria-label':t('redactedHint')},t('redactedHint'),hidden.map(function(key){
            return h('label',{className:'mcp-check',key:key},h('input',{type:'checkbox',checked:replaceRedacted.includes(key),disabled:!!busy,onChange:function(e){
              var checked=e.target.checked
              if(!checked)redactable[key]('')
              setReplaceRedacted(function(previous){return checked?previous.concat(key):previous.filter(function(field){return field!==key})})
            }}),t(key))
          })))
          if(editorView==='json'){
            fields.push(h('label',{className:'mcp-field',key:'json-spec'},'JSON',
              h('textarea',{value:jsonDraft,style:{minHeight:'190px'},spellCheck:false,disabled:!!busy,onChange:function(e){setJsonDraft(e.target.value)}})))
          }else{
            if(isCloud){
              fields.push(inputField('url',t('url'),url,setUrl,{required:!connectionLocked('url'),type:'url'}),
                selectField('authMode',authMode,function(mode){setAuthMode(mode);setToken('')},[['manual',t('manualAuth')],['oauth',t('oauthAuth')]]))
              if(authMode==='oauth')fields.push(inputField('oauthClientId',t('oauthClientId')+' ('+t('optional')+')',oauthClientId,setOauthClientId,{hint:t('oauthClientHint')}))
            }else{
              fields.push(inputField('command',t('command'),command,setCommand,{required:!connectionLocked('command')}),
                h('label',{className:'mcp-field',key:'args'},t('args')+' ('+t('optional')+')',h('textarea',{value:args,onChange:function(e){setArgs(e.target.value)},disabled:!!busy||connectionLocked('args'),spellCheck:false}),h('small',null,t('argsHint'))),
                inputField('cwd',t('cwd')+' ('+t('optional')+')',cwd,setCwd,{hint:t('cwdHint')}))
              if(sheet.item&&sheet.item.local.extraArg)fields.push(inputField('path',t(sheet.item.local.extraArg==='connectionString'?'connectionString':'path'),path,setPath,{required:true,type:sheet.item.local.extraArg==='connectionString'?'password':'text'}))
            }
            if(editing)fields.push(h('div',{className:'mcp-hint',key:'secrets'},t('secretsSaved'),h('label',{className:'mcp-check'},h('input',{type:'checkbox',checked:replaceSecrets,disabled:!!busy,onChange:function(e){setReplaceSecrets(e.target.checked);setHeaders('');setEnvText('');setToken('');setSecretInputMode('raw')}}),t('replaceSecrets')),replaceSecrets?h('small',null,t('replaceSecretsHint')):null))
            if(secretsAllowed){
              if(isCloud?authMode==='manual':sheet.item&&sheet.item.local.envKey)fields.push(inputField('token',t('token')+' ('+t('optional')+')',token,setToken,{type:'password',hint:t('tokenHint')}))
              var secretLabel=t(isCloud?'headers':'env')+' ('+t('optional')+')'
              fields.push(h('div',{className:'mcp-field-bar',key:'secret-mode'},
                h('small',{className:'mcp-hint'},t(isCloud?'headersHint':'envHint')),
                h('div',{className:'mcp-segmented',role:'group'},
                  h('button',{type:'button',className:'mcp-seg-btn','aria-pressed':secretInputMode==='raw',onClick:function(){toggleSecretMode('raw',isCloud)}},t('rawMode')),
                  h('button',{type:'button',className:'mcp-seg-btn','aria-pressed':secretInputMode==='kv',onClick:function(){toggleSecretMode('kv',isCloud)}},t('kvMode')))))
              if(secretInputMode==='kv'){
                fields.push(h('div',{className:'mcp-kv-list',key:'kv-rows'},
                  kvRows.map(function(row,rIdx){
                    var shown=!!kvReveal[rIdx]
                    return h('div',{className:'mcp-kv-row',key:'kv-'+rIdx},
                      h('input',{value:row.key,placeholder:t('kvKeyPlaceholder'),spellCheck:false,autoComplete:'off',disabled:!!busy,onChange:function(e){updateKv(rIdx,'key',e.target.value,isCloud)}}),
                      h('input',{type:shown?'text':'password',value:row.value,placeholder:t('kvValPlaceholder'),spellCheck:false,autoComplete:'off',disabled:!!busy,onChange:function(e){updateKv(rIdx,'value',e.target.value,isCloud)}}),
                      h('button',{type:'button',className:'mcp-icon-button','aria-label':t(shown?'hideSecret':'showSecret'),onClick:function(){setKvReveal(function(p){var nx=Object.assign({},p);nx[rIdx]=!shown;return nx})}},h(SvgGlyph,{name:shown?'eye-off':'eye',size:14})),
                      h('button',{type:'button',className:'mcp-icon-button','aria-label':t('remove'),onClick:function(){removeKv(rIdx,isCloud)}},h(SvgGlyph,{name:'close',size:13})))
                  }),
                  h('div',null,btn(t('addKvRow'),function(){addKv(isCloud)},{small:true}))))
              }else{
                fields.push(h('label',{className:'mcp-field',key:'secret-record'},secretLabel,h('textarea',{value:isCloud?headers:envText,onChange:function(e){(isCloud?setHeaders:setEnvText)(e.target.value)},disabled:!!busy,spellCheck:false,autoComplete:'off'}),h('small',null,t(isCloud?'headersHint':'envHint'))))
              }
            }
          }
          fields.push(activationField(setActivationMode),policyEditor())
          content=h('form',{className:'mcp-form-shell',onSubmit:submit},
            h('div',{className:'mcp-dialog-scroll'},
              editing||!sheet.custom?h('p',{className:'mcp-hint'},t(isCloud?'chooseCloudHint':'chooseLocalHint')):null,
              h('div',{className:'mcp-fields'},fields),
              formError?h('div',{className:'mcp-error-text',role:'alert'},formError):null),
            h('div',{className:'mcp-dialog-footer'},btn(t('cancel'),closeSheet),h('button',{type:'submit',className:'mcp-button mcp-primary',disabled:!!busy||!canMutate},editing||activationMode==='on_demand'?t(busy?'saving':'save'):t(busy?'connectingBtn':'connect'))))
        }
        modal=h('div',{className:'mcp-overlay'+(isDrawer?' mcp-overlay-drawer':''),onMouseDown:function(e){if(e.target===e.currentTarget&&!busy)closeSheet()}},
          h('div',{className:'mcp-dialog'+(isDrawer?' mcp-dialog-drawer':''),role:'dialog','aria-modal':'true','aria-labelledby':'mcp-dialog-title',ref:dialogRef,onMouseDown:function(e){e.stopPropagation()}},
            h('div',{className:'mcp-dialog-head'},h('h2',{id:'mcp-dialog-title'},title),h('button',{className:'mcp-icon-button',type:'button','aria-label':t('close'),onClick:closeSheet,disabled:!!busy},h(SvgGlyph,{name:'close',size:16}))),
            error?h('div',{style:{padding:'0 22px'}},feedback(error)):null,
            content,
            footer?h('div',{className:'mcp-dialog-footer'},footer):null))
      }
      var readyCount=servers.filter(function(s){return ['tools_registered','ready'].includes(statusOf(s))}).length
      var errorCount=servers.filter(function(s){return s.status==='error'||s.status==='waiting_credentials'}).length
      var standbyCount=servers.filter(function(s){return statusOf(s)==='standby'}).length
      var disabledCount=servers.filter(function(s){return s.enabled===false}).length
      var toolCount=servers.reduce(function(total,s){return total+(s.tools||[]).length},0)
      function statCell(labelKey,count,filterKey,alertTone){
        if(!filterKey)return h('span',{className:'mcp-stat',key:labelKey},t(labelKey),' ',h('strong',null,count))
        var active=tab==='connected'&&statusFilter===filterKey
        function toggle(){
          setTab('connected')
          setStatusFilter(active?'all':filterKey)
          setConfiguredPage(0)
        }
        return h('span',{
          key:labelKey,role:'button',tabIndex:0,'aria-pressed':active,
          className:'mcp-stat'+(alertTone&&count>0?' mcp-stat-alert':''),
          onClick:toggle,
          onKeyDown:function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}}
        },t(labelKey),' ',h('strong',null,count))
      }
      return h('main',{className:'mcp-manager'},h('div',{className:'mcp-manager-inner','aria-hidden':sheet?'true':undefined},
        h('header',{className:'mcp-head'},
          h('div',{className:'mcp-title-block'},h('h1',null,t('title')),h('p',{className:'mcp-subtitle'},t('subtitle'))),
          h('div',{className:'mcp-toolbar'},
            h('button',{type:'button',className:'mcp-icon-button'+(busy==='refresh'?' mcp-spin':''),'aria-label':t('refresh'),title:t('refresh'),disabled:!!busy,onClick:function(){read(true)}},h(SvgGlyph,{name:'refresh',size:15})),
            btn(busy==='scan'?t('scanning'):t('scan'),scan),
            btn(t('addShort')+' +',function(){resetForm();setError('');setSheet({type:'choose-custom'})},{primary:true,mutation:true}))),
        snap&&snap.mcpClient===false?h('div',{className:'mcp-alert',role:'alert'},t('clientWarning')):null,
        snap&&snap.capabilities&&snap.capabilities.canPersist===false?h('div',{className:'mcp-alert',role:'status'},t('persistenceUnavailable')):null,
        snap&&snap.schemaError?h('details',{className:'mcp-alert'},h('summary',null,t('schemaIssue')),h('div',{className:'mcp-error-text'},snap.schemaError)):null,
        snap&&snap.configurationErrors.length?h('div',{className:'mcp-alert mcp-alert-error',role:'alert'},h('strong',null,t('configurationIssues')),h('ul',null,snap.configurationErrors.map(function(issue,index){return h('li',{key:index},'#'+((issue.index===undefined?index:issue.index)+1)+' '+(issue.field||'')+': '+t(ERROR_KEYS[issue.errorCode]||'invalidServer'))}))):null,
        snap&&snap.lifecycleErrors.length?h('div',{className:'mcp-alert mcp-alert-error',role:'alert'},h('strong',null,t('lifecycleIssues')),h('ul',null,snap.lifecycleErrors.map(function(issue,index){return h('li',{key:issue.id||index},h('strong',null,issue.serverName||''),h('div',{className:'mcp-error-text'},issue.error))}))):null,
        error&&!sheet?feedback(error,function(){setError('')}):null,
        notice&&!sheet?feedback(notice,function(){setNotice('')},true):null,
        readError?feedback(readError,function(){setReadError('')}):null,
        snap?h('div',{className:'mcp-summary','aria-live':'polite'},
          statCell('countReady',readyCount,'ready',false),
          statCell('countErrors',errorCount,'attention',true),
          statCell('standby',standbyCount,'standby',false),
          statCell('countDisabled',disabledCount,'disabled',false),
          statCell('countTools',toolCount,null,false)):null,
        h('div',{className:'mcp-view-bar'},h('div',{className:'mcp-tabs',role:'tablist','aria-label':t('title')},
          h('button',{id:'mcp-tab-connected',type:'button',role:'tab','aria-selected':tab==='connected','aria-controls':'mcp-panel-connected',tabIndex:tab==='connected'?0:-1,className:'mcp-tab',onKeyDown:changeTab,onClick:function(){setTab('connected')}},t('connectedTab')+' '+servers.length),
          h('button',{id:'mcp-tab-public',type:'button',role:'tab','aria-selected':tab==='public','aria-controls':'mcp-panel-public',tabIndex:tab==='public'?0:-1,className:'mcp-tab',onKeyDown:changeTab,onClick:function(){setTab('public')}},t('publicTab'))),viewOptions()),
        !snap?h('div',{className:'mcp-loading',role:'status'},readError?btn(t('retry'),function(){read(true)}):t('loading')):h('div',{role:'tabpanel',id:'mcp-panel-'+tab,'aria-labelledby':'mcp-tab-'+tab},tab==='public'?publicView():connectedView()),
        snap&&snap.scanWarnings.length?h('details',{className:'mcp-scan-warnings'},h('summary',null,t('scanWarnings')+' ('+snap.scanWarnings.length+')'),h('ul',null,snap.scanWarnings.map(function(warning,index){return h('li',{key:index},h('strong',null,warning.source||''),warning.sourcePath?h('div',{className:'mcp-detail'},warning.sourcePath):null,h('div',null,SCAN_KEYS[warning.code]?t(SCAN_KEYS[warning.code]):warning.message||warning.code))}))):null),modal)
    }
    function apply(ctx){
      if (ctx.locale && typeof ctx.locale.register === 'function') {
        ctx.effect(function(){return ctx.locale.register(NS,{zh:zh,en:en})},'mcp-manager: locale')
      }
      ctx.effect(function(){var tag=document.createElement('style');tag.setAttribute('data-plugin-css',ID);tag.textContent=CSS;document.head.appendChild(tag);return function(){tag.remove()}},'mcp-manager: styles')
      ctx.slots.inject('main',function(){return ctx.slots.register({name:'main',key:ID,locale:NS,inject:function(){return {}}},Panel)})
      ctx.slots.inject('sidebar.panellist',function(){return ctx.slots.register({name:'sidebar.panellist',id:ID,order:35,label:function(){return 'MCP'}},Icon)})
    }
    return {inject:['slots','locale'],apply:apply}
  }
})
