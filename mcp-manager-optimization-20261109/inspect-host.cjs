const fs = require('node:fs')
const path = require('node:path')
const [archive, output] = process.argv.slice(2)
if (!archive || !output) throw new Error('Usage: inspect-host.cjs archive output-directory')
const fd = fs.openSync(archive, 'r')
try {
  const prefix = Buffer.alloc(16)
  fs.readSync(fd, prefix, 0, 16, 0)
  const json = Buffer.alloc(prefix.readUInt32LE(12))
  fs.readSync(fd, json, 0, json.length, 16)
  const header = JSON.parse(json.toString('utf8'))
  const dataStart = 8 + prefix.readUInt32LE(4)
  const entries = []
  function walk(node, relative = '') {
    for (const [name, item] of Object.entries(node.files || {})) {
      const rel = relative ? `${relative}/${name}` : name
      if (item.files) walk(item, rel)
      else entries.push([rel, item])
    }
  }
  walk(header)
  const names = process.argv.length > 4 ? process.argv.slice(4) : ['dsh-web-app', 'dsh-web-frontend', 'dsh-api-remote-access', 'dsh-workspace', 'cordis-plugin-loader', 'dsh-mcp-client', 'dsh-client-modules', 'dsh-client-hmr', 'dsh-client-ui-slots', 'dsh-client-locale', 'dsh-client-ui-plugin-manager', 'dsh-plugin-manager', 'dsh-web-server', 'dsh-web', 'dsh-config-editor', 'dsh-working-directory', 'dsh-workspace-registry', 'cordis']
  const selected = entries.filter(([rel, entry]) => !entry.link && !entry.unpacked && (
    rel === 'dsh/package.json' || rel === 'package.json' ||
    names.some(name => rel.startsWith(`dsh/node_modules/@deepseek-ai/${name}/`) || rel.startsWith(`dsh/node_modules/${name}/`)) && /(?:package\.json|\.d\.ts|\.[cm]?js|README(?:\.zh)?\.md)$/.test(rel)
  ))
  fs.mkdirSync(output, { recursive: true })
  for (const [rel, entry] of selected) {
    const dest = path.join(output, rel)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    const bytes = Buffer.alloc(entry.size)
    fs.readSync(fd, bytes, 0, bytes.length, dataStart + Number(entry.offset))
    if (fs.existsSync(dest)) throw new Error(`Refusing to overwrite ${dest}`)
    fs.writeFileSync(dest, bytes)
  }
  fs.writeFileSync(path.join(output, 'archive-paths.json'), JSON.stringify(entries.map(([rel]) => rel), null, 2))
  console.log(JSON.stringify({ extracted: selected.length, packages: selected.filter(([rel]) => /package\.json$/.test(rel)).map(([rel]) => rel) }, null, 2))
} finally { fs.closeSync(fd) }
