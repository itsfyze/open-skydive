// Only the app and modules it loads at runtime belong in a distributable.
import { createHash } from 'node:crypto'
import {
  chmodSync,
  copyFileSync,
  createReadStream,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
export const manifest = read(join(root, 'package.json'))
const lock = read(join(root, 'package-lock.json')).packages
const modules = join(root, 'node_modules')
const sources = {
  desktop: [
    'anthropic.mjs',
    'bridge.mjs',
    'capture.mjs',
    'chat-vision.mjs',
    'config.mjs',
    'control.mjs',
    'deepseek-vision.mjs',
    'doctor.mjs',
    'duplex.mjs',
    'duplex-preview.mjs',
    'gemini-live.mjs',
    'goal-check.mjs',
    'macos.mjs',
    'main.mjs',
    'ocr.mjs',
    'overlay.cjs',
    'picker.cjs',
    'preload.cjs',
    'probe.mjs',
    'realtime.mjs',
    'setup.mjs',
    'speech-worker.mjs',
    'speech-pool.mjs',
    'speech.mjs',
    'text-model.mjs',
    'valen-decision.mjs',
    'vision.mjs',
    'windows.mjs',
    'x11.mjs',
  ],
  src: ['actions.mjs', 'activity.mjs', 'fast.mjs', 'local.mjs', 'session.mjs', 'viewport.mjs'],
  ui: [
    'activity.mjs',
    'app.mjs',
    'art.mjs',
    'audio-worklet.js',
    'icons.mjs',
    'index.html',
    'ink.css',
    'ink.mjs',
    'lab.mjs',
    'language.mjs',
    'media.mjs',
    'overlay.html',
    'overlay.mjs',
    'select.html',
    'select.mjs',
    'style.css',
    'studio.css',
    'studio.mjs',
    'ripple.mjs',
    'moon-art.mjs',
    'poster-file.mjs',
  ],
  tools: ['voice-install.mjs'],
  assets: ['icon.png'],
}

export async function sha256(file) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

export async function verifyElectron(target, zip) {
  const pinned = manifest.devDependencies.electron
  const checksums = read(join(modules, 'electron/checksums.json'))
  const expected = checksums['electron-v' + pinned + '-' + target + '.zip']
  if (!expected || pinned !== lock['node_modules/electron'].version || (await sha256(zip)) !== expected)
    throw Error('Electron does not match the pinned ZIP checksum for ' + target)
}

function copy(source, dest) {
  mkdirSync(dirname(dest), { recursive: true })
  copyFileSync(source, dest)
  chmodSync(dest, 0o644)
}

// Pass no destination for --check. This checks all inputs without creating files.
export function stageApp(target, app) {
  const { name, productName, version, license, type, main } = manifest
  if (!/^\d+\.\d+\.\d+$/.test(version) || lock[''].version !== version || main !== 'desktop/main.mjs')
    throw Error('Unexpected package metadata or stale lockfile')
  const native = realpathSync(process.env.SKYDIVE_NATIVE_MODULES || modules)
  const koffi = '@koromix/koffi-' + target
  const sherpa = 'sherpa-onnx-' + target.replace('win32-', 'win-')
  const bundled = []
  function add(source, relative) {
    if (!lstatSync(source).isFile() || realpathSync(source) !== source)
      throw Error('Expected a regular file: ' + source)
    if (app) copy(source, join(app, relative))
    bundled.push(relative)
  }
  for (const [dir, files] of Object.entries(sources))
    for (const file of files) add(join(root, dir, file), join(dir, file))
  for (const pkg of ['koffi', 'sherpa-onnx-node', 'ws', koffi, sherpa]) {
    const from = join([koffi, sherpa].includes(pkg) ? native : modules, pkg)
    const dest = join('node_modules', pkg)
    const meta = read(join(from, 'package.json'))
    // Lockfile keys always use forward slashes, even on Windows.
    const pin = lock[dest.split(sep).join('/')]
    if (!pin || pin.dev || meta.name !== pkg || meta.version !== pin.version)
      throw Error('Missing or wrong version for ' + pkg)
    function include(dir, pattern) {
      for (const file of readdirSync(join(from, dir))) {
        if (pattern.test(file)) add(join(from, dir, file), join(dest, dir, file))
      }
    }
    include('', /^(?:package\.json|[\w.-]+\.[cm]?js|(?:license|notice|copying)(?:\.[\w-]+)?)$/i)
    if (pkg === 'ws') include('lib', /^[\w-]+\.js$/)
    if (pkg === 'koffi') {
      include('src/koffi', /^(?:index|indirect)\.c?js$/)
      include('src/koffi/src', /^static\.c?js$/)
    }
    if (pkg === koffi) {
      const bindings = readdirSync(from).filter(
        (dir) => !dir.startsWith('musl') && /^[\w-]+$/.test(dir) && existsSync(join(from, dir, 'koffi.node')),
      )
      if (bindings.length !== 1) throw Error('Expected one Koffi binary for ' + target)
      const binding = join(bindings[0], 'koffi.node')
      add(join(from, binding), join(dest, binding))
      add(join(modules, 'koffi/LICENSE.txt'), join(dest, 'LICENSE.txt'))
    }
    if (pkg === sherpa) {
      add(join(from, 'sherpa-onnx.node'), join(dest, 'sherpa-onnx.node'))
      const library = target.startsWith('darwin-')
        ? /^[\w.-]+\.dylib$/i
        : target.startsWith('win32-')
          ? /^[\w.-]+\.dll$/i
          : /^[\w.-]+\.so(?:\.\d+)*$/
      include('', library)
      if (
        !bundled.some(
          (f) =>
            f.startsWith(dest + sep) &&
            new RegExp(`(?:/|\\\\)(?:lib)?onnxruntime\\.`, 'i').test(f) &&
            library.test(f.slice(dest.length + 1)),
        )
      )
        throw Error('Missing ONNX runtime for ' + target)
    }
  }
  add(join(root, 'LICENSE'), 'LICENSE')
  add(join(root, 'docs/licenses/onnxruntime.txt'), 'LICENSE-onnxruntime.txt')
  add(join(root, 'tools/licenses/Apache-2.0.txt'), 'LICENSE-sherpa-onnx.txt')
  if (app)
    writeFileSync(
      join(app, 'package.json'),
      JSON.stringify({ name, productName, version, license, type, main }) + '\n',
    )
  return bundled
}
