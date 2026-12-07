import { Component, use, type ReactNode } from 'react'
import type { RootOptions } from 'react-dom/client'
import { getAbort } from '../abort'
import { REDIRECT_META_ATTRIBUTE } from '../protocol'
import { endNavigation, followRedirect, type RedirectHistory } from './navigation'
import { isThrownByRscOutput } from './rsc'

type CaughtErrorInfo = Parameters<NonNullable<RootOptions['onCaughtError']>>[1]
// `redirectHistory`: that of the call whose answer sent the children, as for its own redirect
type Props = { children: ReactNode; redirectHistory: RedirectHistory }
type State = { children?: ReactNode; redirectTo?: string; isFromRscOutput?: boolean; thrown?: object }

/** Leaves for the target of a `throw redirect()` that a server component threw after the response started: in the
 * HTML's Suspense boundaries, a navigation's Flight, an rsc() load or an action's rerender() */
export class AbortBoundary extends Component<Props, State> {
  state: State = {}

  // Another tree to show: the last one's redirect doesn't apply to it
  static getDerivedStateFromProps({ children }: Props, state: State): State | null {
    return children === state.children ? null : { children, redirectTo: undefined }
  }

  static getDerivedStateFromError(error: unknown): State {
    const abort = getAbort(error)
    // A `throw render()`: Vike's client router can't show the error page from here
    if (!abort || !('redirect' in abort)) throw error
    return { redirectTo: abort.redirect.url, isFromRscOutput: isThrownByRscOutput(error), thrown: error as object }
  }

  render(): ReactNode {
    const { redirectTo, isFromRscOutput, thrown } = this.state
    // An rsc() output loads on its own, even inside what the answer sent
    return redirectTo ? (
      <Redirect thrown={thrown!} url={redirectTo} history={isFromRscOutput ? 'replace' : this.props.redirectHistory} />
    ) : (
      this.props.children
    )
  }
}

// AbortBoundary catches only the redirects it follows. An error boundary of the app may catch a redirect instead, which
// keeps the browser on the page, so we log a hint. We log other caught errors only when the user set no onCaughtError:
// theirs replaces our logging, as it replaces React's in vike-react. The user's onCaughtError then gets every error.
export function onCaughtError(
  error: unknown,
  componentStackToLog: string | undefined,
  errorInfo: CaughtErrorInfo,
  userOnCaughtError: RootOptions['onCaughtError'],
): void {
  if (!(errorInfo.errorBoundary instanceof AbortBoundary)) {
    const logged = componentStackToLog ? [error, componentStackToLog] : [error]
    const abort = getAbort(error)
    if (abort && 'redirect' in abort) {
      const hint =
        '[vike-react-rsc] An error boundary caught a throw redirect(), so the browser stays on the page: throw it outside that boundary, or in guard() or data()'
      unlessHtmlRedirects(() => console.error(hint, ...logged))
    } else if (!userOnCaughtError) {
      console.error(...logged)
    }
  }
  userOnCaughtError?.(error, errorInfo)
}

// One per thrown redirect: React renders the boundary again each time it retries the update that threw it
const leaving = new WeakMap<object, Promise<never>>()

function Redirect({ thrown, url, history }: { thrown: object; url: string; history: RedirectHistory }): ReactNode {
  if (!leaving.has(thrown)) {
    // Vike starts the target's navigation once the one showing this page ends
    endNavigation()
    // Replaces the page in history, as an HTTP redirect does, unless a server action's answer sent what threw it
    unlessHtmlRedirects(() => void followRedirect(url, history))
    leaving.set(thrown, new Promise(() => {}))
  }
  // No Suspense boundary is above, so the update that threw never commits: the page stays shown until the target renders
  return use(leaving.get(thrown)!)
}

// The HTML's redirect meta makes the browser load the target itself
function unlessHtmlRedirects(run: () => void): void {
  const check = () => {
    if (!document.querySelector(`meta[${REDIRECT_META_ATTRIBUTE}]`)) run()
  }
  // The meta comes after the error in the HTML
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', check, { once: true })
    return
  }
  check()
}
