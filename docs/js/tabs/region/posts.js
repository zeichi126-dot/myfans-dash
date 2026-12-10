import { clip, esc, fmt, fmtJst } from "../../format.js";
import { guessBadge, list, templateLabel } from "../../region/labels.js";
import { pager, sortHead, watchFilters } from "../../region/nav.js";
import { badge, ext, selectOptions, table } from "../../ui.js";

const PAGE = 50;
const SORTS = new Set(["created", "views", "views_per_hour"]);

function stamp(post) {
  const time = Date.parse(post.created_at_utc || post.created_at_jst || "");
  return Number.isNaN(time) ? null : time;
}

function sortPosts(posts, sort, dir) {
  const key = SORTS.has(sort) ? sort : "created";
  const sign = dir === "asc" ? 1 : -1;
  const valueOf = (post) => {
    if (key === "created") return stamp(post);
    if (post[key] == null || post[key] === "") return null;
    const num = Number(post[key]);
    return Number.isNaN(num) ? null : num;
  };
  return [...posts].sort((a, b) => {
    const av = valueOf(a);
    const bv = valueOf(b);
    if (av == null && bv == null) return String(a.id).localeCompare(String(b.id));
    if (av == null) return 1;
    if (bv == null) return -1;
    if (av !== bv) return (av - bv) * sign;
    return String(a.id).localeCompare(String(b.id));
  });
}

const openIds = new Set();

export const rPosts = {
  id: "r-posts",
  label: "投稿",
  count: (ds) => list(ds.posts).length,
  render(el, ctx) {
    const all = list(ctx.dataset.posts);
    const q = (ctx.query.get("q") || "").trim().toLowerCase();
    const region = ctx.query.get("region") || "";
    const template = ctx.query.get("template") || "";
    const hash = ctx.query.get("hash") || "";
    const min = ctx.query.get("min") || "";
    const minN = min === "" ? null : Number(min);
    const sort = SORTS.has(ctx.query.get("sort")) ? ctx.query.get("sort") : "created";
    const dir = ctx.query.get("dir") === "asc" ? "asc" : "desc";
    const filtered = all.filter((post) => {
      if (region && !list(post.regions).includes(region)) return false;
      if (template && !list(post.templates).includes(template)) return false;
      if (hash === "yes" && !list(post.hashtags).length) return false;
      if (hash === "no" && list(post.hashtags).length) return false;
      if (minN != null && Number.isFinite(minN) && Number(post.views) < minN) return false;
      if (q) {
        const hay = [post.username, post.text, ...list(post.regions), ...list(post.templates), ...list(post.hashtags)].join("\n").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const rows = sortPosts(filtered, sort, dir);
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    const page = Math.min(Math.max(1, Number(ctx.query.get("page")) || 1), pages);
    const start = (page - 1) * PAGE;
    const view = rows.slice(start, start + PAGE);
    const regions = [...new Set(all.flatMap((post) => list(post.regions)))].sort((a, b) => a.localeCompare(b, "ja"));
    const templates = [...new Set(all.flatMap((post) => list(post.templates)))].sort();
    const head = [
      sortHead("r-posts", "日時", "created", sort, dir, ctx.query, ctx, false),
      "<th>アカウント</th>",
      "<th>地域</th>",
      "<th>型</th>",
      sortHead("r-posts", "表示", "views", sort, dir, ctx.query, ctx),
      sortHead("r-posts", "表示/h", "views_per_hour", sort, dir, ctx.query, ctx),
      "<th class=\"num\">いいね</th>",
      "<th></th>",
    ].join("");
    const body = view.map((post) => {
      const open = openIds.has(String(post.id));
      const bombs = list(post.bomb_signal);
      return `<tr class="${open ? "is-open" : ""}">
        <td class="nowrap">${esc(fmtJst(post.created_at_utc || post.created_at_jst))}<div class="fine">${esc(post.kind === "reply" ? "リプライ" : "投稿")}</div></td>
        <td>${esc(post.username || "—")}</td>
        <td>${list(post.regions).map((item) => badge(item, "sky")).join(" ") || "—"}</td>
        <td>${list(post.templates).map((item) => badge(templateLabel(item), "gold")).join(" ") || "—"}</td>
        <td class="num">${fmt(post.views)}</td>
        <td class="num">${fmt(post.views_per_hour, 1)}</td>
        <td class="num">${fmt(post.likes)}${bombs.length ? `<div class="mt" title="${esc(bombs.join(" / "))}">${guessBadge(true)}</div>` : ""}</td>
        <td>${post.url ? ext(post.url, "開く") : "—"} <button type="button" class="ghost" data-open="${esc(post.id)}">${open ? "閉じる" : "本文"}</button></td>
      </tr>${open ? `<tr class="detail"><td colspan="8"><div class="block-body">${esc(post.text || "")}</div><p class="fine">ハッシュタグ ${esc(list(post.hashtags).join("、") || "なし")} · RT ${esc(fmt(post.retweets))} · ブクマ ${esc(fmt(post.bookmarks))}${bombs.length ? ` · 印 ${esc(bombs.join(" / "))}` : ""}</p></td></tr>` : ""}`;
    }).join("");
    const filteredOn = Boolean(q || region || template || hash || min);
    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">全 ${esc(fmt(all.length))} 件</p>
          <h1>投稿</h1>
          <p class="lede">新しい順が初期です。アカウント、本文、地域、型で検索し、地域・型・ハッシュタグの有無・表示数の下限で絞ります。いいね印の「推測」は、いいねした人が見えないための印です。</p>
        </div>
      </header>
      <div class="filters">
        <input id="q" data-filter="q" type="search" placeholder="アカウント・本文" value="${esc(ctx.query.get("q") || "")}" autocomplete="off">
        <select data-filter="region" aria-label="地域">${selectOptions(regions, region, "地域")}</select>
        <select data-filter="template" aria-label="型">${selectOptions(templates.map((item) => ({ value: item, label: templateLabel(item) })), template, "型")}</select>
        <select data-filter="hash" aria-label="ハッシュタグ">${selectOptions([{ value: "yes", label: "ハッシュタグあり" }, { value: "no", label: "ハッシュタグなし" }], hash, "ハッシュタグ")}</select>
        <input id="min" data-filter="min" inputmode="numeric" placeholder="表示数の下限" value="${esc(min)}" aria-label="表示数の下限">
        ${filteredOn ? `<a class="text-link" href="${esc(ctx.href("r-posts"))}">条件をクリア</a>` : ""}
      </div>
      <p class="result-line">${esc(fmt(rows.length ? start + 1 : 0))}–${esc(fmt(start + view.length))} / ${esc(fmt(rows.length))} 件</p>
      ${table(head, body, `id="r-post-table" data-total="${rows.length}" data-shown="${view.length}" data-sort="${esc(sort)}"`)}
      ${pager("r-posts", page, pages, ctx.query, ctx)}`;
    watchFilters(el, ctx, "r-posts");
    el.querySelectorAll("[data-open]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-open");
        if (openIds.has(id)) openIds.delete(id);
        else openIds.add(id);
        rPosts.render(el, ctx);
      });
    });
  },
};
