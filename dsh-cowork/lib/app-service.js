import { restoredToolDecision } from "./restored-boundary.js";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readFile, mkdir, cp, access } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createJobs } from "./jobs.js";
import { createDocuments } from "./documents.js";
import { createRestoration } from "./restoration.js";
import { readJSON } from "./persistence.js";
import { createBackupCatalog } from "./backup-catalog.js";
import { checkModel } from "./model-check.js";
import { randomUUID } from "node:crypto";
import {createTasks} from "./tasks.js";
import {resolveRuntime} from "./runtime.js";
const run = promisify(execFile);
export async function createAppService({
  ctx,
  store,
  dshHome,
  config,
  resolveCredential,
  exa,
  speech,
}) {
  const root =
      process.env.COWORK_DOCUMENTS_ROOT || join(process.cwd(), "workspace"),
    pluginRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
  const parser = fileURLToPath(
      new URL("../scripts/parse-document.py", import.meta.url),
    ),
    runtime = resolveRuntime(), python = runtime.python;
  const autoEnabled = () =>
    typeof config.autoBackup?.get === "function"
      ? config.autoBackup.get()
      : config.autoBackup;
  let revision = 0,
    snapshotBusy = false,
    jobs;
  const changed = () => {
    revision++;
    if (jobs && autoEnabled() && process.env.COWORK_RESTORED !== "1")
      void jobs
        .enqueueBackup({ sessionId: "workspace", seq: randomUUID() })
        .catch((e) => ctx.logger.warn("Backup queue: " + e.message));
  };
  if (process.env.COWORK_RESTORED === "1")
    ctx.on("tools/pre-execute", async (exec, next) => {
      const decision = await restoredToolDecision(root, exec);
      return decision.kind === "deny" ? decision : next();
    });
  const documents = createDocuments({ root, parser, python, changed });
  const tasks=createTasks({root});
  await documents.scan();
  const catalog = createBackupCatalog({
    store,
    readLocal: (id) =>
      readJSON(join(store.backupRoot, id, "manifest.json"), null),
  });
  const isIdle = async () => {
    if (snapshotBusy || documents.processing().length) return false;
    for (const agent of ctx.agents.list()) {
      if (agent.status === "running") return false;
      const activity = await ctx.waterfall(
        "workspace/session-activity",
        { sessionId: agent.id },
        () => Promise.resolve([]),
      );
      if (activity.length) return false;
    }
    return true;
  };
  const resolveEnvironment = async () => {
    const env = {};
    for (const [key, source] of [
      ["HMS_API_KEY", "HMS_API_KEY"],
      ["EXA_API_KEY", "EXA_API_KEY"],
      ["DEEPSEEK_API_KEY", "DEEPSEEK_API_KEY"],
    ]) {
      const value = process.env[source] || (await resolveCredential(source));
      if (value) env[key] = value;
    }
    return env;
  };
  const restore = createRestoration({
    ctx,
    dshHome,
    pluginRoot,
    node: process.execPath,
    cli: runtime.cli,
    resolveEnvironment,
    remote: () => store.remote,
    python,
  });
  jobs = await createJobs({
    root: join(dshHome, "cowork-jobs"),
    isIdle,
    quietMs: config.quietSeconds * 1000,
    backupInput: () => ({ remote: store.remote }),
    handlers: {
      backup: async (job, stage) => {
        let snapshot = job.snapshot;
        if (!snapshot) {
          if (!(await isIdle())) throw new Error("Waiting for idle workspace");
          snapshotBusy = true;
          try {
            await ctx.sessionPersistence.flush();
            await documents.scan();
            snapshot = {
              ...(await store.snapshot()),
              remote: job.input.remote || store.remote,
            };
          } finally {
            snapshotBusy = false;
          }
          await stage("snapshotting", { snapshot });
        }
        const result = await store.backup(snapshot, stage);
        catalog.invalidate();
        return result;
      },
      restore: restore.handle,
    },
  });
  for (const job of jobs.list())
    if (job.kind === "restore" && job.state === "completed")
      await restore.registerSocket(job.id);
  // Live events only: opening old history must not create duplicate backup requests.
  ctx.on("session/event", (session, event) => {
    revision++;
    void tasks.event(session,event).catch(error=>ctx.logger.warn('Task status: '+error.message));
    if (
      event.type === "turn/end" &&
      session.header?.origin !== "subagent" &&
      autoEnabled() &&
      process.env.COWORK_RESTORED !== "1"
    )
      void jobs
        .enqueueBackup({ sessionId: session.id, seq: event.seq })
        .catch((e) => ctx.logger.warn("Backup queue: " + e.message));
  });
  let polling = false;
  const timer = setInterval(() => {
    if (polling) return;
    polling = true;
    void documents
      .scan()
      .then(() => jobs.tick())
      .catch((e) => ctx.logger.warn("Cowork job: " + e.message))
      .finally(() => {
        polling = false;
      });
  }, 2000);
  timer.unref();
  ctx.effect(() => async () => {
    clearInterval(timer);
    await jobs.close();
    await tasks.flush();
    restore.close();
  });
  async function connectionTest(provider, sessionId) {
    if (provider === "model") return checkModel(ctx, sessionId);
    const started = Date.now();
    try {
      if (provider === "drive")
        await run("rclone", ["lsf", store.remote, "--max-depth", "1"], {
          timeout: 30000,
          maxBuffer: 1024 * 1024,
        });
      else if (provider === "exa")
        await exa.search({
          query: "SQLite official documentation",
          maxResults: 1,
        });
      else if (provider === "speech") {
        const wav = Buffer.alloc(32044);
        wav.write("RIFF");
        wav.writeUInt32LE(wav.length - 8, 4);
        wav.write("WAVEfmt ", 8);
        wav.writeUInt32LE(16, 16);
        wav.writeUInt16LE(1, 20);
        wav.writeUInt16LE(1, 22);
        wav.writeUInt32LE(16000, 24);
        wav.writeUInt32LE(32000, 28);
        wav.writeUInt16LE(2, 32);
        wav.writeUInt16LE(16, 34);
        wav.write("data", 36);
        wav.writeUInt32LE(32000, 40);
        await speech.transcribe(
          { audio: wav, language: "auto" },
          new AbortController().signal,
        );
      } else throw new Error("Unknown provider");
      return { provider, ok: true, durationMs: Date.now() - started };
    } catch (e) {
      return {
        provider,
        ok: false,
        error:
          provider === "drive"
            ? "Google Drive unavailable; check rclone connection"
            : e.code || "Provider request failed",
        durationMs: Date.now() - started,
      };
    }
  }
  async function response(request) {
    const url = new URL(request.url),
      action = url.pathname.split("/").pop();
    try {
      if (action === "status") {
        const cloud = await catalog.list();
        return Response.json({
          filesRoot: documents.files,
          documentsRoot: root,
          restoreMap: await readJSON(join(dshHome, "restore-map.json"), null),
          remote: store.remote,
          files: await store.listFiles(),
          documents: await documents.scan(),
          documentProcessing:documents.processing(),
          backups: cloud.items,
          cloudError: cloud.error,
          trash: await store.trash.list(),
          jobs: jobs.list(),
          tasks:(await tasks.list()).map(task=>({...task,
            status:['running','tool'].includes(task.status)&&!ctx.agents.get(task.sessionId)?'paused':task.status})),
          settings: {
            autoBackup: autoEnabled(),
            quietSeconds: config.quietSeconds,
            remote: store.remote,
            environmentRemote: !!process.env.COWORK_BACKUP_REMOTE,
            documentsRoot: root,
            backupRoot: store.backupRoot,
            environmentDocumentsRoot: !!process.env.COWORK_DOCUMENTS_ROOT,
          },
          runtime: {
            storedSessions: (await ctx.sessionPersistence.list()).map((s) => ({
              id: s.header.id,
              cwd: s.header.cwd,
              eventCount: s.eventCount,
            })),
            sessionRoot: ctx.sessionPersistence.config?.root,
            idle: await isIdle(),
            node: process.version,
            dsh: "0.2.2-rc.3",
            defaultModel: ctx.agentDefaultModel.currentSelection(),
          },
          restored: process.env.COWORK_RESTORED === "1",
        });
      }
      if (action === "backups")
        return Response.json(
          await catalog.list({
            force: url.searchParams.get("refresh") === "1",
          }),
        );
      if(action==="task"){
        if(request.method==="GET")return Response.json(await tasks.list());
        const input=await request.json();
        if(input.action==="stop"){const agent=ctx.agents.get(input.sessionId);if(!agent)throw new Error('Task is not running');agent.cancel({kind:'user'});return Response.json({accepted:true})}
        if(input.action!=="register")throw new Error('Invalid task action');
        for(const id of input.inputIds||[])await documents.get(id);
        const result=await tasks.register(input.sessionId,input);changed();return Response.json(result);
      }
      if (action === "jobs") {
        if (request.method === "GET")
          return Response.json(
            url.searchParams.has("id")
              ? jobs.get(url.searchParams.get("id"))
              : jobs.list(),
          );
        const input = await request.json();
        if (input.retry)
          return Response.json(await jobs.retry(input.retry), { status: 202 });
        const payload = {
          requestId:
            typeof input.requestId === "string"
              ? input.requestId.slice(0, 100)
              : undefined,
        };
        if (input.kind === "restore") {
          const detail = await catalog.detail(
            input.snapshotId,
            input.sourceRemote,
          );
          if (!detail.sourceRemote)
            throw new Error("This snapshot has not been uploaded");
          payload.snapshotId = detail.id;
          payload.sourceRemote = detail.sourceRemote;
        }
        return Response.json(await jobs.create(input.kind, payload), {
          status: 202,
        });
      }
      if (action === "snapshot") {
        const detail = await catalog.detail(
          url.searchParams.get("id"),
          url.searchParams.get("sourceRemote") || undefined,
        );
        return Response.json({
          ...detail.manifest,
          sourceRemote: detail.sourceRemote,
        });
      }
      if (action === "session" && request.method === "POST") {
        const input = await request.json();
        if (!["trash", "restore"].includes(input.action))
          throw new Error("Invalid chat action");
        const result = await store.trash[input.action](input.sessionId);
        changed();
        return Response.json(result);
      }
      if (action === "document") {
        if (request.method === "GET") {
          const id = url.searchParams.get("id");
          if (url.searchParams.get("download") === "1") {
            const item = await documents.get(id);
            return new Response(await documents.bytes(id), {
              headers: {
                "Content-Type": "application/octet-stream",
                "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(item.name)}`,
                "X-Content-Type-Options": "nosniff",
              },
            });
          }
          return Response.json(await documents.preview(id,{page:url.searchParams.has('page')?Number(url.searchParams.get('page')):undefined}));
        }
        const input = await request.json();
        if(input.action==="ocr")return Response.json(await documents.preview(input.id,{page:Number(input.page)||1,ocr:true}));
        if(input.action==="cancel")return Response.json(documents.cancel(input.id));
        if(input.action==="export-docx")return Response.json(await documents.exportDocx(input.id));
        if (input.action === "rename")
          return Response.json(await documents.rename(input.id, input.name));
        if (input.action === "reference")
          return Response.json(await documents.reference(input.id,{page:input.page,ocr:input.ocr===true}));
        throw new Error("Invalid document action");
      }
      if (action === "settings") {
        if (request.method === "GET")
          return Response.json(
            ctx.settings
              .describe({ redactSecrets: true })
              .find((s) => String(s.ns) === "cowork-code-prototype"),
          );
        const input = await request.json();
        const patch = {};
        if (typeof input.autoBackup === "boolean")
          patch.autoBackup = input.autoBackup;
        if (
          typeof input.remote === "string" &&
          /^[a-zA-Z0-9_-]+:[^\r\n]*$/.test(input.remote)
        )
          patch.remote = input.remote;
        await ctx.settings.update("cowork-code-prototype", patch);
        return Response.json({ saved: true });
      }
      if (action === "test") {
        const input = await request.json();
        return Response.json(
          await connectionTest(input.provider, input.sessionId),
        );
      }
      if (action === "file" && request.method === "POST") {
        const form = await request.formData(),
          file = form.get("file");
        if (!file?.arrayBuffer || file.size > 20 * 1024 * 1024)
          throw new Error("Select a file under 20 MiB");
        const result = await documents.save(
          file.name,
          Buffer.from(await file.arrayBuffer()),
        );
        return Response.json({
          ...result,
          path: (await documents.get(result.id)).path,
        });
      }
      return null;
    } catch (e) {
      return Response.json(
        { error: e.code === "EEXIST" ? "File already exists" : e.message },
        { status: 400 },
      );
    }
  }
  return {
    documents,
    jobs,
    response,
    isIdle,
    revision: () => revision,
    async beforeSnapshot() {
      if (ctx.agents.list().some((a) => a.status === "running"))
        throw new Error("Workspace became busy");
      await ctx.sessionPersistence.flush();
      await tasks.flush();
    },
    root,
  };
}
