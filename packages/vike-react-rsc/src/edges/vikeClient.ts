// What the browser relies on in Vike beyond its public API, until Vike has its own: private names (https://github.com/nitedani/vike-react-rsc/issues/48)

export {
  createPageContextFromServer_experimentalRSC as createPageContextFromServer,
  readPageContextJson,
} from 'vike/__internal/client'

/** Vike renders its error page for `error` without logging it again */
export function markLogged(error: unknown): void {
  if (error instanceof Error && Object.isExtensible(error)) Object.assign(error, { isAlreadyLogged: true })
}
