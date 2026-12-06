import type { Plugin } from 'vite'
import { getComponentConfigs, isClientDefault } from './componentConfigs'
import { getFileName, isAppFile, startsWithDirective } from './parse'

/** Reject a module-level "use server" directive on an app file configured as Page, Layout, Wrapper or Loading. */
export function noServerFunctionComponents(): Plugin {
  return {
    name: 'vike-react-rsc:no-server-function-components',
    enforce: 'pre',
    async transform(code, id) {
      if (!isAppFile(id) || this.environment.name === 'ssr') return
      if (!(await getComponentConfigs(this))(id) || !(await startsWithDirective(code, id, 'use server'))) return
      const file = getFileName(id, this.environment.config.root)
      const fix = isClientDefault() ? 'start it with "use server component" instead' : 'remove "use server"'
      this.error(
        `${file} starts with "use server", which makes its exports server functions that any browser can call, not components: ${fix}`,
      )
    },
  }
}
