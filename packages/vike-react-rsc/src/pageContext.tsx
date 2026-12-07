import { createContext, useContext, type ReactElement, type ReactNode } from 'react'
import type { PageContext, PageContextServer } from 'vike/types'
import { getShared } from './shared'

// Every client component renders inside PageContextProvider: the browser's Root, the HTML render and Head
const Context = getShared('pageContext', () => createContext<PageContext>(undefined!))

export function PageContextProvider({
  pageContext,
  children,
}: { pageContext: PageContext; children: ReactNode }): ReactElement {
  return <Context value={pageContext}>{children}</Context>
}

/** The pageContext, in any component */
export function usePageContext(): PageContext {
  return useContext(Context)
}

/** The pageContext, in a server component */
export function getPageContext(): PageContextServer {
  throw new Error(
    '[vike-react-rsc] getPageContext() is for server components: call usePageContext() in a client component',
  )
}
