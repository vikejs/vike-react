import { handleErrorExternal } from 'vike/client/router'
import { getAbort, toVikeAbort } from '../abort'
import { markLogged } from '../edges/vikeClient'
import { endNavigation, getCurrentPageContext, isNavigationWaiting } from './navigation'
import { remountOnNextShow } from './root'

/** The React root's: an error React throws while rendering goes to the navigation showing the page, as in vike-react, or else to Vike's handleErrorExternal() */
export function onUncaughtError(error: unknown, componentStackToLog: string | undefined): void {
  // React unmounted Root, or never mounted it when hydrating threw: the next page, e.g. the error page, mounts it again
  remountOnNextShow()
  const abort = getAbort(error)
  // A server component's `throw render()`: Vike answers it, unlogged, as on the server
  if (!abort) {
    console.error(...(componentStackToLog ? [error, componentStackToLog] : [error]))
    markLogged(error)
  }
  const thrown = abort ? toVikeAbort(abort) : error
  if (isNavigationWaiting()) return endNavigation(thrown)
  void handleErrorExternal(thrown, { pageContext: getCurrentPageContext() })
}
