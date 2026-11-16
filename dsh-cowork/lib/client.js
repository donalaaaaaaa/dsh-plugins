window.__ModuleLoader__.load({
  id: "dsh-cowork-code-prototype",
  factory: (require) => {
    const React = require("react"),
      h = React.createElement;
    const COWORK = "cowork-demo-preview",
      CODE = "code-conversation",
      DATA = "cowork-data";
    const paths = {
      chat: "M4 5h16v11H9l-5 4V5Z",
      code: "m9 7-5 5 5 5m6-10 5 5-5 5",
      data: "M4 4h16v16H4V4Zm0 5h16M9 9v11",
      file: "M6 3h8l4 4v14H6V3Zm8 0v5h4",
      cloud: "M7 18a5 5 0 0 1-1-9 6 6 0 0 1 11-1 5 5 0 0 1 0 10H7Z",
      archive: "M4 8h16v12H4V8ZM3 4h18v4H3V4Zm7 8h4",
      trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
      restore: "M4 9a8 8 0 1 1 0 6M4 3v6h6",
      search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Zm5-1 5 5",
      upload: "M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4",
      arrow: "m9 5 7 7-7 7",
      check: "m5 12 4 4L19 6",
      close: "m6 6 12 12M6 18 18 6",
      refresh: "M20 8a8 8 0 1 0 0 8M20 3v5h-5",
    };
    function Icon({ size = 18, kind = "data", className }) {
      return h(
        "svg",
        {
          className,
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.7,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": true,
        },
        h("path", { d: paths[kind] || paths.data }),
      );
    }
    const CoworkIcon = (props) => h(Icon, { ...props, kind: "chat" }),
      CodeIcon = (props) => h(Icon, { ...props, kind: "code" });
    function NativeEntry({ openConversation }) {
      React.useEffect(() => {
        openConversation();
      }, [openConversation]);
      return h("button", { onClick: openConversation }, "打开会话");
    }
    const css = `
      .cw-data{--cw-surface:var(--dsh-color-bg-primary,#fff);--cw-ink:var(--dsh-color-text-primary,#20252b);--cw-muted:var(--dsh-color-text-secondary,#64707d);--cw-line:var(--dsh-color-border,#e5e9ed);--cw-soft:var(--dsh-color-bg-secondary,#f7f9fb);--cw-accent:#356fbc;--cw-ease-out:cubic-bezier(.16,1,.3,1);--cw-ease-in:cubic-bezier(.7,0,.84,0);--cw-motion-fast:120ms;--cw-motion-short:220ms;--cw-motion-long:380ms;height:100%;overflow:auto;color:var(--cw-ink);background:var(--cw-surface);font:inherit;line-height:1.5;box-sizing:border-box}
      .cw-data *{box-sizing:border-box}.cw-wrap{max-width:1130px;margin:auto;padding:42px clamp(20px,4vw,54px) 50px}.cw-data h1,.cw-data h2,.cw-data p{margin:0}.cw-data h1{font-size:30px;font-weight:650;letter-spacing:-.7px}.cw-data h2{font-size:18px;font-weight:600;letter-spacing:-.2px}.cw-eyebrow{font-size:12px;letter-spacing:.06em;color:var(--cw-muted);margin-bottom:9px}.cw-header,.cw-section-head{display:flex;align-items:center;justify-content:space-between;gap:16px}.cw-header p{color:var(--cw-muted);font-size:14px;margin-top:8px}.cw-head-actions,.cw-actions{display:flex;gap:8px;align-items:center}.cw-data button,.cw-link{font:inherit;font-size:13px;display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:36px;padding:7px 12px;border:1px solid var(--cw-line);border-radius:9px;background:var(--cw-surface);color:var(--cw-ink);cursor:pointer;text-decoration:none;transition:background .15s,border-color .15s}.cw-data button:hover:not(:disabled),.cw-link:hover{background:var(--cw-soft);border-color:#b7c4d1}.cw-data button:disabled{opacity:.45;cursor:not-allowed}.cw-data button:focus-visible,.cw-data input:focus-visible,.cw-link:focus-visible{outline:2px solid var(--cw-accent);outline-offset:3px}.cw-data .cw-primary{background:var(--cw-accent);border-color:var(--cw-accent);color:white}.cw-data .cw-primary:hover:not(:disabled){background:#295d9f;border-color:#295d9f}.cw-data .cw-quiet{border-color:transparent;background:transparent}.cw-data .cw-danger{color:#b34242}.cw-data .cw-danger:hover:not(:disabled){background:#fff3f3;border-color:#ebc5c5}.cw-tag{display:inline-flex;align-items:center;gap:6px;border-radius:6px;padding:3px 7px;font-size:11px;white-space:nowrap;background:var(--cw-soft);color:var(--cw-muted)}.cw-good{background:#edf6f0;color:#2f7252}.cw-active{background:#edf3ff;color:#356fbc}.cw-summary{display:flex;flex-wrap:wrap;gap:0;margin:26px 0 30px;border-top:1px solid var(--cw-line);border-bottom:1px solid var(--cw-line);padding:17px 0}.cw-summary>div{padding:0 28px;border-right:1px solid var(--cw-line)}.cw-summary>div:first-child{padding-left:0}.cw-summary>div:last-child{border:0}.cw-summary strong{font-size:24px;font-weight:600;margin-right:8px;font-variant-numeric:tabular-nums}.cw-summary span{font-size:12px;color:var(--cw-muted)}.cw-section{border:1px solid var(--cw-line);border-radius:15px;background:var(--cw-surface);overflow:hidden}.cw-section-head{padding:20px 22px}.cw-section-head p{color:var(--cw-muted);font-size:12px;margin-top:4px}.cw-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:0 22px 18px}.cw-tabs{display:flex;gap:3px;padding:4px;background:var(--cw-soft);border-radius:10px}.cw-data .cw-tab{border:0;background:transparent;min-height:32px;padding:5px 10px;color:var(--cw-muted)}.cw-data .cw-tab[aria-selected=true]{background:var(--cw-surface);box-shadow:0 1px 4px #182c4312;color:var(--cw-ink)}.cw-count{font-size:11px;opacity:.75}.cw-search{display:flex;align-items:center;gap:7px;color:var(--cw-muted);min-width:0;max-width:230px}.cw-search input{width:100%;min-width:0;border:1px solid var(--cw-line);border-radius:8px;padding:8px 10px;font:inherit;font-size:12px;background:var(--cw-surface);color:var(--cw-ink)}.cw-list{border-top:1px solid var(--cw-line)}.cw-row{display:flex;align-items:center;gap:13px;padding:15px 22px;border-bottom:1px solid var(--cw-line)}.cw-row:last-child{border-bottom:0}.cw-file-symbol{width:36px;height:40px;border:1px solid var(--cw-line);border-radius:9px;display:flex;align-items:center;justify-content:center;color:var(--cw-muted);flex-shrink:0;background:var(--cw-soft)}.cw-row-main{flex:1;min-width:0}.cw-title{font-size:13px;font-weight:500;overflow-wrap:anywhere}.cw-subtitle{color:var(--cw-muted);font-size:11px;margin-top:4px;overflow-wrap:anywhere}.cw-row .cw-actions{flex-shrink:0}.cw-empty{padding:33px 20px;text-align:center;color:var(--cw-muted);font-size:13px}.cw-empty svg{display:block;margin:0 auto 9px;opacity:.65}.cw-bottom{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:20px;margin-top:20px}.cw-upload{margin:0 22px 20px;padding:21px 16px;text-align:center;border:1px dashed #b9c9d9;border-radius:11px;background:var(--cw-soft)}.cw-upload[data-drag=true]{border-color:var(--cw-accent);background:#edf3ff}.cw-upload p{font-size:12px;color:var(--cw-muted);margin:7px 0 12px}.cw-upload>svg{color:var(--cw-accent)}.cw-upload .cw-actions{justify-content:center;flex-wrap:wrap}.cw-upload-name{font-weight:500;font-size:13px;overflow-wrap:anywhere;margin-top:8px}.cw-upload small{color:var(--cw-muted);font-size:11px}.cw-cloud{margin:0 22px 20px;padding:17px;border:1px solid var(--cw-line);border-radius:11px;background:var(--cw-soft)}.cw-cloud-top{display:flex;align-items:center;gap:10px;margin-bottom:12px}.cw-cloud-icon{width:38px;height:38px;background:var(--cw-surface);border:1px solid var(--cw-line);border-radius:10px;display:flex;align-items:center;justify-content:center;color:var(--cw-accent)}.cw-cloud strong{display:block;font-size:14px;font-weight:550}.cw-cloud p{font-size:12px;color:var(--cw-muted);margin:10px 0 13px;line-height:1.7}.cw-cloud .cw-primary{width:100%}.cw-cloud-path{color:var(--cw-muted);font-size:11px;overflow-wrap:anywhere}.cw-backup-row{padding:12px 22px;display:flex;gap:12px;align-items:center;border-top:1px solid var(--cw-line)}.cw-backup-row .cw-row-main{font-size:12px}.cw-notice{margin-bottom:18px;padding:11px 14px;border:1px solid #cce4d5;border-radius:10px;color:#286747;background:#f3faf5;font-size:12px;display:flex;align-items:center;gap:8px}.cw-error{border-color:#efd1d1;color:#a53636;background:#fff5f5}.cw-footer{margin-top:19px;font-size:11px;color:var(--cw-muted);display:flex;gap:7px;align-items:center}.cw-dialog-backdrop{position:fixed;inset:0;z-index:1000;background:#15213340;display:flex;align-items:center;justify-content:center;padding:20px}.cw-dialog{background:var(--cw-surface);border:1px solid var(--cw-line);border-radius:16px;box-shadow:0 18px 70px #15213333;width:410px;max-width:100%;padding:24px}.cw-dialog h2{margin:12px 0 8px}.cw-dialog p{color:var(--cw-muted);font-size:13px;line-height:1.8;margin-bottom:20px;overflow-wrap:anywhere}.cw-dialog .cw-actions{justify-content:flex-end}.cw-dialog .cw-danger{background:#b34242;color:white;border-color:#b34242}
      @media(max-width:1000px){.cw-bottom{grid-template-columns:1fr}.cw-header{align-items:flex-start}.cw-toolbar{flex-wrap:wrap}.cw-search{max-width:none;flex:1;min-width:150px}}
      @media(max-width:620px){.cw-wrap{padding:26px 16px 35px}.cw-data h1{font-size:25px}.cw-header{flex-direction:column}.cw-summary{gap:16px;margin:22px 0}.cw-summary>div{padding:0 16px}.cw-summary strong{font-size:20px}.cw-section-head,.cw-row{padding:16px}.cw-toolbar{padding:0 16px 15px;flex-direction:column;align-items:stretch}.cw-search{max-width:none;min-width:0}.cw-tabs{justify-content:space-between}.cw-row{flex-wrap:wrap;gap:10px}.cw-row>.cw-actions{width:100%;justify-content:flex-end}.cw-upload,.cw-cloud{margin-left:16px;margin-right:16px}.cw-backup-row{padding:12px 16px}.cw-footer{align-items:flex-start}.cw-head-actions{width:100%}}
      .cw-data .cw-header{animation:cw-enter var(--cw-motion-long) var(--cw-ease-out) both}.cw-summary{animation:cw-enter var(--cw-motion-long) var(--cw-ease-out) 40ms both}.cw-wrap>.cw-section{animation:cw-enter var(--cw-motion-long) var(--cw-ease-out) 75ms both}.cw-bottom>.cw-section:first-child{animation:cw-enter var(--cw-motion-long) var(--cw-ease-out) 110ms both}.cw-bottom>.cw-section:last-child{animation:cw-enter var(--cw-motion-long) var(--cw-ease-out) 150ms both}
      .cw-data button,.cw-link{transition:transform var(--cw-motion-fast) var(--cw-ease-out),background-color var(--cw-motion-short) var(--cw-ease-out),border-color var(--cw-motion-short) var(--cw-ease-out),opacity var(--cw-motion-short) var(--cw-ease-out)}.cw-data button:active:not(:disabled),.cw-link:active{transform:scale(.98)}.cw-data .cw-primary:hover:not(:disabled){transform:translateY(-1px)}.cw-row{transition:background-color var(--cw-motion-short) var(--cw-ease-out);animation:cw-fade var(--cw-motion-short) var(--cw-ease-out) both;animation-delay:calc(min(var(--cw-order,0),5)*24ms)}.cw-row:hover,.cw-row:focus-within{background:var(--cw-soft)}.cw-row .cw-file-symbol{transition:transform var(--cw-motion-short) var(--cw-ease-out)}.cw-row:hover .cw-file-symbol,.cw-row:focus-within .cw-file-symbol{transform:translateY(-1px)}.cw-data .cw-quiet svg{flex-shrink:0}
      .cw-tabs{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));min-width:280px;isolation:isolate}.cw-data .cw-tab{position:relative;z-index:1;white-space:nowrap}.cw-data .cw-tab[aria-selected=true]{background:transparent;box-shadow:none}.cw-tab-indicator{position:absolute;z-index:0;left:4px;top:4px;bottom:4px;width:calc((100% - 14px)/3);border:1px solid color-mix(in srgb,var(--cw-line) 75%,transparent);border-radius:8px;background:var(--cw-surface);box-shadow:0 1px 4px #172a4510;pointer-events:none;transition:transform 280ms var(--cw-ease-out)}.cw-tab-content{animation:cw-fade 180ms var(--cw-ease-out) both}.cw-empty{min-height:140px;animation:cw-fade 160ms var(--cw-ease-out) both}
      .cw-notice-stack{position:fixed;z-index:1100;right:24px;bottom:24px;width:min(460px,calc(100vw - 32px));pointer-events:none;display:flex;flex-direction:column;gap:8px}.cw-notice{pointer-events:auto;margin:0;box-shadow:0 8px 28px #10213b12;animation:cw-notice-in 280ms var(--cw-ease-out) both}.cw-notice-text{flex:1;min-width:0;overflow-wrap:anywhere}.cw-notice .cw-quiet{color:inherit;padding:4px 7px;min-height:28px;flex-shrink:0}.cw-notice.cw-leaving{animation:cw-notice-out 160ms var(--cw-ease-in) both}
      .cw-dialog-backdrop{animation:cw-fade 220ms var(--cw-ease-out) both}.cw-dialog{animation:cw-modal-in 280ms var(--cw-ease-out) both}.cw-dialog-backdrop[data-closing=true]{animation:cw-fade-out 170ms var(--cw-ease-in) both;pointer-events:none}.cw-dialog-backdrop[data-closing=true] .cw-dialog{animation:cw-modal-out 170ms var(--cw-ease-in) both}.cw-upload{transition:background-color 180ms var(--cw-ease-out),border-color 180ms var(--cw-ease-out),transform 220ms var(--cw-ease-out)}.cw-upload[data-drag=true]{transform:scale(1.015)}.cw-upload-file{animation:cw-enter 220ms var(--cw-ease-out) both}.cw-upload[data-working=true]>.cw-upload-icon{animation:cw-upload-work 1200ms var(--cw-ease-out) infinite}.cw-cloud[data-working=true] .cw-cloud-icon svg{animation:cw-cloud-work 1400ms var(--cw-ease-out) infinite}.cw-checkmark path{stroke-dasharray:30;stroke-dashoffset:0;animation:cw-check 300ms var(--cw-ease-out) both}.cw-backup-row{animation:cw-fade 240ms var(--cw-ease-out) both}.cw-progress{margin-top:14px;height:3px;overflow:hidden;background:var(--cw-line);border-radius:3px}.cw-progress span{display:block;width:35%;height:100%;background:var(--cw-accent);border-radius:3px;animation:cw-progress 1400ms var(--cw-ease-out) infinite}.cw-work-label{font-size:11px;color:var(--cw-muted);margin-top:8px;display:flex;justify-content:center;gap:6px;align-items:center}.cw-work-dot{width:5px;height:5px;border-radius:50%;background:var(--cw-accent);animation:cw-fade 800ms alternate infinite}.cw-skeleton{padding:4px 22px 10px}.cw-skeleton-row{display:flex;gap:13px;align-items:center;padding:14px 0}.cw-skeleton-row>div{flex:1}.cw-skeleton-icon{width:36px;height:40px;border-radius:8px;background:var(--cw-soft);flex-shrink:0}.cw-skeleton-line{display:block;width:min(75%,280px);height:10px;border-radius:4px;background:var(--cw-soft);margin-bottom:9px}.cw-skeleton-short{width:110px;height:7px;margin:0}.cw-skeleton-icon,.cw-skeleton-line{animation:cw-skeleton 1300ms var(--cw-ease-out) alternate infinite}.cw-skeleton-row:nth-child(2){animation-delay:100ms}.cw-summary strong[data-loading=true]{color:var(--cw-muted)}
      @keyframes cw-enter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@keyframes cw-fade{from{opacity:0}to{opacity:1}}@keyframes cw-fade-out{to{opacity:0}}@keyframes cw-modal-in{from{opacity:0;transform:translateY(8px) scale(.965)}to{opacity:1;transform:none}}@keyframes cw-modal-out{to{opacity:0;transform:translateY(3px) scale(.985)}}@keyframes cw-notice-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@keyframes cw-notice-out{to{opacity:0;transform:translateY(5px)}}@keyframes cw-check{from{stroke-dashoffset:30}to{stroke-dashoffset:0}}@keyframes cw-skeleton{from{opacity:.45}to{opacity:1}}@keyframes cw-upload-work{0%,100%{transform:none}50%{transform:translateY(-3px)}}@keyframes cw-cloud-work{0%,100%{opacity:.55;transform:scale(.94)}50%{opacity:1;transform:scale(1)}}@keyframes cw-progress{from{transform:translateX(-105%)}to{transform:translateX(390%)}}
      @media(max-width:620px){.cw-tabs{min-width:0;width:100%}.cw-notice-stack{right:16px;bottom:16px}}
      @media(prefers-reduced-motion:reduce){.cw-data *,.cw-data *::before,.cw-data *::after{animation:none!important;transition:none!important}.cw-data button:hover,.cw-data button:active,.cw-link:active,.cw-upload[data-drag=true],.cw-row:hover .cw-file-symbol,.cw-row:focus-within .cw-file-symbol{transform:none!important}.cw-progress span{width:100%;opacity:.55}.cw-skeleton-line,.cw-skeleton-icon{opacity:.75}}

      .cw-task-grid{display:grid;grid-template-columns:minmax(220px,.75fr) minmax(0,1.25fr);gap:24px;padding:0 22px 22px}
      .cw-task-input,.cw-task-history{min-width:0}.cw-task-card{padding:13px 0;border-bottom:1px solid var(--cw-line)}
      .cw-task-card:last-child{border-bottom:0}.cw-task-input select{font:inherit;color:var(--cw-ink);background:var(--cw-surface);border:1px solid var(--cw-line);border-radius:8px}
      @media(max-width:760px){.cw-task-grid{grid-template-columns:1fr;padding:0 16px 16px}.cw-task-card .cw-actions{gap:6px}}
    `;
    function DetailDialog({ label, onClose, children }) {
      const ref = React.useRef(null);
      React.useEffect(() => {
        const previous = document.activeElement;
        ref.current?.querySelector("button,input,select,a[href]")?.focus();
        return () => {
          if (previous?.isConnected) previous.focus();
        };
      }, []);
      return h(
        "div",
        {
          ref,
          role: "dialog",
          "aria-modal": true,
          "aria-label": label,
          className: "cw-dialog",
          style: {
            width: label === "文档预览" ? 760 : 520,
            maxHeight: "85vh",
            overflow: "auto",
          },
          onKeyDown: (event) => {
            if (event.key === "Escape") onClose();
            if (event.key === "Tab") {
              const nodes = [
                ...ref.current.querySelectorAll(
                  "button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href]",
                ),
              ];
              const first = nodes[0],
                last = nodes.at(-1);
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last?.focus();
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
              }
            }
          },
        },
        children,
      );
    }
    function Skeleton({ rows = 3, label = "正在读取数据…" }) {
      return h(
        "div",
        {
          "data-cw-skeleton": true,
          className: "cw-skeleton",
          role: "status",
          "aria-label": label,
        },
        ...Array.from({ length: rows }, (_, index) =>
          h(
            "div",
            { key: index, className: "cw-skeleton-row", "aria-hidden": true },
            h("span", { className: "cw-skeleton-icon" }),
            h(
              "div",
              null,
              h("span", { className: "cw-skeleton-line" }),
              h("span", { className: "cw-skeleton-line cw-skeleton-short" }),
            ),
          ),
        ),
      );
    }
    function Notice({ text, error, undo, dismiss }) {
      const [leaving, setLeaving] = React.useState(false),
        timer = React.useRef(null);
      const close = React.useCallback(() => {
        if (timer.current) return;
        const reduced = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        setLeaving(true);
        timer.current = setTimeout(dismiss, reduced ? 0 : 160);
      }, [dismiss]);
      React.useEffect(() => () => clearTimeout(timer.current), []);
      return h(
        "div",
        {
          role: error ? "alert" : "status",
          className:
            "cw-notice " +
            (error ? "cw-error" : "") +
            (leaving ? " cw-leaving" : ""),
        },
        h(Icon, { kind: error ? "close" : "check", size: 16 }),
        h("span", { className: "cw-notice-text" }, text),
        undo &&
          h("button", { className: "cw-quiet", onClick: undo.run }, "撤销"),
        h(
          "button",
          { className: "cw-quiet", "aria-label": "关闭提示", onClick: close },
          h(Icon, { kind: "close", size: 14 }),
        ),
      );
    }
    function formatSize(bytes) {
      return bytes < 1024
        ? bytes + " B"
        : bytes < 1048576
          ? (bytes / 1024).toFixed(1) + " KB"
          : (bytes / 1048576).toFixed(1) + " MB";
    }
    function formatTime(value) {
      if (!value) return "云端快照";
      return new Date(value).toLocaleString("zh-CN", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
    }
    function TaskWorkspace({documents,tasks,jobs,busy,start,open,stop,resume}) {
      const [selected,setSelected]=React.useState([]),[template,setTemplate]=React.useState("research"),
        [page,setPage]=React.useState(0);
      const templates={
        research:"请梳理资料的核心观点、证据和局限，必要时通过 EXA 检索补充信息，生成带来源的研究摘要。",
        compare:"请比较所选资料的共同点、差异与证据强弱，用表格总结，并逐项标注来源。",
        meeting:"请整理资料中的结论、决策、待办事项与负责人；缺少的信息明确标为待确认。"
      };
      const labels={draft:"草稿待发送",queued:"排队中",running:"执行中",tool:"调用工具",waiting:"等待输入",completed:"已完成",failed:"失败",stopped:"已停止",paused:"可继续"};
      return h("section",{className:"cw-section",style:{marginBottom:24},"aria-label":"Cowork 任务工作区"},
        h("div",{className:"cw-section-head"},h("div",null,h("h2",null,"任务工作区"),h("p",null,"选择资料，准备任务，在原生聊天中执行并查看成果。"))),
        h("div",{className:"cw-task-grid"},
          h("div",{className:"cw-task-input"},
            h("strong",null,"1 · 选择输入资料"),
            h("div",{style:{maxHeight:180,overflow:"auto",margin:"12px 0"}},
              ...documents.filter(file=>file.category==="input").map(file=>h("label",{key:file.id,style:{display:"flex",gap:8,padding:"5px 0",overflowWrap:"anywhere"}},
                h("input",{type:"checkbox","aria-label":"选择资料 "+file.name,checked:selected.includes(file.id),
                  onChange:e=>setSelected(ids=>e.target.checked?[...ids,file.id]:ids.filter(id=>id!==file.id))}),file.name)),
              !documents.some(file=>file.category==="input")&&h("p",{className:"cw-subtitle"},"在下方上传文件后即可选择。")),
            h("label",null,"2 · 选择任务",
              h("select",{"aria-label":"任务模板",value:template,onChange:e=>setTemplate(e.target.value),style:{width:"100%",padding:9,margin:"8px 0 14px"}},
                h("option",{value:"research"},"研究摘要"),h("option",{value:"compare"},"多文档比较"),h("option",{value:"meeting"},"会议纪要"))),
            h("button",{className:"cw-primary",disabled:busy||!selected.length,onClick:()=>start(selected,templates[template])},"创建任务草稿")),
          h("div",{className:"cw-task-history"},
            h("strong",null,"3 · 跟踪执行与成果"),
            !tasks.length&&h("p",{className:"cw-empty"},"任务开始后，执行状态和结果会出现在这里。"),
            ...tasks.slice(page*5,page*5+5).map(task=>{
              const outputs=documents.filter(file=>file.category==="result"&&task.outputPaths.includes(file.relativePath||file.name));
              const backup=jobs.find(job=>job.kind==="backup"&&job.state==="completed"&&job.input.triggers?.some(trigger=>trigger.sessionId===task.sessionId&&typeof trigger.seq==="number"&&typeof task.lastSeq==="number"&&trigger.seq>=task.lastSeq));
              return h("article",{key:task.sessionId,className:"cw-task-card","data-task-id":task.sessionId},
                h("div",{className:"cw-title"},task.title),
                h("div",{className:"cw-subtitle"},labels[task.status]||task.status,task.tool?" · "+task.tool:"",task.error?" · "+task.error:""),
                h("div",{className:"cw-subtitle"},"资料："+task.inputIds.map(id=>documents.find(file=>file.id===id)?.name||"历史资料").join("、")),
                h("div",{className:"cw-actions",style:{flexWrap:"wrap",marginTop:9}},
                  h("button",{disabled:busy,onClick:()=>open(task.sessionId)},"打开聊天"),
                  ["running","tool","queued"].includes(task.status)&&h("button",{disabled:busy,onClick:()=>stop(task.sessionId)},"停止任务"),
                  ["failed","paused","stopped","waiting"].includes(task.status)&&h("button",{disabled:busy,onClick:()=>resume(task.sessionId)},"继续任务"),
                  ...outputs.map(file=>h("a",{key:file.id,className:"cw-link",href:"api/cowork/document?id="+encodeURIComponent(file.id)+"&download=1",download:file.name},file.name))),
                h("div",{className:"cw-subtitle"},backup?"已备份 · "+formatTime(backup.completedAt):"尚无该任务的已完成备份"));
            }),
            tasks.length>5&&h("div",{className:"cw-actions"},
              h("button",{disabled:page===0,onClick:()=>setPage(p=>p-1)},"前一页任务"),
              h("span",null,`${page+1} / ${Math.ceil(tasks.length/5)}`),
              h("button",{disabled:(page+1)*5>=tasks.length,onClick:()=>setPage(p=>p+1)},"后一页任务")))));
    }
    function DataPanel({
      sessions,
      workspaces,
      openSession,
      addDocument,
      renameSession,
      settingsLink,
      resumeSession,
    }) {
      const sessionList = React.useSyncExternalStore(
        (cb) => sessions.list.subscribe(cb),
        () => sessions.list.getSnapshot(),
      );
      const workspaceList = React.useSyncExternalStore(
        (cb) => workspaces.list.subscribe(cb),
        () => workspaces.list.getSnapshot(),
      );
      const [data, setData] = React.useState({
          files: [],
          backups: [],
          trash: [],
        }),
        [loading, setLoading] = React.useState(true);
      const [error, setError] = React.useState(""),
        [notice, setNotice] = React.useState(""),
        [busy, setBusy] = React.useState(""),
        [undo, setUndo] = React.useState(null),
        [noticeId, setNoticeId] = React.useState(0),
        [detail, setDetail] = React.useState(null),
        [documentQuery, setDocumentQuery] = React.useState(""),
        [testResults, setTestResults] = React.useState({}),
        [backupPage, setBackupPage] = React.useState(0),
        [jobPage, setJobPage] = React.useState(0),
        [connected, setConnected] = React.useState(true);
      const [category, setCategory] = React.useState("active"),
        [query, setQuery] = React.useState(""),
        [pending, setPending] = React.useState(null),
        [closing, setClosing] = React.useState(false);
      const [selectedFile, setSelectedFile] = React.useState(null),
        [selectedFiles,setSelectedFiles]=React.useState([]),
        [uploadResults,setUploadResults]=React.useState([]),
        [fileCategory,setFileCategory]=React.useState("all"),
        [dragging, setDragging] = React.useState(false);
      const fileInput = React.useRef(null),
        dialog = React.useRef(null),
        opener = React.useRef(null),
        closeTimer = React.useRef(null),
        refreshFlight = React.useRef(null),
        activeJobs = React.useRef(false);
      const refresh = React.useCallback(() => {
        if (refreshFlight.current) return refreshFlight.current;
        refreshFlight.current = (async () => {
          try {
            const response = await fetch("api/cowork/status", {cache: "no-store"});
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "读取数据失败");
            activeJobs.current = (result.jobs || []).some(job => !["completed","failed"].includes(job.state));
            setData(result); setConnected(true); setLoading(false);
          } catch(error) {setConnected(false); throw error}
          finally {refreshFlight.current = null}
        })();
        return refreshFlight.current;
      }, []);
      React.useEffect(() => {
        let disposed = false, timer;
        const poll = async () => {
          if (document.visibilityState !== "hidden") {
            await refresh().catch(() => setLoading(false));
          }
          if (!disposed) timer = setTimeout(poll, activeJobs.current ? 2000 : 10000);
        };
        void poll();
        return () => {disposed = true; clearTimeout(timer)};
      }, [refresh]);
      React.useEffect(() => {
        const onFocus = () => refresh().catch((e) => setError(e.message));
        window.addEventListener("focus", onFocus);
        return () => window.removeEventListener("focus", onFocus);
      }, [refresh]);
      React.useEffect(() => {
        if (!pending) return;
        dialog.current?.querySelector("[data-cancel]")?.focus();
        return () => opener.current?.focus();
      }, [pending]);
      React.useEffect(() => () => clearTimeout(closeTimer.current), []);
      function closeDialog() {
        if (busy || closing) return;
        setClosing(true);
        const reduced = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        closeTimer.current = setTimeout(
          () => {
            setPending(null);
            setClosing(false);
          },
          reduced ? 0 : 170,
        );
      }
      const progress = (label) =>
        h(
          React.Fragment,
          null,
          h(
            "div",
            {
              "data-cw-progress": true,
              className: "cw-progress",
              role: "progressbar",
              "aria-label": label,
            },
            h("span", { "aria-hidden": true }),
          ),
          h(
            "div",
            { className: "cw-work-label" },
            h("span", { className: "cw-work-dot", "aria-hidden": true }),
            label,
          ),
        );
      async function perform(kind, task) {
        setBusy(kind);
        setError("");
        setNotice("");
        setUndo(null);
        setNoticeId((id) => id + 1);
        try {
          await task();
          await refresh();
        } catch (e) {
          setError(e.message);
        } finally {
          setBusy("");
        }
      }
      async function post(action, body) {
        const response = await fetch("api/cowork/" + action, {
          method: "POST",
          ...(body
            ? {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
              }
            : {}),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "操作失败，请重试");
        return result;
      }
      function selectFile(fileOrFiles) {
        const files=Array.isArray(fileOrFiles)?fileOrFiles:fileOrFiles?[fileOrFiles]:[];
        const file=files[0];
        setError("");
        if (files.some(item=>item.size > 20 * 1024 * 1024)) {
          setError("文件超过 20 MB，请选择较小的文件。");
          return;
        }
        setSelectedFile(file || null);
        setSelectedFiles(files);
        setUploadResults([]);
      }
      const archived = new Set(workspaceList.archivedSessionIds || []),
        deleted = new Map(
          (data.trash || []).map((item) => [item.sessionId, item]),
        );
      const allChats = sessionList.ids
        .map((id) => sessionList.byId[id])
        .filter((row) => row && !row.blank && !row.parentId);
      const groups = {
        active: allChats.filter(
          (row) => !archived.has(row.id) && !deleted.has(row.id),
        ),
        archived: allChats.filter(
          (row) => archived.has(row.id) && !deleted.has(row.id),
        ),
        trash: allChats.filter((row) => deleted.has(row.id)),
      };
      const chats = groups[category].filter((row) =>
        (row.displayTitle || row.title || row.id)
          .toLocaleLowerCase()
          .includes(query.toLocaleLowerCase()),
      );
      const running = allChats.some((row) => row.running),
        latest = data.backups.find((item) => item.cloudVerified);
      const btn = (text, kind, props = {}) =>
        h("button", props, kind && h(Icon, { kind, size: 15 }), text);
      const empty = (kind, text) =>
        h("div", { className: "cw-empty" }, h(Icon, { kind, size: 24 }), text);
      const labels = { active: "会话", archived: "已归档", trash: "回收站" };
      return h(
        "section",
        {
          "data-cowork-data": true,
          className: "cw-data",
          "data-loading": loading,
          "aria-busy": loading || !!busy,
        },
        h("style", null, css),
        h(
          "div",
          {
            className: "cw-wrap",
            "aria-hidden": pending || detail ? true : undefined,
          },
          h(
            "header",
            { className: "cw-header" },
            h(
              "div",
              null,
              h("div", { className: "cw-eyebrow" }, "COWORK / 数据管理"),
              h("h1", null, "数据与备份"),
              h("p", null, "留住工作成果，让每一份数据都有去处。"),
            ),
            h(
              "div",
              { className: "cw-head-actions" },
              h(
                "span",
                { className: "cw-tag" },
                h(Icon, { kind: "data", size: 13 }),
                "远程持久存储",
              ),
              btn("设置", null, {
                onClick: () => setDetail({ type: "settings" }),
              }),
              btn("刷新", "refresh", {
                className: "cw-quiet",
                disabled: !!busy,
                onClick: () => perform("refresh", async () => {}),
              }),
            ),
          ),
          h(
            "div",
            { className: "cw-summary" },
            ...[
              [groups.active.length, "个会话"],
              [(data.documents || data.files).length, "个文件"],
              [
                data.backups.filter((item) => item.cloudAvailable || item.cloudVerified).length,
                "份云端备份",
              ],
            ].map(([value, label]) =>
              h(
                "div",
                { key: label },
                h(
                  "strong",
                  { "data-loading": loading },
                  loading && label !== "个会话" ? "—" : value,
                ),
                h("span", null, label),
              ),
            ),
          ),

          h(TaskWorkspace,{documents:data.documents||[],tasks:data.tasks||[],jobs:data.jobs||[],busy:!!busy,
            start:(ids,instruction)=>perform("task",async()=>{
              const refs=[];for(const id of ids)refs.push(await post("document",{action:"reference",id}));
              await addDocument("",refs,instruction);
            }),
            open:openSession,
            stop:id=>perform("stop",()=>post("task",{action:"stop",sessionId:id})),
            resume:id=>perform("continue",()=>resumeSession(id))}),
          h(
            "section",
            { className: "cw-section", "aria-labelledby": "cw-chats" },
            h(
              "div",
              { className: "cw-section-head" },
              h(
                "div",
                null,
                h("h2", { id: "cw-chats" }, "聊天记录"),
                h(
                  "p",
                  null,
                  "归档收起会话，删除移入回收站。历史始终可以恢复。",
                ),
              ),
            ),
            h(
              "div",
              { className: "cw-toolbar" },
              h(
                "div",
                {
                  className: "cw-tabs",
                  role: "tablist",
                  "aria-label": "聊天分类",
                },
                h("span", {
                  "data-cw-tab-indicator": true,
                  className: "cw-tab-indicator",
                  "aria-hidden": true,
                  style: {
                    transform: `translateX(${["active", "archived", "trash"].indexOf(category) * 100}%) translateX(${["active", "archived", "trash"].indexOf(category) * 3}px)`,
                  },
                }),
                ...["active", "archived", "trash"].map((key, index) =>
                  h(
                    "button",
                    {
                      key,
                      className: "cw-tab",
                      role: "tab",
                      "aria-selected": category === key,
                      tabIndex: category === key ? 0 : -1,
                      onClick: () => setCategory(key),
                      onKeyDown: (event) => {
                        if (
                          !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                            event.key,
                          )
                        )
                          return;
                        event.preventDefault();
                        const next =
                          event.key === "Home"
                            ? 0
                            : event.key === "End"
                              ? 2
                              : (index + (event.key === "ArrowRight" ? 1 : 2)) %
                                3;
                        setCategory(["active", "archived", "trash"][next]);
                        event.currentTarget.parentElement
                          .querySelectorAll("[role=tab]")
                          [next].focus();
                      },
                    },
                    labels[key],
                    h("span", { className: "cw-count" }, groups[key].length),
                  ),
                ),
              ),
              h(
                "label",
                { className: "cw-search" },
                h(Icon, { kind: "search", size: 16 }),
                h("input", {
                  type: "search",
                  placeholder: "搜索聊天",
                  value: query,
                  onChange: (e) => setQuery(e.target.value),
                  "aria-label": "搜索聊天",
                }),
              ),
            ),
            h(
              "div",
              {
                key: category,
                className: "cw-list cw-tab-content",
                role: "tabpanel",
                "aria-label": labels[category],
              },
              loading
                ? h(Skeleton, { label: "正在读取会话…" })
                : chats.length
                  ? chats.map((row, index) =>
                      h(
                        "div",
                        {
                          key: row.id,
                          style: { "--cw-order": index },
                          className: "cw-row",
                          "data-chat-row": row.id,
                        },
                        h(
                          "div",
                          { className: "cw-file-symbol" },
                          h(Icon, {
                            kind:
                              category === "trash"
                                ? "trash"
                                : category === "archived"
                                  ? "archive"
                                  : "chat",
                            size: 17,
                          }),
                        ),
                        h(
                          "div",
                          { className: "cw-row-main" },
                          h(
                            "div",
                            { className: "cw-title" },
                            row.displayTitle || row.title || row.id,
                          ),
                          h(
                            "div",
                            { className: "cw-subtitle" },
                            category === "trash"
                              ? "删除于 " +
                                  formatTime(deleted.get(row.id).deletedAt)
                              : row.updatedAt
                                ? "最近活动 " + formatTime(row.updatedAt)
                                : "已保存到远程工作区",
                          ),
                        ),
                        row.running &&
                          h(
                            "span",
                            { className: "cw-tag cw-active" },
                            "运行中",
                          ),
                        h(
                          "div",
                          { className: "cw-actions" },
                          category === "trash"
                            ? btn("恢复聊天", "restore", {
                                disabled: !!busy,
                                onClick: () =>
                                  perform("chat", async () => {
                                    const result = await post("session", {
                                      action: "restore",
                                      sessionId: row.id,
                                    });
                                    setNotice(
                                      result.archived
                                        ? "聊天已恢复到归档"
                                        : "聊天已恢复",
                                    );
                                  }),
                              })
                            : h(
                                React.Fragment,
                                null,
                                btn(
                                  data.restored ? "继续会话" : "打开",
                                  "arrow",
                                  {
                                    className: "cw-quiet",
                                    disabled: !!busy,
                                    onClick: () => openSession(row.id),
                                  },
                                ),
                                btn("重命名", null, {
                                  className: "cw-quiet",
                                  disabled: !!busy,
                                  onClick: () =>
                                    setDetail({
                                      type: "rename-chat",
                                      id: row.id,
                                      name: row.displayTitle || row.title || "",
                                    }),
                                }),
                                category === "archived"
                                  ? btn("取消归档", "restore", {
                                      disabled: !!busy,
                                      onClick: () =>
                                        perform("chat", async () => {
                                          await workspaces.unarchiveSession(
                                            row.id,
                                          );
                                          setNotice("会话已取消归档");
                                        }),
                                    })
                                  : btn("归档", "archive", {
                                      disabled: !!busy || row.running,
                                      title: row.running
                                        ? "请先停止正在运行的会话"
                                        : "收起会话，保留历史",
                                      onClick: () =>
                                        perform("chat", async () => {
                                          await workspaces.archiveSession(
                                            row.id,
                                          );
                                          setNotice("会话已归档");
                                          setUndo({
                                            run: () =>
                                              perform("chat", async () => {
                                                await workspaces.unarchiveSession(
                                                  row.id,
                                                );
                                                setNotice("会话已取消归档");
                                              }),
                                          });
                                        }),
                                    }),
                                btn("删除", "trash", {
                                  className: "cw-quiet cw-danger",
                                  "aria-label": "删除聊天",
                                  disabled: !!busy || row.running,
                                  title: row.running
                                    ? "请先停止正在运行的会话"
                                    : "移入回收站",
                                  onClick: (event) => {
                                    opener.current = event.currentTarget;
                                    setClosing(false);
                                    setPending(row);
                                  },
                                }),
                              ),
                        ),
                      ),
                    )
                  : empty(
                      category === "trash" ? "trash" : "chat",
                      query
                        ? "没有找到匹配的聊天"
                        : category === "trash"
                          ? "回收站为空"
                          : category === "archived"
                            ? "暂无归档会话"
                            : "暂无会话，打开 Cowork 开始工作",
                    ),
            ),
          ),
          h(
            "div",
            { className: "cw-bottom" },
            h(
              "section",
              { className: "cw-section", "aria-labelledby": "cw-files" },
              h(
                "div",
                { className: "cw-section-head" },
                h(
                  "div",
                  null,
                  h("h2", { id: "cw-files" }, "文件存储"),
                  h("p", null, "上传后保留原始文件，随时下载。"),
                ),
                h(
                  "span",
                  { className: "cw-tag" },
                  formatSize(
                    (data.documents || data.files).reduce(
                      (total, file) => total + (file.bytes || file.size || 0),
                      0,
                    ),
                  ),
                ),
              ),
              h(
                "div",
                {
                  className: "cw-upload",
                  "data-drag": dragging,
                  "data-working": busy === "upload",
                  onDragOver: (event) => {
                    event.preventDefault();
                    setDragging(true);
                  },
                  onDragLeave: () => setDragging(false),
                  onDrop: (event) => {
                    event.preventDefault();
                    setDragging(false);
                    if (!busy) selectFile([...event.dataTransfer.files]);
                  },
                },
                h(Icon, {
                  kind: "upload",
                  size: 26,
                  className: "cw-upload-icon",
                }),
                h(
                  "div",
                  {
                    key: selectedFile?.name || "empty",
                    className: "cw-upload-name cw-upload-file",
                  },
                  selectedFiles.length>1?`已选择 ${selectedFiles.length} 个文件`:selectedFile ? selectedFile.name : "拖放文件到这里",
                ),
                h(
                  "p",
                  null,
                  selectedFile
                    ? formatSize(selectedFile.size) + " · 准备上传"
                    : "单个文件最多 20 MB · 同名文件不会覆盖",
                ),
                h("input", {
                  ref: fileInput,
                  type: "file",
                  multiple:true,
                  hidden: true,
                  "aria-label": "选择存储文件",
                  disabled: !!busy,
                  onChange: (event) => selectFile([...event.target.files]),
                }),
                h(
                  "div",
                  { className: "cw-actions" },
                  btn(selectedFile ? "更换文件" : "选择文件", null, {
                    disabled: !!busy,
                    onClick: () => fileInput.current.click(),
                  }),
                  btn(
                    busy === "upload" ? "正在保存…" : "上传并保存",
                    "upload",
                    {
                      className: "cw-primary",
                      disabled: !!busy || !selectedFile,
                      onClick: () =>
                        perform("upload", async () => {
                          const results=[];
                          for(const file of selectedFiles){
                            try{
                              const body=new FormData();body.append("file",file);
                              const response=await fetch("api/cowork/file",{method:"POST",body});
                              const result=await response.json();if(!response.ok)throw new Error(result.error);
                              results.push({name:file.name,ok:true});
                            }catch(error){results.push({name:file.name,ok:false,error:error.message})}
                            setUploadResults([...results]);
                          }
                          const failed=results.filter(item=>!item.ok).length;
                          setNotice(`已保存 ${results.length-failed} 个文件${failed?`，${failed} 个失败，可重新选择重试`:""}`);
                          setSelectedFile(null);setSelectedFiles([]);
                          fileInput.current.value = "";
                        }),
                    },
                  ),
                ),
                busy === "upload" && progress("正在保存文件"),
                uploadResults.map((item,index)=>h("p",{key:index,role:item.ok?"status":"alert"},`${item.name}：${item.ok?"已保存":item.error}`)),
              ),
              h("div",{className:"cw-actions",style:{padding:"0 22px 16px"}},...[
                ["all","全部文件"],["input","输入资料"],["result","生成结果"]
              ].map(([key,label])=>btn(label,null,{"aria-pressed":fileCategory===key,onClick:()=>setFileCategory(key)}))),
              h(
                "label",
                {
                  className: "cw-search",
                  style: { margin: "0 22px 15px", maxWidth: "none" },
                },
                h(Icon, { kind: "search", size: 15 }),
                h("input", {
                  type: "search",
                  "aria-label": "搜索文件",
                  placeholder: "搜索文档或结果",
                  value: documentQuery,
                  onChange: (e) => setDocumentQuery(e.target.value),
                }),
              ),
              h(
                "div",
                { className: "cw-list" },
                loading
                  ? h(Skeleton, { rows: 2, label: "正在读取文件…" })
                  : (data.documents || []).length
                    ? (data.documents || [])
                        .filter((file) => (fileCategory==="all"||file.category===fileCategory)&&
                          (file.relativePath||file.name)
                            .toLowerCase()
                            .includes(documentQuery.toLowerCase()),
                        )
                        .map((file, index) =>
                          h(
                            "div",
                            {
                              key: file.id,
                              style: { "--cw-order": index },
                              className: "cw-row",
                              "data-document-row": file.id,
                            },
                            h(
                              "div",
                              { className: "cw-file-symbol" },
                              h(Icon, { kind: "file", size: 17 }),
                            ),
                            h(
                              "div",
                              { className: "cw-row-main" },
                              h("div", { className: "cw-title" }, file.relativePath||file.name),
                              h(
                                "div",
                                { className: "cw-subtitle" },
                                formatSize(file.bytes) +
                                  " · " +
                                  (file.category === "result"
                                    ? "生成结果"
                                    : "原始文档"),
                              ),
                            ),
                            h(
                              "div",
                              {
                                className: "cw-actions",
                                style: { flexWrap: "wrap" },
                              },
                              btn("预览", null, {
                                onClick: () =>
                                  perform("preview", async () => {
                                    const response = await fetch(
                                      "api/cowork/document?id=" +
                                        encodeURIComponent(file.id),
                                    );
                                    if(!response.ok)throw new Error((await response.json()).error);
                                    setDetail({
                                      type: "document",
                                      item: file,
                                      preview: await response.json(),
                                      targetSession: "",
                                    });
                                  }),
                              }),
                              btn("重命名", null, {
                                onClick: () =>
                                  setDetail({
                                    type: "rename-document",
                                    id: file.id,
                                    name: file.name,
                                  }),
                              }),
                              h(
                                "a",
                                {
                                  className: "cw-link",
                                  href:
                                    "api/cowork/document?id=" +
                                    encodeURIComponent(file.id) +
                                    "&download=1",
                                  download: file.name,
                                  "aria-label": "下载文件 " + file.name,
                                },
                                "下载",
                              ),
                            ),
                          ),
                        )
                    : empty("file", "这里会显示你保存的文件"),
              ),
            ),
            h(
              "section",
              { className: "cw-section", "aria-labelledby": "cw-backups" },
              h(
                "div",
                { className: "cw-section-head" },
                h(
                  "div",
                  null,
                  h("h2", { id: "cw-backups" }, "云端备份"),
                  h("p", null, "多一份副本，多一份安心。"),
                ),
                latest &&
                  h(
                    "span",
                    { className: "cw-tag cw-good" },
                    h(Icon, {
                      kind: "check",
                      size: 12,
                      className: "cw-checkmark",
                    }),
                    "已验证",
                  ),
              ),
              h(
                "div",
                { className: "cw-cloud", "data-working": busy === "backup" },
                h(
                  "div",
                  { className: "cw-cloud-top" },
                  h(
                    "div",
                    { className: "cw-cloud-icon" },
                    h(Icon, { kind: "cloud", size: 22 }),
                  ),
                  h(
                    "div",
                    null,
                    h("strong", null, "Google Drive"),
                    h(
                      "span",
                      { className: "cw-subtitle" },
                      latest
                        ? "最近备份 " + formatTime(latest.createdAt)
                        : "使用远程已配置的连接",
                    ),
                  ),
                ),
                h(
                  "div",
                  { className: "cw-cloud-path" },
                  data.remote || "正在读取备份位置…",
                ),
                h(
                  "p",
                  null,
                  running
                    ? "会话正在运行，完成后即可备份。"
                    : "备份聊天、回收站、上传文件与工作区信息。上传后校验内容，恢复时检查完整性。",
                ),
                btn(
                  busy === "backup" ? "正在提交…" : "立即备份到 Google Drive",
                  "cloud",
                  {
                    className: "cw-primary",
                    disabled: !!busy || running,
                    onClick: () =>
                      perform("backup", async () => {
                        await post("jobs", { kind: "backup", requestId: crypto.randomUUID() });
                        setNotice("备份作业已提交，空闲后上传到 Google Drive");
                      }),
                  },
                ),
                busy === "backup" && progress("正在提交备份作业"),
              ),
              data.cloudError && h("p",{className:"cw-subtitle",role:"status"},data.cloudError),
              btn("刷新云端目录","refresh",{disabled:!!busy,onClick:()=>perform("cloud-refresh",async()=>{
                const response=await fetch("api/cowork/backups?refresh=1");if(!response.ok)throw new Error("无法刷新云端目录");
              })}),
              data.backups.slice(backupPage*8, backupPage*8+8).map((item) =>
                h(
                  "div",
                  { key: item.id+(item.sourceRemote||""), className: "cw-backup-row" },
                  h(Icon, { kind: "archive", size: 16 }),
                  h(
                    "div",
                    { className: "cw-row-main" },
                    formatTime(item.createdAt),
                    h(
                      "div",
                      { className: "cw-subtitle" },
                      item.files == null ? "查看详情获取文件清单" : item.files + " 个文件",
                    ),
                  ),
                  h(
                    "span",
                    {
                      className:
                        "cw-tag " + (item.cloudVerified ? "cw-good" : ""),
                    },
                    item.cloudVerified ? "云端已校验" : item.cloudAvailable ? "云端可用" : "本地快照",
                  ),
                  btn("详情", null, {
                    onClick: () =>
                      perform("detail", async () => {
                        const response = await fetch(
                          "api/cowork/snapshot?id=" +
                            encodeURIComponent(item.id) + "&sourceRemote=" + encodeURIComponent(item.sourceRemote||""),
                        );
                        if (!response.ok) throw new Error((await response.json()).error);
                        setDetail({
                          type: "snapshot",
                          id: item.id,
                          sourceRemote:item.sourceRemote,
                          manifest: await response.json(),
                        });
                      }),
                  }),
                  btn("恢复", null, {
                    disabled:!item.sourceRemote,
                    onClick: () => setDetail({ type: "restore", id: item.id, sourceRemote:item.sourceRemote }),
                  }),
                ),
              ),
              data.backups.length>8&&h("div",{className:"cw-actions",style:{padding:16}},
                btn("上一页",null,{disabled:backupPage===0,onClick:()=>setBackupPage(p=>p-1)}),
                h("span",null,`${backupPage+1} / ${Math.ceil(data.backups.length/8)}`),
                btn("下一页",null,{disabled:(backupPage+1)*8>=data.backups.length,onClick:()=>setBackupPage(p=>p+1)})),
              loading
                ? h(Skeleton, { rows: 2, label: "正在读取备份…" })
                : !data.backups.length &&
                    empty("cloud", "还没有备份，创建第一份云端副本"),
            ),
          ),
          h(
            "section",
            { className: "cw-section", style: { marginTop: 20 } },
            h(
              "div",
              { className: "cw-section-head" },
              h(
                "div",
                null,
                h("h2", null, "备份与恢复作业"),
                h(
                  "p",
                  null,
                  data.settings?.autoBackup
                    ? "任务完成后自动备份 · 等待空闲 60 秒"
                    : "自动备份已关闭",
                ),
              ),
            ),
            ...(data.jobs || [])
              .slice(jobPage*8, jobPage*8+8)
              .map((job) =>
                h(
                  "div",
                  { key: job.id, className: "cw-row", "data-job-id": job.id },
                  h(Icon, {
                    kind: job.kind === "restore" ? "restore" : "cloud",
                    size: 19,
                  }),
                  h(
                    "div",
                    { className: "cw-row-main" },
                    h(
                      "div",
                      { className: "cw-title" },
                      job.kind === "restore"
                        ? "恢复原会话"
                        : "Google Drive 备份",
                    ),
                    h(
                      "div",
                      { className: "cw-subtitle" },
                      {
                        queued: "等待执行",
                        "waiting-idle": "等待工作区空闲",
                        snapshotting: "生成快照",
                        uploading: "上传中",
                        downloading: "下载中",
                        verifying: "校验中",
                        migrating: "迁移会话",
                        starting: "启动恢复实例",
                        completed: "已完成",
                        "retry-wait": "等待重试",
                        failed: "失败",
                      }[job.state] || job.state,
                    ),
                    job.error &&
                      h("div", { className: "cw-subtitle" }, job.error),
                  ),
                  ["failed", "retry-wait"].includes(job.state) &&
                    btn("重试", null, {
                      onClick: () =>
                        perform("retry", () => post("jobs", { retry: job.id })),
                    }),
                  job.result?.url &&
                    h(
                      "a",
                      {
                        className: "cw-link",
                        href: job.result.url,
                        target: "_blank",
                        rel: "noopener",
                      },
                      "打开恢复会话",
                    ),
                ),
              ),
          ),
          (data.jobs||[]).length>8&&h("div",{className:"cw-actions",style:{padding:16}},
            btn("前一页作业",null,{disabled:jobPage===0,onClick:()=>setJobPage(p=>p-1)}),
            h("span",null,`${jobPage+1} / ${Math.ceil(data.jobs.length/8)}`),
            btn("后一页作业",null,{disabled:(jobPage+1)*8>=data.jobs.length,onClick:()=>setJobPage(p=>p+1)})),
          h(
            "div",
            { className: "cw-footer" },
            h(Icon, { kind: "check", size: 13 }),
            connected?"已连接 · 文件和聊天保存在远程工作区。":"连接中断，正在重试。最近一次数据仍保留。",
          ),
        ),
        pending &&
          h(
            "div",
            {
              className: "cw-dialog-backdrop",
              "data-closing": closing,
              onClick: (event) => {
                if (event.target === event.currentTarget && !busy)
                  closeDialog();
              },
            },
            h(
              "div",
              {
                ref: dialog,
                role: "dialog",
                "aria-modal": true,
                "aria-labelledby": "cw-delete-title",
                className: "cw-dialog",
                onKeyDown: (event) => {
                  if (event.key === "Escape" && !busy) closeDialog();
                  if (event.key === "Tab") {
                    const buttons = [
                      ...event.currentTarget.querySelectorAll(
                        "button:not(:disabled)",
                      ),
                    ];
                    if (!buttons.length) return;
                    const first = buttons[0],
                      last = buttons[buttons.length - 1];
                    if (event.shiftKey && document.activeElement === first) {
                      event.preventDefault();
                      last.focus();
                    } else if (
                      !event.shiftKey &&
                      document.activeElement === last
                    ) {
                      event.preventDefault();
                      first.focus();
                    }
                  }
                },
              },
              h(Icon, { kind: "trash", size: 25 }),
              h("h2", { id: "cw-delete-title" }, "移入回收站？"),
              h(
                "p",
                null,
                "“" +
                  (pending.displayTitle || pending.id) +
                  "”将从会话列表移除。聊天历史和关联文件会保留，可以随时恢复。",
              ),
              h(
                "div",
                { className: "cw-actions" },
                btn("取消", null, {
                  "data-cancel": true,
                  disabled: !!busy,
                  onClick: closeDialog,
                }),
                btn("移入回收站", "trash", {
                  className: "cw-danger",
                  disabled: !!busy,
                  onClick: () =>
                    perform("chat", async () => {
                      await post("session", {
                        action: "trash",
                        sessionId: pending.id,
                      });
                      const removedId = pending.id;
                      setClosing(false);
                      setPending(null);
                      setNotice("聊天已移入回收站，可随时恢复");
                      setUndo({
                        run: () =>
                          perform("chat", async () => {
                            const restored = await post("session", {
                              action: "restore",
                              sessionId: removedId,
                            });
                            setNotice(
                              restored.archived
                                ? "聊天已恢复到归档"
                                : "聊天已恢复",
                            );
                          }),
                      });
                    }),
                }),
              ),
            ),
          ),
        detail &&
          h(
            "div",
            {
              className: "cw-dialog-backdrop",
              onClick: (e) => {
                if (e.target === e.currentTarget && !busy) setDetail(null);
              },
            },
            h(
              DetailDialog,
              {
                label: {
                  document: "文档预览",
                  settings: "Cowork 设置",
                  snapshot: "备份详情",
                  restore: "恢复原会话",
                  "rename-chat": "重命名聊天",
                  "rename-document": "重命名文件",
                }[detail.type],
                onClose: () => {
                  if (!busy) setDetail(null);
                },
              },
              btn("关闭", null, {
                className: "cw-quiet",
                "aria-label": "关闭窗口",
                onClick: () => setDetail(null),
              }),
              detail.type === "document" &&
                h(
                  React.Fragment,
                  null,
                  h("h2", null, detail.item.name),
                  detail.preview.totalPages&&h("p",{className:"cw-subtitle"},
                    `共 ${detail.preview.totalPages} ${detail.preview.unit==="page"?"页":"段"}${detail.preview.page?" · 当前 "+detail.preview.page:" · 概览"}`),
                  detail.preview.truncated&&h("p",{role:"status"},"概览已截断。可以指定页或片段读取后续内容，添加到聊天时原件仍会保留。"),
                  detail.preview.totalPages>1&&h("div",{className:"cw-actions",style:{marginBottom:12}},
                    h("label",null,"页或片段 ",h("input",{type:"number",min:1,max:detail.preview.totalPages,"aria-label":"文档页码",
                      value:detail.pageInput||detail.preview.page||1,
                      onChange:e=>setDetail({...detail,pageInput:Number(e.target.value)}),style:{width:85,padding:6}})),
                    btn("读取该页",null,{disabled:!!busy,onClick:()=>perform("preview",async()=>{
                      const response=await fetch("api/cowork/document?id="+encodeURIComponent(detail.item.id)+"&page="+(detail.pageInput||detail.preview.page||1));
                      if(!response.ok)throw new Error((await response.json()).error);
                      setDetail({...detail,preview:await response.json()});
                    })})),
                  /\.pdf$/i.test(detail.item.originalName||detail.item.name)&&btn("识别当前页 OCR",null,{disabled:!!busy,onClick:()=>perform("ocr",async()=>{
                    const preview=await post("document",{action:"ocr",id:detail.item.id,page:detail.pageInput||detail.preview.page||1});
                    setDetail({...detail,preview});
                  })}),
                  /\.(md|txt)$/i.test(detail.item.originalName||detail.item.name)&&btn("导出 DOCX",null,{disabled:!!busy,onClick:()=>perform("export",async()=>{
                    const result=await post("document",{action:"export-docx",id:detail.item.id});setNotice("已生成 Word 文档："+result.name);
                  })}),
                  ["preview","ocr","export"].includes(busy)&&btn("取消处理",null,{onClick:()=>post("document",{action:"cancel",id:detail.item.id}).catch(e=>setError(e.message))}),
                  h(
                    "p",
                    null,
                    detail.preview.status === "needs-ocr"
                      ? "这个 PDF 没有可提取文字，需要先做 OCR。"
                      : detail.preview.status === "unsupported"
                        ? "此文件可保存和下载，暂不支持文本预览。"
                        : detail.preview.error || "",
                  ),
                  h(
                    "pre",
                    {
                      style: {
                        whiteSpace: "pre-wrap",
                        font: "inherit",
                        fontSize: 13,
                        maxHeight: 360,
                        overflow: "auto",
                        padding: 15,
                        background: "var(--cw-soft)",
                      },
                    },
                    detail.preview.text || "",
                  ),
                  h(
                    "label",
                    null,
                    "添加到聊天",
                    h(
                      "select",
                      {
                        "aria-label": "选择聊天",
                        value: detail.targetSession || "",
                        onChange: (e) =>
                          setDetail({
                            ...detail,
                            targetSession: e.target.value,
                          }),
                        style: {
                          display: "block",
                          width: "100%",
                          padding: 8,
                          margin: "8px 0",
                        },
                      },
                      h("option", { value: "" }, "创建新聊天"),
                      ...groups.active.map((row) =>
                        h(
                          "option",
                          { key: row.id, value: row.id },
                          row.displayTitle || row.id,
                        ),
                      ),
                    ),
                  ),
                  btn("添加到聊天", null, {
                    className: "cw-primary",
                    disabled: !!busy || detail.preview.status !== "ready",
                    onClick: () =>
                      perform("reference", async () => {
                        const ref = await post("document", {
                          action: "reference",
                          id: detail.item.id,
                          page:detail.preview.page||undefined,
                          ocr:detail.preview.ocr===true,
                        });
                        await addDocument(detail.targetSession, ref);
                        setDetail(null);
                      }),
                  }),
                ),
              ["rename-chat", "rename-document"].includes(detail.type) &&
                h(
                  React.Fragment,
                  null,
                  h("h2", null, "重命名"),
                  h("input", {
                    "aria-label": "新名称",
                    value: detail.name,
                    onChange: (e) =>
                      setDetail({ ...detail, name: e.target.value }),
                    style: { width: "100%", padding: 10, margin: "15px 0" },
                  }),
                  btn("保存", null, {
                    className: "cw-primary",
                    disabled: !!busy,
                    onClick: () =>
                      perform("rename", async () => {
                        if (detail.type === "rename-chat")
                          await renameSession(detail.id, detail.name);
                        else
                          await post("document", {
                            action: "rename",
                            id: detail.id,
                            name: detail.name,
                          });
                        setDetail(null);
                        setNotice("名称已更新");
                      }),
                  }),
                ),
              detail.type === "snapshot" &&
                h(
                  React.Fragment,
                  null,
                  h("h2", null, "备份详情"),
                  h("p", null, detail.id),
                  h(
                    "p",
                    null,
                    "版本 " +
                      detail.manifest?.version +
                      " · " +
                      detail.manifest?.files?.length +
                      " 个文件",
                  ),
                  h(
                    "div",
                    null,
                    ...(detail.manifest?.files || []).map((file) =>
                      h(
                        "div",
                        { key: file.path, className: "cw-subtitle" },
                        file.path + " · " + formatSize(file.size),
                      ),
                    ),
                  ),
                  btn("恢复到新工作区", null, {
                    className: "cw-primary",
                    onClick: () =>
                      setDetail({ type: "restore", id: detail.id, sourceRemote:detail.sourceRemote||detail.manifest?.sourceRemote }),
                  }),
                ),
              detail.type === "restore" &&
                h(
                  React.Fragment,
                  null,
                  h("h2", null, "恢复原会话"),
                  h(
                    "p",
                    null,
                    "下载并验证备份，在独立工作区保留原聊天身份、历史和附件。现有工作区不会被覆盖。恢复后打开新的 DSH 页面继续原会话。",
                  ),
                  btn("创建恢复实例", null, {
                    className: "cw-primary",
                    disabled: !!busy,
                    onClick: () =>
                      perform("restore", async () => {
                        await post("jobs", {
                          kind: "restore",
                          snapshotId: detail.id,
                          sourceRemote: detail.sourceRemote,
                          requestId:crypto.randomUUID(),
                        });
                        setDetail(null);
                        setNotice("恢复作业已提交");
                      }),
                  }),
                ),
              detail.type === "settings" &&
                h(
                  React.Fragment,
                  null,
                  h("h2", null, "Cowork 设置"),
                  h(
                    "p",
                    null,
                    "Node " +
                      data.runtime?.node +
                      " · DSH " +
                      data.runtime?.dsh,
                  ),
                  h(
                    "label",
                    null,
                    h("input", {
                      type: "checkbox",
                      checked: !!data.settings?.autoBackup,
                      onChange: (e) =>
                        perform("settings", () =>
                          post("settings", { autoBackup: e.target.checked }),
                        ),
                    }),
                    "任务完成后自动备份",
                  ),
                  h("p", null, "文档存储：" + data.documentsRoot),
                  h("p", null, "本地快照：" + data.settings?.backupRoot),
                  h(
                    "p",
                    null,
                    data.settings?.environmentDocumentsRoot
                      ? "存储位置由运行环境指定。"
                      : "",
                  ),
                  h("p", null, "Google Drive：" + data.remote),
                  h(
                    "label",
                    null,
                    "备份目录",
                    h("input", {
                      "aria-label": "备份目录",
                      disabled: !!data.settings?.environmentRemote,
                      defaultValue: data.remote,
                      onBlur: (e) => {
                        if (e.target.value !== data.remote)
                          void perform("settings", () =>
                            post("settings", { remote: e.target.value }),
                          );
                      },
                      style: { width: "100%", padding: 8, margin: "8px 0" },
                    }),
                  ),
                  h(
                    "div",
                    { className: "cw-actions", style: { flexWrap: "wrap" } },
                    ...["model", "exa", "speech", "drive"].map((provider) =>
                      btn(
                        {
                          model: "测试模型",
                          exa: "测试 EXA",
                          speech: "测试语音",
                          drive: "测试 Google Drive",
                        }[provider],
                        null,
                        {
                          key: provider,
                          disabled: !!busy,
                          onClick: () =>
                            perform("test", async () => {
                              const result = await post("test", { provider });
                              setTestResults((previous) => ({
                                ...previous,
                                [provider]: (result.selection ? result.selection.provider+" / "+result.selection.model+"：": "")+
                                  (result.ok ? "连接正常" : result.error),
                              }));
                            }),
                        },
                      ),
                    ),
                  ),
                  ...Object.entries(testResults).map(([key, value]) =>
                    h("p", { key }, key + "：" + value),
                  ),
                  h("p", null, "模型、推理、搜索和语音配置使用 DSH 原生设置。"),
                  btn("打开 DSH 设置", null, {
                    onClick: () => {
                      setDetail(null);
                      settingsLink();
                    },
                  }),
                ),
            ),
          ),
        h(
          "div",
          { className: "cw-notice-stack" },
          error &&
            h(Notice, {
              key: "error-" + noticeId,
              text: error,
              error: true,
              dismiss: () => setError(""),
            }),
          notice &&
            h(Notice, {
              key: "notice-" + noticeId,
              text: notice,
              undo: !busy ? undo : null,
              dismiss: () => {
                setNotice("");
                setUndo(null);
              },
            }),
        ),
      );
    }
    let documentRoot;
    function stateDocumentRoot() {
      return documentRoot;
    }
    function apply(ctx) {
      fetch("api/cowork/status")
        .then((r) => r.json())
        .then((s) => {
          documentRoot = s.documentsRoot;
        })
        .catch(() => {});
      for (const [key, label, order, icon] of [
        [COWORK, "Cowork", 10, CoworkIcon],
        [CODE, "Code", 11, CodeIcon],
      ]) {
        const openConversation = () => ctx.layout.selectPanel(key===COWORK?DATA:null);
        ctx.slots.inject("main", () =>
          ctx.slots.register(
            { name: "main", key, inject: () => ({ openConversation }) },
            NativeEntry,
          ),
        );
        ctx.slots.inject("sidebar.panellist", () =>
          ctx.slots.register(
            { name: "sidebar.panellist", id: key, order, label },
            icon,
          ),
        );
      }
      ctx.slots.inject("main", () =>
        ctx.slots.register(
          {
            name: "main",
            key: DATA,
            inject: () => ({
              sessions: ctx.sessions,
              workspaces: ctx.workspaces,
              openSession: async (id) => {
                ctx.uiWorkspace.openSession(id);
                if (window.location.pathname.startsWith("/cowork-restored/")) {
                  const ref = ctx.sessions.retain(id, {
                    source: "controllerOperation",
                  });
                  try {
                    const binding = await ref.ready;
                    const response = await fetch("api/cowork/status");
                    const state = await response.json();
                    if (state.restoreMap)
                      ctx.conversation.input.requestDraftInitialization(
                        binding,
                        {
                          prompt:
                            "本会话已从备份恢复。文件路径映射：" +
                            JSON.stringify(state.restoreMap.mappings) +
                            "。请在恢复工作区内继续任务。",
                          whenDraftExists: "append",
                        },
                      );
                  } finally {
                    ref.release();
                  }
                }
              },
              renameSession: async (id, title) => {
                const result = await ctx.remote.session.rename({
                  sessionId: id,
                  title,
                });
                if (result.ok === false) throw new Error(result.error.message);
              },
              settingsLink: () =>
                ctx.shortcuts.invoke("settings.open", {
                  source: "menu",
                  region: "page",
                  modal: null,
                  target: null,
                }),
              resumeSession:async id=>{
                const result=await ctx.remote.session.prompt({sessionId:id,requestId:crypto.randomUUID(),mode:"queue",content:[{type:"text",text:"继续当前文档任务，沿用已选资料和已有成果，完成尚未完成的工作。"}]});
                if(result.ok===false)throw new Error(result.error.message);
                ctx.uiWorkspace.openSession(id);
              },
              addDocument: async (id, selected, instruction) => {
                const state = await fetch("api/cowork/status").then((r) =>
                  r.json(),
                );
                documentRoot = state.documentsRoot;
                const items=Array.isArray(selected)?selected:[selected];
                let selectedId=id;
                const prompt=items.map(item=>`文档：${item.name}\n@"${item.path}" ${item.textPath?'@"'+item.textPath+'"':""}`).join("\n\n")+
                  "\n"+(instruction||"请阅读资料，必要时通过 EXA 查找补充信息，并引用来源。")+
                  "\n将最终 Markdown 报告保存到 "+documentRoot+"/results/。";
                if (!id) {
                  const workspace = await ctx.workspaces.create({
                    path: documentRoot,
                  });
                  await ctx.uiWorkspace.openWorkspace(
                    workspace.workspaceId,
                    (sessionId) => {
                      selectedId=sessionId;
                      const binding = ctx.sessions.binding(sessionId);
                      if (!binding)
                        throw new Error("Conversation binding unavailable");
                      if (
                        ctx.conversation.input.requestDraftInitialization(
                          binding,
                          { prompt, whenDraftExists: "append" },
                        ) === "blocked"
                      )
                        throw new Error(
                          "Draft is busy; retry after submission",
                        );
                    },
                  );
                } else {
                  const ref = ctx.sessions.retain(id, {
                    source: "controllerOperation",
                  });
                  try {
                    const binding = await ref.ready;
                    if (
                      ctx.conversation.input.requestDraftInitialization(
                        binding,
                        { prompt, whenDraftExists: "append" },
                      ) === "blocked"
                    )
                      throw new Error("Draft is busy");
                    ctx.uiWorkspace.openSession(id);
                  } finally {
                    ref.release();
                  }
                }
                const response=await fetch("api/cowork/task",{method:"POST",headers:{"Content-Type":"application/json"},
                  body:JSON.stringify({action:"register",sessionId:selectedId,title:items.map(item=>item.name).join("、"),inputIds:items.map(item=>item.id).filter(Boolean)})});
                if(!response.ok)throw new Error((await response.json()).error);
              },
            }),
          },
          DataPanel,
        ),
      );
      ctx.slots.inject("sidebar.panellist", () =>
        ctx.slots.register(
          {
            name: "sidebar.panellist",
            id: DATA,
            order: 12,
            label: "数据与备份",
          },
          Icon,
        ),
      );
    }
    return {
      name: "cowork-code-prototype",
      inject: [
        "slots",
        "layout",
        "sessions",
        "workspaces",
        "uiWorkspace",
        "conversation",
        "remote",
        "remote.session",
        "shortcuts",
      ],
      apply,
    };
  },
});
