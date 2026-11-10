const fs = require('node:fs')
const [target, baseline, fragment] = process.argv.slice(2)
const start = '    function Panel(props) {'
const end = '    function apply(ctx){'
function block(source) {
  const left = source.indexOf(start), right = source.indexOf(end, left)
  if (left < 0 || right < 0) throw new Error('Panel markers not found')
  return { left, right, text: source.slice(left, right) }
}
const source = fs.readFileSync(target, 'utf8')
const old = fs.readFileSync(baseline, 'utf8')
const current = block(source)
if (current.text !== block(old).text) throw new Error('FS_STALE_VERSION: Panel differs from inspected baseline; re-read first')
const replacement = fs.readFileSync(fragment, 'utf8')
fs.writeFileSync(target, source.slice(0, current.left) + replacement + source.slice(current.right))
console.log('Applied baseline-checked Panel replacement')
