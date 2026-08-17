/**
 * Bundles the production build into one self-contained HTML file so the
 * preview can be opened straight from disk — no server, no hosting.
 *
 *   npm run preview:file   →  preview/agam-journey-task-tracker.html
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const outDir = join(root, 'preview')
const outFile = join(outDir, 'agam-journey-task-tracker.html')

let html = readFileSync(join(dist, 'index.html'), 'utf8')
const assets = readdirSync(join(dist, 'assets'))
const js = assets.find((f) => f.endsWith('.js'))
const css = assets.find((f) => f.endsWith('.css'))
if (!js || !css) throw new Error('Run `npm run build` first — no bundled assets found.')

// `</script` inside the bundle would close the inline tag early.
const jsCode = readFileSync(join(dist, 'assets', js), 'utf8').replace(/<\/script/gi, '<\\/script')
const cssCode = readFileSync(join(dist, 'assets', css), 'utf8')

// Replacer *functions*: the bundle contains `$&`-style sequences that would
// otherwise be treated as replacement patterns and corrupt the output.
html = html.replace(
  new RegExp(`<script[^>]*src="/assets/${js}"[^>]*></script>`),
  () => `<script type="module">\n${jsCode}\n</script>`,
)
html = html.replace(
  new RegExp(`<link[^>]*href="/assets/${css}"[^>]*>`),
  () => `<style>\n${cssCode}\n</style>`,
)

if (html.includes('/assets/')) throw new Error('An asset reference was left behind in the HTML.')

mkdirSync(outDir, { recursive: true })
writeFileSync(outFile, html)
console.log(`Wrote ${outFile} (${(html.length / 1024).toFixed(0)} kB)`)
