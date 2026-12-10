import { asList, formStats, sortUnits } from "../domain.js";
import { esc, fmt, pct } from "../format.js";
import { ext, formBadge, statCard, table } from "../ui.js";
import { xPostUrl, xUserUrl } from "../format.js";

function topRows(units, ctx) {
  return sortUnits(units, "imps", "desc").slice(0, 8).map((unit) => {
    const account = xUserUrl(unit.account);
    const post = xPostUrl(unit.id) || unit.url;
    return `<tr>
      <td class="nowrap">${esc(unit.jst || "")}</td>
      <td>${account ? ext(account, unit.account) : esc(unit.account || "—")}</td>
      <td class="clip" title="${esc(unit.creator || "")}">${esc(unit.creator || "—")}</td>
      <td class="num">${fmt(unit.imps)}</td>
      <td class="num">${fmt(unit.imps_per_h, 1)}</td>
      <td class="num">${fmt(unit.likes)}</td>
      <td>${post ? ext(post, "投稿") : "—"}</td>
    </tr>`;
  }).join("");
}

export const formatTab = {
  id: "format",
  label: "形式別",
  render(el, ctx) {
    const units = asList(ctx.dataset.units);
    const forms = formStats(units);
    const cards = forms.map((row) => statCard(
      row.form,
      fmt(row.medianImps),
      `${fmt(row.n)} 件 · 表示/h ${fmt(row.medianImpsH, 1)}`,
    )).join("");
    const sections = forms.map((row) => {
      const subset = units.filter((unit) => unit.form === row.form);
      return `<section class="section card">
        <header class="section-head">
          <h2>${formBadge(row.form)} <span class="faint">${esc(fmt(row.n))} 件 · アカウント ${esc(fmt(row.accounts))}</span></h2>
          <a href="${esc(ctx.href("posts", new URLSearchParams({ form: row.form, sort: "imps", dir: "desc" })))}">この形式の一覧</a>
        </header>
        <div class="mini-stats">
          <span>表示中央値 <b>${esc(fmt(row.medianImps))}</b></span>
          <span>表示/h <b>${esc(fmt(row.medianImpsH, 1))}</b></span>
          <span>最大 <b>${esc(fmt(row.maxImps))}</b></span>
          <span>いいね中央値 <b>${esc(fmt(row.medianLikes))}</b></span>
          <span>フォロワー <b>${esc(fmt(row.medianFollowers))}</b></span>
          <span>遅延 <b>${row.medianLag == null ? "—" : `${esc(fmt(row.medianLag, 1))} 分`}</b></span>
          <span>割合 <b>${esc(pct(row.n, units.length))}</b></span>
        </div>
        <h3>表示数の上位</h3>
        ${table(
          `<th>日時</th><th>アカウント</th><th>クリエイター</th><th class="num">表示</th><th class="num">表示/h</th><th class="num">いいね</th><th></th>`,
          topRows(subset, ctx),
        )}
      </section>`;
    }).join("");
    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">メインのみ / A垢リプ / B垢リプ</p>
          <h1>形式別</h1>
          <p class="lede">大きな数字は、その形式の表示数の中央値です。上位表は各形式の一部で、全件は投稿一覧にあります。</p>
        </div>
      </header>
      <section class="stats">${cards}</section>
      ${sections || `<p class="empty">ユニットがありません。</p>`}`;
  },
};
