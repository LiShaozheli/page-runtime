/** Optional bearer token for file upload actions. Hosts can set localStorage['page-runtime-token']. */
export const getToken = (): string =>
  (typeof window !== 'undefined' && window.localStorage.getItem('page-runtime-token')) || '';
