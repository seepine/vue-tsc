import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/cli.ts', 'src/volar/typescript/index.ts'],
  format: ['cjs'],
  platform: 'node',
  exports: true,
  dts: true,
  minify: false,
  sourcemap: false,
  unbundle: true,
  outExtensions: (ctx) => {
    return {
      js: ctx.format === 'cjs' ? '.js' : '.mjs',
      dts: '.d.ts',
    }
  },
  treeshake: false,
})
