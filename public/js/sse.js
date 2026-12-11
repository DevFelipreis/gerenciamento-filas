function connectSse(url, onUpdate) {
  let source = null;
  let retries = 0;
  let stopped = false;

  const base = (typeof Api !== 'undefined' && Api.baseUrl) ? Api.baseUrl : '';
  const resolvedUrl = url.startsWith('http') ? url : `${base}${url}`;

  function start() {
    if (stopped) return;
    source = new EventSource(resolvedUrl);

    source.addEventListener('connected', () => { retries = 0; });
    source.addEventListener('queue_updated', () => onUpdate());

    source.onerror = () => {
      // CLOSED = servidor recusou (400/403/404): não insiste para sempre
      if (source.readyState === EventSource.CLOSED) {
        source.close();
        if (++retries > 5) return;
        setTimeout(start, Math.min(3000 * retries, 15000));
      }
      // CONNECTING = queda de rede: o navegador reconecta sozinho
    };
  }

  start();
  return () => { stopped = true; source && source.close(); };
}