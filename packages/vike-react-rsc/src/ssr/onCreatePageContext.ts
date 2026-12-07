import type { PageContextServer } from 'vike/types'
import { skipGuardAndData } from '../edges/vikeServer'
import { rendersFlight } from '../serverComponentFlags'
import { getRsc } from './bridge'
import { createCookies } from './cookies'

export async function onCreatePageContext(pageContext: PageContextServer): Promise<void> {
  pageContext.cookies = createCookies(pageContext)
  const call = pageContext.rscAction
  await call?.run(pageContext)
  if (call?.skipsGuardAndData) skipGuardAndData(pageContext)
  // A server action's answer renders the page itself: Vike would otherwise send this Flight along with rerender()'s values
  if (call?.answersWithFlight) return
  const { runtime, pageContext: rscPageContext } = getRsc(pageContext)
  // The rsc env's pageContext: only its config has `components`, and under ssr: false the server env doesn't load the page's files
  if (rendersFlight(rscPageContext)) pageContext.rscPayload = runtime.pagePayload(rscPageContext)
  // Rendered without a Flight: only what a form submitted before hydration returned, for useActionState()
  else if (call?.kind === 'form') pageContext.rscPayload = runtime.formStatePayload(rscPageContext)
}
