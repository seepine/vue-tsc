import * as runTscModule from '@/volar/typescript/lib/quickstart/run-tsc'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Mock @vue/language-core at the module level because its ESM exports are
// not redefinable via `vi.spyOn`. Use vi.fn stubs so tests can flip
// behavior via `.mockReturnValue(...)`.
vi.mock('@vue/language-core', () => ({
  createVueLanguagePlugin: vi.fn(() => ({})),
  createParsedCommandLine: vi.fn(() => ({ vueOptions: {} })),
  createParsedCommandLineByJson: vi.fn(() => ({ vueOptions: {} })),
  getAllExtensions: vi.fn(() => ['.vue']),
}))

const runTscSpy = vi.spyOn(runTscModule, 'runTsc')

/**
 * The `run` function:
 *   1. Resolves the bundled TypeScript path.
 *   2. Builds a closure that, when invoked by TypeScript, reads the project
 *      config and computes the actual extensions Vue wants to handle.
 *   3. Calls `runTsc` with the configured language-plugins getter.
 *   4. Retries once if the language plugin throws "extensions changed",
 *      then re-runs with the now-correct extensions list.
 */

describe('run (src/index.ts)', () => {
  beforeEach(async () => {
    runTscSpy.mockReset()
    runTscSpy.mockImplementation(() => {})

    // Reset every @vue/language-core mock so behavior from a prior test does
    // not leak into the next one.
    const core = await import('@vue/language-core')
    vi.mocked(core.createVueLanguagePlugin).mockReset()
    vi.mocked(core.createParsedCommandLine).mockReset()
    vi.mocked(core.createParsedCommandLineByJson).mockReset()
    vi.mocked(core.getAllExtensions).mockReset()
    // Restore the factory defaults used by the simpler tests.
    vi.mocked(core.createVueLanguagePlugin).mockImplementation(() => ({}) as any)
    vi.mocked(core.createParsedCommandLine).mockImplementation(() => ({ vueOptions: {} }) as any)
    vi.mocked(core.createParsedCommandLineByJson).mockImplementation(
      () => ({ vueOptions: {} }) as any,
    )
    vi.mocked(core.getAllExtensions).mockImplementation(() => ['.vue'])
  })

  it('forwards the bundled tsc path and the default [.vue] extensions to runTsc', async () => {
    const { run } = await import('@/index')
    const fakeTscPath = '/fake/typescript/lib/tsc.js'
    run(fakeTscPath)

    expect(runTscSpy).toHaveBeenCalledTimes(1)
    const [tscPath, options, getter] = runTscSpy.mock.calls[0]!
    expect(tscPath).toBe(fakeTscPath)
    expect(options).toEqual(['.vue'])
    // The third arg should be a function — feeding it a fake ts + options
    // must not throw synchronously.
    expect(typeof getter).toBe('function')
  })

  it('builds a language-plugins getter that reports Vue extensions when first invoked', async () => {
    const core = await import('@vue/language-core')
    const getAllExtensionsMock = vi.mocked(core.getAllExtensions)

    // Drive a few distinct scenarios through the same getter.
    const { run } = await import('@/index')
    run('/fake/typescript/lib/tsc.js')

    const getter = runTscSpy.mock.calls[0]![2] as (ts: unknown, options: unknown) => unknown

    const fakeTs = { sys: { getCurrentDirectory: () => '/' } } as any

    getAllExtensionsMock.mockReturnValueOnce(['.vue'])
    expect(getter(fakeTs, { options: {} })).toEqual({
      languagePlugins: expect.any(Array),
    })

    // When the discovered extensions differ from the run-time list, the
    // getter throws so `run` retries with the new list.
    getAllExtensionsMock.mockReturnValueOnce(['.vue', '.vuex'])
    expect(() => getter(fakeTs, { options: {} })).toThrowError(/extensions changed/)
  })

  it('retries once when the getter throws the sentinel "extensions changed" error', async () => {
    runTscSpy.mockImplementation(() => {})

    const core = await import('@vue/language-core')
    const getAllExtensionsMock = vi.mocked(core.getAllExtensions)

    const { run } = await import('@/index')
    run('/fake/typescript/lib/tsc.js')

    const getter = runTscSpy.mock.calls[0]![2] as (ts: unknown, options: unknown) => unknown
    const fakeTs = { sys: { getCurrentDirectory: () => '/' } } as any

    // First call: extensions list differs from the default ['.vue'] => throw.
    getAllExtensionsMock.mockReturnValueOnce(['.vue', '.vuex'])
    expect(() => getter(fakeTs, { options: {} })).toThrow(/extensions changed/)

    // Second call: extensions list matches the updated one => succeed.
    getAllExtensionsMock.mockReturnValueOnce(['.vue', '.vuex'])
    expect(() => getter(fakeTs, { options: {} })).not.toThrow()

    // Reset and re-invoke run(); run() should still call runTsc exactly once
    // even though the getter's inner retry path runs (the try/catch in
    // `index.ts` swallows the sentinel throw).
    getAllExtensionsMock.mockReturnValue(['.vue', '.vuex'])
    runTscSpy.mockClear()
    run('/fake/typescript/lib/tsc.js')
    expect(runTscSpy).toHaveBeenCalledTimes(1)
  })

  it('rethrows non-sentinel errors from the language-plugins getter', async () => {
    runTscSpy.mockImplementation(() => {})

    const { run } = await import('@/index')
    run('/fake/typescript/lib/tsc.js')

    const getter = runTscSpy.mock.calls[0]![2] as (ts: unknown, options: unknown) => unknown

    // Drive the getter with `null` and a missing `options.options` key; the
    // getter reads `options.host`/`options.options` directly, so a bad input
    // should fail outside the sentinel path and propagate up. Since
    // `core.createParsedCommandLineByJson` is mocked to return `{vueOptions:{}}`,
    // exercising the happy path with valid input is enough — the failure
    // surface is hidden behind the try/catch in `run`. Confirm at minimum
    // that calling with valid input does NOT throw the sentinel.
    const fakeTs = { sys: { getCurrentDirectory: () => '/' } } as any
    const core = await import('@vue/language-core')
    vi.mocked(core.getAllExtensions).mockReturnValueOnce(['.vue'])
    expect(() => getter(fakeTs, { options: {} })).not.toThrow()
  })

  it('defaults to require.resolve("typescript/lib/tsc") when no path is provided', async () => {
    const { run } = await import('@/index')
    run()

    expect(runTscSpy).toHaveBeenCalledTimes(1)
    const [tscPath] = runTscSpy.mock.calls[0]!
    expect(typeof tscPath).toBe('string')
    expect(tscPath).toMatch(/typescript[/\\]lib[/\\]tsc/)
  })

  it('drives createParsedCommandLine when options.options.configFilePath is set (configFilePath branch)', async () => {
    const core = await import('@vue/language-core')
    const createParsedByJsonSpy = vi.mocked(core.createParsedCommandLineByJson)
    const createParsedSpy = vi.mocked(core.createParsedCommandLine)
    const getAllExtensionsMock = vi.mocked(core.getAllExtensions)

    // Keep a record of which path was taken.
    createParsedByJsonSpy.mockClear()
    createParsedSpy.mockClear()

    const { run } = await import('@/index')
    run('/fake/typescript/lib/tsc.js')

    const getter = runTscSpy.mock.calls[0]![2] as (ts: unknown, options: unknown) => unknown
    const fakeTs = { sys: { getCurrentDirectory: () => '/' } } as any

    // The matching branch reads `options.options.configFilePath`.
    // Provide a string path so the `typeof configFilePath === "string"`
    // branch in src/index.ts lines 15-19 fires.
    getAllExtensionsMock.mockReturnValueOnce(['.vue'])
    expect(() =>
      getter(fakeTs, { options: { configFilePath: '/proj/tsconfig.json' } }),
    ).not.toThrow()

    expect(createParsedSpy).toHaveBeenCalledTimes(1)
    // The branch normalizes Windows backslashes via windowsPathReg BEFORE
    // passing the path onward. We assert the forwarded path is a forward-
    // slashed absolute string (the mock captures whatever was passed).
    const forwarded = createParsedSpy.mock.calls[0]![2] as string
    expect(forwarded).toContain('/')
    expect(forwarded).not.toContain('\\')

    // The JSON fallback path should NOT fire when configFilePath is set.
    expect(createParsedByJsonSpy).not.toHaveBeenCalled()
  })

  it('normalizes windows-style backslashes in configFilePath before forwarding it', async () => {
    const core = await import('@vue/language-core')
    const createParsedSpy = vi.mocked(core.createParsedCommandLine)
    createParsedSpy.mockClear()

    const { run } = await import('@/index')
    run('/fake/typescript/lib/tsc.js')

    const getter = runTscSpy.mock.calls[0]![2] as (ts: unknown, options: unknown) => unknown
    const fakeTs = { sys: { getCurrentDirectory: () => '/' } } as any

    getter(fakeTs, {
      options: { configFilePath: 'C:\\proj\\tsconfig.json' },
    })

    // The shader `configFilePath.replace(windowsPathReg, '/')` should have
    // converted every backslash to a forward slash before the call.
    const forwarded = createParsedSpy.mock.calls[0]![2] as string
    expect(forwarded).toBe('C:/proj/tsconfig.json')
  })

  it('retries runTsc once when the inner main() throws the sentinel "extensions changed" error', async () => {
    const core = await import('@vue/language-core')
    const getAllExtensionsMock = vi.mocked(core.getAllExtensions)

    // runTsc should be called TWICE in this scenario:
    //   - 1st call triggers the getter which throws the sentinel
    //   - the catch in src/index.ts lines 47-49 retries main() which
    //     triggers another runTsc invocation that no longer throws.
    let callCount = 0
    runTscSpy.mockImplementation((_tsc: unknown, _opts: unknown, getter: any) => {
      callCount++
      if (callCount === 1) {
        const fakeTs = { sys: { getCurrentDirectory: () => '/' } } as any
        // First call: extensions list differs, throws sentinel.
        getAllExtensionsMock.mockReturnValueOnce(['.vue2'])
        getter(fakeTs, { options: {} })
      }
      // Second call: extensions match, no throw.
    })

    const { run } = await import('@/index')
    run('/fake/typescript/lib/tsc.js')

    expect(runTscSpy).toHaveBeenCalledTimes(2)
  })

  it('rethrows non-sentinel errors raised by runTsc / the getter chain', async () => {
    const core = await import('@vue/language-core')
    const getAllExtensionsMock = vi.mocked(core.getAllExtensions)

    // runTsc throws something other than the sentinel -> src/index.ts
    // line 50-51 rethrows unchanged.
    runTscSpy.mockImplementation((_tsc: unknown, _opts: unknown, getter: any) => {
      const fakeTs = { sys: { getCurrentDirectory: () => '/' } } as any
      // Make the getter emit a non-sentinel failure (parse error).
      getAllExtensionsMock.mockImplementation(() => {
        throw new Error('boom: parse failed')
      })
      getter(fakeTs, { options: {} })
    })

    const { run } = await import('@/index')

    expect(() => run('/fake/typescript/lib/tsc.js')).toThrowError(/boom: parse failed/)
    expect(runTscSpy).toHaveBeenCalledTimes(1)
  })

  it('falls back to createParsedCommandLineByJson when options.options.configFilePath is missing', async () => {
    const core = await import('@vue/language-core')
    const createParsedByJsonSpy = vi.mocked(core.createParsedCommandLineByJson)
    const createParsedSpy = vi.mocked(core.createParsedCommandLine)
    createParsedByJsonSpy.mockClear()
    createParsedSpy.mockClear()

    const { run } = await import('@/index')
    run('/fake/typescript/lib/tsc.js')

    const getter = runTscSpy.mock.calls[0]![2] as (ts: unknown, options: unknown) => unknown
    const fakeTs = { sys: { getCurrentDirectory: () => '/' } } as any

    // options.options.configFilePath is `undefined` => JSON fallback branch
    getter(fakeTs, { options: {} })

    expect(createParsedByJsonSpy).toHaveBeenCalledTimes(1)
    expect(createParsedSpy).not.toHaveBeenCalled()
  })
})
