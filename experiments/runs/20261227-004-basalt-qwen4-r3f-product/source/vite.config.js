import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Windows + DSH sandbox: the sandbox marks the workspace tree as Low integrity,
// so esbuild.exe (inside node_modules) runs as Low and cannot delete the temp
// file handed off via %TEMP% (Medium integrity). Transforms >1 MiB (e.g. the
// Three.js chunk) then fail with:
//   [vite:esbuild-transpile] remove %TEMP%\esbuild-<hex>: Access is denied
// Fix: keep esbuild's temp dir inside the workspace (same integrity domain).
// esbuild builds temp paths with os.tmpdir(), which reads TEMP/TMP dynamically.
// Ref: deepseek-ai/deepseek-harness discussions #11973 and #10379.
if (process.platform === 'win32') {
  const tmpDir = fileURLToPath(new URL('./.tmp', import.meta.url))
  mkdirSync(tmpDir, { recursive: true })
  process.env.TEMP = tmpDir
  process.env.TMP = tmpDir
}

export default defineConfig({
  plugins: [react()],
})
