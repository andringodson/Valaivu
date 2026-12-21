import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import vercel from './vercel.json' with { type: 'json' }

export default defineConfig({
  plugins: [react()],
  // config/model.json lives above the web root and is shared with the pipeline
  server: { fs: { allow: ['..'] } },
  // Preview, and so the browser tests, run under the same security policy as production
  preview: { headers: Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value])) },
  test: { include: ['src/**/*.test.ts'] },
})
