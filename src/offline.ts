if (
  import.meta.env.PROD &&
  window.isSecureContext &&
  window.top === window &&
  !new URLSearchParams(location.search).getAll('embed').includes('1') &&
  'serviceWorker' in navigator
) {
  void navigator.serviceWorker
    .register(import.meta.env.BASE_URL + 'sw.js', { updateViaCache: 'none' })
    .catch((error) => console.warn('Offline mode unavailable', error))
}
