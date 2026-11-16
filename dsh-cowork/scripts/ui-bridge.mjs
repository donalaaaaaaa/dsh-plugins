// Loopback-only SSH bridge: exchange the DSH launch token server-side.
import http from 'node:http'
import fs from 'node:fs'
import net from 'node:net'
const log = process.env.COWORK_WEB_LOG
if(!log)throw new Error('Set COWORK_WEB_LOG to the DSH stdout log')
const targetPort=Number(process.env.COWORK_WEB_PORT||8100)
const listenPort=Number(process.env.COWORK_BRIDGE_PORT||8101)
const server = http.createServer((req, res) => {
  let path = req.url
  if (path === '/launch') {
    const match = fs.readFileSync(log, 'utf8').match(/token=([A-Za-z0-9_-]+)/)
    if (!match) { res.writeHead(503); res.end('DSH is starting'); return }
    path = '/?token=' + match[1]
  }
  const upstream = http.request({host:'127.0.0.1', port:targetPort, path, method:req.method, headers:req.headers}, reply => {
    res.writeHead(reply.statusCode, reply.headers); reply.pipe(res)
  })
  upstream.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end('DSH unavailable') })
  req.pipe(upstream)
})
server.on('upgrade', (req, socket, head) => {
  const upstream = net.connect(targetPort, '127.0.0.1', () => {
    upstream.write(`${req.method} ${req.url} HTTP/${req.httpVersion}\r\n` +
      req.rawHeaders.reduce((out,v,i,a) => i%2 ? out : out + v + ': ' + a[i+1] + '\r\n', '') + '\r\n')
    if (head.length) upstream.write(head)
    socket.pipe(upstream); upstream.pipe(socket)
  })
  upstream.on('error', () => socket.destroy())
  socket.on('error', () => upstream.destroy())
  socket.on('close', () => upstream.destroy())
})
server.listen(listenPort, '127.0.0.1')
