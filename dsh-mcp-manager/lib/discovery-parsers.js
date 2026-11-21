// Dependency-free parsers for the config formats used by local MCP discovery.
// This is a Codex MCP-oriented TOML subset, not a general TOML implementation.

export function parseJsonish(text) {
  if (typeof text !== 'string' || text.trim() === '') return null
  text = text.replace(/^\uFEFF/, '')
  const parts = []
  let start = 0
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    if (quoted) {
      if (text[i] === '\\') i += 1
      else if (text[i] === '"') quoted = false
      continue
    }
    if (text[i] === '"') {
      quoted = true
      continue
    }
    if (text[i] !== '/' || (text[i + 1] !== '/' && text[i + 1] !== '*')) continue
    let end
    if (text[i + 1] === '/') {
      end = i + 2
      while (end < text.length && text[end] !== '\r' && text[end] !== '\n') end += 1
    } else {
      const closing = text.indexOf('*/', i + 2)
      if (closing < 0) return null
      end = closing + 2
    }
    // Keep token boundaries: 1/* comment */2 must not turn into valid JSON 12.
    parts.push(text.slice(start, i), text.slice(i, end).replace(/[^\r\n]/g, ' '))
    start = end
    i = end - 1
  }
  parts.push(text.slice(start))
  const stripped = parts.join('')
  const withoutTrailingCommas = []
  start = 0
  quoted = false
  let previous = ''
  for (let i = 0; i < stripped.length; i += 1) {
    const char = stripped[i]
    if (quoted) {
      if (char === '\\') i += 1
      else if (char === '"') {
        quoted = false
        previous = '"'
      }
      continue
    }
    if (char === '"') quoted = true
    if (char === ',') {
      let next = i + 1
      while (/[ \t\r\n]/.test(stripped[next] || '') && next < stripped.length) next += 1
      if ((stripped[next] === '}' || stripped[next] === ']') && previous !== '' && !'[{: ,'.includes(previous)) {
        withoutTrailingCommas.push(stripped.slice(start, i), ' ')
        start = i + 1
      }
    }
    if (!/[ \t\r\n]/.test(char)) previous = char
  }
  withoutTrailingCommas.push(stripped.slice(start))
  try {
    return JSON.parse(withoutTrailingCommas.join(''))
  } catch {
    return null
  }
}

const MAX_TOML_NESTING = 64
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

function invalidToml() {
  // Never include a token, line, or credential in parser errors.
  throw new SyntaxError('Invalid or unsupported Codex MCP TOML')
}

function assignPath(container, path, value, sealed) {
  let target = container
  for (const key of path.slice(0, -1)) {
    if (sealed.has(target)) invalidToml()
    if (!Object.hasOwn(target, key)) target[key] = Object.create(null)
    target = target[key]
    if (!isRecord(target)) invalidToml()
  }
  const key = path.at(-1)
  if (sealed.has(target) || Object.hasOwn(target, key)) invalidToml()
  target[key] = value
}

function ensureTable(container, path, sealed) {
  let target = container
  for (const key of path) {
    if (sealed.has(target)) invalidToml()
    if (!Object.hasOwn(target, key)) target[key] = Object.create(null)
    target = target[key]
    if (!isRecord(target)) invalidToml()
  }
  if (sealed.has(target)) invalidToml()
}

class TomlCursor {
  constructor(text, sealed = new WeakSet()) {
    this.text = text
    this.i = 0
    this.sealed = sealed
  }

  space(multiline = false) {
    while (this.i < this.text.length) {
      const char = this.text[this.i]
      if (char === ' ' || char === '\t' || (multiline && (char === '\r' || char === '\n'))) {
        this.i += 1
      } else if (multiline && char === '#') {
        while (this.i < this.text.length && this.text[this.i] !== '\r' && this.text[this.i] !== '\n') this.i += 1
      } else {
        break
      }
    }
  }

  string(allowMultiline = true) {
    const quote = this.text[this.i]
    const multiline = this.text.startsWith(quote.repeat(3), this.i)
    if (multiline && !allowMultiline) invalidToml()
    this.i += multiline ? 3 : 1
    if (multiline) {
      if (this.text.startsWith('\r\n', this.i)) this.i += 2
      else if (this.text[this.i] === '\n') this.i += 1
    }
    let result = ''
    while (this.i < this.text.length) {
      const char = this.text[this.i]
      if (char === quote) {
        if (!multiline) {
          this.i += 1
          return result
        }
        let count = 0
        while (this.text[this.i + count] === quote) count += 1
        if (count >= 3) {
          if (count > 5) invalidToml()
          result += quote.repeat(count - 3)
          this.i += count
          return result
        }
        result += quote.repeat(count)
        this.i += count
        continue
      }
      if (char === '\\' && quote === '"') {
        this.i += 1
        if (multiline) {
          let next = this.i
          while (this.text[next] === ' ' || this.text[next] === '\t') next += 1
          if (this.text[next] === '\n' || this.text.startsWith('\r\n', next)) {
            this.i = next
            while (/[ \t\r\n]/.test(this.text[this.i] || '') && this.i < this.text.length) this.i += 1
            continue
          }
        }
        const escaped = this.text[this.i]
        const escapes = { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', '"': '"', '\\': '\\' }
        if (Object.hasOwn(escapes, escaped)) {
          result += escapes[escaped]
          this.i += 1
          continue
        }
        if (escaped === 'u' || escaped === 'U') {
          const digits = escaped === 'u' ? 4 : 8
          const raw = this.text.slice(this.i + 1, this.i + 1 + digits)
          if (raw.length !== digits || !/^[0-9a-fA-F]+$/.test(raw)) invalidToml()
          const codePoint = Number.parseInt(raw, 16)
          if (codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) invalidToml()
          result += String.fromCodePoint(codePoint)
          this.i += 1 + digits
          continue
        }
        invalidToml()
      }
      if (char === '\r' || char === '\n') {
        if (!multiline) invalidToml()
        if (char === '\r') {
          if (this.text[this.i + 1] !== '\n') invalidToml()
          this.i += 1
        }
        result += '\n'
      } else {
        const code = char.charCodeAt(0)
        if ((code < 0x20 && char !== '\t') || code === 0x7f) invalidToml()
        result += char
      }
      this.i += 1
    }
    invalidToml()
  }

  keyPath() {
    const path = []
    while (true) {
      this.space()
      const char = this.text[this.i]
      if (char === '"' || char === "'") path.push(this.string(false))
      else {
        const match = this.text.slice(this.i).match(/^[A-Za-z0-9_-]+/)
        if (!match) invalidToml()
        path.push(match[0])
        this.i += match[0].length
      }
      if (path.length > MAX_TOML_NESTING) invalidToml()
      this.space()
      if (this.text[this.i] !== '.') break
      this.i += 1
    }
    return path
  }

  rawValue() {
    const start = this.i
    const stack = []
    while (this.i < this.text.length) {
      const char = this.text[this.i]
      if (char === '"' || char === "'") {
        this.string()
        continue
      }
      if (char === '#') {
        if (stack.length === 0) break
        while (this.i < this.text.length && this.text[this.i] !== '\r' && this.text[this.i] !== '\n') this.i += 1
        continue
      }
      if ((char === '\r' || char === '\n') && stack.length === 0) break
      if (char === '[' || char === '{') {
        stack.push(char === '[' ? ']' : '}')
        if (stack.length > MAX_TOML_NESTING) invalidToml()
      } else if (char === ']' || char === '}') {
        if (stack.pop() !== char) invalidToml()
      }
      this.i += 1
    }
    if (stack.length !== 0) invalidToml()
    const raw = this.text.slice(start, this.i).trim()
    if (raw === '') invalidToml()
    return raw
  }

  value(depth = 0) {
    if (depth > MAX_TOML_NESTING) invalidToml()
    this.space(true)
    const char = this.text[this.i]
    if (char === '"' || char === "'") return this.string()
    if (char === '[') {
      this.i += 1
      this.space(true)
      const array = []
      if (this.text[this.i] === ']') {
        this.i += 1
        return array
      }
      while (true) {
        array.push(this.value(depth + 1))
        this.space(true)
        if (this.text[this.i] === ']') {
          this.i += 1
          return array
        }
        if (this.text[this.i] !== ',') invalidToml()
        this.i += 1
        this.space(true)
        if (this.text[this.i] === ']') {
          this.i += 1
          return array
        }
      }
    }
    if (char === '{') {
      this.i += 1
      this.space()
      const table = Object.create(null)
      if (this.text[this.i] === '}') {
        this.i += 1
        this.sealed.add(table)
        return table
      }
      while (true) {
        const path = this.keyPath()
        if (this.text[this.i] !== '=') invalidToml()
        this.i += 1
        // TOML 1.0 inline tables must stay on one line and have no trailing comma.
        this.space()
        if (/[\r\n#]/.test(this.text[this.i] || '')) invalidToml()
        assignPath(table, path, this.value(depth + 1), this.sealed)
        this.space()
        if (this.text[this.i] === '}') {
          this.i += 1
          this.sealed.add(table)
          return table
        }
        if (this.text[this.i] !== ',') invalidToml()
        this.i += 1
      }
    }
    const match = this.text.slice(this.i).match(/^[^\s,\]}#]+/)
    if (!match) invalidToml()
    const token = match[0]
    this.i += token.length
    if (token === 'true') return true
    if (token === 'false') return false
    if (/^[+-]?(?:0|[1-9](?:_?\d)*)$/.test(token) || /^0x[0-9a-fA-F](?:_?[0-9a-fA-F])*$/.test(token) || /^0o[0-7](?:_?[0-7])*$/.test(token) || /^0b[01](?:_?[01])*$/.test(token)) {
      const value = Number(token.replace(/_/g, ''))
      if (!Number.isSafeInteger(value)) invalidToml()
      return value
    }
    if (/^[+-]?(?:0|[1-9](?:_?\d)*)(?:\.\d(?:_?\d)*)?(?:[eE][+-]?\d(?:_?\d)*)?$/.test(token) && /[.eE]/.test(token)) {
      const value = Number(token.replace(/_/g, ''))
      if (!Number.isFinite(value)) invalidToml()
      return value
    }
    invalidToml()
  }
}

/**
 * Supports MCP tables, dotted/quoted keys, basic/literal (also multiline) strings,
 * booleans, finite safe numbers, arrays and TOML 1.0 inline tables. Unrelated
 * sections are scanned but their values are not interpreted. Dates/times,
 * non-finite numbers, array-of-table MCP definitions and TOML 1.1 extensions are
 * intentionally unsupported: return null instead of inventing a partial server.
 */
function parseCodexSection(text, section) {
  if (typeof text !== 'string') return null
  const sealed = new WeakSet()
  const cursor = new TomlCursor(text.replace(/^\uFEFF/, ''), sealed)
  const document = Object.create(null)
  const declared = new Set()
  let table = []
  let arrayTable = false
  try {
    while (true) {
      cursor.space(true)
      if (cursor.i >= cursor.text.length) break
      if (cursor.text[cursor.i] === '[') {
        cursor.i += 1
        arrayTable = cursor.text[cursor.i] === '['
        if (arrayTable) cursor.i += 1
        table = cursor.keyPath()
        if (cursor.text[cursor.i] !== ']') invalidToml()
        cursor.i += 1
        if (arrayTable) {
          if (cursor.text[cursor.i] !== ']') invalidToml()
          cursor.i += 1
        }
        cursor.space()
        const next = cursor.text[cursor.i]
        if (next !== undefined && next !== '#' && next !== '\r' && next !== '\n') invalidToml()
        if (table[0] === section) {
          const identity = JSON.stringify(table)
          if (arrayTable || declared.has(identity)) invalidToml()
          ensureTable(document, table, sealed)
          declared.add(identity)
        }
        continue
      }
      const keys = cursor.keyPath()
      if (cursor.text[cursor.i] !== '=') invalidToml()
      cursor.i += 1
      const raw = cursor.rawValue()
      const path = [...table, ...keys]
      if (path[0] !== section) continue
      const valueCursor = new TomlCursor(raw, sealed)
      const value = valueCursor.value()
      valueCursor.space(true)
      if (valueCursor.i !== raw.length) invalidToml()
      assignPath(document, path, value, sealed)
    }
    if (!Object.hasOwn(document, section)) return Object.create(null)
    return isRecord(document[section]) ? document[section] : null
  } catch {
    return null
  }
}

export const parseCodexMcp = text => parseCodexSection(text, 'mcp_servers')
export const parseCodexPlugins = text => parseCodexSection(text, 'plugins')
