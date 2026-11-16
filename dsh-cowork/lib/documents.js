import {
  mkdir,
  readFile,
  writeFile,
  rename,
  readdir,
  lstat,
  realpath,
  mkdtemp,
  rm,
} from "node:fs/promises";
import {
  join,
  extname,
  resolve,
  relative,
  isAbsolute,
  dirname,
} from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { readJSON, writeJSON, serialize } from "./persistence.js";
import {resolveRuntime} from "./runtime.js";
import {fileURLToPath} from "node:url";
import {runDocumentProcess} from "./document-process.js";
const MAX = 20 * 1024 * 1024;
export function safeName(name) {
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 180 ||
    name === "." ||
    name === ".." ||
    /[\/\\\x00-\x1f]/.test(name) ||
    /^\.(?:env|credentials)|\.(?:pem|key)$/i.test(name)
  )
    throw new Error("Invalid or protected filename");
  return name;
}
export function createDocuments({
  root,
  python = resolveRuntime().python,
  parser = fileURLToPath(new URL("../scripts/parse-document.py",import.meta.url)),
  changed = () => {},
}) {
  const files = join(root, "files"),
    results = join(root, "results"),
    derived = join(root, "extracted"),
    index = join(root, "documents.json"),
    lock = serialize(),
    processing = new Map();
  async function records() {
    return (await readJSON(index, { version: 1, items: [] })).items;
  }
  const service = {
    root,
    files,
    results,
    async list() {
      const items = await records();
      return items
        .filter((item) => !item.missing)
        .sort((a, b) => b.createdAt - a.createdAt);
    },
    async scan() {
      return lock(async () => {
        await mkdir(files, { recursive: true, mode: 0o700 });
        await mkdir(results, { recursive: true, mode: 0o700 });
        const items = await records();
        let modified = false;
        const seen = new Set();
        async function walk(category, dir, prefix = "") {
          for (const entry of await readdir(join(dir, prefix), {
            withFileTypes: true,
          })) {
            if (entry.isSymbolicLink()) continue;
            try {
              safeName(entry.name);
            } catch {
              continue;
            }
            const rel = prefix ? prefix + "/" + entry.name : entry.name;
            if (entry.isDirectory()) {
              if (rel.split("/").length < 12) await walk(category, dir, rel);
              continue;
            }
            if (!entry.isFile()) continue;
            const stat = await lstat(join(dir, rel));
            if (stat.size > MAX) continue;
            let item = items.find(
              (i) =>
                (i.relativePath || i.name) === rel && i.category === category,
            );
            if (!item) {
              item = {
                id: randomUUID(),
                name: entry.name,
                originalName: entry.name,
                category,
                relativePath: rel,
                bytes: stat.size,
                createdAt: stat.mtimeMs,
              };
              items.push(item);
              modified = true;
            }
            if (
              item.bytes !== stat.size ||
              item.modifiedAt !== stat.mtimeMs ||
              item.missing
            ) {
              item.bytes = stat.size;
              item.modifiedAt = stat.mtimeMs;
              item.missing = false;
              modified = true;
            }
            item.relativePath = rel;
            seen.add(item.id);
          }
        }
        await walk("input", files);
        await walk("result", results);
        for (const item of items)
          if (!seen.has(item.id) && !item.missing) {
            item.missing = true;
            modified = true;
          }
        if (modified) {
          await writeJSON(index, { version: 1, items });
          changed();
        }
        return items.filter((item) => !item.missing);
      });
    },
    async save(name, bytes) {
      safeName(name);
      if (bytes.length > MAX) throw new Error("File exceeds 20 MiB");
      return lock(async () => {
        await mkdir(files, { recursive: true, mode: 0o700 });
        await writeFile(join(files, name), bytes, { flag: "wx", mode: 0o600 });
        const items = await records();
        const item = {
          id: randomUUID(),
          name,
          originalName: name,
          bytes: bytes.length,
          category: "input",
          createdAt: Date.now(),
        };
        items.push(item);
        await writeJSON(index, { version: 1, items });
        changed();
        return item;
      });
    },
    async get(id) {
      const item = (await records()).find((i) => i.id === id);
      if (!item || item.missing) throw new Error("Document not found");
      const rel = item.relativePath || item.name;
      for (const part of rel.split("/")) safeName(part);
      const base = item.category === "result" ? results : files,
        path = join(base, rel);
      return { ...item, path };
    },
    async bytes(id) {
      const item = await service.get(id),
        canonical = await realpath(item.path),
        base = await realpath(item.category === "result" ? results : files),
        rel = relative(base, canonical),
        stat = await lstat(item.path);
      if (
        isAbsolute(rel) ||
        rel.startsWith("..") ||
        !stat.isFile() ||
        stat.size > MAX
      )
        throw new Error("File unavailable");
      return readFile(item.path);
    },
    async rename(id, name) {
      safeName(name);
      return lock(async () => {
        const items = await records(),
          item = items.find((i) => i.id === id);
        if (!item || item.missing) throw new Error("Document not found");
        const current = await service.get(id);
        await service.bytes(id);
        const dir = dirname(current.path),
          target = join(dir, name);
        try {
          await lstat(target);
          throw new Error("File already exists");
        } catch (e) {
          if (e.code !== "ENOENT") throw e;
        }
        await rename(current.path, target);
        item.name = name;
        item.relativePath = relative(
          item.category === "result" ? results : files,
          target,
        ).replaceAll("\\", "/");
        await writeJSON(index, { version: 1, items });
        changed();
        return item;
      });
    },
    async reference(id,options={}) {
      const item = await service.get(id),
        bytes = await service.bytes(id),
        hash = createHash("sha256").update(bytes).digest("hex");
      const objects = join(root, "objects");
      await mkdir(objects, { recursive: true, mode: 0o700 });
      const path = join(
        objects,
        hash + extname(item.originalName || item.name),
      );
      try {
        await writeFile(path, bytes, { flag: "wx", mode: 0o400 });
        changed();
      } catch (e) {
        if (e.code !== "EEXIST") throw e;
        if (
          !(await lstat(path)).isFile() ||
          createHash("sha256")
            .update(await readFile(path))
            .digest("hex") !== hash
        )
          throw new Error("Immutable document is invalid");
      }
      const preview = await service.preview(id,options);
      return {
        id:item.id,
        name: item.name,
        path,
        textPath: preview.status === "ready" ? preview.textPath : undefined,
        status: preview.status,
        truncated:preview.truncated,
        page:preview.page,
      };
    },
    processing:()=>[...processing.keys()],
    cancel(id){processing.get(id)?.abort();return {cancelled:processing.has(id)}},
    async preview(id,{page,ocr=false}={}) {
      const item = await service.get(id);
      const bytes = await service.bytes(id);
      const hash = createHash("sha256").update(bytes).digest("hex");
      await mkdir(derived, { recursive: true, mode: 0o700 });
      if(page!==undefined&&(!Number.isInteger(page)||page<1))throw new Error("Invalid page");
      const cacheKey=hash+"-v2-"+(page||"overview")+(ocr?"-ocr":"");
      const cache = join(derived, cacheKey + ".json");
      let result = await readJSON(cache, null);
      if (!result) {
        if(processing.has(id))throw new Error("Document is already processing");
        const controller=new AbortController();processing.set(id,controller);
        try{
          const response = await runDocumentProcess(python,
            [parser,item.path,extname(item.originalName||item.name),JSON.stringify({page,ocr})],
            {signal:controller.signal,timeout:ocr?100000:30000});
          result=JSON.parse(response.stdout);
          if(result.status!=="error")await writeJSON(cache,result);
        }finally{processing.delete(id)}
      }
      const textPath = join(derived, cacheKey + ".txt");
      if (result.status === "ready")
        await writeFile(textPath, result.text, { mode: 0o600 });
      return { ...result, name: item.name, id, textPath };
    },
    async exportDocx(id){
      const item=await service.get(id);
      if(![".md",".txt"].includes(extname(item.originalName||item.name).toLowerCase()))throw new Error("DOCX export supports Markdown and text reports");
      await service.bytes(id);
      if(processing.has(id))throw new Error("Document is already processing");
      const controller=new AbortController();processing.set(id,controller);
      await mkdir(join(root,".processing"),{recursive:true,mode:0o700});
      const temp=await mkdtemp(join(root,".processing","export-"));
      try{
        await runDocumentProcess(python,[fileURLToPath(new URL("../scripts/export-docx.py",import.meta.url)),item.path,join(temp,"report.docx")],{signal:controller.signal,timeout:30000});
        const bytes=await readFile(join(temp,"report.docx"));
        if(bytes.length>MAX)throw new Error("Export exceeds 20 MiB");
        return await lock(async()=>{
          await mkdir(results,{recursive:true,mode:0o700});
          const name=item.name.replace(/\.[^.]+$/,"")+"-"+randomUUID().slice(0,8)+".docx";
          await writeFile(join(results,name),bytes,{flag:"wx",mode:0o600});
          const items=await records(),result={id:randomUUID(),name,originalName:name,relativePath:name,category:"result",bytes:bytes.length,createdAt:Date.now(),sourceDocumentId:id};
          items.push(result);await writeJSON(index,{version:1,items});changed();return result;
        });
      }finally{processing.delete(id);await rm(temp,{recursive:true,force:true})}
    },
  };
  return service;
}
