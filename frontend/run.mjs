import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', ...process.argv.slice(2)], {
  cwd: fileURLToPath(new URL('.',import.meta.url)), stdio: 'inherit'
})
process.exit(result.status ?? 1)
