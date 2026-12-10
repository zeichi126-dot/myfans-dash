import { clip, esc, fmt, xUserUrl } from "../../format.js";
import {
  categoryHtml,
  depthLabel,
  hoursToArray,
  list,
  roleLabel,
  roleTone,
  templateLabel,
} from "../../region/labels.js";
import { pager, sortHead, watchFilters, withParams } from "../../region/nav.js";
import { badge, ext, hourChart, namedList, table } from "../../ui.js";

const PAGE = 40;
const SORTS = new Set(["followers", "views_median", "views_h", "posts_day"]);

function metric(account, key) {
  const stats = account.stats || {};
  if (key === "followers") return account.followers ?? null;
  if (key === "views_median") return stats.views_median ?? null;
  if (key === "views_h") return stats.recent48h_views_per_hour_median ?? null;
  if (key === "posts_day") return stats.main_posts_per_day_last30d ?? null;
  return null;
}

function sortAccounts(accounts, sort, dir) {
  const key = SORTS.has(sort) ? sort : "followers";
  const sign = dir === "asc" ? 1 : -1;
  return [...accounts].sort((a, b) => {
    const av = metric(a, key);
    const bv = metric(b, key);
    if (av == null && bv == null) return a.username.localeCompare(b.username);
    if (av == null) return 1;
    if (bv == null) return -1;
    if (av !== bv) return (av - bv) * sign;
    return a.username.localeCompare(b.username);
  });
}

function chainBlock(account) {
  const chain = account.bio_link_chain;
  const dest = account.bio_link_destination || {};
  const bits = [];
  if (account.bio_link) bits.push(`<div>${ext(account.bio_link, account.bio_link)}</div>`);
  if (dest.service) bits.push(`<p class="block-body">${esc(dest.service)}</p>`);
  if (dest.category) bits.push(`<p>${categoryHtml(dest.category)}</p>`);
  if (dest.asp) bits.push(`<p class="fine">ASP ${esc(dest.asp)}</p>`);
  if (chain?.note) bits.push(`<p class="block-body">${esc(chain.note)}</p>`);
  if (Array.isArray(chain?.redirects) && chain.redirects.length) {
    bits.push(`<ol class="chain">${chain.redirects.map((step) => `<li>${esc(typeof step === "string" ? step : JSON.stringify(step))}</li>`).join("")}</ol>`);
  } else if (Array.isArray(chain) && chain.length) {
    bits.push(`<ol class="chain">${chain.map((step) => `<li>${esc(typeof step === "string" ? step : step?.url || "")}</li>`).join("")}</ol>`);
  }
  return bits.join("") || "<p>—</p>";
}

function detail(account, ctx) {
  const stats = account.stats || {};
  const hours = hoursToArray(account.posting_hours_jst);
  const hasHours = hours.some((count) => count > 0);
  const templates = Object.entries(account.templates || {}).sort((a, b) => b[1] - a[1]);
  const regions = list(account.regions);
  const top = list(account.top_posts);
  const metrics = [
    ["フォロワー", fmt(account.followers)],
    ["フォロー", fmt(account.following)],
    ["投稿数", fmt(account.post_count_total)],
    ["アカウント日数", fmt(account.account_age_days)],
    ["表示中央値", fmt(stats.views_median)],
    ["表示平均", fmt(stats.views_avg, 1)],
    ["表示最大", fmt(stats.views_max)],
    ["直近48h 表示/h", fmt(stats.recent48h_views_per_hour_median, 1)],
    ["投稿/日", fmt(stats.main_posts_per_day_last30d, 2)],
    ["いいね率の中央値", stats.like_rate_median_pct == null ? "—" : `${fmt(stats.like_rate_median_pct, 2)}%`],
    ["RTゼロの割合", stats.rt_zero_share == null ? "—" : fmt(stats.rt_zero_share, 2)],
    ["いいね印の投稿", fmt(stats.posts_with_bomb_signal)],
  ];
  return `<article class="card detail-panel" id="account-detail">
    <header class="section-head">
      <h2>${xUserUrl(account.username) ? ext(xUserUrl(account.username), `@${account.username}`) : esc(account.username)} ${badge(roleLabel(account.role), roleTone(account.role))} ${badge(depthLabel(account.depth), "slate")}${account.protected ? ` ${badge("非公開", "rose")}` : ""}</h2>
      <a href="${esc(ctx.href("r-accounts", withParams(ctx.query, { u: "" })))}">閉じる</a>
    </header>
    <p class="lede">${esc(account.name || "")}${account.location_field ? ` · ${esc(account.location_field)}` : ""}</p>
    <p class="block-body">${esc(account.bio || "プロフィール文なし")}</p>
    <div class="metrics">${metrics.map(([label, value]) => `<div><span>${esc(label)}</span><b>${esc(value)}</b></div>`).join("")}</div>
    ${stats.posts_with_bomb_signal ? `<p class="fine">いいね印は、いいねした人の一覧が取れないための推測です。 ${`<span class="badge tone-coral">推測</span>`}</p>` : ""}
    <h3>投稿時刻（日本時間）</h3>
    ${hasHours ? hourChart(hours) : `<p class="fine">時間帯のデータはありません。</p>`}
    <h3>地域</h3>
    <p>${regions.length ? regions.map((region) => badge(region, "sky")).join(" ") : "—"} ${account.regions_in_posts ? `<span class="fine">${esc(Object.entries(account.regions_in_posts).map(([name, n]) => `${name} ${n}`).join(" · "))}</span>` : ""}</p>
    <h3>型</h3>
    <p>${templates.length ? templates.map(([id, n]) => badge(`${templateLabel(id)} ${n}`, "gold")).join(" ") : "—"}</p>
    <h3>リンクの展開</h3>
    ${chainBlock(account)}
    <h3>表示の多い投稿</h3>
    ${table(
      `<th>日時</th><th class="num">表示</th><th class="num">いいね</th><th class="num">RT</th><th>本文</th><th></th>`,
      top.map((post) => `<tr>
        <td class="nowrap">${esc(fmtJstSafe(post.created_at_jst))}</td>
        <td class="num">${fmt(post.views)}</td>
        <td class="num">${fmt(post.likes)}</td>
        <td class="num">${fmt(post.retweets)}</td>
        <td class="text-cell">${esc(post.text || "")}</td>
        <td>${post.url ? ext(post.url, "開く") : "—"}</td>
      </tr>`).join("") || `<tr><td class="empty" colspan="6">上位投稿はありません。</td></tr>`,
    )}
    <p class="more"><a href="${esc(ctx.href("r-posts", new URLSearchParams({ q: account.username })))}">このアカウントの投稿</a></p>
  </article>`;
}

function fmtJstSafe(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(date);
}

export const rAccounts = {
  id: "r-accounts",
  label: "アカウント",
  count: (ds) => list(ds.accounts).length,
  render(el, ctx) {
    const all = list(ctx.dataset.accounts);
    const sort = SORTS.has(ctx.query.get("sort")) ? ctx.query.get("sort") : "followers";
    const dir = ctx.query.get("dir") === "asc" ? "asc" : "desc";
    const q = (ctx.query.get("q") || "").trim().toLowerCase();
    const role = ctx.query.get("role") || "";
    const selected = ctx.query.get("u") || "";
    const filtered = all.filter((account) => {
      if (role && account.role !== role) return false;
      if (!q) return true;
      const hay = [account.username, account.name, account.bio, ...(account.regions || [])].join("\n").toLowerCase();
      return hay.includes(q);
    });
    const rows = sortAccounts(filtered, sort, dir);
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    const page = Math.min(Math.max(1, Number(ctx.query.get("page")) || 1), pages);
    const start = (page - 1) * PAGE;
    const view = rows.slice(start, start + PAGE);
    const account = all.find((item) => item.username === selected);
    const head = [
      "<th>アカウント</th>",
      "<th>役割</th>",
      sortHead("r-accounts", "フォロワー", "followers", sort, dir, ctx.query, ctx),
      sortHead("r-accounts", "表示中央値", "views_median", sort, dir, ctx.query, ctx),
      sortHead("r-accounts", "表示/h", "views_h", sort, dir, ctx.query, ctx),
      sortHead("r-accounts", "投稿/日", "posts_day", sort, dir, ctx.query, ctx),
      "<th>地域</th>",
      "<th></th>",
    ].join("");
    const body = view.map((item) => {
      const href = ctx.href("r-accounts", withParams(ctx.query, { u: item.username }));
      const user = xUserUrl(item.username);
      return `<tr class="${item.username === selected ? "is-open" : ""}">
        <td><div class="who">${user ? ext(user, `@${item.username}`) : esc(`@${item.username}`)}</div><div class="fine">${esc(clip(item.name || "", 18))} · ${esc(depthLabel(item.depth))}</div></td>
        <td>${badge(roleLabel(item.role), roleTone(item.role))}</td>
        <td class="num">${fmt(metric(item, "followers"))}</td>
        <td class="num">${fmt(metric(item, "views_median"))}</td>
        <td class="num">${fmt(metric(item, "views_h"), 1)}</td>
        <td class="num">${fmt(metric(item, "posts_day"), 2)}</td>
        <td class="clip">${namedList(item.regions || [], "—")}</td>
        <td><a class="ghost" href="${esc(href)}">詳細</a></td>
      </tr>`;
    }).join("");
    const roles = [...new Set(all.map((item) => item.role).filter(Boolean))];
    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">全 ${esc(fmt(all.length))} 件</p>
          <h1>アカウント</h1>
          <p class="lede">フォロワー、表示の中央値、直近48時間の表示/h、30日の投稿/日で並べます。表示が空なのは、その深さまでは集計していないものです。詳細に時刻の分布、上位投稿、型、リンクの連鎖を出します。</p>
        </div>
      </header>
      ${account ? detail(account, ctx) : ""}
      <div class="filters">
        <input id="q" data-filter="q" type="search" placeholder="アカウント・名前・地域" value="${esc(ctx.query.get("q") || "")}" autocomplete="off">
        <select data-filter="role" aria-label="役割"><option value="">役割</option>${roles.map((item) => `<option value="${esc(item)}"${item === role ? " selected" : ""}>${esc(roleLabel(item))}</option>`).join("")}</select>
        ${(q || role || selected) ? `<a class="text-link" href="${esc(ctx.href("r-accounts"))}">条件をクリア</a>` : ""}
      </div>
      <p class="result-line" data-total="${rows.length}">${esc(fmt(rows.length ? start + 1 : 0))}–${esc(fmt(start + view.length))} / ${esc(fmt(rows.length))} 件</p>
      ${table(head, body, `id="r-account-table" data-total="${rows.length}" data-shown="${view.length}" data-sort="${esc(sort)}"`)}
      ${pager("r-accounts", page, pages, ctx.query, ctx)}`;
    watchFilters(el, ctx, "r-accounts");
  },
};
