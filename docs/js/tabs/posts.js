import {
  BOMB_TYPES,
  FORM_ORDER,
  PAGE_SIZE,
  asList,
  bombShort,
  extractUrls,
  filterUnits,
  parsePromos,
  readPostFilters,
  serviceCounts,
  sortUnits,
  splitWs,
} from "../domain.js";
import { clip, esc, fmt, shortDest, xPostUrl, xUserUrl } from "../format.js";
import { badge, ext, formBadge, selectOptions } from "../ui.js";

const openIds = new Set();
let epoch = 0;
let timer = 0;
let composing = false;

export function invalidatePosts() {
  epoch += 1;
  clearTimeout(timer);
}

function withParams(query, patch) {
  const next = new URLSearchParams(query);
  for (const [key, value] of Object.entries(patch)) {
    if (value == null || value === "") next.delete(key);
    else next.set(key, String(value));
  }
  return next;
}

function commit(el, ctx) {
  const next = ctx.readQuery();
  for (const node of el.querySelectorAll("[data-filter]")) {
    const value = node.value.trim();
    if (value) next.set(node.dataset.filter, value);
    else next.delete(node.dataset.filter);
  }
  next.delete("page");
  ctx.go("posts", next, { replace: true });
}

function detail(unit) {
  const urls = extractUrls(unit.dest);
  const dest = urls.length
    ? urls.map((url) => `<div>${ext(url, url)}</div>`).join("")
    : `<div class="block-body">${esc(unit.dest || "—")}</div>`;
  const metrics = [
    ["フォロワー", fmt(unit.followers)],
    ["経過", `${fmt(unit.age_h, 1)} h`],
    ["ブックマーク", fmt(unit.bookmarks)],
    ["リプライ", fmt(unit.replies)],
    ["引用", fmt(unit.quotes)],
    ["いいね/表示", fmt(unit.like_imp, 3)],
    ["RT/いいね", fmt(unit.rt_like, 3)],
    ["ブクマ/いいね", fmt(unit.bm_like, 3)],
    ["メディア", unit.media || "—"],
    ["動画の長さ", unit.vdur == null || unit.vdur === "" ? "—" : `${fmt(unit.vdur)} 秒`],
    ["初観測", unit.first_seen || "—"],
    ["計測", unit.g_minutes == null || unit.g_minutes === "" ? "—" : `${fmt(unit.g_minutes)} 分で表示 ${fmt(unit.g_imps)}`],
    ["種別", unit.bomb || "—"],
    ["ハッシュタグ", unit.hashtags || "—"],
  ];
  const blocks = [
    ["本文", unit.text],
    ["宣伝リプ", unit.reply_text],
  ];
  return `<div class="metrics">${metrics.map(([label, value]) => `<div><span>${esc(label)}</span><b>${esc(value)}</b></div>`).join("")}</div>
    ${blocks.map(([label, value]) => `<div class="block-label">${esc(label)}</div><div class="block-body">${esc(value || "—")}</div>`).join("")}
    <div class="block-label">リンク先</div>${dest}`;
}

function promoCell(unit) {
  const promos = parsePromos(unit).filter((promo) => promo.account || promo.url);
  if (!promos.length) return "—";
  return promos.map((promo) => {
    const label = promo.account || promo.role || "リプ";
    const link = promo.url ? ext(promo.url, label) : esc(label);
    const lag = promo.lag == null ? "" : `<span class="lag">${esc(fmt(promo.lag, 1))}分</span>`;
    return `<span class="promo">${badge(promo.role || "?", promo.role === "B" ? "gold" : "sage")}${link}${lag}</span>`;
  }).join("");
}

function destCell(unit) {
  const services = splitWs(unit.services).map((service) => badge(service, service === "直リンク" ? "slate" : "sky")).join(" ");
  const urls = extractUrls(unit.dest);
  const dest = urls.length
    ? urls.slice(0, 2).map((url) => `<div>${ext(url, shortDest(url))}</div>`).join("")
    : `<div class="faint">${esc(clip(unit.dest || "未取得", 28))}</div>`;
  return `${services ? `<div class="service-line">${services}</div>` : ""}${dest}`;
}

function sortHead(label, key, filters, query, ctx, numeric) {
  const active = filters.sort === key;
  const nextDir = active && filters.dir === "desc" ? "asc" : "desc";
  const arrow = active ? (filters.dir === "asc" ? "↑" : "↓") : "";
  const href = ctx.href("posts", withParams(query, { sort: key, dir: nextDir, page: "" }));
  const aria = active ? ` aria-sort="${filters.dir === "asc" ? "ascending" : "descending"}"` : "";
  return `<th class="${numeric ? "num" : ""}${active ? " is-sort" : ""}"${aria}><a href="${esc(href)}">${esc(label)}<span class="arrow">${arrow}</span></a></th>`;
}

function pager(page, pages, query, ctx) {
  const link = (target, text, enabled) => {
    if (!enabled) return `<span class="is-off">${esc(text)}</span>`;
    const params = withParams(query, { page: target <= 1 ? "" : String(target) });
    return `<a href="${esc(ctx.href("posts", params))}">${esc(text)}</a>`;
  };
  const buttons = [];
  const windowStart = Math.max(1, page - 2);
  const windowEnd = Math.min(pages, page + 2);
  if (windowStart > 1) buttons.push(link(1, "1", true));
  for (let i = windowStart; i <= windowEnd; i += 1) {
    if (i === page) buttons.push(`<span class="is-current">${i}</span>`);
    else buttons.push(link(i, String(i), true));
  }
  if (windowEnd < pages) buttons.push(link(pages, String(pages), true));
  return `<nav class="pager" aria-label="ページ">${link(page - 1, "前へ", page > 1)}${buttons.join("")}${link(page + 1, "次へ", page < pages)}</nav>`;
}

export const posts = {
  id: "posts",
  label: "投稿一覧",
  count: (ds) => asList(ds.units).length,
  render(el, ctx) {
    const units = asList(ctx.dataset.units);
    const filters = readPostFilters(ctx.query);
    const rows = sortUnits(filterUnits(units, filters), filters.sort, filters.dir);
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    const page = Math.min(filters.page, pages);
    const start = (page - 1) * PAGE_SIZE;
    const view = rows.slice(start, start + PAGE_SIZE);
    const forms = [...FORM_ORDER.filter((form) => units.some((unit) => unit.form === form)), ...new Set(units.map((unit) => unit.form).filter((form) => form && !FORM_ORDER.includes(form)))];
    const services = serviceCounts(units).map((row) => row.service).filter((service) => service !== "（なし）");
    const extraBombs = [...new Set(units.map((unit) => String(unit.bomb ?? "").trim()).filter(Boolean))].filter((type) => !BOMB_TYPES.includes(type));
    const bombOptions = [
      { value: "any", label: "いいね爆の疑い" },
      { value: "none", label: "疑いなし" },
      ...BOMB_TYPES.map((type) => ({ value: type, label: type })),
      ...extraBombs.map((type) => ({ value: type, label: type })),
    ];
    const filtered = Boolean(filters.q || filters.form || filters.service || filters.bomb || filters.min || filters.b);
    const from = rows.length ? start + 1 : 0;
    const to = start + view.length;
    const head = [
      sortHead("日時", "created", filters, ctx.query, ctx, false),
      "<th>形式</th>",
      "<th>投稿</th>",
      sortHead("表示", "imps", filters, ctx.query, ctx, true),
      sortHead("表示/h", "imps_per_h", filters, ctx.query, ctx, true),
      sortHead("伸び", "g_imps", filters, ctx.query, ctx, true),
      sortHead("いいね", "likes", filters, ctx.query, ctx, true),
      sortHead("RT", "rts", filters, ctx.query, ctx, true),
      "<th>宣伝</th>",
      "<th>クリエイター</th>",
      "<th>リンク</th>",
      "<th></th>",
    ].join("");
    const body = view.map((unit) => {
      const open = openIds.has(String(unit.id));
      const accountUrl = xUserUrl(unit.account);
      const postUrl = safeUrlOr(unit.url, xPostUrl(unit.id));
      const creator = String(unit.creator ?? "").trim();
      return `<tr class="${open ? "is-open" : ""}" data-id="${esc(unit.id)}">
        <td class="nowrap">${esc(unit.jst || "")}</td>
        <td>${formBadge(unit.form)}${unit.bomb ? `<div class="mt" title="${esc(unit.bomb)}">${badge(bombShort(unit.bomb), "coral")}</div>` : ""}</td>
        <td><div class="who">${accountUrl ? ext(accountUrl, unit.account) : esc(unit.account || "—")}</div><div class="sub">${postUrl ? ext(postUrl, "投稿") : "—"} <span class="faint">${esc(fmt(unit.followers))}</span></div></td>
        <td class="num">${fmt(unit.imps)}</td>
        <td class="num">${fmt(unit.imps_per_h, 1)}</td>
        <td class="num" title="観測区間の表示増分">${fmt(unit.g_imps)}</td>
        <td class="num">${fmt(unit.likes)}</td>
        <td class="num">${fmt(unit.rts)}</td>
        <td class="promo-cell">${promoCell(unit)}</td>
        <td class="clip" title="${esc(creator)}">${esc(creator || "—")}</td>
        <td>${destCell(unit)}</td>
        <td><button type="button" class="ghost" data-open="${esc(unit.id)}" aria-expanded="${open ? "true" : "false"}">${open ? "閉じる" : "詳細"}</button></td>
      </tr>${open ? `<tr class="detail"><td colspan="12">${detail(unit)}</td></tr>` : ""}`;
    }).join("");

    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">全 ${esc(fmt(units.length))} 件</p>
          <h1>投稿一覧</h1>
          <p class="lede">新しい順が初期です。表示は ${PAGE_SIZE} 件ずつで、件数は絞り込み後も省略しません。</p>
        </div>
      </header>
      <div class="filters">
        <input id="q" data-filter="q" type="search" placeholder="アカウント・本文・クリエイター・B垢" value="${esc(filters.q)}" autocomplete="off" spellcheck="false">
        <select data-filter="form" aria-label="形式">${selectOptions(forms, filters.form, "形式")}</select>
        <select data-filter="service" aria-label="リンク">${selectOptions(services, filters.service, "リンク")}</select>
        <select data-filter="bomb" aria-label="いいね爆">${selectOptions(bombOptions, filters.bomb, "いいね爆")}</select>
        <input id="min" data-filter="min" inputmode="numeric" placeholder="表示数の下限" value="${esc(filters.min)}" aria-label="表示数の下限">
        ${filters.b ? `<a class="chip" href="${esc(ctx.href("posts", withParams(ctx.query, { b: "", page: "" })))}">B垢 @${esc(filters.b.replace(/^@/, ""))} ×</a>` : ""}
        ${filtered ? `<a class="text-link" href="${esc(ctx.href("posts"))}">条件をクリア</a>` : ""}
      </div>
      <p class="result-line" data-total="${rows.length}">${esc(fmt(from))}–${esc(fmt(to))} / ${esc(fmt(rows.length))} 件${filtered ? `（全 ${esc(fmt(units.length))} 件から）` : ""}</p>
      <div class="table-wrap"><table id="posts-table" data-shown="${view.length}" data-total="${rows.length}" data-sort="${esc(filters.sort)}" data-dir="${esc(filters.dir)}"><colgroup><col style="width:78px"><col style="width:96px"><col style="width:132px"><col style="width:72px"><col style="width:72px"><col style="width:64px"><col style="width:64px"><col style="width:48px"><col><col><col><col style="width:58px"></colgroup><thead><tr>${head}</tr></thead><tbody>${body || `<tr><td class="empty" colspan="12">条件に合う投稿はありません。</td></tr>`}</tbody></table></div>
      ${pager(page, pages, ctx.query, ctx)}`;

    const myEpoch = ++epoch;
    clearTimeout(timer);
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (myEpoch !== epoch) return;
        commit(el, ctx);
      }, 200);
    };
    el.querySelectorAll("[data-filter]").forEach((node) => {
      if (node.tagName === "SELECT") {
        node.addEventListener("change", () => commit(el, ctx));
        return;
      }
      node.addEventListener("compositionstart", () => { composing = true; });
      node.addEventListener("compositionend", () => { composing = false; schedule(); });
      node.addEventListener("input", () => { if (!composing) schedule(); });
    });
    el.querySelectorAll("[data-open]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-open");
        if (openIds.has(id)) openIds.delete(id);
        else openIds.add(id);
        posts.render(el, ctx);
      });
    });
  },
};

function safeUrlOr(primary, fallback) {
  return primary || fallback || "";
}
