import { defineConfig } from 'astro/config'
import react from '@astrojs/react'

export default defineConfig({
  site: 'https://wafermind.site',
  integrations: [react()],
  output: 'static',
  trailingSlash: 'always',
  publicDir: './.public',
  build: { format: 'directory', assets: 'bundles' },
  compressHTML: false,
  vite: {
    build: {
      assetsInlineLimit: 0,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'three-core', test: /three\.core\.min\.js$/ },
              { name: 'three-renderer', test: /three\.module\.min\.js$/ },
            ],
          },
        },
      },
    },
  },
})
