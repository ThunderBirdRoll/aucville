// FedEx sandbox occasionally returns a transient 503
// (SERVICE.UNAVAILABLE.ERROR). Retry a couple of times before giving up so a
// short outage doesn't fail checkout shipping or label generation.
export async function fedexFetch(url, options, attempts = 3) {
  let response;
  for (let i = 0; i < attempts; i++) {
    response = await fetch(url, options);
    if (response.status !== 503) return response;
    if (i < attempts - 1) {
      const wait = 1200 * (i + 1);
      console.warn(`FedEx 503 — retry ${i + 1}/${attempts - 1} in ${wait}ms: ${url}`);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return response;
}
