// Download only on explicit request. Never extract an unverified model.
import { mkdirSync, mkdtempSync, createReadStream, renameSync, rmSync } from 'node:fs'
import { join, resolve, basename, dirname } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { defaultModel, modelFiles, modelName, modelSha256, voiceHome } from '../desktop/speech.mjs'

// Windows ships several tars (bsdtar, GNU tar from bundled git). GNU tar
// parses a drive colon in -f as a remote host, so extract by a relative
// name from inside the directory. Absolute -C directories are safe.
function extract(file, into) {
  execFileSync('tar', ['-xjf', basename(file), '-C', into], { cwd: dirname(file), stdio: 'pipe' })
}

if (modelFiles()) {
  console.log('本地语音包已就绪', defaultModel)
  process.exit(0)
}
mkdirSync(voiceHome, { recursive: true })
const temp = mkdtempSync(join(voiceHome, 'download-'))
try {
  const file = process.argv[2] ? resolve(process.argv[2]) : join(temp, 'speech.tar.bz2')
  if (!process.argv[2]) {
    execFileSync(
      'curl',
      [
        '-fL',
        '--retry',
        '3',
        '--retry-all-errors',
        '--proto',
        '=https',
        '--proto-redir',
        '=https',
        'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/' + modelName + '.tar.bz2',
        '-o',
        file,
      ],
      { stdio: 'inherit' },
    )
  }
  const hash = createHash('sha256')
  for await (const data of createReadStream(file)) hash.update(data)
  if (hash.digest('hex') !== modelSha256) throw Error('语音模型校验失败')
  extract(file, temp)
  const dir = join(temp, modelName)
  if (!modelFiles(dir)) throw Error('语音包缺少必要文件')
  renameSync(dir, defaultModel)
  console.log('语音包安装完成', defaultModel)
} finally {
  rmSync(temp, { recursive: true, force: true })
}
