import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

// This function runs in the generated classic service worker, with no build-time dependencies.
function offline(files, version) {
  const scope = self.registration.scope
  const prefix = 'glove80:' + scope + '|'
  const name = prefix + version
  const urls = new Set(files.map((file) => new URL(file, scope).href))
  const index = new URL('index.html', scope).href

  self.addEventListener('install', (event) => {
    const requests = Array.from(
      urls,
      (url) =>
        new Request(url, {
          mode: 'same-origin',
          credentials: 'omit',
          cache: 'reload',
          redirect: 'error',
        }),
    )
    event.waitUntil(caches.open(name).then((cache) => cache.addAll(requests)))
  })

  // Keep the old chunks available until the previous worker's last tab closes.
  self.addEventListener('activate', (event) => {
    event.waitUntil(
      (async () => {
        const stale = (await caches.keys()).filter((key) => key.startsWith(prefix) && key !== name)
        await Promise.all(stale.map((key) => caches.delete(key)))
        await self.clients.claim()
      })(),
    )
  })

  self.addEventListener('fetch', (event) => {
    const request = event.request
    if (request.method !== 'GET') return
    const url = new URL(request.url)
    let key = url.href
    if (request.mode === 'navigate') {
      if (request.destination === 'iframe' || url.searchParams.getAll('embed').includes('1')) return
      url.search = ''
      url.hash = ''
      if (url.href === scope || url.href === index) key = index
    }
    // Never store runtime requests, query strings, user files or responses from other sites.
    if (!urls.has(key)) return
    event.respondWith(
      caches
        .open(name)
        .then((cache) => cache.match(key))
        .then((hit) => hit ?? fetch(request)),
    )
  })
}

export function workerSource(root) {
  const published = new Set([
    'index.html',
    'manifest.webmanifest',
    'mark.svg',
    'icon-192.png',
    'icon-512.png',
    'sample.keymap',
    'THIRD_PARTY_NOTICES.txt',
  ])
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .filter(
      (file) =>
        published.has(file) ||
        /^assets\/[\w-][\w.-]*\.(js|css|woff2?|svg|png|webp)$/.test(file) ||
        /^layouts\/[\w-][\w.-]*\.(txt|keymap|json|dtsi)$/.test(file),
    )
    .sort()
  const hash = createHash('sha256').update(offline.toString())
  for (const file of files) {
    const content = readFileSync(join(root, file))
    hash.update(JSON.stringify([file, content.length])).update(content)
  }
  return '(' + offline.toString() + ')(' + JSON.stringify(files) + ', "' + hash.digest('hex') + '")\n'
}

if (import.meta.main) {
  const root = fileURLToPath(new URL('../dist/', import.meta.url))
  writeFileSync(join(root, 'sw.js'), workerSource(root))
}
