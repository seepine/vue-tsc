export * from './lib/common'
export * from './lib/node/decorate-program'
export * from './lib/node/proxy-create-program'

import type { VirtualCode } from '@volar/language-core'
import type * as ts from 'typescript'

export interface TypeScriptServiceScript {
  code: VirtualCode
  extension: '.ts' | '.js' | '.mts' | '.mjs' | '.cjs' | '.cts' | '.d.ts' | string
  scriptKind: ts.ScriptKind
  /** See #188 */
  preventLeadingOffset?: boolean
}
