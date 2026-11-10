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
      title:'MCP 管理', subtitle:'管理远程连接，并从本机导入已有的 MCP。', refresh:'刷新', refreshing:'刷新中…', remote:'远程', local:'本地',
      remoteTitle:'远程 MCP', remoteHint:'通过 URL 连接远程 MCP 服务器。', addTitle:'添加远程 MCP', name:'名称', nameHint:'以字母开头，最多 32 位；仅支持字母、数字、下划线和连字符。', url:'URL', headers:'请求头（可选）', headersHint:'每行一个 Header: value。提交后仅显示键名。', add:'添加并连接', adding:'正在添加…',
      remoteEmpty:'还没有远程 MCP', localTitle:'已导入的本地 MCP', localEmpty:'还没有导入本地 MCP', scan:'扫描本机', scanning:'正在扫描…', scanResults:'扫描结果', neverScanned:'尚未扫描本机，点击“扫描本机”查找已有 MCP。', notFound:'没有找到', lastScan:'上次扫描',
      source:'来源', tools:'工具', envKeys:'环境变量键', headerKeys:'请求头键', enable:'启用', disable:'停用', remove:'移除', import:'导入', imported:'已导入', active:'已在 DSH', originalDisabled:'原配置已停用',
      connected:'已连接', connecting:'连接中', error:'出错', disabled:'已停用', idle:'未连接',
      clientWarning:'内置 MCP 客户端未加载：配置可以保存，但无法连接。', requestFailed:'请求失败', loading:'正在加载…', retry:'重试',
      nameError:'名称须以字母开头，只能包含字母、数字、下划线或连字符，长度为 1–32。', urlError:'请输入有效的 HTTP 或 HTTPS URL。', duplicate:'名称已存在，请使用其他名称。', headerError:'请求头格式无效：每行应为 Header: value，且键名不能重复。', tooLarge:'请求超过 64KB，请减少输入内容。',
      search:'搜索 MCP', noResults:'没有匹配的 MCP', actions:'更多操作', close:'关闭', cancel:'取消', addShort:'添加', confirmRemove:'确定移除这个 MCP？此操作不可撤销。', location:'位置', command:'命令', emptyValue:'—',
      publicTab:'公开', connectedTab:'已连接', cloud:'云端', localMode:'本地', chooseTitle:'选择连接方式',
      chooseCloud:'云端', chooseCloudHint:'通过 HTTP 连接到远程 MCP 服务。', chooseLocal:'本地', chooseLocalHint:'在本机启动 stdio 进程。',
      unavailable:'此 MCP 不支持该方式', continue:'继续', connect:'连接', connectingBtn:'正在连接…',
      customCloud:'自定义云端 MCP', customLocal:'自定义本地 MCP', token:'令牌 / 密钥', path:'根目录', args:'参数', env:'环境变量', optional:'可选',
      tokenHint:'写入 Authorization 请求头，或对应环境变量。', envHint:'每行 KEY=value。', pathError:'请填写本地根目录。', commandError:'请填写命令。', envError:'环境变量格式无效。',
      offerCloudHint:'我们提供可一键连接的云端 MCP。', offerLocalHint:'在本机运行的 MCP 进程。', scanResultsTitle:'本机已有'
    }
    var en = {
      title:'MCP manager', subtitle:'Manage remote connections and import existing MCPs from this machine.', refresh:'Refresh', refreshing:'Refreshing…', remote:'Remote', local:'Local',
      remoteTitle:'Remote MCPs', remoteHint:'Connect to a remote MCP server using its URL.', addTitle:'Add remote MCP', name:'Name', nameHint:'Start with a letter; up to 32 letters, numbers, underscores or hyphens.', url:'URL', headers:'Headers (optional)', headersHint:'One Header: value per line. Only keys are shown after submission.', add:'Add and connect', adding:'Adding…',
      remoteEmpty:'No remote MCPs yet', localTitle:'Imported local MCPs', localEmpty:'No local MCPs imported yet', scan:'Scan this machine', scanning:'Scanning…', scanResults:'Scan results', neverScanned:'Not scanned yet. Select “Scan this machine” to find existing MCPs.', notFound:'Nothing found', lastScan:'Last scan',
      source:'Source', tools:'Tools', envKeys:'Environment keys', headerKeys:'Header keys', enable:'Enable', disable:'Disable', remove:'Remove', import:'Import', imported:'Imported', active:'Already in DSH', originalDisabled:'Disabled in original configuration',
      connected:'Connected', connecting:'Connecting', error:'Error', disabled:'Disabled', idle:'Not connected',
      clientWarning:'The built-in MCP client is not loaded: configuration can be saved, but connections cannot be established.', requestFailed:'Request failed', loading:'Loading…', retry:'Retry',
      nameError:'Start with a letter; use 1–32 letters, numbers, underscores or hyphens.', urlError:'Enter a valid HTTP or HTTPS URL.', duplicate:'This name already exists. Choose another.', headerError:'Invalid headers: use one Header: value per line, with unique names.', tooLarge:'The request exceeds 64KB. Reduce the input.',
      search:'Search MCPs', noResults:'No matching MCPs', actions:'More actions', close:'Close', cancel:'Cancel', addShort:'Add', confirmRemove:'Remove this MCP? This cannot be undone.', location:'Location', command:'Command', emptyValue:'—',
      publicTab:'Public', connectedTab:'Connected', cloud:'Cloud', localMode:'Local', chooseTitle:'Choose how to connect',
      chooseCloud:'Cloud', chooseCloudHint:'Connect over HTTP to a remote MCP server.', chooseLocal:'Local', chooseLocalHint:'Start a stdio process on this machine.',
      unavailable:'Not available for this MCP', continue:'Continue', connect:'Connect', connectingBtn:'Connecting…',
      customCloud:'Custom cloud MCP', customLocal:'Custom local MCP', token:'Token / secret', path:'Root path', args:'Arguments', env:'Environment', optional:'optional',
      tokenHint:'Stored as Authorization or the matching environment variable.', envHint:'One KEY=value per line.', pathError:'Enter a local root path.', commandError:'Enter a command.', envError:'Invalid environment variables.',
      offerCloudHint:'Cloud MCPs you can connect in one click.', offerLocalHint:'MCP processes that run on this machine.', scanResultsTitle:'Already on this machine'
    }
    Object.assign(zh, {
      connectedTab:'已配置', publicTab:'连接模板', cloud:'远程', localMode:'本地',
      nameHint:'1–32 位；支持字母、数字、下划线和连字符。', nameError:'名称仅支持字母、数字、下划线和连字符，长度为 1–32。',
      edit:'编辑配置', editTitle:'编辑 MCP', label:'显示名称', save:'保存配置', saving:'正在保存…',
      configuredEmpty:'还没有配置 MCP', configuredEmptyHint:'添加远程或本地连接，也可以扫描并导入已有配置。', browseTemplates:'浏览连接模板',
      tools_registered:'工具已注册', ready:'启动完成（无工具）', statusHint:'状态依据宿主启动结果与工具注册，不是实时健康探测。',
      argsHint:'使用 JSON 字符串数组，也可每行一个参数。路径中的空格不会被拆分。', argsError:'参数须为 JSON 字符串数组，或每行一个参数；不能含空字符。',
      cwd:'工作目录', cwdHint:'可选。仅作为进程的工作目录，不会自动附加到参数。', connectionString:'数据库连接串',
      envHint:'每行 KEY=value；保留值中的空格与等号，不允许重复的键。',
      secretsSaved:'已保存的密钥不会回显；默认保留原有值。', replaceSecrets:'替换已保存的请求头 / 环境变量',
      replaceSecretsHint:'替换会覆盖原有全部键。留空将清空；不是追加。', clearSecrets:'这会清空已保存的全部请求头或环境变量，确定继续吗？',
      redactedHint:'连接字段含敏感信息，已隐藏。默认保存时保留原值。', replaceRedacted:'重新填写隐藏的连接字段',
      tokenHint:'令牌会写入 Authorization 请求头，或此模板指定的环境变量；不会回显。', tokenConflict:'令牌和请求头 / 环境变量重复，请只填写一处。',
      offerCloudHint:'第三方连接模板；部分服务需要令牌或 OAuth 授权。', offerLocalHint:'在本机启动进程。请确认命令及来源可信，并已安装运行环境。',
      details:'配置详情', scanWarnings:'部分配置未导入', persistenceUnavailable:'当前配置无法持久保存；添加、编辑和移除已停用。',
      persistenceFailed:'配置保存失败，原有配置未更改。', unsupportedTransport:'仅支持 stdio 与 Streamable HTTP；旧 SSE 不能直接转换。',
      kindError:'连接类型与传输方式不匹配。', cwdError:'工作目录无效。', enabledError:'启用状态须为布尔值。', fieldError:'配置包含不支持的字段。', invalidServer:'MCP 配置格式无效。',
      unknownServer:'此 MCP 已不存在，请刷新后重试。', unknownAction:'此操作不受支持。', alreadyImported:'此配置已经导入。', pluginDisposed:'插件已重载，请刷新后重试。',
      requestTimeout:'请求超时，请刷新状态后再试。', actionTimeout:'操作结果尚未确认。配置可能已保存，请先刷新核对，不要重复提交。', invalidSnapshot:'服务器返回的配置数据无效。',
      removeTitle:'移除 MCP', removeHint:'只移除此插件中的配置，不会删除原始配置文件。', closeError:'关闭错误提示',
      replaceRequired:'请重新填写已隐藏的连接字段。', saved:'配置已保存。', countReady:'启动完成', countErrors:'需要处理', countDisabled:'已停用', countTools:'已注册工具',
      bodyReadError:'无法读取请求内容。', invalidJson:'请求内容不是有效 JSON。', invalidBody:'请求内容须为 JSON 对象。', forbidden:'此请求未通过宿主认证或来源检查。'
    })
    Object.assign(en, {
      connectedTab:'Configured', publicTab:'Connection templates', cloud:'Remote', localMode:'Local',
      nameHint:'1–32 letters, numbers, underscores or hyphens.', nameError:'Use 1–32 letters, numbers, underscores or hyphens.',
      edit:'Edit configuration', editTitle:'Edit MCP', label:'Display name', save:'Save configuration', saving:'Saving…',
      configuredEmpty:'No configured MCPs', configuredEmptyHint:'Add a remote or local connection, or scan and import existing configurations.', browseTemplates:'Browse templates',
      tools_registered:'Tools registered', ready:'Startup complete (no tools)', statusHint:'Based on host startup and tool registration, not a live health check.',
      argsHint:'Use a JSON string array, or one argument per line. Spaces in paths are preserved.', argsError:'Use a JSON string array, or one argument per line, without null characters.',
      cwd:'Working directory', cwdHint:'Optional. Used only as the process working directory; never appended to arguments.', connectionString:'Database connection string',
      envHint:'One KEY=value per line. Spaces and equals signs in values are preserved; keys must be unique.',
      secretsSaved:'Saved secrets are never shown. Existing values are kept by default.', replaceSecrets:'Replace saved headers / environment',
      replaceSecretsHint:'Replaces all existing keys, rather than merging. Leaving it empty clears them.', clearSecrets:'This clears all saved headers or environment variables. Continue?',
      redactedHint:'Sensitive connection fields are hidden and kept unchanged by default.', replaceRedacted:'Re-enter hidden connection fields',
      tokenHint:'Stored as Authorization or the environment variable specified by this template. Never shown after saving.', tokenConflict:'Enter the token in only one place: token, headers or environment.',
      offerCloudHint:'Third-party connection templates. Some services require a token or OAuth authorization.', offerLocalHint:'Starts a local process. Verify the command and source, and install its runtime first.',
      details:'Configuration details', scanWarnings:'Some configurations were not imported', persistenceUnavailable:'Configuration cannot be persisted here. Add, edit and remove are disabled.',
      persistenceFailed:'Could not save configuration. Existing configuration was not changed.', unsupportedTransport:'Only stdio and Streamable HTTP are supported; legacy SSE cannot be silently converted.',
      kindError:'Connection kind does not match its transport.', cwdError:'Invalid working directory.', enabledError:'Enabled must be a boolean.', fieldError:'Unsupported configuration field.', invalidServer:'Invalid MCP configuration.',
      unknownServer:'This MCP no longer exists. Refresh and try again.', unknownAction:'Unsupported action.', alreadyImported:'This configuration was already imported.', pluginDisposed:'The plugin was reloaded. Refresh and try again.',
      requestTimeout:'Request timed out. Refresh the status and try again.', actionTimeout:'The result is not confirmed. Configuration may have been saved; refresh before submitting again.', invalidSnapshot:'Invalid configuration snapshot returned by the server.',
      removeTitle:'Remove MCP', removeHint:'Removes only the configuration in this plugin, not the original configuration file.', closeError:'Dismiss error',
      replaceRequired:'Re-enter the hidden connection fields.', saved:'Configuration saved.', countReady:'Startup complete', countErrors:'Needs attention', countDisabled:'Disabled', countTools:'Registered tools',
      bodyReadError:'Could not read the request body.', invalidJson:'Request body is not valid JSON.', invalidBody:'Request body must be a JSON object.', forbidden:'Host authentication or request origin verification failed.'
    })
    Object.assign(zh, {configurationIssues:'已保存配置需要修复',lifecycleIssues:'连接清理未确认',schemaIssue:'宿主配置 Schema 未加载',scanJsonParse:'JSON / JSONC 格式无效，此文件未导入。',scanTomlParse:'Codex TOML 无效或包含不支持的语法，此文件未导入。',scanInvalidServer:'MCP 配置无效，已跳过此定义。',scanUnsupportedTransport:'传输方式不受支持；仅支持 stdio 和 Streamable HTTP。',scanUnsupportedAuth:'此来源的凭证或变量引用需要手动迁移，未自动展开。',scanUnreadable:'无法读取配置文件或目录。',scanChanged:'文件在扫描期间改变，请重新扫描。',scanNotRegular:'配置路径不是普通文件，已跳过。',scanTooLarge:'配置文件超过大小上限。',scanLimit:'已达到扫描资源上限，结果可能不完整。',scanServiceUnavailable:'无法读取可选的 DSH 发现服务。',forbidden:'请求未通过认证或来源检查，请重新打开已登录的 DSH 页面。'})
    Object.assign(en, {configurationIssues:'Saved configuration needs repair',lifecycleIssues:'Connection cleanup not confirmed',schemaIssue:'Host configuration Schema is unavailable',scanJsonParse:'Invalid JSON / JSONC. This file was not imported.',scanTomlParse:'Invalid or unsupported Codex TOML. This file was not imported.',scanInvalidServer:'Invalid MCP configuration. This definition was skipped.',scanUnsupportedTransport:'Unsupported transport. Only stdio and Streamable HTTP are supported.',scanUnsupportedAuth:'Credentials or variables in this source require manual migration; references were not expanded.',scanUnreadable:'Could not read a configuration file or directory.',scanChanged:'The file changed during the scan. Scan again.',scanNotRegular:'Configuration path is not a regular file. It was skipped.',scanTooLarge:'Configuration file exceeds the size limit.',scanLimit:'A scan resource limit was reached. Results may be incomplete.',scanServiceUnavailable:'An optional DSH discovery service could not be read.',forbidden:'Authentication or origin verification failed. Reopen the authenticated DSH page.'})
    var SCAN_KEYS={'json-parse':'scanJsonParse','toml-parse':'scanTomlParse','invalid-server':'scanInvalidServer','unsupported-transport':'scanUnsupportedTransport','unsupported-auth':'scanUnsupportedAuth','unreadable-file':'scanUnreadable','changed-file':'scanChanged','not-regular-file':'scanNotRegular','file-too-large':'scanTooLarge','scan-limit':'scanLimit','unavailable-service':'scanServiceUnavailable'}
    var ERROR_KEYS = { authentication_unavailable:'forbidden', cross_origin_denied:'forbidden', json_required:'invalidJson', invalid_name:'nameError', duplicate_name:'duplicate', invalid_url:'urlError', invalid_headers:'headerError', invalid_env:'envError', unsupported_transport:'unsupportedTransport', invalid_command:'commandError', invalid_args:'argsError', invalid_kind:'kindError', invalid_cwd:'cwdError', invalid_enabled:'enabledError', invalid_field:'fieldError', invalid_server:'invalidServer', persistence_unavailable:'persistenceUnavailable', persistence_failed:'persistenceFailed', unknown_server:'unknownServer', unknown_action:'unknownAction', not_found:'notFound', original_disabled:'originalDisabled', already_imported:'alreadyImported', plugin_disposed:'pluginDisposed', body_too_large:'tooLarge', invalid_json:'invalidJson', invalid_body:'invalidBody', body_read_error:'bodyReadError', forbidden:'forbidden' }
    var CSS = `
.mcp-manager{height:100%;overflow:auto;box-sizing:border-box;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
.mcp-manager *{box-sizing:border-box}.mcp-manager-inner{max-width:1240px;margin:auto;padding:48px 48px 80px}.mcp-manager button,.mcp-manager input,.mcp-manager textarea{font:inherit}.mcp-manager button{cursor:pointer}.mcp-manager button:disabled{opacity:.45;cursor:not-allowed}.mcp-manager :is(button,input,textarea,summary):focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:3px}
.mcp-head{display:flex;justify-content:space-between;align-items:flex-start;gap:24px}.mcp-manager h1{font-size:32px;letter-spacing:-.035em;line-height:1.2;margin:0;font-weight:680}.mcp-sub{color:var(--dsw-alias-label-secondary);font-size:15px;margin:10px 0 0}.mcp-toolbar{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}.mcp-search{display:flex;align-items:center;gap:8px;width:230px;height:42px;padding:0 13px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;color:var(--dsw-alias-label-secondary)}.mcp-search:focus-within{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:3px}.mcp-search svg{flex:none}.mcp-search input{width:100%;min-width:0;border:0;outline:0!important;background:transparent;color:var(--dsw-alias-label-primary)}.mcp-search input::placeholder,.mcp-field input::placeholder,.mcp-field textarea::placeholder{color:var(--dsw-alias-label-tertiary)}.mcp-icon-button{display:grid;place-items:center;width:42px;height:42px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--dsw-alias-label-secondary)}.mcp-icon-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}.mcp-button{min-height:42px;padding:9px 17px;border:0;border-radius:999px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);font-weight:600;white-space:nowrap}.mcp-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}.mcp-primary{background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base)}.mcp-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-label-primary) 85%,var(--dsw-alias-bg-base));color:var(--dsw-alias-bg-base)}.mcp-danger{color:var(--dsw-alias-state-error-primary)}
.mcp-tabs{display:flex;gap:6px;margin:28px 0 0}.mcp-tab{min-height:40px;padding:8px 17px;border:0;border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font-weight:600}.mcp-tab:hover{background:var(--dsw-alias-interactive-bg-hover)}.mcp-tab[aria-selected=true]{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}.mcp-alert{padding:14px 16px;border:1px solid var(--dsw-alias-state-warn-primary);border-radius:10px;margin:24px 0 0;overflow-wrap:anywhere}.mcp-alert-error{border-color:var(--dsw-alias-state-error-primary)}
.mcp-section{margin-top:38px}.mcp-section-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}.mcp-section h2{font-size:19px;letter-spacing:-.02em;line-height:1.35;margin:0;font-weight:700}.mcp-count{color:var(--dsw-alias-label-tertiary);font-weight:500;margin-left:7px;font-size:14px}.mcp-hint{color:var(--dsw-alias-label-secondary);margin:7px 0 0;font-size:14px}.mcp-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:50px;row-gap:4px;margin-top:22px}.mcp-card{min-width:0;position:relative;padding:12px 0}.mcp-card-top{display:flex;align-items:flex-start;gap:14px}.mcp-card-icon{width:46px;height:46px;flex:none;display:grid;place-items:center;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);font-size:16px;font-weight:700;text-transform:uppercase;letter-spacing:-.03em}.mcp-card-body{flex:1;min-width:0}.mcp-card-name{font-size:16px;font-weight:650;line-height:1.35;overflow-wrap:anywhere}.mcp-id,.mcp-address,.mcp-detail{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}.mcp-id{font-size:13px}.mcp-address{margin-top:4px;line-height:1.4}.mcp-detail{margin-top:5px;font-size:13px}.mcp-detail code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}.mcp-meta{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;color:var(--dsw-alias-label-secondary);font-size:13px;margin-top:8px}.mcp-status{display:inline-flex;align-items:center;gap:6px}.mcp-dot{width:7px;height:7px;flex:none;border-radius:50%;background:var(--dsw-alias-label-tertiary)}.mcp-connected .mcp-dot{background:var(--dsw-alias-state-success-primary)}.mcp-connecting .mcp-dot{background:var(--dsw-alias-state-warn-primary)}.mcp-error .mcp-dot{background:var(--dsw-alias-state-error-primary)}.mcp-error-text{margin-top:9px;color:var(--dsw-alias-state-error-primary);white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}.mcp-card-action{flex:none;margin-top:0}.mcp-menu{position:relative}.mcp-menu summary{list-style:none;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;cursor:pointer}.mcp-menu summary::-webkit-details-marker{display:none}.mcp-menu summary:hover,.mcp-menu[open] summary{background:var(--dsw-alias-interactive-bg-hover)}.mcp-menu-panel{position:absolute;right:0;top:44px;z-index:5;min-width:130px;padding:5px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 8px 24px color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent)}.mcp-menu-panel button{display:block;width:100%;text-align:left;border:0;border-radius:8px;padding:9px 11px;background:transparent;color:var(--dsw-alias-label-primary);white-space:nowrap}.mcp-menu-panel button:hover{background:var(--dsw-alias-interactive-bg-hover)}.mcp-menu-panel button.mcp-danger{color:var(--dsw-alias-state-error-primary)}.mcp-manager .mcp-import{font-size:25px;font-weight:300;color:var(--dsw-alias-label-primary)}.mcp-badge{display:inline-block;border-radius:999px;padding:5px 10px;background:var(--dsw-alias-bg-layer-2);font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);white-space:nowrap}.mcp-empty{grid-column:1/-1;padding:32px 0;color:var(--dsw-alias-label-secondary)}.mcp-group{margin-top:32px}.mcp-group h3{font-size:16px;font-weight:650;margin:0}.mcp-group .mcp-list{margin-top:14px}.mcp-loading{color:var(--dsw-alias-label-secondary);padding:30px 0}
.mcp-overlay{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--dsw-alias-bg-mask-1,color-mix(in srgb,var(--dsw-alias-label-primary) 25%,transparent));backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}.mcp-dialog{width:min(100%,520px);max-height:calc(100vh - 40px);overflow:auto;padding:28px;border:.5px solid var(--dsw-alias-border-l2);border-radius:18px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 24px 70px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent)}.mcp-dialog-head{display:flex;justify-content:space-between;align-items:flex-start;gap:15px}.mcp-dialog h2{font-size:22px;letter-spacing:-.025em;line-height:1.3;margin:0}.mcp-dialog .mcp-hint{margin-top:6px}.mcp-fields{display:grid;gap:17px;margin-top:24px}.mcp-field{display:flex;flex-direction:column;gap:7px;font-size:14px;font-weight:600}.mcp-field small{font-size:12px;font-weight:400;line-height:1.4;color:var(--dsw-alias-label-secondary)}.mcp-field input,.mcp-field textarea{width:100%;min-width:0;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;padding:11px 12px;font-size:15px;font-weight:400;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary)}.mcp-field textarea{min-height:76px;resize:vertical}.mcp-dialog-footer{display:flex;justify-content:flex-end;gap:8px;margin-top:24px}
@media(max-width:800px){.mcp-head{display:block}.mcp-toolbar{margin-top:22px;justify-content:flex-start}.mcp-search{flex:1;max-width:320px}.mcp-manager-inner{padding:36px 28px 64px}}
@media(max-width:600px){.mcp-manager-inner{padding:28px 20px 56px}.mcp-manager h1{font-size:28px}.mcp-list{grid-template-columns:1fr;gap:0}.mcp-card{padding:13px 0}.mcp-toolbar{gap:4px}.mcp-search{min-width:100px}.mcp-section{margin-top:32px}.mcp-dialog{padding:22px}}
@media(prefers-reduced-transparency:reduce){.mcp-overlay{backdrop-filter:none;-webkit-backdrop-filter:none}}
.mcp-card-desc{color:var(--dsw-alias-label-secondary);font-size:14px;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mcp-choice{display:flex;flex-direction:column;gap:8px;margin-top:8px}
.mcp-choice button{display:flex;flex-direction:column;align-items:flex-start;gap:4px;width:100%;padding:12px 14px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-1);color:inherit;text-align:left}
.mcp-choice button:hover:not(:disabled){border-color:var(--dsw-alias-brand-primary)}
.mcp-choice small{font-weight:400;color:var(--dsw-alias-label-secondary)}
.mcp-tools_registered .mcp-dot,.mcp-ready .mcp-dot{background:var(--dsw-alias-state-success-primary)}
.mcp-summary{display:flex;flex-wrap:wrap;gap:10px 24px;margin-top:26px;padding:15px 0;border-bottom:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);font-size:13px}.mcp-summary strong{color:var(--dsw-alias-label-primary);font-size:15px}
.mcp-feedback{display:flex;align-items:flex-start;gap:12px}.mcp-feedback>span{flex:1;min-width:0}.mcp-feedback .mcp-icon-button{width:24px;height:24px;flex:none}
.mcp-server-details{margin-top:9px;color:var(--dsw-alias-label-secondary);font-size:13px}.mcp-server-details summary{cursor:pointer;list-style-position:inside}.mcp-server-details .mcp-detail{font-size:12px}.mcp-tool-list{padding-left:18px;max-height:200px;overflow:auto;overflow-wrap:anywhere}
.mcp-empty-actions{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:18px}.mcp-check{display:flex;align-items:flex-start;gap:9px;margin-top:10px;font-size:13px;color:var(--dsw-alias-label-primary)}.mcp-check input{width:16px;height:16px;flex:none;margin:3px 0 0;accent-color:var(--dsw-alias-brand-primary)}.mcp-field input:disabled,.mcp-field textarea:disabled{opacity:.55;cursor:not-allowed}.mcp-field textarea{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:13px}
.mcp-scan-warnings{margin-top:28px;padding:14px 16px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;color:var(--dsw-alias-label-secondary);font-size:13px}.mcp-scan-warnings summary{cursor:pointer}.mcp-scan-warnings li{margin-top:12px;overflow-wrap:anywhere}
`
    // MCP logomark from the project's official favicon; currentColor follows the DSH theme.
    function Icon(props) { return h('svg',{width:props.size||20,height:props.size||20,viewBox:'0 0 180 180',fill:'none',stroke:'currentColor',strokeWidth:12,strokeLinecap:'round','aria-hidden':true},
      h('path',{d:'M18 84.8528L85.8822 16.9706C95.2548 7.59798 110.451 7.59798 119.823 16.9706C129.196 26.3431 129.196 41.5391 119.823 50.9117L68.5581 102.177'}),
      h('path',{d:'M69.2652 101.47L119.823 50.9117C129.196 41.5391 144.392 41.5391 153.765 50.9117L154.118 51.2652C163.491 60.6378 163.491 75.8338 154.118 85.2063L92.7248 146.6C89.6006 149.724 89.6006 154.789 92.7248 157.913L105.331 170.52'}),
      h('path',{d:'M102.853 33.9411L52.6482 84.1457C43.2756 93.5183 43.2756 108.714 52.6482 118.087C62.0208 127.459 77.2168 127.459 86.5894 118.087L136.794 67.8822'})) }
    // Local vector artwork: Simple Icons (individual logos/trademarks may carry
    // additional rights); Slack/AWS: Font Awesome Free; Context7: Upstash;
    // Gmail and Drive: homarr-labs/dashboard-icons and get-icon/geticon.
    // No external icon service is contacted.
    var BRAND_ICONS = {"github":{"viewBox":"0 0 24 24","color":"currentColor","paths":["M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"]},"gitlab":{"viewBox":"0 0 24 24","color":"#FC6D26","paths":["m23.6004 9.5927-.0337-.0862L20.3.9814a.851.851 0 0 0-.3362-.405.8748.8748 0 0 0-.9997.0539.8748.8748 0 0 0-.29.4399l-2.2055 6.748H7.5375l-2.2057-6.748a.8573.8573 0 0 0-.29-.4412.8748.8748 0 0 0-.9997-.0537.8585.8585 0 0 0-.3362.4049L.4332 9.5015l-.0325.0862a6.0657 6.0657 0 0 0 2.0119 7.0105l.0113.0087.03.0213 4.976 3.7264 2.462 1.8633 1.4995 1.1321a1.0085 1.0085 0 0 0 1.2197 0l1.4995-1.1321 2.4619-1.8633 5.006-3.7489.0125-.01a6.0682 6.0682 0 0 0 2.0094-7.003z"]},"notion":{"viewBox":"0 0 24 24","color":"currentColor","paths":["M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z"]},"dropbox":{"viewBox":"0 0 24 24","color":"#0061FF","paths":["M6 1.807L0 5.629l6 3.822 6.001-3.822L6 1.807zM18 1.807l-6 3.822 6 3.822 6-3.822-6-3.822zM0 13.274l6 3.822 6.001-3.822L6 9.452l-6 3.822zM18 9.452l-6 3.822 6 3.822 6-3.822-6-3.822zM6 18.371l6.001 3.822 6-3.822-6-3.822L6 18.371z"]},"stripe":{"viewBox":"0 0 24 24","color":"#635BFF","paths":["M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z"]},"supabase":{"viewBox":"0 0 24 24","color":"#3FCF8E","paths":["M11.9 1.036c-.015-.986-1.26-1.41-1.874-.637L.764 12.05C-.33 13.427.65 15.455 2.409 15.455h9.579l.113 7.51c.014.985 1.259 1.408 1.873.636l9.262-11.653c1.093-1.375.113-3.403-1.645-3.403h-9.642z"]},"docker":{"viewBox":"0 0 24 24","color":"#2496ED","paths":["M13.983 11.078h2.119a.186.186 0 00.186-.185V9.006a.186.186 0 00-.186-.186h-2.119a.185.185 0 00-.185.185v1.888c0 .102.083.185.185.185m-2.954-5.43h2.118a.186.186 0 00.186-.186V3.574a.186.186 0 00-.186-.185h-2.118a.185.185 0 00-.185.185v1.888c0 .102.082.185.185.185m0 2.716h2.118a.187.187 0 00.186-.186V6.29a.186.186 0 00-.186-.185h-2.118a.185.185 0 00-.185.185v1.887c0 .102.082.185.185.186m-2.93 0h2.12a.186.186 0 00.184-.186V6.29a.185.185 0 00-.185-.185H8.1a.185.185 0 00-.185.185v1.887c0 .102.083.185.185.186m-2.964 0h2.119a.186.186 0 00.185-.186V6.29a.185.185 0 00-.185-.185H5.136a.186.186 0 00-.186.185v1.887c0 .102.084.185.186.186m5.893 2.715h2.118a.186.186 0 00.186-.185V9.006a.186.186 0 00-.186-.186h-2.118a.185.185 0 00-.185.185v1.888c0 .102.082.185.185.185m-2.93 0h2.12a.185.185 0 00.184-.185V9.006a.185.185 0 00-.184-.186h-2.12a.185.185 0 00-.184.185v1.888c0 .102.083.185.185.185m-2.964 0h2.119a.185.185 0 00.185-.185V9.006a.185.185 0 00-.184-.186h-2.12a.186.186 0 00-.186.186v1.887c0 .102.084.185.186.185m-2.92 0h2.12a.185.185 0 00.184-.185V9.006a.185.185 0 00-.184-.186h-2.12a.185.185 0 00-.184.185v1.888c0 .102.082.185.185.185M23.763 9.89c-.065-.051-.672-.51-1.954-.51-.338.001-.676.03-1.01.087-.248-1.7-1.653-2.53-1.716-2.566l-.344-.199-.226.327c-.284.438-.49.922-.612 1.43-.23.97-.09 1.882.403 2.661-.595.332-1.55.413-1.744.42H.751a.751.751 0 00-.75.748 11.376 11.376 0 00.692 4.062c.545 1.428 1.355 2.48 2.41 3.124 1.18.723 3.1 1.137 5.275 1.137.983.003 1.963-.086 2.93-.266a12.248 12.248 0 003.823-1.389c.98-.567 1.86-1.288 2.61-2.136 1.252-1.418 1.998-2.997 2.553-4.4h.221c1.372 0 2.215-.549 2.68-1.009.309-.293.55-.65.707-1.046l.098-.288Z"]},"kubernetes":{"viewBox":"0 0 24 24","color":"#326CE5","paths":["M10.204 14.35l.007.01-.999 2.413a5.171 5.171 0 0 1-2.075-2.597l2.578-.437.004.005a.44.44 0 0 1 .484.606zm-.833-2.129a.44.44 0 0 0 .173-.756l.002-.011L7.585 9.7a5.143 5.143 0 0 0-.73 3.255l2.514-.725.002-.009zm1.145-1.98a.44.44 0 0 0 .699-.337l.01-.005.15-2.62a5.144 5.144 0 0 0-3.01 1.442l2.147 1.523.004-.002zm.76 2.75l.723.349.722-.347.18-.78-.5-.623h-.804l-.5.623.179.779zm1.5-3.095a.44.44 0 0 0 .7.336l.008.003 2.134-1.513a5.188 5.188 0 0 0-2.992-1.442l.148 2.615.002.001zm10.876 5.97l-5.773 7.181a1.6 1.6 0 0 1-1.248.594l-9.261.003a1.6 1.6 0 0 1-1.247-.596l-5.776-7.18a1.583 1.583 0 0 1-.307-1.34L2.1 5.573c.108-.47.425-.864.863-1.073L11.305.513a1.606 1.606 0 0 1 1.385 0l8.345 3.985c.438.209.755.604.863 1.073l2.062 8.955c.108.47-.005.963-.308 1.34zm-3.289-2.057c-.042-.01-.103-.026-.145-.034-.174-.033-.315-.025-.479-.038-.35-.037-.638-.067-.895-.148-.105-.04-.18-.165-.216-.216l-.201-.059a6.45 6.45 0 0 0-.105-2.332 6.465 6.465 0 0 0-.936-2.163c.052-.047.15-.133.177-.159.008-.09.001-.183.094-.282.197-.185.444-.338.743-.522.142-.084.273-.137.415-.242.032-.024.076-.062.11-.089.24-.191.295-.52.123-.736-.172-.216-.506-.236-.745-.045-.034.027-.08.062-.111.088-.134.116-.217.23-.33.35-.246.25-.45.458-.673.609-.097.056-.239.037-.303.033l-.19.135a6.545 6.545 0 0 0-4.146-2.003l-.012-.223c-.065-.062-.143-.115-.163-.25-.022-.268.015-.557.057-.905.023-.163.061-.298.068-.475.001-.04-.001-.099-.001-.142 0-.306-.224-.555-.5-.555-.275 0-.499.249-.499.555l.001.014c0 .041-.002.092 0 .128.006.177.044.312.067.475.042.348.078.637.056.906a.545.545 0 0 1-.162.258l-.012.211a6.424 6.424 0 0 0-4.166 2.003 8.373 8.373 0 0 1-.18-.128c-.09.012-.18.04-.297-.029-.223-.15-.427-.358-.673-.608-.113-.12-.195-.234-.329-.349-.03-.026-.077-.062-.111-.088a.594.594 0 0 0-.348-.132.481.481 0 0 0-.398.176c-.172.216-.117.546.123.737l.007.005.104.083c.142.105.272.159.414.242.299.185.546.338.743.522.076.082.09.226.1.288l.16.143a6.462 6.462 0 0 0-1.02 4.506l-.208.06c-.055.072-.133.184-.215.217-.257.081-.546.11-.895.147-.164.014-.305.006-.48.039-.037.007-.09.02-.133.03l-.004.002-.007.002c-.295.071-.484.342-.423.608.061.267.349.429.645.365l.007-.001.01-.003.129-.029c.17-.046.294-.113.448-.172.33-.118.604-.217.87-.256.112-.009.23.069.288.101l.217-.037a6.5 6.5 0 0 0 2.88 3.596l-.09.218c.033.084.069.199.044.282-.097.252-.263.517-.452.813-.091.136-.185.242-.268.399-.02.037-.045.095-.064.134-.128.275-.034.591.213.71.248.12.556-.007.69-.282v-.002c.02-.039.046-.09.062-.127.07-.162.094-.301.144-.458.132-.332.205-.68.387-.897.05-.06.13-.082.215-.105l.113-.205a6.453 6.453 0 0 0 4.609.012l.106.192c.086.028.18.042.256.155.136.232.229.507.342.84.05.156.074.295.145.457.016.037.043.09.062.129.133.276.442.402.69.282.247-.118.341-.435.213-.71-.02-.039-.045-.096-.065-.134-.083-.156-.177-.261-.268-.398-.19-.296-.346-.541-.443-.793-.04-.13.007-.21.038-.294-.018-.022-.059-.144-.083-.202a6.499 6.499 0 0 0 2.88-3.622c.064.01.176.03.213.038.075-.05.144-.114.28-.104.266.039.54.138.87.256.154.06.277.128.448.173.036.01.088.019.13.028l.009.003.007.001c.297.064.584-.098.645-.365.06-.266-.128-.537-.423-.608zM16.4 9.701l-1.95 1.746v.005a.44.44 0 0 0 .173.757l.003.01 2.526.728a5.199 5.199 0 0 0-.108-1.674A5.208 5.208 0 0 0 16.4 9.7zm-4.013 5.325a.437.437 0 0 0-.404-.232.44.44 0 0 0-.372.233h-.002l-1.268 2.292a5.164 5.164 0 0 0 3.326.003l-1.27-2.296h-.01zm1.888-1.293a.44.44 0 0 0-.27.036.44.44 0 0 0-.214.572l-.003.004 1.01 2.438a5.15 5.15 0 0 0 2.081-2.615l-2.6-.44-.004.005z"]},"postgresql":{"viewBox":"0 0 24 24","color":"#4169E1","paths":["M23.5594 14.7228a.5269.5269 0 0 0-.0563-.1191c-.139-.2632-.4768-.3418-1.0074-.2321-1.6533.3411-2.2935.1312-2.5256-.0191 1.342-2.0482 2.445-4.522 3.0411-6.8297.2714-1.0507.7982-3.5237.1222-4.7316a1.5641 1.5641 0 0 0-.1509-.235C21.6931.9086 19.8007.0248 17.5099.0005c-1.4947-.0158-2.7705.3461-3.1161.4794a9.449 9.449 0 0 0-.5159-.0816 8.044 8.044 0 0 0-1.3114-.1278c-1.1822-.0184-2.2038.2642-3.0498.8406-.8573-.3211-4.7888-1.645-7.2219.0788C.9359 2.1526.3086 3.8733.4302 6.3043c.0409.818.5069 3.334 1.2423 5.7436.4598 1.5065.9387 2.7019 1.4334 3.582.553.9942 1.1259 1.5933 1.7143 1.7895.4474.1491 1.1327.1441 1.8581-.7279.8012-.9635 1.5903-1.8258 1.9446-2.2069.4351.2355.9064.3625 1.39.3772a.0569.0569 0 0 0 .0004.0041 11.0312 11.0312 0 0 0-.2472.3054c-.3389.4302-.4094.5197-1.5002.7443-.3102.064-1.1344.2339-1.1464.8115-.0025.1224.0329.2309.0919.3268.2269.4231.9216.6097 1.015.6331 1.3345.3335 2.5044.092 3.3714-.6787-.017 2.231.0775 4.4174.3454 5.0874.2212.5529.7618 1.9045 2.4692 1.9043.2505 0 .5263-.0291.8296-.0941 1.7819-.3821 2.5557-1.1696 2.855-2.9059.1503-.8707.4016-2.8753.5388-4.1012.0169-.0703.0357-.1207.057-.1362.0007-.0005.0697-.0471.4272.0307a.3673.3673 0 0 0 .0443.0068l.2539.0223.0149.001c.8468.0384 1.9114-.1426 2.5312-.4308.6438-.2988 1.8057-1.0323 1.5951-1.6698zM2.371 11.8765c-.7435-2.4358-1.1779-4.8851-1.2123-5.5719-.1086-2.1714.4171-3.6829 1.5623-4.4927 1.8367-1.2986 4.8398-.5408 6.108-.13-.0032.0032-.0066.0061-.0098.0094-2.0238 2.044-1.9758 5.536-1.9708 5.7495-.0002.0823.0066.1989.0162.3593.0348.5873.0996 1.6804-.0735 2.9184-.1609 1.1504.1937 2.2764.9728 3.0892.0806.0841.1648.1631.2518.2374-.3468.3714-1.1004 1.1926-1.9025 2.1576-.5677.6825-.9597.5517-1.0886.5087-.3919-.1307-.813-.5871-1.2381-1.3223-.4796-.839-.9635-2.0317-1.4155-3.5126zm6.0072 5.0871c-.1711-.0428-.3271-.1132-.4322-.1772.0889-.0394.2374-.0902.4833-.1409 1.2833-.2641 1.4815-.4506 1.9143-1.0002.0992-.126.2116-.2687.3673-.4426a.3549.3549 0 0 0 .0737-.1298c.1708-.1513.2724-.1099.4369-.0417.156.0646.3078.26.3695.4752.0291.1016.0619.2945-.0452.4444-.9043 1.2658-2.2216 1.2494-3.1676 1.0128zm2.094-3.988-.0525.141c-.133.3566-.2567.6881-.3334 1.003-.6674-.0021-1.3168-.2872-1.8105-.8024-.6279-.6551-.9131-1.5664-.7825-2.5004.1828-1.3079.1153-2.4468.079-3.0586-.005-.0857-.0095-.1607-.0122-.2199.2957-.2621 1.6659-.9962 2.6429-.7724.4459.1022.7176.4057.8305.928.5846 2.7038.0774 3.8307-.3302 4.7363-.084.1866-.1633.3629-.2311.5454zm7.3637 4.5725c-.0169.1768-.0358.376-.0618.5959l-.146.4383a.3547.3547 0 0 0-.0182.1077c-.0059.4747-.054.6489-.115.8693-.0634.2292-.1353.4891-.1794 1.0575-.11 1.4143-.8782 2.2267-2.4172 2.5565-1.5155.3251-1.7843-.4968-2.0212-1.2217a6.5824 6.5824 0 0 0-.0769-.2266c-.2154-.5858-.1911-1.4119-.1574-2.5551.0165-.5612-.0249-1.9013-.3302-2.6462.0044-.2932.0106-.5909.019-.8918a.3529.3529 0 0 0-.0153-.1126 1.4927 1.4927 0 0 0-.0439-.208c-.1226-.4283-.4213-.7866-.7797-.9351-.1424-.059-.4038-.1672-.7178-.0869.067-.276.1831-.5875.309-.9249l.0529-.142c.0595-.16.134-.3257.213-.5012.4265-.9476 1.0106-2.2453.3766-5.1772-.2374-1.0981-1.0304-1.6343-2.2324-1.5098-.7207.0746-1.3799.3654-1.7088.5321a5.6716 5.6716 0 0 0-.1958.1041c.0918-1.1064.4386-3.1741 1.7357-4.4823a4.0306 4.0306 0 0 1 .3033-.276.3532.3532 0 0 0 .1447-.0644c.7524-.5706 1.6945-.8506 2.802-.8325.4091.0067.8017.0339 1.1742.081 1.939.3544 3.2439 1.4468 4.0359 2.3827.8143.9623 1.2552 1.9315 1.4312 2.4543-1.3232-.1346-2.2234.1268-2.6797.779-.9926 1.4189.543 4.1729 1.2811 5.4964.1353.2426.2522.4522.2889.5413.2403.5825.5515.9713.7787 1.2552.0696.087.1372.1714.1885.245-.4008.1155-1.1208.3825-1.0552 1.717-.0123.1563-.0423.4469-.0834.8148-.0461.2077-.0702.4603-.0994.7662zm.8905-1.6211c-.0405-.8316.2691-.9185.5967-1.0105a2.8566 2.8566 0 0 0 .135-.0406 1.202 1.202 0 0 0 .1342.103c.5703.3765 1.5823.4213 3.0068.1344-.2016.1769-.5189.3994-.9533.6011-.4098.1903-1.0957.333-1.7473.3636-.7197.0336-1.0859-.0807-1.1721-.151zm.5695-9.2712c-.0059.3508-.0542.6692-.1054 1.0017-.055.3576-.112.7274-.1264 1.1762-.0142.4368.0404.8909.0932 1.3301.1066.887.216 1.8003-.2075 2.7014a3.5272 3.5272 0 0 1-.1876-.3856c-.0527-.1276-.1669-.3326-.3251-.6162-.6156-1.1041-2.0574-3.6896-1.3193-4.7446.3795-.5427 1.3408-.5661 2.1781-.463zm.2284 7.0137a12.3762 12.3762 0 0 0-.0853-.1074l-.0355-.0444c.7262-1.1995.5842-2.3862.4578-3.4385-.0519-.4318-.1009-.8396-.0885-1.2226.0129-.4061.0666-.7543.1185-1.0911.0639-.415.1288-.8443.1109-1.3505.0134-.0531.0188-.1158.0118-.1902-.0457-.4855-.5999-1.938-1.7294-3.253-.6076-.7073-1.4896-1.4972-2.6889-2.0395.5251-.1066 1.2328-.2035 2.0244-.1859 2.0515.0456 3.6746.8135 4.8242 2.2824a.908.908 0 0 1 .0667.1002c.7231 1.3556-.2762 6.2751-2.9867 10.5405zm-8.8166-6.1162c-.025.1794-.3089.4225-.6211.4225a.5821.5821 0 0 1-.0809-.0056c-.1873-.026-.3765-.144-.5059-.3156-.0458-.0605-.1203-.178-.1055-.2844.0055-.0401.0261-.0985.0925-.1488.1182-.0894.3518-.1226.6096-.0867.3163.0441.6426.1938.6113.4186zm7.9305-.4114c.0111.0792-.049.201-.1531.3102-.0683.0717-.212.1961-.4079.2232a.5456.5456 0 0 1-.075.0052c-.2935 0-.5414-.2344-.5607-.3717-.024-.1765.2641-.3106.5611-.352.297-.0414.6111.0088.6356.1851z"]},"redis":{"viewBox":"0 0 24 24","color":"#DC382D","paths":["M22.71 13.145c-1.66 2.092-3.452 4.483-7.038 4.483-3.203 0-4.397-2.825-4.48-5.12.701 1.484 2.073 2.685 4.214 2.63 4.117-.133 6.94-3.852 6.94-7.239 0-4.05-3.022-6.972-8.268-6.972-3.752 0-8.4 1.428-11.455 3.685C2.59 6.937 3.885 9.958 4.35 9.626c2.648-1.904 4.748-3.13 6.784-3.744C8.12 9.244.886 17.05 0 18.425c.1 1.261 1.66 4.648 2.424 4.648.232 0 .431-.133.664-.365a100.49 100.49 0 0 0 5.54-6.765c.222 3.104 1.748 6.898 6.014 6.898 3.819 0 7.604-2.756 9.33-8.965.2-.764-.73-1.361-1.261-.73zm-4.349-5.013c0 1.959-1.926 2.922-3.685 2.922-.941 0-1.664-.247-2.235-.568 1.051-1.592 2.092-3.225 3.21-4.973 1.972.334 2.71 1.43 2.71 2.619z"]},"mongodb":{"viewBox":"0 0 24 24","color":"#47A248","paths":["M17.193 9.555c-1.264-5.58-4.252-7.414-4.573-8.115-.28-.394-.53-.954-.735-1.44-.036.495-.055.685-.523 1.184-.723.566-4.438 3.682-4.74 10.02-.282 5.912 4.27 9.435 4.888 9.884l.07.05A73.49 73.49 0 0111.91 24h.481c.114-1.032.284-2.056.51-3.07.417-.296.604-.463.85-.693a11.342 11.342 0 003.639-8.464c.01-.814-.103-1.662-.197-2.218zm-5.336 8.195s0-8.291.275-8.29c.213 0 .49 10.695.49 10.695-.381-.045-.765-1.76-.765-2.405z"]},"linear":{"viewBox":"0 0 24 24","color":"#5E6AD2","paths":["M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z"]},"sentry":{"viewBox":"0 0 24 24","color":"#9B4DCA","paths":["M13.91 2.505c-.873-1.448-2.972-1.448-3.844 0L6.904 7.92a15.478 15.478 0 0 1 8.53 12.811h-2.221A13.301 13.301 0 0 0 5.784 9.814l-2.926 5.06a7.65 7.65 0 0 1 4.435 5.848H2.194a.365.365 0 0 1-.298-.534l1.413-2.402a5.16 5.16 0 0 0-1.614-.913L.296 19.275a2.182 2.182 0 0 0 .812 2.999 2.24 2.24 0 0 0 1.086.288h6.983a9.322 9.322 0 0 0-3.845-8.318l1.11-1.922a11.47 11.47 0 0 1 4.95 10.24h5.915a17.242 17.242 0 0 0-7.885-15.28l2.244-3.845a.37.37 0 0 1 .504-.13c.255.14 9.75 16.708 9.928 16.9a.365.365 0 0 1-.327.543h-2.287c.029.612.029 1.223 0 1.831h2.297a2.206 2.206 0 0 0 1.922-3.31z"]},"cloudflare":{"viewBox":"0 0 24 24","color":"#F38020","paths":["M16.5088 16.8447c.1475-.5068.0908-.9707-.1553-1.3154-.2246-.3164-.6045-.499-1.0615-.5205l-8.6592-.1123a.1559.1559 0 0 1-.1333-.0713c-.0283-.042-.0351-.0986-.021-.1553.0278-.084.1123-.1484.2036-.1562l8.7359-.1123c1.0351-.0489 2.1601-.8868 2.5537-1.9136l.499-1.3013c.0215-.0561.0293-.1128.0147-.168-.5625-2.5463-2.835-4.4453-5.5499-4.4453-2.5039 0-4.6284 1.6177-5.3876 3.8614-.4927-.3658-1.1187-.5625-1.794-.499-1.2026.119-2.1665 1.083-2.2861 2.2856-.0283.31-.0069.6128.0635.894C1.5683 13.171 0 14.7754 0 16.752c0 .1748.0142.3515.0352.5273.0141.083.0844.1475.1689.1475h15.9814c.0909 0 .1758-.0645.2032-.1553l.12-.4268zm2.7568-5.5634c-.0771 0-.1611 0-.2383.0112-.0566 0-.1054.0415-.127.0976l-.3378 1.1744c-.1475.5068-.0918.9707.1543 1.3164.2256.3164.6055.498 1.0625.5195l1.8437.1133c.0557 0 .1055.0263.1329.0703.0283.043.0351.1074.0214.1562-.0283.084-.1132.1485-.204.1553l-1.921.1123c-1.041.0488-2.1582.8867-2.5527 1.914l-.1406.3585c-.0283.0713.0215.1416.0986.1416h6.5977c.0771 0 .1474-.0489.169-.126.1122-.4082.1757-.837.1757-1.2803 0-2.6025-2.125-4.727-4.7344-4.727"]},"figma":{"viewBox":"0 0 24 24","color":"#F24E1E","paths":["M15.852 8.981h-4.588V0h4.588c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.491-4.49 4.491zM12.735 7.51h3.117c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-3.117V7.51zm0 1.471H8.148c-2.476 0-4.49-2.014-4.49-4.49S5.672 0 8.148 0h4.588v8.981zm-4.587-7.51c-1.665 0-3.019 1.355-3.019 3.019s1.354 3.02 3.019 3.02h3.117V1.471H8.148zm4.587 15.019H8.148c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h4.588v8.98zM8.148 8.981c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h3.117V8.981H8.148zM8.172 24c-2.489 0-4.515-2.014-4.515-4.49s2.014-4.49 4.49-4.49h4.588v4.441c0 2.503-2.047 4.539-4.563 4.539zm-.024-7.51a3.023 3.023 0 0 0-3.019 3.019c0 1.665 1.365 3.019 3.044 3.019 1.705 0 3.093-1.376 3.093-3.068v-2.97H8.148zm7.704 0h-.098c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h.098c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.49-4.49 4.49zm-.097-7.509c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h.098c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-.098z"]},"elasticsearch":{"viewBox":"0 0 24 24","color":"#00BFB3","paths":["M13.394 0C8.683 0 4.609 2.716 2.644 6.667h15.641a4.77 4.77 0 0 0 3.073-1.11c.446-.375.864-.785 1.247-1.243l.001-.002A11.974 11.974 0 0 0 13.394 0zM1.804 8.889a12.009 12.009 0 0 0 0 6.222h14.7a3.111 3.111 0 1 0 0-6.222zm.84 8.444C4.61 21.283 8.684 24 13.395 24c3.701 0 7.011-1.677 9.212-4.312l-.001-.002a9.958 9.958 0 0 0-1.247-1.243 4.77 4.77 0 0 0-3.073-1.11z"]},"googlecalendar":{"viewBox":"0 0 24 24","color":"#4285F4","paths":["M18.316 5.684H24v12.632h-5.684V5.684zM5.684 24h12.632v-5.684H5.684V24zM18.316 5.684V0H1.895A1.894 1.894 0 0 0 0 1.895v16.421h5.684V5.684h12.632zm-7.207 6.25v-.065c.272-.144.5-.349.687-.617s.279-.595.279-.982c0-.379-.099-.72-.3-1.025a2.05 2.05 0 0 0-.832-.714 2.703 2.703 0 0 0-1.197-.257c-.6 0-1.094.156-1.481.467-.386.311-.65.671-.793 1.078l1.085.452c.086-.249.224-.461.413-.633.189-.172.445-.257.767-.257.33 0 .602.088.816.264a.86.86 0 0 1 .322.703c0 .33-.12.589-.36.778-.24.19-.535.284-.886.284h-.567v1.085h.633c.407 0 .748.109 1.02.327.272.218.407.499.407.843 0 .336-.129.614-.387.832s-.565.327-.924.327c-.351 0-.651-.103-.897-.311-.248-.208-.422-.502-.521-.881l-1.096.452c.178.616.505 1.082.977 1.401.472.319.984.478 1.538.477a2.84 2.84 0 0 0 1.293-.291c.382-.193.684-.458.902-.794.218-.336.327-.72.327-1.149 0-.429-.115-.797-.344-1.105a2.067 2.067 0 0 0-.881-.689zm2.093-1.931l.602.913L15 10.045v5.744h1.187V8.446h-.827l-2.158 1.557zM22.105 0h-3.289v5.184H24V1.895A1.894 1.894 0 0 0 22.105 0zm-3.289 23.5l4.684-4.684h-4.684V23.5zM0 22.105C0 23.152.848 24 1.895 24h3.289v-5.184H0v3.289z"]},"googlesheets":{"viewBox":"0 0 24 24","color":"#34A853","paths":["M11.318 12.545H7.91v-1.909h3.41v1.91zM14.728 0v6h6l-6-6zm1.363 10.636h-3.41v1.91h3.41v-1.91zm0 3.273h-3.41v1.91h3.41v-1.91zM20.727 6.5v15.864c0 .904-.732 1.636-1.636 1.636H4.909a1.636 1.636 0 0 1-1.636-1.636V1.636C3.273.732 4.005 0 4.909 0h9.318v6.5h6.5zm-3.273 2.773H6.545v7.909h10.91v-7.91zm-6.136 4.636H7.91v1.91h3.41v-1.91z"]},"cursor":{"viewBox":"0 0 24 24","color":"currentColor","paths":["M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23"]},"brave":{"viewBox":"0 0 24 24","color":"#FB542B","paths":["M15.68 0l2.096 2.38s1.84-.512 2.709.358c.868.87 1.584 1.638 1.584 1.638l-.562 1.381.715 2.047s-2.104 7.98-2.35 8.955c-.486 1.919-.818 2.66-2.198 3.633-1.38.972-3.884 2.66-4.293 2.916-.409.256-.92.692-1.38.692-.46 0-.97-.436-1.38-.692a185.796 185.796 0 01-4.293-2.916c-1.38-.973-1.712-1.714-2.197-3.633-.247-.975-2.351-8.955-2.351-8.955l.715-2.047-.562-1.381s.716-.768 1.585-1.638c.868-.87 2.708-.358 2.708-.358L8.321 0h7.36zm-3.679 14.936c-.14 0-1.038.317-1.758.69-.72.373-1.242.637-1.409.742-.167.104-.065.301.087.409.152.107 2.194 1.69 2.393 1.866.198.175.489.464.687.464.198 0 .49-.29.688-.464.198-.175 2.24-1.759 2.392-1.866.152-.108.254-.305.087-.41-.167-.104-.689-.368-1.41-.741-.72-.373-1.617-.69-1.757-.69zm0-11.278s-.409.001-1.022.206-1.278.46-1.584.46c-.307 0-2.581-.434-2.581-.434S4.119 7.152 4.119 7.849c0 .697.339.881.68 1.243l2.02 2.149c.192.203.59.511.356 1.066-.235.555-.58 1.26-.196 1.977.384.716 1.042 1.194 1.464 1.115.421-.08 1.412-.598 1.776-.834.364-.237 1.518-1.19 1.518-1.554 0-.365-1.193-1.02-1.413-1.168-.22-.15-1.226-.725-1.247-.95-.02-.227-.012-.293.284-.851.297-.559.831-1.304.742-1.8-.089-.495-.95-.753-1.565-.986-.615-.232-1.799-.671-1.947-.74-.148-.068-.11-.133.339-.175.448-.043 1.719-.212 2.292-.052.573.16 1.552.403 1.632.532.079.13.149.134.067.579-.081.445-.5 2.581-.541 2.96-.04.38-.12.63.288.724.409.094 1.097.256 1.333.256s.924-.162 1.333-.256c.408-.093.329-.344.288-.723-.04-.38-.46-2.516-.541-2.961-.082-.445-.012-.45.067-.579.08-.129 1.059-.372 1.632-.532.573-.16 1.845.009 2.292.052.449.042.487.107.339.175-.148.069-1.332.508-1.947.74-.615.233-1.476.49-1.565.986-.09.496.445 1.241.742 1.8.297.558.304.624.284.85-.02.226-1.026.802-1.247.95-.22.15-1.413.804-1.413 1.169 0 .364 1.154 1.317 1.518 1.554.364.236 1.355.755 1.776.834.422.079 1.08-.4 1.464-1.115.384-.716.039-1.422-.195-1.977-.235-.555.163-.863.355-1.066l2.02-2.149c.341-.362.68-.546.68-1.243 0-.697-2.695-3.96-2.695-3.96s-2.274.436-2.58.436c-.307 0-.972-.256-1.585-.461-.613-.205-1.022-.206-1.022-.206z"]},"anthropic":{"viewBox":"0 0 24 24","color":"currentColor","paths":["M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z"]},"youtube":{"viewBox":"0 0 24 24","color":"#FF0000","paths":["M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"]},"trello":{"viewBox":"0 0 24 24","color":"#0052CC","paths":["M21.147 0H2.853A2.86 2.86 0 000 2.853v18.294A2.86 2.86 0 002.853 24h18.294A2.86 2.86 0 0024 21.147V2.853A2.86 2.86 0 0021.147 0zM10.34 17.287a.953.953 0 01-.953.953h-4a.954.954 0 01-.954-.953V5.38a.953.953 0 01.954-.953h4a.954.954 0 01.953.953zm9.233-5.467a.944.944 0 01-.953.947h-4a.947.947 0 01-.953-.947V5.38a.953.953 0 01.953-.953h4a.954.954 0 01.953.953z"]},"grafana":{"viewBox":"0 0 24 24","color":"#F46800","paths":["M23.02 10.59a8.578 8.578 0 0 0-.862-3.034 8.911 8.911 0 0 0-1.789-2.445c.337-1.342-.413-2.505-.413-2.505-1.292-.08-2.113.4-2.416.62-.052-.02-.102-.044-.154-.064-.22-.089-.446-.172-.677-.247-.231-.073-.47-.14-.711-.197a9.867 9.867 0 0 0-.875-.161C14.557.753 12.94 0 12.94 0c-1.804 1.145-2.147 2.744-2.147 2.744l-.018.093c-.098.029-.2.057-.298.088-.138.042-.275.094-.413.143-.138.055-.275.107-.41.166a8.869 8.869 0 0 0-1.557.87l-.063-.029c-2.497-.955-4.716.195-4.716.195-.203 2.658.996 4.33 1.235 4.636a11.608 11.608 0 0 0-.607 2.635C1.636 12.677.953 15.014.953 15.014c1.926 2.214 4.171 2.351 4.171 2.351.003-.002.006-.002.006-.005.285.509.615.994.986 1.446.156.19.32.371.488.548-.704 2.009.099 3.68.099 3.68 2.144.08 3.553-.937 3.849-1.173a9.784 9.784 0 0 0 3.164.501h.08l.055-.003.107-.002.103-.005.003.002c1.01 1.44 2.788 1.646 2.788 1.646 1.264-1.332 1.337-2.653 1.337-2.94v-.058c0-.02-.003-.039-.003-.06.265-.187.52-.387.758-.6a7.875 7.875 0 0 0 1.415-1.7c1.43.083 2.437-.885 2.437-.885-.236-1.49-1.085-2.216-1.264-2.354l-.018-.013-.016-.013a.217.217 0 0 1-.031-.02c.008-.092.016-.18.02-.27.011-.162.016-.323.016-.48v-.253l-.005-.098-.008-.135a1.891 1.891 0 0 0-.01-.13c-.003-.042-.008-.083-.013-.125l-.016-.124-.018-.122a6.215 6.215 0 0 0-2.032-3.73 6.015 6.015 0 0 0-3.222-1.46 6.292 6.292 0 0 0-.85-.048l-.107.002h-.063l-.044.003-.104.008a4.777 4.777 0 0 0-3.335 1.695c-.332.4-.592.84-.768 1.297a4.594 4.594 0 0 0-.312 1.817l.003.091c.005.055.007.11.013.164a3.615 3.615 0 0 0 .698 1.82 3.53 3.53 0 0 0 1.827 1.282c.33.098.66.14.971.137.039 0 .078 0 .114-.002l.063-.003c.02 0 .041-.003.062-.003.034-.002.065-.007.099-.01.007 0 .018-.003.028-.003l.031-.005.06-.008a1.18 1.18 0 0 0 .112-.02c.036-.008.072-.013.109-.024a2.634 2.634 0 0 0 .914-.415c.028-.02.056-.041.085-.065a.248.248 0 0 0 .039-.35.244.244 0 0 0-.309-.06l-.078.042c-.09.044-.184.083-.283.116a2.476 2.476 0 0 1-.475.096c-.028.003-.054.006-.083.006l-.083.002c-.026 0-.054 0-.08-.002l-.102-.006h-.012l-.024.006c-.016-.003-.031-.003-.044-.006-.031-.002-.06-.007-.091-.01a2.59 2.59 0 0 1-.724-.213 2.557 2.557 0 0 1-.667-.438 2.52 2.52 0 0 1-.805-1.475 2.306 2.306 0 0 1-.029-.444l.006-.122v-.023l.002-.031c.003-.021.003-.04.005-.06a3.163 3.163 0 0 1 1.352-2.29 3.12 3.12 0 0 1 .937-.43 2.946 2.946 0 0 1 .776-.101h.06l.07.002.045.003h.026l.07.005a4.041 4.041 0 0 1 1.635.49 3.94 3.94 0 0 1 1.602 1.662 3.77 3.77 0 0 1 .397 1.414l.005.076.003.075c.002.026.002.05.002.075 0 .024.003.052 0 .07v.065l-.002.073-.008.174a6.195 6.195 0 0 1-.08.639 5.1 5.1 0 0 1-.267.927 5.31 5.31 0 0 1-.624 1.13 5.052 5.052 0 0 1-3.237 2.014 4.82 4.82 0 0 1-.649.066l-.039.003h-.287a6.607 6.607 0 0 1-1.716-.265 6.776 6.776 0 0 1-3.4-2.274 6.75 6.75 0 0 1-.746-1.15 6.616 6.616 0 0 1-.714-2.596l-.005-.083-.002-.02v-.056l-.003-.073v-.096l-.003-.104v-.07l.003-.163c.008-.22.026-.45.054-.678a8.707 8.707 0 0 1 .28-1.355c.128-.444.286-.872.473-1.277a7.04 7.04 0 0 1 1.456-2.1 5.925 5.925 0 0 1 .953-.763c.169-.111.343-.213.524-.306.089-.05.182-.091.273-.135.047-.02.093-.042.138-.062a7.177 7.177 0 0 1 .714-.267l.145-.045c.049-.015.098-.026.148-.041.098-.029.197-.052.296-.076.049-.013.1-.02.15-.033l.15-.032.151-.028.076-.013.075-.01.153-.024c.057-.01.114-.013.171-.023l.169-.021c.036-.003.073-.008.106-.01l.073-.008.036-.003.042-.002c.057-.003.114-.008.171-.01l.086-.006h.023l.037-.003.145-.007a7.999 7.999 0 0 1 1.708.125 7.917 7.917 0 0 1 2.048.68 8.253 8.253 0 0 1 1.672 1.09l.09.077.089.078c.06.052.114.107.171.159.057.052.112.106.166.16.052.055.107.107.159.164a8.671 8.671 0 0 1 1.41 1.978c.012.026.028.052.04.078l.04.078.075.156c.023.051.05.1.07.153l.065.15a8.848 8.848 0 0 1 .45 1.34.19.19 0 0 0 .201.142.186.186 0 0 0 .172-.184c.01-.246.002-.532-.024-.856z"]},"prometheus":{"viewBox":"0 0 24 24","color":"#E6522C","paths":["M12 0C5.373 0 0 5.372 0 12c0 6.627 5.373 12 12 12s12-5.373 12-12c0-6.628-5.373-12-12-12zm0 22.46c-1.885 0-3.414-1.26-3.414-2.814h6.828c0 1.553-1.528 2.813-3.414 2.813zm5.64-3.745H6.36v-2.046h11.28v2.046zm-.04-3.098H6.391c-.037-.043-.075-.086-.111-.13-1.155-1.401-1.427-2.133-1.69-2.879-.005-.025 1.4.287 2.395.511 0 0 .513.119 1.262.255-.72-.843-1.147-1.915-1.147-3.01 0-2.406 1.845-4.508 1.18-6.207.648.053 1.34 1.367 1.387 3.422.689-.951.977-2.69.977-3.755 0-1.103.727-2.385 1.454-2.429-.648 1.069.168 1.984.894 4.256.272.854.237 2.29.447 3.201.07-1.892.395-4.652 1.595-5.605-.529 1.2.079 2.702.494 3.424.671 1.164 1.078 2.047 1.078 3.716a4.642 4.642 0 01-1.11 2.996c.792-.149 1.34-.283 1.34-.283l2.573-.502s-.374 1.538-1.81 3.019z"]},"shopify":{"viewBox":"0 0 24 24","color":"#7AB55C","paths":["M15.337 23.979l7.216-1.561s-2.604-17.613-2.625-17.73c-.018-.116-.114-.192-.211-.192s-1.929-.136-1.929-.136-1.275-1.274-1.439-1.411c-.045-.037-.075-.057-.121-.074l-.914 21.104h.023zM11.71 11.305s-.81-.424-1.774-.424c-1.447 0-1.504.906-1.504 1.141 0 1.232 3.24 1.715 3.24 4.629 0 2.295-1.44 3.76-3.406 3.76-2.354 0-3.54-1.465-3.54-1.465l.646-2.086s1.245 1.066 2.28 1.066c.675 0 .975-.545.975-.932 0-1.619-2.654-1.694-2.654-4.359-.034-2.237 1.571-4.416 4.827-4.416 1.257 0 1.875.361 1.875.361l-.945 2.715-.02.01zM11.17.83c.136 0 .271.038.405.135-.984.465-2.064 1.639-2.508 3.992-.656.213-1.293.405-1.889.578C7.697 3.75 8.951.84 11.17.84V.83zm1.235 2.949v.135c-.754.232-1.583.484-2.394.736.466-1.777 1.333-2.645 2.085-2.971.193.501.309 1.176.309 2.1zm.539-2.234c.694.074 1.141.867 1.429 1.755-.349.114-.735.231-1.158.366v-.252c0-.752-.096-1.371-.271-1.871v.002zm2.992 1.289c-.02 0-.06.021-.078.021s-.289.075-.714.21c-.423-1.233-1.176-2.37-2.508-2.37h-.115C12.135.209 11.669 0 11.265 0 8.159 0 6.675 3.877 6.21 5.846c-1.194.365-2.063.636-2.16.674-.675.213-.694.232-.772.87-.075.462-1.83 14.063-1.83 14.063L15.009 24l.927-21.166z"]},"deepseek":{"viewBox":"0 0 24 24","color":"#4D6BFE","paths":["M23.748 4.651c-.254-.124-.364.113-.512.233-.051.04-.094.09-.137.137-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.155-.708-.311-.955-.65-.172-.24-.219-.509-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.094.172.187.129.323-.082.28-.18.553-.266.833-.055.179-.137.218-.328.14a5.5 5.5 0 0 1-1.737-1.179c-.857-.828-1.631-1.743-2.597-2.46a12 12 0 0 0-.689-.47c-.985-.957.13-1.743.387-1.836.27-.098.094-.433-.778-.428-.872.003-1.67.295-2.687.685a3 3 0 0 1-.465.136 9.6 9.6 0 0 0-2.883-.101c-1.885.21-3.39 1.1-4.497 2.622C.082 8.776-.231 10.854.152 13.02c.403 2.284 1.568 4.175 3.36 5.653 1.857 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.132-.284 4.994-1.86.47.234.962.328 1.78.398.629.058 1.235-.031 1.705-.129.735-.155.684-.836.418-.961-2.155-1.004-1.682-.595-2.112-.926 1.095-1.295 2.768-3.598 3.284-6.733.05-.346.115-.834.108-1.114-.004-.171.035-.238.23-.257a4.2 4.2 0 0 0 1.545-.475c1.397-.763 1.96-2.016 2.093-3.517.02-.23-.004-.467-.247-.588M11.58 18.168c-2.088-1.642-3.101-2.183-3.52-2.16-.39.024-.32.472-.234.763.09.288.207.487.371.74.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.168-1.361-.801-2.5-1.86-3.301-3.306-.775-1.393-1.225-2.888-1.299-4.482-.02-.385.094-.522.477-.592a4.7 4.7 0 0 1 1.53-.038c2.131.311 3.946 1.264 5.467 2.774.868.86 1.525 1.887 2.202 2.89.72 1.066 1.494 2.082 2.48 2.915.348.291.626.513.892.677-.802.09-2.14.109-3.055-.615zm1.001-6.44a.306.306 0 0 1 .415-.287.3.3 0 0 1 .113.074.3.3 0 0 1 .086.214c0 .17-.136.307-.308.307a.303.303 0 0 1-.306-.307m3.11 1.596c-.2.081-.4.151-.591.16a1.25 1.25 0 0 1-.798-.254c-.274-.23-.47-.358-.551-.758a1.7 1.7 0 0 1 .015-.588c.07-.327-.007-.537-.238-.727-.188-.156-.426-.199-.689-.199a.6.6 0 0 1-.254-.078.253.253 0 0 1-.114-.358 1 1 0 0 1 .192-.21c.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.392.451.462.576.685.915.176.264.336.536.446.848.066.194-.02.353-.25.45"]},"n8n":{"viewBox":"0 0 24 24","color":"#EA4B71","paths":["M21.4737 5.6842c-1.1772 0-2.1663.8051-2.4468 1.8947h-2.8955c-1.235 0-2.289.893-2.492 2.111l-.1038.623a1.263 1.263 0 0 1-1.246 1.0555H11.289c-.2805-1.0896-1.2696-1.8947-2.4468-1.8947s-2.1663.8051-2.4467 1.8947H4.973c-.2805-1.0896-1.2696-1.8947-2.4468-1.8947C1.1311 9.4737 0 10.6047 0 12s1.131 2.5263 2.5263 2.5263c1.1772 0 2.1663-.8051 2.4468-1.8947h1.4223c.2804 1.0896 1.2696 1.8947 2.4467 1.8947 1.1772 0 2.1663-.8051 2.4468-1.8947h1.0008a1.263 1.263 0 0 1 1.2459 1.0555l.1038.623c.203 1.218 1.257 2.111 2.492 2.111h.3692c.2804 1.0895 1.2696 1.8947 2.4468 1.8947 1.3952 0 2.5263-1.131 2.5263-2.5263s-1.131-2.5263-2.5263-2.5263c-1.1772 0-2.1664.805-2.4468 1.8947h-.3692a1.263 1.263 0 0 1-1.246-1.0555l-.1037-.623A2.52 2.52 0 0 0 13.9607 12a2.52 2.52 0 0 0 .821-1.4794l.1038-.623a1.263 1.263 0 0 1 1.2459-1.0555h2.8955c.2805 1.0896 1.2696 1.8947 2.4468 1.8947 1.3952 0 2.5263-1.131 2.5263-2.5263s-1.131-2.5263-2.5263-2.5263m0 1.2632a1.263 1.263 0 0 1 1.2631 1.2631 1.263 1.263 0 0 1-1.2631 1.2632 1.263 1.263 0 0 1-1.2632-1.2632 1.263 1.263 0 0 1 1.2632-1.2631M2.5263 10.7368A1.263 1.263 0 0 1 3.7895 12a1.263 1.263 0 0 1-1.2632 1.2632A1.263 1.263 0 0 1 1.2632 12a1.263 1.263 0 0 1 1.2631-1.2632m6.3158 0A1.263 1.263 0 0 1 10.1053 12a1.263 1.263 0 0 1-1.2632 1.2632A1.263 1.263 0 0 1 7.579 12a1.263 1.263 0 0 1 1.2632-1.2632m10.1053 3.7895a1.263 1.263 0 0 1 1.2631 1.2632 1.263 1.263 0 0 1-1.2631 1.2631 1.263 1.263 0 0 1-1.2632-1.2631 1.263 1.263 0 0 1 1.2632-1.2632"]},"zapier":{"viewBox":"0 0 24 24","color":"#FF4F00","paths":["M4.157 0A4.151 4.151 0 0 0 0 4.161v15.678A4.151 4.151 0 0 0 4.157 24h15.682A4.152 4.152 0 0 0 24 19.839V4.161A4.152 4.152 0 0 0 19.839 0H4.157Zm10.61 8.761h.03a.577.577 0 0 1 .23.038.585.585 0 0 1 .201.124.63.63 0 0 1 .162.431.612.612 0 0 1-.162.435.58.58 0 0 1-.201.128.58.58 0 0 1-.23.042.529.529 0 0 1-.235-.042.585.585 0 0 1-.332-.328.559.559 0 0 1-.038-.235.613.613 0 0 1 .17-.431.59.59 0 0 1 .405-.162Zm2.853 1.572c.03.004.061.004.095.004.325-.011.646.064.937.219.238.144.431.355.552.609.128.279.189.582.185.888v.193a2 2 0 0 1 0 .219h-2.498c.003.227.075.45.204.642a.78.78 0 0 0 .646.265.714.714 0 0 0 .484-.136.642.642 0 0 0 .23-.318l.915.257a1.398 1.398 0 0 1-.28.537c-.14.159-.321.284-.521.355a2.234 2.234 0 0 1-.836.136 1.923 1.923 0 0 1-1.001-.245 1.618 1.618 0 0 1-.665-.703 2.221 2.221 0 0 1-.227-1.036 1.95 1.95 0 0 1 .48-1.398 1.9 1.9 0 0 1 1.3-.488Zm-9.607.023c.162.004.325.026.48.079.207.065.4.174.563.314.26.302.393.692.366 1.088v2.276H8.53l-.109-.711h-.065c-.064.163-.155.31-.272.439a1.122 1.122 0 0 1-.374.264 1.023 1.023 0 0 1-.453.083 1.334 1.334 0 0 1-.866-.264.965.965 0 0 1-.329-.801.993.993 0 0 1 .076-.431 1.02 1.02 0 0 1 .242-.363 1.478 1.478 0 0 1 1.043-.303h.952v-.181a.696.696 0 0 0-.136-.454.553.553 0 0 0-.438-.154.695.695 0 0 0-.378.086.48.48 0 0 0-.193.254l-.99-.144a1.26 1.26 0 0 1 .257-.563c.14-.174.321-.302.533-.378.261-.091.54-.136.82-.129.053-.003.106-.007.163-.007Zm4.384.007c.174 0 .347.038.506.114.182.083.34.211.458.374.257.423.377.911.351 1.406a2.53 2.53 0 0 1-.355 1.448 1.148 1.148 0 0 1-1.009.517c-.204 0-.401-.045-.582-.136a1.052 1.052 0 0 1-.48-.457 1.298 1.298 0 0 1-.114-.234h-.045l.004 1.784h-1.059v-4.713h.904l.117.805h.057c.068-.208.177-.401.328-.56a1.129 1.129 0 0 1 .843-.344h.076v-.004Zm7.559.084h.903l.113.805h.053a1.37 1.37 0 0 1 .235-.484.813.813 0 0 1 .313-.242.82.82 0 0 1 .39-.076h.234v1.051h-.401a.662.662 0 0 0-.313.008.623.623 0 0 0-.272.155.663.663 0 0 0-.174.26.683.683 0 0 0-.027.314v1.875h-1.054v-3.666Zm-17.515.003h3.262v.896L3.73 13.104l.034.113h1.973l.042.9H2.4v-.9l1.931-1.754-.045-.117H2.441v-.896Zm11.815 0h1.055v3.659h-1.055V10.45Zm3.443.684.019.016a.69.69 0 0 0-.351.045.756.756 0 0 0-.287.204c-.11.155-.174.336-.189.522h1.545c-.034-.526-.257-.787-.74-.787h.003Zm-5.718.163c-.026 0-.057 0-.083.004a.78.78 0 0 0-.31.053.746.746 0 0 0-.257.189 1.016 1.016 0 0 0-.204.695v.064c-.015.257.057.507.204.711a.634.634 0 0 0 .253.196.638.638 0 0 0 .314.061.644.644 0 0 0 .578-.265c.14-.223.204-.48.189-.74a1.216 1.216 0 0 0-.181-.711.677.677 0 0 0-.503-.257Zm-4.509 1.266a.464.464 0 0 0-.268.102.373.373 0 0 0-.114.276c0 .053.008.106.027.155a.375.375 0 0 0 .087.132.576.576 0 0 0 .397.11v.004a.863.863 0 0 0 .563-.182.573.573 0 0 0 .211-.457v-.14h-.903Z"]},"slack":{"viewBox":"0 0 448 512","color":"#4A154B","paths":["M94.12 315.1c0 25.9-21.16 47.06-47.06 47.06S0 341 0 315.1c0-25.9 21.16-47.06 47.06-47.06h47.06v47.06zm23.72 0c0-25.9 21.16-47.06 47.06-47.06s47.06 21.16 47.06 47.06v117.84c0 25.9-21.16 47.06-47.06 47.06s-47.06-21.16-47.06-47.06V315.1zm47.06-188.98c-25.9 0-47.06-21.16-47.06-47.06S139 32 164.9 32s47.06 21.16 47.06 47.06v47.06H164.9zm0 23.72c25.9 0 47.06 21.16 47.06 47.06s-21.16 47.06-47.06 47.06H47.06C21.16 243.96 0 222.8 0 196.9s21.16-47.06 47.06-47.06H164.9zm188.98 47.06c0-25.9 21.16-47.06 47.06-47.06 25.9 0 47.06 21.16 47.06 47.06s-21.16 47.06-47.06 47.06h-47.06V196.9zm-23.72 0c0 25.9-21.16 47.06-47.06 47.06-25.9 0-47.06-21.16-47.06-47.06V79.06c0-25.9 21.16-47.06 47.06-47.06 25.9 0 47.06 21.16 47.06 47.06V196.9zM283.1 385.88c25.9 0 47.06 21.16 47.06 47.06 0 25.9-21.16 47.06-47.06 47.06-25.9 0-47.06-21.16-47.06-47.06v-47.06h47.06zm0-23.72c-25.9 0-47.06-21.16-47.06-47.06 0-25.9 21.16-47.06 47.06-47.06h117.84c25.9 0 47.06 21.16 47.06 47.06 0 25.9-21.16 47.06-47.06 47.06H283.1z"]},"aws":{"viewBox":"0 0 640 512","color":"#FF9900","paths":["M180.41 203.01c-.72 22.65 10.6 32.68 10.88 39.05a8.164 8.164 0 0 1-4.1 6.27l-12.8 8.96a10.66 10.66 0 0 1-5.63 1.92c-.43-.02-8.19 1.83-20.48-25.61a78.608 78.608 0 0 1-62.61 29.45c-16.28.89-60.4-9.24-58.13-56.21-1.59-38.28 34.06-62.06 70.93-60.05 7.1.02 21.6.37 46.99 6.27v-15.62c2.69-26.46-14.7-46.99-44.81-43.91-2.4.01-19.4-.5-45.84 10.11-7.36 3.38-8.3 2.82-10.75 2.82-7.41 0-4.36-21.48-2.94-24.2 5.21-6.4 35.86-18.35 65.94-18.18a76.857 76.857 0 0 1 55.69 17.28 70.285 70.285 0 0 1 17.67 52.36l-.01 69.29zM93.99 235.4c32.43-.47 46.16-19.97 49.29-30.47 2.46-10.05 2.05-16.41 2.05-27.4-9.67-2.32-23.59-4.85-39.56-4.87-15.15-1.14-42.82 5.63-41.74 32.26-1.24 16.79 11.12 31.4 29.96 30.48zm170.92 23.05c-7.86.72-11.52-4.86-12.68-10.37l-49.8-164.65c-.97-2.78-1.61-5.65-1.92-8.58a4.61 4.61 0 0 1 3.86-5.25c.24-.04-2.13 0 22.25 0 8.78-.88 11.64 6.03 12.55 10.37l35.72 140.83 33.16-140.83c.53-3.22 2.94-11.07 12.8-10.24h17.16c2.17-.18 11.11-.5 12.68 10.37l33.42 142.63L420.98 80.1c.48-2.18 2.72-11.37 12.68-10.37h19.72c.85-.13 6.15-.81 5.25 8.58-.43 1.85 3.41-10.66-52.75 169.9-1.15 5.51-4.82 11.09-12.68 10.37h-18.69c-10.94 1.15-12.51-9.66-12.68-10.75L328.67 110.7l-32.78 136.99c-.16 1.09-1.73 11.9-12.68 10.75h-18.3zm273.48 5.63c-5.88.01-33.92-.3-57.36-12.29a12.802 12.802 0 0 1-7.81-11.91v-10.75c0-8.45 6.2-6.9 8.83-5.89 10.04 4.06 16.48 7.14 28.81 9.6 36.65 7.53 52.77-2.3 56.72-4.48 13.15-7.81 14.19-25.68 5.25-34.95-10.48-8.79-15.48-9.12-53.13-21-4.64-1.29-43.7-13.61-43.79-52.36-.61-28.24 25.05-56.18 69.52-55.95 12.67-.01 46.43 4.13 55.57 15.62 1.35 2.09 2.02 4.55 1.92 7.04v10.11c0 4.44-1.62 6.66-4.87 6.66-7.71-.86-21.39-11.17-49.16-10.75-6.89-.36-39.89.91-38.41 24.97-.43 18.96 26.61 26.07 29.7 26.89 36.46 10.97 48.65 12.79 63.12 29.58 17.14 22.25 7.9 48.3 4.35 55.44-19.08 37.49-68.42 34.44-69.26 34.42zm40.2 104.86c-70.03 51.72-171.69 79.25-258.49 79.25A469.127 469.127 0 0 1 2.83 327.46c-6.53-5.89-.77-13.96 7.17-9.47a637.37 637.37 0 0 0 316.88 84.12 630.22 630.22 0 0 0 241.59-49.55c11.78-5 21.77 7.8 10.12 16.38zm29.19-33.29c-8.96-11.52-59.28-5.38-81.81-2.69-6.79.77-7.94-5.12-1.79-9.47 40.07-28.17 105.88-20.1 113.44-10.63 7.55 9.47-2.05 75.41-39.56 106.91-5.76 4.87-11.27 2.3-8.71-4.1 8.44-21.25 27.39-68.49 18.43-80.02z"]},"gmail":{"viewBox":"0 0 512 512","paths":[["#4285f4","M34.9 448h81.5V250.2L0 163v250.2C0 432.5 15.7 448 34.9 448"],["#34a853","M395.6 448h81.5c19.3 0 34.9-15.7 34.9-34.9V163l-116.4 87.3"],["#fbbc04","M395.6 99v151.3L512 163v-46.5c0-43.2-49.3-67.8-83.8-41.9"],["#ea4335","M116.4 250.2V99L256 203.7 395.6 99v151.3L256 355"],["#c5221f","M0 116.4V163l116.4 87.3V99L83.8 74.5C49.2 48.6 0 73.2 0 116.4"]]},"googledrive":{"viewBox":"0 0 256.002 228.731","paths":[["#0066da","m19.354 196.034 11.29 19.5c2.346 4.106 5.718 7.332 9.677 9.678 11.34-14.394 19.232-25.44 23.68-33.137 4.513-7.811 10.06-20.03 16.641-36.655-17.736-2.335-31.176-3.502-40.32-3.502-8.777 0-22.217 1.167-40.322 3.502 0 4.545 1.173 9.09 3.519 13.196z"],["#ea4335","M215.681 225.212c3.96-2.346 7.332-5.572 9.677-9.677l4.692-8.064 22.434-38.855a26.566 26.566 0 0 0 3.518-13.196c-18.21-2.335-31.625-3.502-40.247-3.502-9.266 0-22.682 1.167-40.248 3.502 6.503 16.716 11.977 28.935 16.422 36.655 4.483 7.789 12.4 18.834 23.752 33.137z"],["#00832d","M128.001 73.311c13.12-15.845 22.162-28.064 27.125-36.655 3.997-6.918 8.396-17.964 13.196-33.137C164.363 1.173 159.818 0 155.126 0h-54.25C96.184 0 91.64 1.32 87.68 3.519c6.106 17.402 11.288 29.787 15.544 37.154 4.704 8.142 12.963 19.021 24.777 32.638z"],["#2684fc","M175.36 155.42H80.642l-40.32 69.792c3.958 2.346 8.503 3.519 13.195 3.519h148.968c4.692 0 9.238-1.32 13.196-3.52z"],["#00ac47","M128.001 73.311 87.681 3.52c-3.96 2.346-7.332 5.571-9.678 9.677L3.519 142.224A26.567 26.567 0 0 0 0 155.42h80.642z"],["#ffba00","m215.242 77.71-37.243-64.514c-2.345-4.106-5.718-7.331-9.677-9.677l-40.32 69.792 47.358 82.109h80.496c0-4.546-1.173-9.09-3.519-13.196z"]]},"context7":{"viewBox":"0 0 28 28","rect":["#000000",28,28,4],"paths":[["#ffffff","M10.5724 15.2565C10.5724 17.5025 9.6613 19.3778 8.17805 21.1047H11.6319L11.6319 22.7786H6.33459V21.1895C7.95557 19.3566 8.58065 17.8628 8.58065 15.2565L10.5724 15.2565Z"],["#ffffff","M17.4276 15.2565C17.4276 17.5025 18.3387 19.3778 19.822 21.1047H16.3681V22.7786H21.6654V21.1895C20.0444 19.3566 19.4194 17.8628 19.4194 15.2565H17.4276Z"],["#ffffff","M10.5724 12.7435C10.5724 10.4975 9.66131 8.62224 8.17807 6.89532L11.6319 6.89532V5.22137L6.33461 5.22137V6.81056C7.95558 8.64343 8.58066 10.1373 8.58066 12.7435L10.5724 12.7435Z"],["#ffffff","M17.4276 12.7435C17.4276 10.4975 18.3387 8.62224 19.822 6.89532L16.3681 6.89532L16.3681 5.22138L21.6654 5.22138V6.81056C20.0445 8.64343 19.4194 10.1373 19.4194 12.7435H17.4276Z"]]}}
    var BRAND_ALIASES = {github:'github',gitlab:'gitlab',slack:'slack',notion:'notion',context7:'context7',gmail:'gmail',googledrive:'googledrive',gdrive:'googledrive',googlecalendar:'googlecalendar',gcal:'googlecalendar',googlesheets:'googlesheets',gsheets:'googlesheets',dropbox:'dropbox',stripe:'stripe',supabase:'supabase',docker:'docker',kubernetes:'kubernetes',k8s:'kubernetes',postgres:'postgresql',postgresql:'postgresql',redis:'redis',mongodb:'mongodb',mongo:'mongodb',linear:'linear',sentry:'sentry',cloudflare:'cloudflare',figma:'figma',elasticsearch:'elasticsearch',elastic:'elasticsearch',cursor:'cursor',brave:'brave',bravesearch:'brave',anthropic:'anthropic',youtube:'youtube',trello:'trello',grafana:'grafana',prometheus:'prometheus',shopify:'shopify',deepseek:'deepseek',n8n:'n8n',zapier:'zapier',aws:'aws'}
    var BRAND_PACKAGES = {'@upstash/context7-mcp':'context7','@modelcontextprotocol/server-github':'github','@github/github-mcp-server':'github','@modelcontextprotocol/server-gitlab':'gitlab','@modelcontextprotocol/server-slack':'slack','@modelcontextprotocol/server-gdrive':'googledrive','@modelcontextprotocol/server-postgres':'postgresql','@supabase/mcp-server-supabase':'supabase'}
    var CATALOG = [
      { id:'github', name:'GitHub', descZh:'Issues、PR、CI 与仓库协作', descEn:'Issues, PRs, CI and repositories',
        cloud:{ url:'https://api.githubcopilot.com/mcp/', tokenHeader:'Authorization' },
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-github'], envKey:'GITHUB_PERSONAL_ACCESS_TOKEN' } },
      { id:'gitlab', name:'GitLab', descZh:'合并请求、议题与流水线', descEn:'Merge requests, issues and pipelines',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-gitlab'], envKey:'GITLAB_PERSONAL_ACCESS_TOKEN' } },
      { id:'notion', name:'Notion', descZh:'读取和更新 Notion 工作区', descEn:'Read and update Notion workspaces',
        cloud:{ url:'https://mcp.notion.com/mcp/', tokenHeader:'Authorization' } },
      { id:'linear', name:'Linear', descZh:'议题、项目与工作流', descEn:'Issues, projects and workflows',
        cloud:{ url:'https://mcp.linear.app/mcp/', tokenHeader:'Authorization' } },
      { id:'sentry', name:'Sentry', descZh:'错误、性能与追踪', descEn:'Errors, performance and traces',
        cloud:{ url:'https://mcp.sentry.dev/mcp/', tokenHeader:'Authorization' } },
      { id:'stripe', name:'Stripe', descZh:'支付、客户与账单', descEn:'Payments, customers and billing',
        cloud:{ url:'https://mcp.stripe.com/', tokenHeader:'Authorization' } },
      { id:'supabase', name:'Supabase', descZh:'查询和管理数据库', descEn:'Manage and query databases',
        cloud:{ url:'https://mcp.supabase.com/mcp', tokenHeader:'Authorization' },
        local:{ command:'npx', args:['-y','@supabase/mcp-server-supabase'] } },
      { id:'slack', name:'Slack', descZh:'频道消息与工作区协作', descEn:'Channel messages and workspace actions',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-slack'], envKey:'SLACK_BOT_TOKEN' } },
      { id:'googledrive', name:'Google Drive', descZh:'云端硬盘文件读写', descEn:'Drive, Docs, Sheets or Slides',
        local:{ command:'npx', args:['-y','@modelcontextprotocol/server-gdrive'] } },
      { id:'context7', name:'Context7', descZh:'为库和框架拉取最新文档', descEn:'Up-to-date library documentation',
        cloud:{ url:'https://mcp.context7.com/mcp/' },
        local:{ command:'npx', args:['-y','@upstash/context7-mcp'] } },
      { id:'cloudflare', name:'Cloudflare', descZh:'Workers、KV 与账号资源', descEn:'Workers, KV and account resources',
        cloud:{ url:'https://bindings.mcp.cloudflare.com/mcp' } },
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
      function addName(value){if(typeof value!=='string')return;var n=value.trim().toLowerCase().replace(/[^a-z0-9]/g,'');if(n.startsWith('mcp'))n=n.slice(3);if(n.endsWith('mcpserver'))n=n.slice(0,-9);else if(n.endsWith('mcp'))n=n.slice(0,-3);if(Object.prototype.hasOwnProperty.call(BRAND_ALIASES,n))matches.add(BRAND_ALIASES[n])}
      addName(record.serverName);addName(record.name);addName(record.label)
      ;[record.command].concat(record.args||[]).forEach(function(arg){if(typeof arg!=='string')return;var val=arg.toLowerCase().trim().replace(/@[^/@]+$/,'');if(Object.prototype.hasOwnProperty.call(BRAND_PACKAGES,val))matches.add(BRAND_PACKAGES[val])})
      return matches.size===1?Array.from(matches)[0]:null
    }
    function ServerIcon(props){var key=identifyBrand(props.server), data=key&&BRAND_ICONS[key];if(!data)return h(Icon,{size:24});var paths=data.paths.map(function(path,i){return Array.isArray(path)?h('path',{key:i,fill:path[0],d:path[1]}):h('path',{key:i,fill:data.color,d:path})});if(data.rect)paths.unshift(h('rect',{key:'bg',fill:data.rect[0],width:data.rect[1],height:data.rect[2],rx:data.rect[3]}));return h('svg',{width:28,height:28,viewBox:data.viewBox,fill:'none','aria-hidden':true,'data-brand':key},paths)}
    function localError(key) { var error=new Error(key); error.localKey=key; return error }
    function request(path, body, signal) {
      var controller=new AbortController(), timedOut=false
      var options={credentials:'same-origin',cache:'no-store',signal:controller.signal}
      if(body) {
        var encoded=JSON.stringify(body)
        if(new TextEncoder().encode(encoded).length>65536)return Promise.reject(localError('tooLarge'))
        options.method='POST';options.headers={'Content-Type':'application/json'};options.body=encoded
      }
      var abort=function(){controller.abort()}
      if(signal){if(signal.aborted)controller.abort();else signal.addEventListener('abort',abort,{once:true})}
      var timer=setTimeout(function(){timedOut=true;controller.abort()},body?90000:15000)
      return fetch(path,options).then(async function(res){
        var data
        try{data=await res.json()}catch(_){throw new Error('HTTP '+res.status)}
        if(!res.ok||!data||data.ok===false){var error=new Error(data&&typeof data.error==='string'?data.error:'HTTP '+res.status);error.localKey=data&&ERROR_KEYS[data.errorCode];throw error}
        if(!Array.isArray(data.servers))throw localError('invalidSnapshot')
        return data
      }).catch(function(error){if(timedOut)throw localError(body?'actionTimeout':'requestTimeout');throw error}).finally(function(){clearTimeout(timer);if(signal)signal.removeEventListener('abort',abort)})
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
    function isOffered(item,servers) { return (servers||[]).some(function(s){return s.serverName===item.id||s.label===item.name}) }
    function Panel(props) {
      var t=props.t||function(key){return zh[key]||key}
      var snapPair=useState(null),snap=snapPair[0],setSnap=snapPair[1]
      var tabPair=useState('connected'),tab=tabPair[0],setTab=tabPair[1]
      var errPair=useState(''),error=errPair[0],setError=errPair[1]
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
      var secretPair=useState(false),replaceSecrets=secretPair[0],setReplaceSecrets=secretPair[1]
      var redactPair=useState(false),replaceRedacted=redactPair[0],setReplaceRedacted=redactPair[1]
      var searchPair=useState(''),search=searchPair[0],setSearch=searchPair[1]
      var sheetPair=useState(null),sheet=sheetPair[0],setSheet=sheetPair[1]
      var dialogRef=useRef(null),focusReturn=useRef(null),sheetRef=useRef(null)
      var control=useRef({alive:true,epoch:0,mutation:false,reading:null,action:null})
      var snapRef=useRef(null);snapRef.current=snap;sheetRef.current=sheet
      var canMutate=!!snap&&(!snap.capabilities||snap.capabilities.canPersist!==false)
      function message(e){return e.localKey?t(e.localKey):e.message||t('requestFailed')}
      function adopt(data){
        var next=Object.assign({},snapRef.current||{},data)
        if(!Array.isArray(next.discovered))next.discovered=[]
        if(!Array.isArray(next.sources))next.sources=[]
        if(!Array.isArray(next.scanWarnings))next.scanWarnings=[]
        if(!Array.isArray(next.configurationErrors))next.configurationErrors=[]
        if(!Array.isArray(next.lifecycleErrors))next.lifecycleErrors=[]
        if(JSON.stringify(next)===JSON.stringify(snapRef.current))return
        snapRef.current=next;setSnap(next)
      }
      function read(manual){
        var c=control.current
        if(c.mutation||c.reading||!c.alive)return
        var controller=new AbortController(),epoch=c.epoch
        c.reading=controller
        if(manual)setBusy('refresh')
        return request('dsh-mcp-manager/snapshot',null,controller.signal).then(function(data){
          if(c.alive&&epoch===c.epoch){adopt(data);setReadError('')}
        }).catch(function(e){if(c.alive&&epoch===c.epoch&&!controller.signal.aborted)setReadError(message(e))}).finally(function(){
          if(c.reading===controller)c.reading=null
          if(c.alive&&manual)setBusy(function(value){return value==='refresh'?'':value})
        })
      }
      function act(body,tag,onSuccess){
        var c=control.current
        if(c.mutation||!c.alive)return
        if(body.action!=='discover'&&!canMutate){setError(t('persistenceUnavailable'));return}
        c.mutation=true;c.epoch++
        if(c.reading){c.reading.abort();c.reading=null}
        var controller=new AbortController(),epoch=c.epoch;c.action=controller
        setBusy(tag);setError('')
        return request('dsh-mcp-manager/action',body,controller.signal).then(function(data){
          if(!c.alive||epoch!==c.epoch)return
          adopt(data)
          if(data.persisted===false){setError(t('persistenceUnavailable'));return}
          if(onSuccess)onSuccess(data)
        }).catch(function(e){if(c.alive&&epoch===c.epoch&&!controller.signal.aborted)setError(message(e))}).finally(function(){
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
        return function(){c.alive=false;c.epoch++;if(c.reading)c.reading.abort();if(c.action)c.action.abort();c.reading=null;clearInterval(timer);document.removeEventListener('visibilitychange',visibility)}
      },[])
      useEffect(function(){
        if(!sheet)return
        var root=dialogRef.current
        if(!root)return
        if(!focusReturn.current)focusReturn.current=document.activeElement
        var focusables=function(){return Array.from(root.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled])'))}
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
        setSheet(null);setFormError('');setHeaders('');setToken('');setPath('');setEnvText('');setReplaceSecrets(false);setReplaceRedacted(false)
      }
      function resetForm(){setName('');setLabel('');setUrl('');setHeaders('');setCommand('npx');setArgs('[]');setToken('');setPath('');setCwd('');setEnvText('');setReplaceSecrets(false);setReplaceRedacted(false);setFormError('')}
      function openForm(mode,item,custom){
        resetForm();setError('')
        var preset=item&&(mode==='cloud'?item.cloud:item.local)
        setName(item?item.id:'');setLabel(item?item.name:'')
        setUrl(preset&&preset.url||'');setCommand(preset&&preset.command||'npx')
        setArgs(JSON.stringify(preset&&preset.args||[],null,2))
        setSheet({type:'form',mode:mode,item:item||null,custom:!!custom})
      }
      function openEdit(server){
        resetForm();setError('')
        var hidden=server.redactedFields||[]
        setName(server.serverName);setLabel(hidden.includes('label')?'':server.label||server.serverName)
        setUrl(hidden.includes('url')?'':server.url||'')
        setCommand(hidden.includes('command')?'':server.command||'')
        setArgs(hidden.includes('args')?'':JSON.stringify(server.args||[],null,2))
        setCwd(hidden.includes('cwd')?'':server.cwd||'')
        setSheet({type:'form',mode:server.transport==='stdio'?'local':'cloud',server:server,custom:true})
      }
      function added(){closeSheet(true);resetForm();setSearch('');setTab('connected')}
      function openChoose(item){setError('');setSheet({type:'choose',item:item})}
      function afterChoose(mode){
        var item=sheet&&sheet.item,preset=item&&(mode==='cloud'?item.cloud:item.local)
        if(!preset||busy)return
        if(preset.tokenHeader||preset.envKey||preset.extraArg){openForm(mode,item,false);return}
        connectItem(item,mode,{})
      }
      function connectItem(item,mode,extra){
        extra=extra||{}
        if(isOffered(item,snapRef.current&&snapRef.current.servers)){setError(t('duplicate'));return}
        try{
          if(mode==='cloud'){
            var hs=extra.headers||Object.create(null)
            tokenHeaders(hs,item.cloud.tokenHeader||'Authorization',extra.token)
            act({action:'add',kind:'remote',serverName:item.id,label:item.name,transport:'streamable-http',url:extra.url||item.cloud.url,headers:hs,enabled:true},'add',added)
            return
          }
          var nextArgs=extra.args===undefined?(item.local.args||[]).slice():extra.args
          if(item.local.extraArg&&extra.path)nextArgs=nextArgs.concat([extra.path])
          var env=extra.env||Object.create(null)
          if(item.local.envKey&&extra.token){if(Object.prototype.hasOwnProperty.call(env,item.local.envKey))throw localError('tokenConflict');env[item.local.envKey]=extra.token}
          act({action:'add',kind:'local',serverName:item.id,label:item.name,transport:'stdio',command:extra.command||item.local.command,args:nextArgs,env:env,cwd:extra.cwd||'',enabled:true},'add',added)
        }catch(e){setFormError(message(e))}
      }
      function connectionLocked(key){return !!(sheet&&sheet.server&&(sheet.server.redactedFields||[]).includes(key)&&!replaceRedacted)}
      function submit(e){
        e.preventDefault();setFormError('')
        if(control.current.mutation||!sheet)return
        var n=name.trim(),editing=sheet.server
        if(!/^[A-Za-z0-9_-]{1,32}$/.test(n)){setFormError(t('nameError'));return}
        if(snapRef.current&&snapRef.current.servers.some(function(s){return s.serverName===n&&(!editing||s.id!==editing.id)})){setFormError(t('duplicate'));return}
        try{
          var patch={serverName:n},secretsAllowed=!editing||replaceSecrets
          if(!connectionLocked('label'))patch.label=label.trim()||n
          if(sheet.mode==='cloud'){
            if(!connectionLocked('url')){var parsed=new URL(url.trim());if(!/^https?:$/.test(parsed.protocol)||/[\u0000-\u0020\u007f]/.test(url.trim()))throw localError('urlError');patch.url=url.trim()}
            if(secretsAllowed)patch.headers=tokenHeaders(parseHeaders(headers),'Authorization',token.trim())
          }else{
            if(!connectionLocked('command')){if(!command.trim())throw localError('commandError');patch.command=command.trim()}
            if(!connectionLocked('args'))patch.args=parseArgs(args)
            if(!connectionLocked('cwd'))patch.cwd=cwd.trim()
            if(secretsAllowed)patch.env=parseEnv(envText)
            if(sheet.item&&sheet.item.local.extraArg&&!path.trim())throw localError('pathError')
          }
          if(editing){
            var record=sheet.mode==='cloud'?patch.headers:patch.env
            var savedKeys=sheet.mode==='cloud'?editing.headerKeys:editing.envKeys
            if(replaceSecrets&&record&&Object.keys(record).length===0&&(savedKeys||[]).length&&!window.confirm(t('clearSecrets')))return
            act({action:'update',id:editing.id,patch:patch},'save',function(){closeSheet(true)})
          }else if(sheet.item&&!sheet.custom){
            // Token assignment belongs to connectItem, so it cannot silently overwrite an explicit key.
            if(sheet.mode==='cloud')connectItem(sheet.item,'cloud',{url:patch.url,headers:patch.headers})
            else connectItem(sheet.item,'local',{command:patch.command,args:patch.args,env:patch.env,token:token.trim(),path:path.trim(),cwd:patch.cwd})
          }else{
            act(Object.assign({action:'add',kind:sheet.mode==='cloud'?'remote':'local',transport:sheet.mode==='cloud'?'streamable-http':'stdio',enabled:true},patch),'add',added)
          }
        }catch(e){setFormError(e.localKey?message(e):sheet.mode==='cloud'?t('urlError'):message(e))}
      }
      function btn(text,fn,options){options=options||{};return h('button',{key:options.key||text,type:'button',className:'mcp-button'+(options.primary?' mcp-primary':'')+(options.danger?' mcp-danger':''),disabled:!!(busy||options.disabled||options.mutation&&!canMutate),onClick:fn},text)}
      function feedback(text,onDismiss){return text?h('div',{className:'mcp-alert mcp-alert-error mcp-feedback',role:'alert'},h('span',null,text),onDismiss?h('button',{type:'button',className:'mcp-icon-button','aria-label':t('closeError'),onClick:onDismiss},'×'):null):null}
      function actionMenu(s){return h('details',{className:'mcp-menu mcp-card-action'},
        h('summary',{'aria-label':t('actions')+' '+(s.label||s.serverName)},h('span',{'aria-hidden':true},'•••')),
        h('div',{className:'mcp-menu-panel'},
          h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(e){e.currentTarget.closest('details').open=false;openEdit(s)}},t('edit')),
          h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(e){e.currentTarget.closest('details').open=false;act({action:s.enabled?'disable':'enable',id:s.id},s.id)}},s.enabled?t('disable'):t('enable')),
          h('button',{type:'button',className:'mcp-danger',disabled:!!busy||!canMutate,onClick:function(e){e.currentTarget.closest('details').open=false;setError('');setSheet({type:'remove',server:s})}},t('remove'))))}
      function detail(label,value){return value?h('div',{className:'mcp-detail'},h('strong',null,label+': '),h('code',null,value)):null}
      function statusOf(s){var status=s.status==='connected'?'tools_registered':s.status;return ['tools_registered','ready','connecting','error','disabled','idle'].includes(status)?status:'idle'}
      function statusNode(s){var status=statusOf(s);return h('span',{className:'mcp-status mcp-'+status,title:t('statusHint')},h('span',{className:'mcp-dot'}),t(status))}
      function card(s){return h('article',{className:'mcp-card',key:s.id},h('div',{className:'mcp-card-top'},
        h('div',{className:'mcp-card-icon','aria-hidden':true},h(ServerIcon,{server:s})),
        h('div',{className:'mcp-card-body'},h('div',{className:'mcp-card-name'},s.label||s.serverName),
          s.label&&s.label!==s.serverName?h('div',{className:'mcp-id'},s.serverName):null,
          h('div',{className:'mcp-address'},s.transport==='streamable-http'?s.url:[s.command].concat(s.args||[]).join(' ')),
          h('div',{className:'mcp-meta'},statusNode(s),h('span',null,t(s.transport==='stdio'?'local':'remote')),h('span',null,t('tools')+': '+(s.tools||[]).length)),
          s.status==='error'&&s.error?h('div',{className:'mcp-error-text',role:'alert'},s.error):null,
          h('details',{className:'mcp-server-details'},h('summary',null,t('details')),
            detail(t('source'),s.source),detail(t('location'),s.sourcePath),detail(t('cwd'),s.cwd),
            detail(t('envKeys'),(s.envKeys||[]).join(', ')),detail(t('headerKeys'),(s.headerKeys||[]).join(', ')),
            (s.tools||[]).length?h('ul',{className:'mcp-tool-list'},s.tools.map(function(tool){return h('li',{key:tool},h('code',null,tool))})):null)),actionMenu(s)))}
      function offerCard(item){
        var configured=servers.find(function(s){return s.serverName===item.id||s.label===item.name})
        return h('article',{className:'mcp-card',key:item.id},h('div',{className:'mcp-card-top'},
          h('div',{className:'mcp-card-icon','aria-hidden':true},h(ServerIcon,{server:{serverName:item.id,name:item.name,command:item.local&&item.local.command,args:item.local&&item.local.args}})),
          h('div',{className:'mcp-card-body'},h('div',{className:'mcp-card-name'},item.name),h('div',{className:'mcp-card-desc'},t('cloud')===zh.cloud?item.descZh:item.descEn),configured?h('div',{className:'mcp-meta'},statusNode(configured)):null),
          configured?actionMenu(configured):h('button',{type:'button',className:'mcp-icon-button mcp-card-action mcp-import',disabled:!!busy||!canMutate,'aria-label':t('addShort')+' '+item.name,onClick:function(){openChoose(item)}},'+')))
      }
      function discoveredCard(d){
        var badge=d.imported?t('imported'):d.alreadyActive?t('active'):d.disabled?t('originalDisabled'):null
        return h('article',{className:'mcp-card',key:d.key},h('div',{className:'mcp-card-top'},
          h('div',{className:'mcp-card-icon','aria-hidden':true},h(ServerIcon,{server:d})),
          h('div',{className:'mcp-card-body'},h('div',{className:'mcp-card-name'},d.name),
            h('div',{className:'mcp-card-desc'},d.transport==='stdio'?[d.command].concat(d.args||[]).join(' '):d.url),
            h('div',{className:'mcp-meta'},h('span',null,d.source),h('span',null,t(d.transport==='stdio'?'local':'remote'))),
            h('details',{className:'mcp-server-details'},h('summary',null,t('source')),detail(t('location'),d.sourcePath),detail(t('envKeys'),(d.envKeys||[]).join(', ')),detail(t('headerKeys'),(d.headerKeys||[]).join(', ')))),
          badge?h('span',{className:'mcp-badge mcp-card-action'},badge):h('button',{type:'button',className:'mcp-icon-button mcp-card-action mcp-import',disabled:!!busy||!canMutate,'aria-label':t('import')+' '+d.name,onClick:function(){act({action:'import',key:d.key},d.key,added)}},'+')))
      }
      var servers=snap&&snap.servers||[],discovered=snap&&snap.discovered||[],q=search.trim().toLocaleLowerCase()
      function matches(values){return !q||values.some(function(value){return typeof value==='string'&&value.toLocaleLowerCase().indexOf(q)>=0})}
      var cloudOffers=CATALOG.filter(function(item){return item.cloud&&matches([item.name,item.id,item.descZh,item.descEn])})
      var localOffers=CATALOG.filter(function(item){return item.local&&matches([item.name,item.id,item.descZh,item.descEn])})
      var filteredDiscovered=discovered.filter(function(d){return matches([d.name,d.source,d.url,d.command,d.sourcePath].concat(d.args||[]))})
      var filteredServers=servers.filter(function(s){return matches([s.label,s.serverName,s.url,s.command,s.source,s.sourcePath].concat(s.args||[]))})
      function empty(text,hint,actions){return h('div',{className:'mcp-empty'},h('div',null,text),hint?h('p',{className:'mcp-hint'},hint):null,actions?h('div',{className:'mcp-empty-actions'},actions):null)}
      function section(title,hint,nodes){return h('section',{className:'mcp-section'},h('div',{className:'mcp-section-head'},h('div',null,h('h2',null,title),hint?h('p',{className:'mcp-hint'},hint):null)),h('div',{className:'mcp-list'},nodes))}
      var publicView=h('div',null,
        section(t('cloud'),t('offerCloudHint'),cloudOffers.length?cloudOffers.map(offerCard):empty(t('noResults'))),
        section(t('localMode'),t('offerLocalHint'),localOffers.length?localOffers.map(offerCard):empty(t('noResults'))),
        section(t('scanResultsTitle'),snap&&snap.scannedAt?t('lastScan')+': '+new Date(snap.scannedAt).toLocaleString():null,
          !snap||!snap.scannedAt?empty(t('neverScanned')):!discovered.length?empty(t('notFound')):!filteredDiscovered.length?empty(t('noResults')):filteredDiscovered.map(discoveredCard)))
      var connectedView=!servers.length?empty(t('configuredEmpty'),t('configuredEmptyHint'),[
        btn(t('addShort'),function(){resetForm();setError('');setSheet({type:'choose-custom'})},{primary:true,mutation:true}),
        btn(t('browseTemplates'),function(){setTab('public')})
      ]):!filteredServers.length?empty(t('noResults')):h('section',{className:'mcp-section'},h('p',{className:'mcp-hint'},t('statusHint')),h('div',{className:'mcp-list'},filteredServers.map(card)))
      function changeTab(e){
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
        e.preventDefault()
        var next=e.key==='Home'?'connected':e.key==='End'?'public':tab==='public'?'connected':'public'
        setTab(next);var button=e.currentTarget.parentElement.querySelector('#mcp-tab-'+next);if(button)button.focus()
      }
      var modal=null
      if(sheet){
        var title=sheet.type==='remove'?t('removeTitle'):sheet.type==='form'?(sheet.server?t('editTitle'):sheet.custom?(sheet.mode==='cloud'?t('customCloud'):t('customLocal')):sheet.item.name):t('chooseTitle')
        var content,footer
        if(sheet.type==='choose'){
          content=h('div',null,h('p',{className:'mcp-hint'},sheet.item.name),h('div',{className:'mcp-choice'},
            h('button',{type:'button',disabled:!!busy||!sheet.item.cloud,onClick:function(){afterChoose('cloud')}},h('strong',null,t('chooseCloud')),h('small',null,sheet.item.cloud?t('chooseCloudHint'):t('unavailable'))),
            h('button',{type:'button',disabled:!!busy||!sheet.item.local,onClick:function(){afterChoose('local')}},h('strong',null,t('chooseLocal')),h('small',null,sheet.item.local?t('chooseLocalHint'):t('unavailable')))))
          footer=btn(t('cancel'),closeSheet)
        }else if(sheet.type==='choose-custom'){
          content=h('div',{className:'mcp-choice'},
            h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(){openForm('cloud',null,true)}},h('strong',null,t('customCloud')),h('small',null,t('chooseCloudHint'))),
            h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(){openForm('local',null,true)}},h('strong',null,t('customLocal')),h('small',null,t('chooseLocalHint'))),
            h('button',{type:'button',disabled:!!busy,onClick:function(){closeSheet();setTab('public');act({action:'discover'},'scan')}},h('strong',null,t('scan')),h('small',null,t('neverScanned'))))
          footer=btn(t('cancel'),closeSheet)
        }else if(sheet.type==='remove'){
          content=h('div',null,h('p',null,sheet.server.label||sheet.server.serverName),h('p',{className:'mcp-hint'},t('confirmRemove')),h('p',{className:'mcp-hint'},t('removeHint')))
          footer=[btn(t('cancel'),closeSheet),btn(t('remove'),function(){act({action:'remove',id:sheet.server.id},sheet.server.id,function(){closeSheet(true)})},{danger:true,mutation:true})]
        }else if(sheet.type==='form'){
          var editing=!!sheet.server,secretsAllowed=!editing||replaceSecrets,hidden=editing&&sheet.server.redactedFields||[]
          var fields=[]
          function inputField(key,text,value,setter,options){options=options||{};return h('label',{className:'mcp-field',key:key},text,h('input',Object.assign({value:value,onChange:function(e){setter(e.target.value)},autoComplete:'off',disabled:!!busy||connectionLocked(key)},options)),options.hint?h('small',null,options.hint):null)}
          if(sheet.custom||!sheet.item)fields.push(inputField('serverName',t('name'),name,setName,{required:true,maxLength:32,hint:t('nameHint')}),inputField('label',t('label')+' ('+t('optional')+')',label,setLabel))
          if(hidden.length)fields.push(h('div',{className:'mcp-hint',key:'redacted'},t('redactedHint'),h('label',{className:'mcp-check'},h('input',{type:'checkbox',checked:replaceRedacted,disabled:!!busy,onChange:function(e){setReplaceRedacted(e.target.checked)}}),t('replaceRedacted'))))
          if(sheet.mode==='cloud')fields.push(inputField('url',t('url'),url,setUrl,{required:!connectionLocked('url'),type:'url'}))
          else{
            fields.push(inputField('command',t('command'),command,setCommand,{required:!connectionLocked('command')}),
              h('label',{className:'mcp-field',key:'args'},t('args')+' ('+t('optional')+')',h('textarea',{value:args,onChange:function(e){setArgs(e.target.value)},disabled:!!busy||connectionLocked('args'),spellCheck:false}),h('small',null,t('argsHint'))),
              inputField('cwd',t('cwd')+' ('+t('optional')+')',cwd,setCwd,{hint:t('cwdHint')}))
            if(sheet.item&&sheet.item.local.extraArg)fields.push(inputField('path',t(sheet.item.local.extraArg==='connectionString'?'connectionString':'path'),path,setPath,{required:true,type:sheet.item.local.extraArg==='connectionString'?'password':'text'}))
          }
          if(editing)fields.push(h('div',{className:'mcp-hint',key:'secrets'},t('secretsSaved'),h('label',{className:'mcp-check'},h('input',{type:'checkbox',checked:replaceSecrets,disabled:!!busy,onChange:function(e){setReplaceSecrets(e.target.checked);setHeaders('');setEnvText('');setToken('')}}),t('replaceSecrets')),replaceSecrets?h('small',null,t('replaceSecretsHint')):null))
          if(secretsAllowed){
            if(sheet.mode==='cloud'||sheet.item&&sheet.item.local.envKey)fields.push(inputField('token',t('token')+' ('+t('optional')+')',token,setToken,{type:'password',hint:t('tokenHint')}))
            fields.push(h('label',{className:'mcp-field',key:'secret-record'},t(sheet.mode==='cloud'?'headers':'env')+' ('+t('optional')+')',h('textarea',{value:sheet.mode==='cloud'?headers:envText,onChange:function(e){(sheet.mode==='cloud'?setHeaders:setEnvText)(e.target.value)},disabled:!!busy,spellCheck:false,autoComplete:'off'}),h('small',null,t(sheet.mode==='cloud'?'headersHint':'envHint'))))
          }
          content=h('form',{onSubmit:submit},h('p',{className:'mcp-hint'},t(sheet.mode==='cloud'?'chooseCloudHint':'chooseLocalHint')),h('div',{className:'mcp-fields'},fields),formError?h('div',{className:'mcp-error-text',role:'alert'},formError):null,
            h('div',{className:'mcp-dialog-footer'},btn(t('cancel'),closeSheet),h('button',{type:'submit',className:'mcp-button mcp-primary',disabled:!!busy||!canMutate},busy?(editing?t('saving'):t('connectingBtn')):editing?t('save'):t('connect'))))
        }
        modal=h('div',{className:'mcp-overlay',onMouseDown:function(e){if(e.target===e.currentTarget&&!busy)closeSheet()}},
          h('div',{className:'mcp-dialog',role:'dialog','aria-modal':'true','aria-labelledby':'mcp-dialog-title',ref:dialogRef,onMouseDown:function(e){e.stopPropagation()}},
            h('div',{className:'mcp-dialog-head'},h('h2',{id:'mcp-dialog-title'},title),h('button',{className:'mcp-icon-button',type:'button','aria-label':t('close'),onClick:closeSheet,disabled:!!busy},'×')),
            feedback(error),content,footer?h('div',{className:'mcp-dialog-footer'},footer):null))
      }
      var readyCount=servers.filter(function(s){return ['tools_registered','ready'].includes(statusOf(s))}).length
      var errorCount=servers.filter(function(s){return s.status==='error'}).length
      var disabledCount=servers.filter(function(s){return s.enabled===false}).length
      var toolCount=servers.reduce(function(total,s){return total+(s.tools||[]).length},0)
      return h('main',{className:'mcp-manager'},h('div',{className:'mcp-manager-inner','aria-hidden':sheet?'true':undefined},
        h('header',{className:'mcp-head'},h('div',null,h('h1',null,t('title')),h('p',{className:'mcp-sub'},t('subtitle'))),
          h('div',{className:'mcp-toolbar'},h('label',{className:'mcp-search'},h('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,'aria-hidden':true},h('circle',{cx:11,cy:11,r:7}),h('path',{d:'m16 16 4 4'})),h('input',{type:'search',value:search,onChange:function(e){setSearch(e.target.value)},placeholder:t('search'),'aria-label':t('search')})),
            h('button',{type:'button',className:'mcp-icon-button','aria-label':t('refresh'),title:t('refresh'),disabled:!!busy,onClick:function(){read(true)}},'↻'),
            btn(busy==='scan'?t('scanning'):t('scan'),function(){setTab('public');act({action:'discover'},'scan')}),
            btn(t('addShort')+' +',function(){resetForm();setError('');setSheet({type:'choose-custom'})},{primary:true,mutation:true}))),
        snap&&snap.mcpClient===false?h('div',{className:'mcp-alert',role:'alert'},t('clientWarning')):null,
        snap&&snap.capabilities&&snap.capabilities.canPersist===false?h('div',{className:'mcp-alert',role:'status'},t('persistenceUnavailable')):null,
        snap&&snap.schemaError?h('details',{className:'mcp-alert'},h('summary',null,t('schemaIssue')),h('div',{className:'mcp-error-text'},snap.schemaError)):null,
        snap&&snap.configurationErrors.length?h('div',{className:'mcp-alert mcp-alert-error',role:'alert'},h('strong',null,t('configurationIssues')),h('ul',null,snap.configurationErrors.map(function(issue,index){return h('li',{key:index},'#'+((issue.index===undefined?index:issue.index)+1)+' '+(issue.field||'')+': '+t(ERROR_KEYS[issue.errorCode]||'invalidServer'))}))):null,
        snap&&snap.lifecycleErrors.length?h('div',{className:'mcp-alert mcp-alert-error',role:'alert'},h('strong',null,t('lifecycleIssues')),h('ul',null,snap.lifecycleErrors.map(function(issue,index){return h('li',{key:issue.id||index},h('strong',null,issue.serverName||''),h('div',{className:'mcp-error-text'},issue.error))}))):null,
        error&&!sheet?feedback(error,function(){setError('')}):null,
        readError?feedback(readError,function(){setReadError('')}):null,
        snap?h('div',{className:'mcp-summary','aria-live':'polite'},h('span',null,t('countReady'),' ',h('strong',null,readyCount)),h('span',null,t('countErrors'),' ',h('strong',null,errorCount)),h('span',null,t('countDisabled'),' ',h('strong',null,disabledCount)),h('span',null,t('countTools'),' ',h('strong',null,toolCount))):null,
        h('div',{className:'mcp-tabs',role:'tablist','aria-label':t('title')},
          h('button',{id:'mcp-tab-connected',type:'button',role:'tab','aria-selected':tab==='connected','aria-controls':'mcp-panel-connected',tabIndex:tab==='connected'?0:-1,className:'mcp-tab',onKeyDown:changeTab,onClick:function(){setTab('connected')}},t('connectedTab')+' '+servers.length),
          h('button',{id:'mcp-tab-public',type:'button',role:'tab','aria-selected':tab==='public','aria-controls':'mcp-panel-public',tabIndex:tab==='public'?0:-1,className:'mcp-tab',onKeyDown:changeTab,onClick:function(){setTab('public')}},t('publicTab'))),
        !snap?h('div',{className:'mcp-loading',role:'status'},readError?btn(t('retry'),function(){read(true)}):t('loading')):h('div',{role:'tabpanel',id:'mcp-panel-'+tab,'aria-labelledby':'mcp-tab-'+tab},tab==='public'?publicView:connectedView),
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
