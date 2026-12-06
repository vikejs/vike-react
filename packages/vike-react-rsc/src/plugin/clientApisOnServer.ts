import type { ESTree, Plugin } from 'vite'
import { getComponentConfigs, isClientDefault } from './componentConfigs'
import { describeServerComponentImport, getBuildImporters, getDevImporters } from './diagnostics'
import { getDirectives, getFile, getFileName, isAppFile, isModuleFile, parseCompiled } from './parse'
import { findServerComponentImport, getModule, type Context } from './serverComponentImports'

const clientApis: string[] = [
  'Component',
  'PureComponent',
  'addTransitionType',
  'createContext',
  'startTransition',
  'useActionState',
  'useContext',
  'useDeferredValue',
  'useEffect',
  'useEffectEvent',
  'useImperativeHandle',
  'useInsertionEffect',
  'useLayoutEffect',
  'useOptimistic',
  'useReducer',
  'useRef',
  'useState',
  'useSyncExternalStore',
  'useTransition',
]

/** Warn when an app's server file imports or re-exports a React client API by name from "react". Dev warns as the file
 * loads. Build import chains stop at the first configured Page, Layout, Wrapper or Loading on each path. Under
 * components: 'client', the warning names the imported server component when one makes the file run on the server. */
export function clientApisOnServer(): Plugin {
  // The React client APIs of each server file the rsc build loads
  const clientApiUses = new Map<string, string[]>()
  // plugin-rsc builds the rsc env twice, first to find the client references: both load the same files
  let warned: string | undefined
  return {
    name: 'vike-react-rsc:client-apis-on-server',
    // After placement, which starts a client Page, Layout, Wrapper or Loading with "use client", and before plugin-rsc
    // replaces a "use client" file with its client references
    enforce: 'pre',
    async transform(code, id) {
      if (!isAppFile(id) || this.environment.name !== 'rsc' || !code.includes('react')) return
      // Without the imports that only types use
      const program = await parseCompiled(code, id, this.environment.getTopLevelConfig())
      if (getDirectives(program).includes('use client')) return
      const apis = getClientApis(program)
      if (apis.length === 0) return
      const { environment } = this
      // The build knows every importer once it has loaded all modules
      if (environment.mode !== 'dev') {
        clientApiUses.set(id, apis)
        return
      }
      const getComponentConfig = await getComponentConfigs(this)
      const chains = getShortestImportChains(id, getComponentConfig, getDevImporters(environment))
      this.warn(await getClientApiWarning(id, apis, chains, this))
    },
    async buildEnd() {
      if (this.environment.name !== 'rsc' || clientApiUses.size === 0) return
      const getComponentConfig = await getComponentConfigs(this)
      const warnings = await Promise.all(
        [...clientApiUses].map(([id, apis]) => {
          const chains = getShortestImportChains(id, getComponentConfig, getBuildImporters(this))
          return getClientApiWarning(id, apis, chains, this)
        }),
      )
      const warning = warnings.join('\n')
      if (warning !== warned) this.warn((warned = warning))
    },
  }
}

// The shortest way from `id` up its importers to each Page, Layout, Wrapper or Loading, or to a file the app's code doesn't
// import. Each file once: the ways up a file that many others share multiply with every level of them.
function getShortestImportChains(
  id: string,
  isComponent: (id: string) => unknown,
  getImporters: (id: string) => string[],
): string[][] {
  const chains: string[][] = []
  const visited = new Set([id])
  const queue = [[id]]
  for (const chain of queue) {
    const file = chain.at(-1)!
    const importers = isComponent(file)
      ? []
      : getImporters(file).filter((importer) => isModuleFile(importer) && !chain.includes(importer))
    if (importers.length === 0) chains.push(chain)
    for (const importer of importers) {
      if (visited.has(importer)) continue
      visited.add(importer)
      queue.push([...chain, importer])
    }
  }
  // Files that import only each other have no top
  return chains.length > 0 ? chains : [[id]]
}

function getClientApis(program: ESTree.Program): string[] {
  const apis = new Set<string>()
  const addApi = (name: ESTree.Node) => {
    if (name.type === 'Identifier' && clientApis.includes(name.name)) apis.add(name.name)
  }
  for (const statement of program.body) {
    if (statement.type === 'ExportNamedDeclaration' && statement.source?.value === 'react')
      statement.specifiers.forEach(({ local }) => addApi(local))
    if (statement.type !== 'ImportDeclaration' || statement.source.value !== 'react') continue
    for (const specifier of statement.specifiers) {
      if (specifier.type === 'ImportSpecifier') addApi(specifier.imported)
    }
  }
  return [...apis]
}

// The fix, and why the file runs on the server: the server component it imports, or else the way up its importers to each page
async function getClientApiWarning(id: string, apis: string[], chains: string[][], context: Context): Promise<string> {
  const { root } = context.environment.config
  const uses = apis.map((api) => (api === 'Component' || api === 'PureComponent' ? api : `${api}()`)).join(', ')
  const runsOnServer = `${getFileName(id, root)} uses ${uses} from react, which React's build for server components lacks, but a client component can use, also when SSR renders it on the server`
  // Under components: 'client', a file without a directive that imports a server component runs on the server for it, and a "use client" file can't import one
  const walk = (file: string) => getModule(context, file)
  const { serverComponentImport } =
    isClientDefault() && (await walk(getFile(id))).directives.length === 0
      ? await findServerComponentImport(getFile(id), walk)
      : {}
  if (serverComponentImport) {
    const { serverComponent, through, removeDirective } = describeServerComponentImport(
      serverComponentImport.map((file) => getFileName(file, root)),
    )
    const warning = `${runsOnServer}, as it imports the server component ${serverComponent}${through}: move the code that uses ${uses} into a "use client" component`
    const ancestors = [...new Set(chains.flatMap((chain) => chain.slice(1)))]
    for (const file of ancestors) {
      if ((await walk(getFile(file))).directives.includes('use server component')) return warning
    }
    return warning + removeDirective
  }
  const warnings = chains.map(([, ...importers]) => {
    const [importer, ...between] = importers.map((file) => getFileName(file, root)).reverse()
    const through = between.length > 0 ? ` through ${between.join(', ')}` : ''
    return `${runsOnServer}${importer ? `, as ${importer} imports it${through}` : ''}: move the code that uses ${uses} into a "use client" file`
  })
  return [...new Set(warnings)].join('\n')
}
