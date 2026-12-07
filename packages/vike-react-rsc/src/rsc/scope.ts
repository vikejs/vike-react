import { AsyncLocalStorage } from 'node:async_hooks'
import type { PageContext, PageContextServer } from 'vike/types'
import { noRequestContext, notInServerAction } from '../errors'
import { getPageContextInit } from '../edges/vikeRsc'
import { getServerComponentView } from '../forkPageContext'
import { getShared } from '../shared'
import '../types/PageContext'
import type { ActionRun } from './runtime'

// React and user code call server components and server actions without a pageContext argument, so they find their
// request here: a page's server components render, an action runs and builds its `outcome`, or what an action returned
// without rerender(), outside rsc(), renders, for which the page's guard() and data() didn't run
export type Scope =
  | { kind: 'page' | 'actionOutput'; pageContext: PageContext }
  | { kind: 'action'; pageContext: PageContext; outcome: ActionRun }

/** getRequestContext()'s value. TypeScript doesn't know what a +middleware adds, so it is `unknown` */
export type RequestContext = Pick<PageContextServer, 'headers' | 'cookies' | 'abortSignal'> & Record<string, unknown>

const storage = getShared('scope', () => new AsyncLocalStorage<Scope>())

export function runInScope<T>(scope: Scope, run: () => T): T {
  return storage.run(scope, run)
}

export function getPageContext(): PageContextServer {
  return readPageContext('getPageContext()')
}

/** The page's pageContext; its errors name `caller`, the function the user called */
export function readPageContext(caller: string): PageContextServer {
  return getServerComponentView(readUnforkedPageContext(caller))
}

/** The pageContext the HTML render reads, without the fork that server components see */
export function readUnforkedPageContext(caller: string): PageContextServer {
  const scope = storage.getStore()
  if (!scope) {
    throw new Error(`[vike-react-rsc] ${caller} needs a server component render, and none runs here`)
  }
  // An action runs for the request, from whichever page called it
  if (scope.kind === 'action') {
    throw new Error(
      `[vike-react-rsc] ${caller} needs a page, and a server action or a component passed to rsc() has none: call getRequestContext() from vike-react-rsc/server`,
    )
  }
  if (scope.kind === 'actionOutput') {
    throw new Error(
      `[vike-react-rsc] ${caller} needs a page, and the server components a server action returns without rerender() have none: load them with rsc(), or call getRequestContext() from vike-react-rsc/server`,
    )
  }
  return scope.pageContext as PageContextServer
}

export function getRequestContext(): RequestContext {
  const scope = storage.getStore()
  if (!scope) throw noRequestContext()
  const pageContext = scope.pageContext as PageContextServer
  // Without rscAction, which vike-react-rsc sets for itself
  const { rscAction: _, ...init } = getPageContextInit(pageContext)
  return { ...init, headers: pageContext.headers, cookies: pageContext.cookies, abortSignal: pageContext.abortSignal }
}

/** Whether server components render here, e.g. a page's, outside a server action */
export function isRenderingServerComponents(): boolean {
  const scope = storage.getStore()
  return !!scope && scope.kind !== 'action'
}

export function rerender(): void {
  const scope = storage.getStore()
  if (scope?.kind !== 'action') throw notInServerAction()
  scope.outcome.rerender = true
}
