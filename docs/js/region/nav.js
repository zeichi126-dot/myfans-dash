import { esc } from "../format.js";

export function withParams(query, patch) {
  const next = new URLSearchParams(query || "");
  for (const [key, value] of Object.entries(patch)) {
    if (value == null || value === "") next.delete(key);
    else next.set(key, String(value));
  }
  return next;
}

export function sortHead(tab, label, key, sort, dir, query, ctx, numeric = true) {
  const active = sort === key;
  const nextDir = active && dir === "desc" ? "asc" : "desc";
  const href = ctx.href(tab, withParams(query, { sort: key, dir: nextDir, page: "" }));
  const arrow = active ? (dir === "asc" ? "↑" : "↓") : "";
  return `<th class="${numeric ? "num" : ""}${active ? " is-sort" : ""}"><a href="${esc(href)}">${esc(label)}<span class="arrow">${arrow}</span></a></th>`;
}

export function pager(tab, page, pages, query, ctx) {
  const link = (target, text, enabled) => {
    if (!enabled) return `<span class="is-off">${esc(text)}</span>`;
    const params = withParams(query, { page: target <= 1 ? "" : String(target) });
    return `<a href="${esc(ctx.href(tab, params))}">${esc(text)}</a>`;
  };
  const buttons = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(pages, page + 2);
  if (start > 1) buttons.push(link(1, "1", true));
  for (let i = start; i <= end; i += 1) {
    if (i === page) buttons.push(`<span class="is-current">${i}</span>`);
    else buttons.push(link(i, String(i), true));
  }
  if (end < pages) buttons.push(link(pages, String(pages), true));
  return `<nav class="pager" aria-label="ページ">${link(page - 1, "前へ", page > 1)}${buttons.join("")}${link(page + 1, "次へ", page < pages)}</nav>`;
}

const tokens = new Map();

export function watchFilters(el, ctx, tab) {
  const token = {};
  tokens.set(tab, token);
  let timer = 0;
  let composing = false;
  const commit = () => {
    if (tokens.get(tab) !== token) return;
    const next = ctx.readQuery();
    for (const node of el.querySelectorAll("[data-filter]")) {
      const value = node.value.trim();
      if (value) next.set(node.dataset.filter, value);
      else next.delete(node.dataset.filter);
    }
    next.delete("page");
    ctx.go(tab, next, { replace: true });
  };
  el.querySelectorAll("[data-filter]").forEach((node) => {
    if (node.tagName === "SELECT") {
      node.addEventListener("change", commit);
      return;
    }
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(commit, 200);
    };
    node.addEventListener("compositionstart", () => { composing = true; });
    node.addEventListener("compositionend", () => { composing = false; schedule(); });
    node.addEventListener("input", () => { if (!composing) schedule(); });
  });
}
