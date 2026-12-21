import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // config/model.json lives above the web root and is shared with the pipeline
  server: { fs: { allow: ['..'] } },
  test: { include: ['src/**/*.test.ts'] },
})
