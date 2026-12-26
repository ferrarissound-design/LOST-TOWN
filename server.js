// Local static preview only. Pages serves the same files directly.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const types = {
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.webmanifest': 'application/manifest+json',
}
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
  try {
    if (!/^(index.html|style.css|(src|assets)\/[\w.-]+)$/.test(path)) throw Error()
    const file = await readFile(new URL(path, import.meta.url))
    res.setHeader('Content-Type', types[extname(path)])
    res.end(file)
  } catch {
    res.writeHead(404).end()
  }
}).listen(Number(process.argv[2] || process.env.PORT || 4173), '0.0.0.0', () =>
  console.log('http://localhost:' + (process.argv[2] || process.env.PORT || 4173)),
)
