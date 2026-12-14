(() => {
  const next = new URL(document.currentScript.dataset.destination, location.origin);
  if (next.origin !== location.origin) return;
  const params = new URLSearchParams(location.search);
  for (const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','gbraid','wbraid']) {
    const value = params.get(key);
    if (/^[A-Za-z0-9_.~-]{1,150}$/.test(value || '')) next.searchParams.set(key,value);
  }
  if (/^#[a-zA-Z0-9_-]{1,64}$/.test(location.hash)) next.hash = location.hash;
  location.replace(next.href);
})();
