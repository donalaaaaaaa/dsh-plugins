/* Session overview · reference-led accordion stack · host palette · scoped CSS only. */
window.__ModuleLoader__.load({
  id: '@local/dsh-session-overview',
  factory(require) {
    'use strict';
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useRef, useCallback } = React;
    const ID = 'session-overview';
    const NS = 'sessionOverview';
    const zh = {
      title: '会话概览', subtitle: '环境、输出、连接、上下文与变更，集中查看。',
      session: '查看会话', choose: '选择一个会话', noSessions: '还没有可查看的会话。',
      chooseHint: '从上方选择会话，或先在左侧打开一个会话。',
      refresh: '刷新', refreshing: '刷新中…', loading: '正在读取会话数据…',
      back: '返回聊天', empty: '—', environment: 'Environment', outputs: 'Outputs',
      connectors: 'Connectors', context: 'Context', changes: 'Changes',
      cwd: '工作目录', project: '项目', preset: 'Agent 预设', provider: '模型提供方',
      model: '最近请求模型', nextModel: '下一步模型', createdAt: '创建时间', sessionId: '会话 ID',
      live: '运行中', idle: '空闲', readOnly: '只读概览 · 随会话数据更新',
      outputHint: '本会话通过 present 明确交付的文件；同一路径保留最近一次声明。',
      outputsEmpty: '尚未交付文件。文件创建不会自动等同于交付。',
      open: '打开文件', opening: '正在打开…', download: '下载',
      nativeHint: '“打开文件”在宿主默认应用中打开；下载链接由 DSH 的认证文件接口提供。',
      connectorHint: '最近一次模型请求携带的 MCP 工具快照，不是实时健康检测。',
      noRequest: '尚无模型请求，连接与工具列表暂不可用。',
      noConnectors: '最近一次请求没有携带 MCP 工具。',
      tools: '个工具', toolCount: '全部请求工具', mcpTools: 'MCP 工具',
      registered: '请求中已注册', toolList: '查看工具名称', manageConnectors: '管理 MCP',
      contextHint: '占用率来自 DSH 官方 contextPressure，与输入框计量采用同一数据源。',
      noContext: '模型尚未报告上下文窗口，暂无法计算占用率。',
      pressure: '官方上下文压力', projected: '预计上下文', window: '上下文窗口',
      lastInput: '最近请求输入', lastOutput: '最近请求输出',
      usage: '累计服务商用量', uncachedInput: '未缓存输入', cacheRead: '缓存读取',
      cacheWrite: '缓存写入', outputTokens: '输出 Token', breakdown: '官方估算组成',
      systemTokens: '系统提示词', toolsTokens: '工具定义', messageTokens: '消息内容',
      noUsage: '尚无服务商返回的用量。', tokens: 'Token',
      changesHint: '当前会话最新一轮记录的文件差异，不是仓库全部未提交修改。',
      noChanges: '尚未记录文件变更公告。', subagentChanges: '子 Agent 不提供此工作区变更快照。',
      expired: '此宿主未记录该快照，或快照已释放；不能据此判断“没有变更”。',
      turn: '轮次', added: '新增', deleted: '删除', binary: '二进制文件',
      oversized: '文件过大，未捕获文本差异', compare: '展开差异', hideDiff: '收起差异',
      identical: '两个快照的文本一致。', created: '本轮创建', removed: '本轮删除',
      coarse: '行比较超过时限，显示完整替换。', diffExpired: '该文件差异已不可用。',
      requestFailed: '读取失败，请重试。', denied: '此请求未通过 DSH 认证或访问权限检查。',
      unavailable: '插件数据暂不可用。请刷新；若仍无数据，请检查插件运行状态。',
      migration: '此会话需要日志迁移。请先在聊天中打开并处理，再返回查看。',
      missingFile: '文件不存在，或交付坐标已不可用。', nativeUnavailable: '宿主没有可用的默认应用打开能力。',
      mappingFailed: '文件无法映射为宿主可打开的路径。', retry: '重试',
      diffLoading: '正在读取文件差异…', summaryLoading: '正在读取变更快照…',
      showAll: '显示全部文件', showLess: '收起文件列表', diffTruncated: '差异最多显示 5,000 行，后续内容已截断。',
      sourceSeq: '数据来源事件', notHealth: '未探测健康状态',
      navigationUnavailable: '此 DSH 未提供对应的导航入口。'
    };
    const en = {
      title: 'Session overview', subtitle: 'Environment, outputs, connectors, context, and changes in one place.',
      session: 'Session to inspect', choose: 'Choose a session', noSessions: 'No sessions to inspect yet.',
      chooseHint: 'Choose a session above, or open one in the left sidebar first.',
      refresh: 'Refresh', refreshing: 'Refreshing…', loading: 'Reading session data…',
      back: 'Back to chat', empty: '—', environment: 'Environment', outputs: 'Outputs',
      connectors: 'Connectors', context: 'Context', changes: 'Changes',
      cwd: 'Working directory', project: 'Project', preset: 'Agent preset', provider: 'Model provider',
      model: 'Last request model', nextModel: 'Next-step model', createdAt: 'Created', sessionId: 'Session ID',
      live: 'Running', idle: 'Idle', readOnly: 'Read-only overview · updates with session data',
      outputHint: 'Files explicitly delivered with present in this session. The latest declaration wins for each path.',
      outputsEmpty: 'No delivered files yet. Creating a file does not automatically deliver it.',
      open: 'Open file', opening: 'Opening…', download: 'Download',
      nativeHint: 'Open file uses the host’s default application. Downloads use DSH’s authenticated file endpoint.',
      connectorHint: 'MCP tools carried by the latest model request, not a live health check.',
      noRequest: 'No model request yet. Connector and tool details are not available.',
      noConnectors: 'The latest request carried no MCP tools.',
      tools: 'tools', toolCount: 'All request tools', mcpTools: 'MCP tools',
      registered: 'Registered in request', toolList: 'Show tool names', manageConnectors: 'Manage MCPs',
      contextHint: 'Usage comes from DSH’s official contextPressure projection, the same source as the composer meter.',
      noContext: 'The model has not reported a context window. Usage percentage is unavailable.',
      pressure: 'Official context pressure', projected: 'Projected context', window: 'Context window',
      lastInput: 'Last request input', lastOutput: 'Last request output',
      usage: 'Cumulative provider usage', uncachedInput: 'Uncached input', cacheRead: 'Cache reads',
      cacheWrite: 'Cache writes', outputTokens: 'Output tokens', breakdown: 'Official estimated composition',
      systemTokens: 'System prompt', toolsTokens: 'Tool definitions', messageTokens: 'Messages',
      noUsage: 'No provider-reported usage yet.', tokens: 'tokens',
      changesHint: 'Recorded changes from this session’s latest turn, not every uncommitted repository change.',
      noChanges: 'No file-change announcement has been recorded yet.', subagentChanges: 'Workspace change snapshots are not provided for subagents.',
      expired: 'This host did not record the snapshot, or it was released. This does not mean there were no changes.',
      turn: 'Turn', added: 'Added', deleted: 'Deleted', binary: 'Binary file',
      oversized: 'File too large for a text snapshot', compare: 'Show diff', hideDiff: 'Hide diff',
      identical: 'The two text snapshots are identical.', created: 'Created this turn', removed: 'Deleted this turn',
      coarse: 'Line comparison timed out; showing a full replacement.', diffExpired: 'This file comparison is no longer available.',
      requestFailed: 'Could not read the data. Try again.', denied: 'DSH authentication or access verification failed.',
      unavailable: 'Plugin data is unavailable. Refresh, then check the plugin’s runtime status if it persists.',
      migration: 'This session needs log migration. Open it in chat and resolve that before inspecting it here.',
      missingFile: 'The file or its delivery coordinates are no longer available.', nativeUnavailable: 'The host has no default-application opening capability.',
      mappingFailed: 'The file cannot be mapped to an openable host path.', retry: 'Retry',
      diffLoading: 'Reading file comparison…', summaryLoading: 'Reading change snapshot…',
      showAll: 'Show all files', showLess: 'Collapse file list', diffTruncated: 'Showing at most 5,000 diff lines; remaining content is truncated.',
      sourceSeq: 'Source event', notHealth: 'Health not probed',
      navigationUnavailable: 'This DSH has no matching navigation entry.'
    };
    const CSS = `
.sov{height:100%;min-height:0;overflow:auto;overscroll-behavior:contain;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:14px/1.55 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.sov *{box-sizing:border-box}.sov-inner{max-width:800px;margin:0 auto;padding:28px 32px 56px}.sov-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:24px}.sov h1{margin:0;font-size:26px;font-weight:650;letter-spacing:-.025em;line-height:1.3}.sov-sub{margin:8px 0 0;color:var(--dsw-alias-label-secondary)}.sov-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.sov button,.sov select,.sov a{font:inherit}.sov button{cursor:pointer}.sov button:disabled{cursor:wait;opacity:.5}.sov :is(button,select,a,summary):focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:3px}.sov-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:7px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);text-decoration:none;white-space:nowrap}.sov-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}.sov-select-label{display:grid;gap:8px;color:var(--dsw-alias-label-secondary);margin-bottom:22px}.sov select{width:100%;min-width:0;min-height:42px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:9px 12px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}
.sov-stack{display:grid;gap:12px}.sov-card{min-width:0;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);border-radius:16px;background:var(--dsw-alias-bg-base)}.sov-card>summary{display:flex;align-items:center;gap:8px;min-height:64px;padding:16px 18px;cursor:pointer;list-style:none}.sov-card>summary::-webkit-details-marker{display:none}.sov-card>summary:hover{background:var(--dsw-alias-bg-layer-1)}.sov-name{font-size:18px;font-weight:550;line-height:1.4;white-space:nowrap}.sov-chevron{width:16px;height:16px;flex:none;color:var(--dsw-alias-label-secondary);transition:transform .14s ease}.sov-card[open] .sov-chevron{transform:rotate(90deg)}.sov-value{display:flex;align-items:center;justify-content:flex-end;gap:9px;margin-left:auto;min-width:0;color:var(--dsw-alias-label-secondary);font-size:17px;font-variant-numeric:tabular-nums}.sov-truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px}.sov-body{border-top:1px solid var(--dsw-alias-border-l1);padding:18px}.sov-hint{margin:0 0 16px;color:var(--dsw-alias-label-secondary);font-size:13px}.sov-empty{color:var(--dsw-alias-label-secondary);margin:0;padding:4px 0;overflow-wrap:anywhere}.sov-kv{display:grid;grid-template-columns:minmax(100px,1fr) minmax(0,2.3fr);gap:10px 18px;margin:0}.sov-kv dt{color:var(--dsw-alias-label-secondary)}.sov-kv dd{margin:0;min-width:0;overflow-wrap:anywhere}.sov code{font:12px/1.55 ui-monospace,SFMono-Regular,Consolas,monospace}.sov-mini-meter{width:36px;height:14px;flex:none;padding:3px;background:var(--dsw-alias-bg-layer-2);border-radius:999px}.sov-mini-meter>span{display:block;height:8px;min-width:0;border-radius:999px;background:var(--dsw-alias-brand-primary)}.sov-progress{display:block;width:100%;height:10px;margin:0 0 18px;appearance:none;border:0;border-radius:999px;overflow:hidden;background:var(--dsw-alias-bg-layer-2)}.sov-progress::-webkit-progress-bar{background:var(--dsw-alias-bg-layer-2);border-radius:999px}.sov-progress::-webkit-progress-value{background:var(--dsw-alias-brand-primary);border-radius:999px}.sov-progress::-moz-progress-bar{background:var(--dsw-alias-brand-primary);border-radius:999px}.sov-section-title{font-size:13px;font-weight:600;margin:20px 0 10px}.sov-status{display:inline-flex;gap:6px;align-items:center;color:var(--dsw-alias-label-secondary);font-size:12px}.sov-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-idle-primary)}.sov-status[data-running=true] .sov-dot{background:var(--dsw-alias-state-success-primary)}.sov-foot{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:20px;color:var(--dsw-alias-label-secondary);font-size:12px}.sov-error{border:1px solid var(--dsw-alias-state-error-primary);border-radius:10px;padding:12px 14px;margin:0 0 18px;overflow-wrap:anywhere}.sov-error p{margin:0 0 8px}.sov-error p:last-child{margin-bottom:0}.sov-note{padding:12px 0;color:var(--dsw-alias-label-secondary)}
.sov-file-list,.sov-server-list{display:grid;gap:0;margin:0;padding:0;list-style:none}.sov-file,.sov-server{padding:13px 0;min-width:0}.sov-file:first-child,.sov-server:first-child{padding-top:0}.sov-file+.sov-file,.sov-server+.sov-server{border-top:1px solid var(--dsw-alias-border-l1)}.sov-file-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.sov-file-info{min-width:0}.sov-file-name{font-weight:550;overflow-wrap:anywhere}.sov-path{margin-top:4px;color:var(--dsw-alias-label-secondary);font-size:12px;overflow-wrap:anywhere}.sov-file-description{margin-top:5px;font-size:13px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}.sov-file-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:none}.sov-file-actions .sov-btn{font-size:12px;min-height:32px;padding:5px 9px}.sov-counts{font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap;margin-top:4px}.sov-added{color:var(--dsw-alias-state-success-primary)}.sov-deleted{color:var(--dsw-alias-state-error-primary)}.sov-server-head{display:flex;justify-content:space-between;gap:10px}.sov-server-head strong{font-weight:550}.sov-tools{margin-top:9px;color:var(--dsw-alias-label-secondary);font-size:12px}.sov-tools summary{cursor:pointer}.sov-tools ul{max-height:220px;overflow:auto;padding-left:20px;overflow-wrap:anywhere}.sov-link{padding:0;min-height:36px;border:0;background:none;color:var(--dsw-alias-brand-primary);text-decoration:none}.sov-link:hover{text-decoration:underline}.sov-diff{margin:12px 0 0;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;max-height:380px;overflow:auto;overscroll-behavior:contain;background:var(--dsw-alias-bg-layer-1);font:12px/1.65 ui-monospace,SFMono-Regular,Consolas,monospace}.sov-diff-line{display:block;min-height:1.65em;white-space:pre;padding:0 10px}.sov-diff-line[data-kind=add]{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,var(--dsw-alias-bg-layer-1))}.sov-diff-line[data-kind=delete]{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,var(--dsw-alias-bg-layer-1))}.sov-diff-line[data-kind=hunk]{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2)}.sov-diff-notes{margin-top:8px;color:var(--dsw-alias-label-secondary);font-size:12px}.sov-fold{margin-top:12px}.sov-split-numbers{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:14px;font-size:12px;color:var(--dsw-alias-label-secondary)}
@media(max-width:600px){.sov-inner{padding:24px 20px 40px}.sov-head{flex-wrap:wrap}.sov-toolbar{width:100%}.sov-btn,.sov-file-actions .sov-btn{min-height:44px}.sov-card>summary{padding:16px;min-height:64px}.sov-name{font-size:17px}.sov-value{font-size:15px}.sov-truncate{max-width:150px}.sov-body{padding:16px}.sov-kv{grid-template-columns:1fr;gap:3px}.sov-kv dd{margin-bottom:10px}.sov-file-head{flex-wrap:wrap}.sov-file-actions{width:100%}.sov h1{font-size:24px}.sov-link{min-height:44px}}
@media(prefers-reduced-motion:reduce){.sov-chevron{transition:none}}
`;

    const numberOrNull = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
    const basename = (path) => String(path || '').replace(/[\\/]+$/, '').split(/[\\/]/).pop() || path || '';
    const absolute = (path) => typeof path === 'string' && (/^[A-Za-z]:[\\/]/.test(path) || path.startsWith('/') || path.startsWith('\\\\'));
    function Chevron() {
      return h('svg', { className: 'sov-chevron', viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, 'aria-hidden': true }, h('path', { d: 'm6 3 5 5-5 5' }));
    }
    function Glyph({ size = 20 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', 'aria-hidden': true },
        h('rect', { x: 3, y: 3, width: 18, height: 18, rx: 4 }), h('path', { d: 'M8 3v18M12 8h5M12 12h5M12 16h5' }));
    }
    function Card({ id, title, value, children }) {
      return h('details', { className: 'sov-card', 'data-overview-module': id },
        h('summary', null, h('span', { className: 'sov-name' }, title), h(Chevron), h('span', { className: 'sov-value' }, value)),
        h('div', { className: 'sov-body' }, children));
    }
    function KV({ rows }) {
      return h('dl', { className: 'sov-kv' }, rows.map(([key, value]) => h(React.Fragment, { key }, h('dt', null, key), h('dd', null, value))));
    }
    function Note({ children }) { return h('p', { className: 'sov-empty' }, children); }
    function ErrorNote({ text, retry, t }) {
      return h('div', { className: 'sov-error', role: 'alert' }, h('p', null, text), retry && h('button', { className: 'sov-btn', onClick: retry, type: 'button' }, t('retry')));
    }
    function requestError(status, fallback) {
      const error = new Error('HTTP ' + status);
      error.key = status === 401 || status === 403 ? 'denied' : status === 404 ? fallback : status === 409 ? 'nativeUnavailable' : status === 422 ? 'mappingFailed' : 'requestFailed';
      return error;
    }
    async function readJson(path, signal, missingKey, validate) {
      const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', signal });
      if (!response.ok) throw requestError(response.status, missingKey);
      const value = await response.json();
      if (!validate(value)) throw requestError(500, 'requestFailed');
      return value;
    }
    function useJson(path, missingKey, validate) {
      const [state, setState] = useState({ path: null, value: null, error: null, loading: false });
      const [revision, retry] = useState(0);
      useEffect(() => {
        if (!path) { setState({ path: null, value: null, error: null, loading: false }); return; }
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(new Error('request timeout')), 15000);
        setState({ path, value: null, error: null, loading: true });
        readJson(path, controller.signal, missingKey, validate).then(
          (value) => { if (!controller.signal.aborted) setState({ path, value, error: null, loading: false }); },
          (error) => { if (!controller.signal.aborted || controller.signal.reason?.message === 'request timeout') setState({ path, value: null, error: error.key || 'requestFailed', loading: false }); }
        ).finally(() => clearTimeout(timer));
        return () => { clearTimeout(timer); controller.abort(); };
      }, [path, revision, missingKey, validate]);
      return { ...(state.path === path ? state : { value: null, error: null, loading: !!path }), retry: () => retry((n) => n + 1) };
    }
    const validSummary = (value) => value && Number.isSafeInteger(value.turn) && Array.isArray(value.files) && Number.isSafeInteger(value.total) && value.total >= 0 && numberOrNull(value.added) !== null && numberOrNull(value.deleted) !== null && value.files.every((file) => file && typeof file.path === 'string' && typeof file.display === 'string' && numberOrNull(file.added) !== null && numberOrNull(file.deleted) !== null);
    const validDiff = (value) => value && ['text', 'binary', 'oversized'].includes(value.kind) && (value.kind !== 'text' || Array.isArray(value.hunks) && value.hunks.every((hunk) => hunk && ['oldStart', 'oldLines', 'newStart', 'newLines'].every((key) => Number.isSafeInteger(hunk[key]) && hunk[key] >= 0) && Array.isArray(hunk.lines) && hunk.lines.every((line) => typeof line === 'string')));
    const coordinates = (sessionId, record, index) => new URLSearchParams({ sessionId, seq: String(record.seq), ...(index === undefined ? {} : { index: String(index) }) }).toString();
    function Diff({ sessionId, record, index, t }) {
      const result = useJson('/api/changes.diff?' + coordinates(sessionId, record, index), 'diffExpired', validDiff);
      if (result.loading) return h('p', { className: 'sov-note', role: 'status' }, t('diffLoading'));
      if (result.error) return h(ErrorNote, { text: t(result.error), retry: result.retry, t });
      const diff = result.value;
      if (!diff) return null;
      if (diff.kind !== 'text') return h('p', { className: 'sov-note' }, t(diff.kind));
      const notes = [!diff.before && diff.after ? t('created') : diff.before && !diff.after ? t('removed') : '', diff.coarse ? t('coarse') : ''].filter(Boolean);
      if (!diff.hunks.length) return h(Note, null, t('identical'));
      const lines = [];
      let truncated = false;
      outer: for (const [i, hunk] of diff.hunks.entries()) {
        if (lines.length >= 5000) { truncated = true; break; }
        lines.push(h('span', { key: 'h' + i, className: 'sov-diff-line', 'data-kind': 'hunk' }, '@@ -' + hunk.oldStart + ',' + hunk.oldLines + ' +' + hunk.newStart + ',' + hunk.newLines + ' @@'));
        for (const [j, line] of hunk.lines.entries()) {
          if (lines.length >= 5000) { truncated = true; break outer; }
          lines.push(h('span', { key: i + ':' + j, className: 'sov-diff-line', 'data-kind': line.startsWith('+') ? 'add' : line.startsWith('-') ? 'delete' : 'context' }, line));
        }
      }
      if (truncated) notes.push(t('diffTruncated'));
      return h(React.Fragment, null,
        notes.length > 0 && h('div', { className: 'sov-diff-notes' }, notes.join(' · ')),
        h('pre', { className: 'sov-diff', tabIndex: 0, 'aria-label': diff.display || diff.path }, lines));
    }
    function ChangedFile({ file, sessionId, record, index, t, fmt }) {
      const [open, setOpen] = useState(false);
      return h('li', { className: 'sov-file' }, h('div', { className: 'sov-file-head' },
        h('div', { className: 'sov-file-info' }, h('div', { className: 'sov-file-name' }, file.display),
          h('div', { className: 'sov-path' }, h('code', null, file.path)),
          h('div', { className: 'sov-counts' }, file.binary ? t('binary') : file.oversized ? t('oversized') : h(React.Fragment, null, h('span', { className: 'sov-added' }, '+' + fmt(file.added)), ' / ', h('span', { className: 'sov-deleted' }, '−' + fmt(file.deleted))))),
        h('button', { className: 'sov-btn', type: 'button', 'aria-expanded': open, onClick: () => setOpen(!open) }, t(open ? 'hideDiff' : 'compare'))),
        open && h(Diff, { sessionId, record, index, t }));
    }
    function ChangesBody({ summary, latest, sessionId, environment, t, fmt }) {
      const [all, setAll] = useState(false);
      if (environment.origin === 'subagent') return h(Note, null, t('subagentChanges'));
      if (!latest) return h(Note, null, t('noChanges'));
      if (summary.loading) return h('p', { className: 'sov-note', role: 'status' }, t('summaryLoading'));
      if (summary.error) return h(ErrorNote, { text: t(summary.error), retry: summary.retry, t });
      const value = summary.value;
      if (!value) return null;
      return h(React.Fragment, null, h('p', { className: 'sov-hint' }, t('changesHint')),
        h('div', { className: 'sov-split-numbers' }, h('span', null, t('turn') + ' ' + value.turn), h('span', { className: 'sov-added' }, '+' + fmt(value.added)), h('span', { className: 'sov-deleted' }, '−' + fmt(value.deleted))),
        value.files.length === 0 ? h(Note, null, t('noChanges')) : h('ul', { className: 'sov-file-list' }, value.files.slice(0, all ? undefined : 6).map((file, index) => h(ChangedFile, { key: latest.seq + ':' + index, file, sessionId, record: latest, index, t, fmt }))),
        value.files.length > 6 && h('button', { className: 'sov-btn sov-fold', type: 'button', onClick: () => setAll(!all), 'aria-expanded': all }, t(all ? 'showLess' : 'showAll')));
    }
    function OutputsBody({ outputs, sessionId, t }) {
      const [all, setAll] = useState(false);
      const [busy, setBusy] = useState(null);
      const [error, setError] = useState(null);
      const pending = useRef(null);
      useEffect(() => () => pending.current?.abort(), []);
      async function open(file) {
        if (pending.current) return;
        const controller = new AbortController();
        pending.current = controller;
        setBusy(file.path); setError(null);
        const timer = setTimeout(() => controller.abort(new Error('request timeout')), 15000);
        try {
          const response = await fetch('/api/present.open?' + coordinates(sessionId, file, file.index), { method: 'POST', credentials: 'same-origin', signal: controller.signal });
          if (!response.ok) throw requestError(response.status, 'missingFile');
        } catch (failure) {
          if (!controller.signal.aborted || controller.signal.reason?.message === 'request timeout') setError(failure.key || 'requestFailed');
        } finally {
          clearTimeout(timer);
          if (pending.current === controller) pending.current = null;
          if (!controller.signal.aborted || controller.signal.reason?.message === 'request timeout') setBusy(null);
        }
      }
      return h(React.Fragment, null, h('p', { className: 'sov-hint' }, t('outputHint')),
        error && h(ErrorNote, { text: t(error), t }),
        outputs.files.length === 0 ? h(Note, null, t('outputsEmpty')) : h('ul', { className: 'sov-file-list' }, outputs.files.slice(0, all ? undefined : 6).map((file) => h('li', { key: file.path, className: 'sov-file' },
          h('div', { className: 'sov-file-head' }, h('div', { className: 'sov-file-info' },
            h('div', { className: 'sov-file-name' }, basename(file.path)), h('div', { className: 'sov-path' }, h('code', null, file.path)),
            file.description && h('div', { className: 'sov-file-description' }, file.description)),
          h('div', { className: 'sov-file-actions' }, h('button', { type: 'button', className: 'sov-btn', disabled: busy !== null, onClick: () => open(file) }, t(busy === file.path ? 'opening' : 'open')),
            absolute(file.path) && h('a', { className: 'sov-btn', href: '/api/file?' + new URLSearchParams({ path: file.path }), download: basename(file.path) }, t('download'))))))),
        outputs.files.length > 6 && h('button', { className: 'sov-btn sov-fold', type: 'button', onClick: () => setAll(!all), 'aria-expanded': all }, t(all ? 'showLess' : 'showAll')),
        outputs.files.length > 0 && h('p', { className: 'sov-hint', style: { marginTop: 14, marginBottom: 0 } }, t('nativeHint')));
    }
    function ContextBody({ pressure, usage, breakdown, data, t, fmt }) {
      const used = numberOrNull(pressure?.pressureTokens);
      const windowSize = numberOrNull(pressure?.contextWindow);
      const hasWindow = windowSize !== null && windowSize > 0 && used !== null;
      const rows = [
        [t('pressure'), used === null ? t('empty') : fmt(used)],
        [t('window'), windowSize === null || windowSize === 0 ? t('empty') : fmt(windowSize)],
        ...(numberOrNull(pressure?.projectedTokens) === null ? [] : [[t('projected'), fmt(pressure.projectedTokens)]]),
        ...(data.lastUsage === null ? [] : [[t('lastInput'), fmt(data.lastUsage.inputTokens)], [t('lastOutput'), fmt(data.lastUsage.outputTokens)]])
      ];
      return h(React.Fragment, null, h('p', { className: 'sov-hint' }, t('contextHint')),
        hasWindow ? h('progress', { className: 'sov-progress', max: windowSize, value: Math.min(used, windowSize), 'aria-label': t('context'), 'aria-valuetext': fmt(used) + ' / ' + fmt(windowSize) + ' ' + t('tokens') }) : h('p', { className: 'sov-hint' }, t('noContext')),
        h(KV, { rows }),
        h('h3', { className: 'sov-section-title' }, t('usage')),
        usage ? h(KV, { rows: [[t('uncachedInput'), fmt(usage.uncachedInputTokens)], [t('cacheRead'), fmt(usage.cacheReadTokens)], [t('cacheWrite'), fmt(usage.cacheWriteTokens)], [t('outputTokens'), fmt(usage.outputTokens)]] }) : h(Note, null, t('noUsage')),
        breakdown && h(React.Fragment, null, h('h3', { className: 'sov-section-title' }, t('breakdown')), h(KV, { rows: [[t('systemTokens'), '≈ ' + fmt(breakdown.systemTokens)], [t('toolsTokens'), '≈ ' + fmt(breakdown.toolsTokens)], [t('messageTokens'), '≈ ' + fmt(breakdown.messageTokens)]] })));
    }
    function Overview({ data, pressure, usage, breakdown, modelSelection, running, t, fmt, manage }) {
      const { environment, outputs, connectors, context, changes } = data;
      const used = numberOrNull(pressure?.pressureTokens), limit = numberOrNull(pressure?.contextWindow);
      const percent = used !== null && limit !== null && limit > 0 ? used / limit * 100 : null;
      const latest = changes.latest;
      const summary = useJson(latest && environment.origin !== 'subagent' ? '/api/changes.summary?' + coordinates(environment.sessionId, latest) : null, 'expired', validSummary);
      const project = basename(environment.cwd);
      const next = modelSelection?.next;
      return h(React.Fragment, null, h('div', { className: 'sov-stack' },
        h(Card, { id: 'environment', title: t('environment'), value: h('span', { className: 'sov-truncate', title: environment.cwd || '' }, project || t('empty')) }, h(KV, { rows: [
          [t('cwd'), environment.cwd ? h('code', null, environment.cwd) : t('empty')],
          [t('preset'), environment.agentPreset || t('empty')], [t('provider'), environment.provider || t('empty')],
          [t('model'), environment.model || t('empty')],
          ...(next ? [[t('nextModel'), next.provider + ' / ' + next.model]] : []),
          [t('createdAt'), environment.createdAt === null ? t('empty') : new Date(environment.createdAt).toLocaleString()],
          [t('sessionId'), h('code', null, environment.sessionId)]
        ] })),
        h(Card, { id: 'outputs', title: t('outputs'), value: fmt(outputs.total) }, h(OutputsBody, { outputs, sessionId: environment.sessionId, t })),
        h(Card, { id: 'connectors', title: t('connectors'), value: connectors.source === null ? t('empty') : fmt(connectors.servers.length) },
          h('p', { className: 'sov-hint' }, t('connectorHint')),
          connectors.source === null ? h(Note, null, t('noRequest')) : h(React.Fragment, null,
            h('div', { className: 'sov-split-numbers' }, h('span', null, t('toolCount') + ': ' + fmt(connectors.toolCount)), h('span', null, t('mcpTools') + ': ' + fmt(connectors.mcpToolCount))),
            connectors.servers.length === 0 ? h(Note, null, t('noConnectors')) : h('ul', { className: 'sov-server-list' }, connectors.servers.map((server) => h('li', { key: server.name, className: 'sov-server' },
              h('div', { className: 'sov-server-head' }, h('strong', null, server.name), h('span', null, fmt(server.count) + ' ' + t('tools'))),
              h('div', { className: 'sov-status' }, t('registered') + ' · ' + t('notHealth')),
              h('details', { className: 'sov-tools' }, h('summary', null, t('toolList')), h('ul', null, server.tools.map((tool) => h('li', { key: tool }, h('code', null, tool)))))))),
            h('div', { className: 'sov-path' }, t('sourceSeq') + ': ' + connectors.headerSeq)),
          manage && h('button', { className: 'sov-link', type: 'button', onClick: manage, style: { marginTop: 8 } }, t('manageConnectors'))),
        h(Card, { id: 'context', title: t('context'), value: h(React.Fragment, null, percent === null ? t('empty') : (Math.round(percent * 10) / 10) + '%',
          percent !== null && h('span', { className: 'sov-mini-meter', 'aria-hidden': true }, h('span', { style: { width: Math.min(percent, 100) + '%' } }))) },
          h(ContextBody, { pressure, usage, breakdown, data: context, t, fmt })),
        h(Card, { id: 'changes', title: t('changes'), value: summary.value ? h(React.Fragment, null, fmt(summary.value.total), h('span', { className: 'sov-counts' }, h('span', { className: 'sov-added' }, '+' + fmt(summary.value.added)), ' ', h('span', { className: 'sov-deleted' }, '−' + fmt(summary.value.deleted)))) : t('empty') },
          h(ChangesBody, { summary, latest, sessionId: environment.sessionId, environment, t, fmt }))),
        h('div', { className: 'sov-foot' }, h('span', null, t('readOnly')), h('span', { className: 'sov-status', 'data-running': !!running }, h('span', { className: 'sov-dot' }), t(running ? 'live' : 'idle'))));
    }
    return {
      inject: ['slots', 'locale', 'sessions', 'layout'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-overview.locale');
        const t = ctx.locale.bind(NS);
        let lastSessionId = '';
        function Icon(props) {
          const selected = props.useSessions((state) => Object.values(state.byId).find((row) => (row.retainedBy?.mainView || 0) > 0)?.id || '');
          useEffect(() => { if (selected) lastSessionId = selected; }, [selected]);
          return h(Glyph, { size: props.size });
        }
        function Panel(props) {
          const [chosen, setChosen] = useState(() => lastSessionId);
          const [refreshing, setRefreshing] = useState(false);
          const [localError, setLocalError] = useState(null);
          const [hostGeneration, setHostGeneration] = useState(0);
          useEffect(() => ctx.on('connection/reset', () => setHostGeneration((value) => value + 1)), []);
          const lifetime = useRef({ epoch: 0, alive: true });
          const rows = props.useSessions((state) => state.ids.map((id) => ({ id, title: state.byId[id]?.title || id })), (a, b) => a.length === b.length && a.every((row, i) => row.id === b[i].id && row.title === b[i].title));
          const selected = rows.some((row) => row.id === chosen) ? chosen : rows.length === 1 ? rows[0].id : '';
          const state = props.useSessions((snapshot) => snapshot.projectionsBySession[selected]?.state || 'idle');
          const failure = props.useSessions((snapshot) => snapshot.projectionsBySession[selected]?.error);
          const data = props.useSessions((snapshot) => snapshot.projectionsBySession[selected]?.values.sessionOverview);
          const pressure = props.useSessions((snapshot) => snapshot.projectionsBySession[selected]?.values.contextPressure);
          const usage = props.useSessions((snapshot) => snapshot.projectionsBySession[selected]?.values.tokenUsage);
          const breakdown = props.useSessions((snapshot) => snapshot.projectionsBySession[selected]?.values.contextBreakdown);
          const modelSelection = props.useSessions((snapshot) => snapshot.projectionsBySession[selected]?.values.modelSelection);
          const running = props.useSessions((snapshot) => snapshot.byId[selected]?.running || false);
          const allowed = props.useSessionAccess(selected || '', 'session/projections');
          const panelEntries = ctx.slots.entries('main');
          const manage = panelEntries.some((entry) => entry.options.key === 'mcp-manager') ? () => ctx.layout.selectPanel('mcp-manager') : null;
          const fmt = (value) => numberOrNull(value) === null ? props.t('empty') : new Intl.NumberFormat(ctx.locale.getLocale().active).format(value);
          const refresh = useCallback(async () => {
            if (!selected || !allowed) return;
            const epoch = ++lifetime.current.epoch;
            setRefreshing(true); setLocalError(null);
            try { await ctx.sessions.refreshProjections(selected); }
            catch (error) { if (lifetime.current.alive && lifetime.current.epoch === epoch) setLocalError(error.message || props.t('requestFailed')); }
            finally { if (lifetime.current.alive && lifetime.current.epoch === epoch) setRefreshing(false); }
          }, [selected, allowed, props.t]);
          useEffect(() => { lifetime.current.alive = true; return () => { lifetime.current.alive = false; lifetime.current.epoch++; }; }, []);
          useEffect(() => { refresh(); }, [refresh, hostGeneration]);
          const back = () => {
            const workspace = ctx.get('uiWorkspace');
            if (selected && workspace !== undefined) workspace.openSession(selected);
            else ctx.layout.selectPanel(null);
          };
          return h('section', { className: 'sov', 'data-session-overview': '1.0.0', 'aria-label': props.t('title') }, h('style', null, CSS), h('div', { className: 'sov-inner' },
            h('header', { className: 'sov-head' }, h('div', null, h('h1', null, props.t('title')), h('p', { className: 'sov-sub' }, props.t('subtitle'))),
              h('div', { className: 'sov-toolbar' }, h('button', { className: 'sov-btn', type: 'button', onClick: back }, props.t('back')), h('button', { className: 'sov-btn', type: 'button', onClick: refresh, disabled: !selected || refreshing || !allowed, 'aria-busy': refreshing }, props.t(refreshing ? 'refreshing' : 'refresh')))),
            h('label', { className: 'sov-select-label' }, props.t('session'), h('select', { value: selected, onChange: (event) => { setChosen(event.target.value); setLocalError(null); } }, h('option', { value: '' }, props.t('choose')), rows.map((row) => h('option', { key: row.id, value: row.id }, row.title)))),
            localError && h(ErrorNote, { text: localError, retry: refresh, t: props.t }),
            !selected ? h(Note, null, rows.length ? props.t('chooseHint') : props.t('noSessions')) : !allowed ? h(ErrorNote, { text: props.t('denied'), t: props.t }) :
              state === 'migration-required' ? h(ErrorNote, { text: props.t('migration'), t: props.t }) :
              state === 'error' ? h(ErrorNote, { text: failure?.message || props.t('requestFailed'), retry: refresh, t: props.t }) :
              data ? h(Overview, { key: selected + ':' + hostGeneration, data, pressure, usage, breakdown, modelSelection, running, t: props.t, fmt, manage }) :
              state === 'loading' || refreshing ? h('p', { className: 'sov-note', role: 'status' }, props.t('loading')) : h(ErrorNote, { text: props.t('unavailable'), retry: refresh, t: props.t })));
        }
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: ID, order: 25, label: () => t('title') }, Icon));
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: ID, locale: NS }, Panel));
      }
    };
  }
});
