import { mkdir, readFile, writeFile, cp, access } from "node:fs/promises";
import { join, resolve } from "node:path";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { createServer, request as httpRequest } from "node:http";
import net from "node:net";
import { restoreSnapshot } from "./data-store.js";
import { migrateSessions } from "./session-migration.js";
import { writeJSON, readJSON } from "./persistence.js";
import { commitStage } from "./recovery-stages.js";
import { createHash } from "node:crypto";
const run = promisify(execFile);
export function createRestoration({
  ctx,
  dshHome,
  pluginRoot,
  node,
  cli,
  resolveEnvironment,
  remote,
  python,
}) {
  const instances = new Map(),
    root = join(dshHome, "restored");
  async function launch(id, home, cwd) {
    if (instances.has(id)) return instances.get(id);
    const port = await new Promise((yes, no) => {
      const socket = createServer();
      socket.listen(0, "127.0.0.1", () => {
        const p = socket.address().port;
        socket.close(() => yes(p));
      });
      socket.on("error", no);
    });
    const env = {
      ...process.env,
      ...(await resolveEnvironment()),
      DSH_HOME: home,
      COWORK_DOCUMENTS_ROOT: cwd,
      COWORK_RESTORED: "1",
      COWORK_AUTO_BACKUP: "false",
      PATH: join(node, "..") + ":/data/claude/bin:" + process.env.PATH,
    };
    await mkdir(join(home, "logs"), { recursive: true });
    const stdout = await import("node:fs").then((fs) =>
      fs.openSync(join(home, "logs", "web.log"), "w", 0o600),
    );
    const child = spawn(
      node,
      [
        cli,
        "--profile",
        "web",
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--no-open",
      ],
      { cwd, env, stdio: ["ignore", stdout, stdout] },
    );
    const fs = await import("node:fs");
    fs.closeSync(stdout);
    let token;
    for (let i = 0; i < 100; i++) {
      if (child.exitCode !== null)
        throw new Error("Restored DSH exited; check its private startup log");
      await new Promise((r) => setTimeout(r, 100));
      const log = await readFile(join(home, "logs", "web.log"), "utf8").catch(
        () => "",
      );
      token = log
        .match(/token=([A-Za-z0-9_-]+)/g)
        ?.at(-1)
        ?.slice(6);
      if (token) break;
    }
    if (!token) {
      child.kill();
      throw new Error("Restored DSH did not become ready");
    }
    const cookies = new Map(),
      instance = { port, child, token, home, cwd, cookies };
    instances.set(id, instance);
    return instance;
  }
  async function handle(job, stage) {
    const id = job.id,
      target = join(root, id),
      download = join(target, "download");
    const snapshotId = job.input.snapshotId;
    if (typeof snapshotId !== "string" || !/^[A-Za-z0-9_-]+$/.test(snapshotId))
      throw new Error("Invalid snapshot ID");
    await mkdir(download, { recursive: true, mode: 0o700 });
    await stage("downloading");
    const cloud =
      job.input.sourceRemote || remote().replace(/\/$/, "") + "/" + snapshotId;
    await run(
      "rclone",
      ["copy", cloud, download, "--transfers", "2", "--retries", "2"],
      { timeout: 180000, maxBuffer: 1024 * 1024 },
    );
    await stage("verifying");
    const manifest = await readJSON(join(download, "manifest.json"), null);
    if (manifest?.version !== 2 || !manifest.source?.documentsRoot)
      throw new Error(
        "Legacy snapshot supports static restore only; create a 0.6 backup for direct continuation",
      );
    const identity = createHash("sha256")
      .update(JSON.stringify(manifest))
      .digest("hex");
    const verifiedStage = await commitStage(
      target,
      "verified",
      identity,
      async (staging) => {
        await restoreSnapshot(download, join(staging, "data"));
      },
    );
    const verified = join(verifiedStage, "data");
    await stage("migrating");
    const workspace = join(target, "prepared", "workspace"),
      home = join(target, "prepared", "home");
    await commitStage(target, "prepared", identity, async (staging) => {
      const stagedHome = join(staging, "home"),
        stagedWorkspace = join(staging, "workspace");
      await mkdir(stagedHome, { recursive: true, mode: 0o700 });
      await cp(join(verified, "documents"), stagedWorkspace, {
        recursive: true,
        errorOnExist: true,
        force: false,
      });
      const mappings = [
        [manifest.source.documentsRoot, workspace],
        [manifest.source.workspaceRoot, workspace],
        [manifest.source.filesRoot, join(workspace, "files")],
      ].filter(([from]) => from);
      const sessions = await migrateSessions({
        source: join(verified, "sessions"),
        target: join(stagedHome, "sessions"),
        mappings,
      });
      await cp(join(verified, "attachments"), join(stagedHome, "attachments"), {
        recursive: true,
      }).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      });
      const meta = await readJSON(join(verified, "workspace.json"), null);
      if (meta) {
        for (const entry of Object.values(meta.tables?.workspaces || {}))
          if (entry.path) {
            entry.path = workspace;
            entry.title = "恢复工作区";
          }
        await writeJSON(join(stagedHome, "storages", "workspace.json"), meta);
      }
      const trash = await readJSON(join(verified, "cowork-trash.json"), null);
      if (trash)
        await writeJSON(
          join(stagedHome, "storages", "cowork-trash.json"),
          trash,
        );
      await writeJSON(join(stagedHome, "restore-map.json"), {
        mappings,
        sessions,
        snapshotId,
        sourceRemote: cloud,
      });
    });
    await writeJSON(join(target, "instance.json"), {
      home,
      workspace,
      identity,
    });
    // Build a new profile from official DSH plus this owned plugin, without copying credentials.
    const env = {
      ...process.env,
      ...(await resolveEnvironment()),
      DSH_HOME: home,
      PATH: join(node, "..") + ":/data/claude/bin:" + process.env.PATH,
    };
    await run(
      node,
      [cli, "plugin", "--profile", "web", "add", "file:" + pluginRoot],
      { env, cwd: pluginRoot, timeout: 120000, maxBuffer: 2 * 1024 * 1024 },
    );
    await stage("starting");
    await launch(id, home, workspace);
    const mapping = await readJSON(join(home, "restore-map.json"), null);
    return {
      snapshotId,
      sessionIds: mapping.sessions.map((s) => s.id),
      workspace,
      home,
      url: "/cowork-restored/" + id + "/",
      verified: true,
    };
  }
  async function instanceFor(id) {
    if (instances.has(id)) return instances.get(id);
    const saved = await readJSON(join(root, id, "instance.json"), null),
      home = saved?.home || join(root, id, "home"),
      workspace = saved?.workspace || join(root, id, "workspace"),
      data = await readJSON(join(home, "restore-map.json"), null);
    if (!data) throw new Error("Restored instance not found");
    return launch(id, home, workspace);
  }
  async function cookie(instance, host) {
    if (instance.cookies.has(host)) return instance.cookies.get(host);
    const value = await new Promise((resolve, reject) => {
      const r = httpRequest(
        {
          host: "127.0.0.1",
          port: instance.port,
          path: "/?token=" + instance.token,
          headers: { host },
        },
        (response) => {
          response.resume();
          resolve(
            (response.headers["set-cookie"] || [])
              .map((s) => s.split(";")[0])
              .join("; "),
          );
        },
      );
      r.on("error", reject);
      r.end();
    });
    if (!value) throw new Error("Restored authentication failed");
    instance.cookies.set(host, value);
    return value;
  }
  const prefix = "/cowork-restored";
  ctx.webServer.register({
    kind: "prefix",
    path: prefix,
    handler: async (req, res) => {
      const admission = ctx.connection.admit(req);
      if (
        "rejection" in admission ||
        admission.peer.principal.kind !== "owner"
      ) {
        res.writeHead("rejection" in admission ? admission.rejection : 403);
        res.end();
        return;
      }
      try {
        const match = req.url.match(/^\/cowork-restored\/([a-f0-9-]+)(\/.*)?$/);
        if (!match) throw new Error("Invalid restored URL");
        const id = match[1],
          path = match[2] || "/",
          base = prefix + "/" + id + "/",
          instance = await instanceFor(id),
          auth = await cookie(instance, req.headers.host);
        if (!match[2]) {
          res.writeHead(302, { location: base });
          res.end();
          return;
        }
        const upstream = httpRequest(
          {
            host: "127.0.0.1",
            port: instance.port,
            path,
            method: req.method,
            headers: {
              ...req.headers,
              cookie: auth,
              "accept-encoding": "identity",
            },
          },
          (reply) => {
            const headers = { ...reply.headers };
            delete headers["set-cookie"];
            delete headers["content-length"];
            if (headers.location?.startsWith("/"))
              headers.location = base + headers.location.slice(1);
            if ((headers["content-type"] || "").includes("text/html")) {
              let html = "";
              reply.setEncoding("utf8");
              reply.on("data", (chunk) => (html += chunk));
              reply.on("end", () => {
                html = html
                  .replace(/(src|href)="\/(?!\/)/g, '$1="' + base)
                  .replace(/<base[^>]*>/i, '<base href="' + base + '">');
                res.writeHead(reply.statusCode, headers);
                res.end(html);
              });
            } else {
              res.writeHead(reply.statusCode, headers);
              reply.pipe(res);
            }
          },
        );
        upstream.on("error", () => {
          if (!res.headersSent) res.writeHead(502);
          res.end("Restored DSH unavailable");
        });
        req.pipe(upstream);
      } catch {
        res.writeHead(400);
        res.end("Restored workspace unavailable");
      }
    },
  });
  // The native stream mux has one exact path per restored instance.
  async function registerSocket(id) {
    const path = prefix + "/" + id + "/api/remote.mux";
    ctx.webServer.registerUpgrade({
      path,
      handler: async (req, socket, head) => {
        const admission = ctx.connection.admit(req);
        if (
          "rejection" in admission ||
          admission.peer.principal.kind !== "owner"
        ) {
          socket.destroy();
          return;
        }
        try {
          const instance = await instanceFor(id),
            auth = await cookie(instance, req.headers.host);
          const upstream = net.connect(instance.port, "127.0.0.1", () => {
            const headers = { ...req.headers, cookie: auth };
            upstream.write(
              "GET /api/remote.mux HTTP/1.1\r\n" +
                Object.entries(headers)
                  .map(([k, v]) => k + ": " + v)
                  .join("\r\n") +
                "\r\n\r\n",
            );
            if (head.length) upstream.write(head);
            socket.pipe(upstream);
            upstream.pipe(socket);
          });
          upstream.on("error", () => socket.destroy());
          socket.on("close", () => upstream.destroy());
        } catch {
          socket.destroy();
        }
      },
    });
  }
  return {
    async handle(job, stage) {
      const result = await handle(job, stage);
      await registerSocket(job.id);
      return result;
    },
    registerSocket,
    close() {
      for (const instance of instances.values()) instance.child.kill();
    },
  };
}
