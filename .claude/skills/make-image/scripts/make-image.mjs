#!/usr/bin/env node
// Generate an image with OpenAI's image API and save it into this project.
// No dependencies (Node 18+). Run from the repo root.
//
//   node .claude/skills/make-image/scripts/make-image.mjs \
//     --prompt "..." --out public/images/hero.webp [--size landscape] [--draft]
//     [--ref path/to/reference.png ...] [--transparent] [--quality high] [--force]
//
// Key: OPENAI_API_KEY. In Claude Code cloud sessions the key is a network
// secret added by the proxy, so the variable can be empty there.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

// Behind a proxy (Claude Code cloud sessions), Node's fetch only uses it with
// NODE_USE_ENV_PROXY=1, so re-run once with that set.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const r = spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' } })
  process.exit(r.status ?? 1)
}

const args = process.argv.slice(2)
const opt = { ref: [] }
for (let i = 0; i < args.length; i++) {
  const a = args[i]
  if (!a.startsWith('--')) continue
  const key = a.slice(2)
  if (['draft', 'transparent', 'force'].includes(key)) { opt[key] = true; continue }
  const val = args[++i]
  if (key === 'ref') opt.ref.push(val); else opt[key] = val
}
const die = msg => { console.error(`make-image: ${msg}`); process.exit(1) }
process.on('unhandledRejection', e => die(`could not reach OpenAI: ${e.cause?.code || e.message}`))

if (opt['prompt-file']) opt.prompt = fs.readFileSync(opt['prompt-file'], 'utf8')
if (!opt.prompt?.trim()) die('--prompt is required')
if (!opt.out) die('--out is required (e.g. public/images/hero.webp)')

// Where it saves: inside this repo only, never over an existing file unless --force.
const root = process.cwd()
const out = path.resolve(root, opt.out)
const rel = path.relative(root, out)
if (rel.startsWith('..') || path.isAbsolute(rel)) die(`--out must be inside the project (${root})`)
if (fs.existsSync(out) && !opt.force) die(`${rel} already exists. Pick a new name, or pass --force only if Dani asked to replace it.`)

const ext = path.extname(out).slice(1).toLowerCase().replace('jpg', 'jpeg')
if (!['webp', 'png', 'jpeg'].includes(ext)) die('--out must end in .webp, .png or .jpg')
if (opt.transparent && ext === 'jpeg') die('transparent backgrounds need .webp or .png')

const SIZES = { square: '1024x1024', landscape: '1536x1024', portrait: '1024x1536', auto: 'auto' }
const size = SIZES[opt.size || 'auto'] || opt.size
const quality = opt.quality || (opt.draft ? 'low' : 'high')

const API = 'https://api.openai.com/v1'
const headers = { Authorization: `Bearer ${process.env.OPENAI_API_KEY || 'proxy-injected'}` }

async function pickModel() {
  if (opt.model) return opt.model
  if (process.env.OPENAI_IMAGE_MODEL) return process.env.OPENAI_IMAGE_MODEL
  const res = await fetch(`${API}/models`, { headers })
  if (res.status === 401) die('OpenAI rejected the key (401). Locally: set OPENAI_API_KEY. In the cloud: check the api.openai.com network secret on the environment.')
  if (!res.ok) die(`could not list models (HTTP ${res.status})`)
  const ids = (await res.json()).data.map(m => m.id).filter(id => /^gpt-image-[\d.]+(-[a-z]+)?$/.test(id))
  const ver = id => id.match(/gpt-image-([\d.]+)/)[1].split('.').map(Number)
  const cmp = (a, b) => { const x = ver(a), y = ver(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (y[i] || 0) - (x[i] || 0); return 0 }
  const tier = opt.draft ? 'flare' : 'sunburst' // sunburst = detail tier, flare = fast tier
  const sorted = ids.sort(cmp)
  const best = sorted.find(id => id.endsWith(`-${tier}`)) || sorted[0]
  if (!best) die('no gpt-image models available to this key')
  return best
}

const model = await pickModel()
let res
if (opt.ref.length) {
  // Reference images (logo, product photo, style example) go through the edits endpoint.
  const form = new FormData()
  form.append('model', model)
  form.append('prompt', opt.prompt)
  form.append('size', size)
  form.append('quality', quality)
  form.append('output_format', ext)
  if (ext !== 'png') form.append('output_compression', '85')
  if (opt.transparent) form.append('background', 'transparent')
  for (const r of opt.ref) {
    const p = path.resolve(root, r)
    if (!fs.existsSync(p)) die(`reference not found: ${r}`)
    const type = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[path.extname(p).toLowerCase()]
    if (!type) die(`reference must be png, jpg or webp: ${r}`)
    form.append('image[]', new Blob([fs.readFileSync(p)], { type }), path.basename(p))
  }
  res = await fetch(`${API}/images/edits`, { method: 'POST', headers, body: form })
} else {
  const body = { model, prompt: opt.prompt, size, quality, output_format: ext, n: 1 }
  if (ext !== 'png') body.output_compression = 85
  if (opt.transparent) body.background = 'transparent'
  res = await fetch(`${API}/images/generations`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
}

const data = await res.json().catch(() => ({}))
if (!res.ok) die(`OpenAI error ${res.status}: ${data.error?.message || 'unknown'}`)
const b64 = data.data?.[0]?.b64_json
if (!b64) die('OpenAI returned no image')
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, Buffer.from(b64, 'base64'))
const kb = Math.round(fs.statSync(out).size / 1024)
console.log(JSON.stringify({ saved: rel, model, size, quality, kb, references: opt.ref }, null, 2))
