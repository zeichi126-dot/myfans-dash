let listener = () => {};

export function startRouter(onChange) {
  listener = onChange;
  window.addEventListener("hashchange", () => listener());
}

export function parseRoute(datasetIds) {
  const raw = location.hash.startsWith("#") ? location.hash.slice(1) : "";
  const queryAt = raw.indexOf("?");
  const pathEncoded = queryAt >= 0 ? raw.slice(0, queryAt) : raw;
  let path = pathEncoded;
  try {
    path = decodeURIComponent(pathEncoded);
  } catch {
    path = pathEncoded;
  }
  const query = new URLSearchParams(queryAt >= 0 ? raw.slice(queryAt + 1) : "");
  const bits = path.split("/").filter(Boolean);
  const fallback = datasetIds[0] || "";
  if (bits.length >= 2 && datasetIds.includes(bits[0])) {
    return { datasetId: bits[0], tab: bits[1], query };
  }
  if (bits.length === 1 && datasetIds.includes(bits[0])) {
    return { datasetId: bits[0], tab: "overview", query };
  }
  return { datasetId: fallback, tab: bits[0] || "overview", query };
}

export function routeHash(datasetId, tab, query, datasetIds) {
  const params = new URLSearchParams(query || "");
  for (const [key, value] of [...params.entries()]) {
    if (value == null || value === "") params.delete(key);
  }
  const qs = params.toString();
  const suffix = qs ? `?${qs}` : "";
  if (!datasetIds || datasetIds.length <= 1) return `#${tab}${suffix}`;
  return `#${datasetId}/${tab}${suffix}`;
}

export function go(datasetId, tab, query, datasetIds, { replace = false } = {}) {
  const next = routeHash(datasetId, tab, query, datasetIds);
  if (location.hash === next) return;
  if (replace) {
    history.replaceState(null, "", next);
    listener();
    return;
  }
  location.hash = next;
}
