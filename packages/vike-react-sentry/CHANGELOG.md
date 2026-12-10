## [0.2.1](https://github.com/vikejs/vike-react/compare/vike-react-sentry@0.2.0...vike-react-sentry@0.2.1) (2026-12-10)


### Bug Fixes

* omit query parameters from vike.url in Sentry hook traces ([#259](https://github.com/vikejs/vike-react/issues/259)) ([8b06482](https://github.com/vikejs/vike-react/commit/8b064826e4ca619566b5e99c8bba424206f22500))
* scope `getPageContext()` in `+onAfterRenderClient` to its synchronous code (vikejs/vike[#3759](https://github.com/vikejs/vike-react/issues/3759)) ([#248](https://github.com/vikejs/vike-react/issues/248)) ([63bf285](https://github.com/vikejs/vike-react/commit/63bf2853042c97d7a548c1c3054810d3e7143915))


### BREAKING CHANGES

* Update Vike to `0.4.271` or above.



# 0.2.0 (2026-11-26)


### Bug Fixes

* make Session Replay opt-in ([#250](https://github.com/vikejs/vike-react/issues/250)) ([58aafd2](https://github.com/vikejs/vike-react/commit/58aafd22fda3370e0c768d9a0e07122d20c26d29))
* send server hook errors with the hook's name and file again ([#251](https://github.com/vikejs/vike-react/issues/251)) ([c5246e6](https://github.com/vikejs/vike-react/commit/c5246e6bd2a4b3ac53d47cbd5792fb24ee2bc934))
* stop vike-react-sentry from flooding Sentry on prefetch, reporting redirects as errors and requiring a DSN at build ([#243](https://github.com/vikejs/vike-react/issues/243)) ([9bb810e](https://github.com/vikejs/vike-react/commit/9bb810e802baa93858792e1d1b88b924464f5fd8))



# Changelog

## 0.1.0

Initial release.
