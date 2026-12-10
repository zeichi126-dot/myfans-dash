import { asList, bAccounts, lagBuckets, lagSummary, unitsWithRole } from "../domain.js";
import { esc, fmt, pct, xUserUrl } from "../format.js";
import { barList, ext, namedList, statCard, table } from "../ui.js";

function sortRows(rows, sort, dir) {
  const sign = dir === "asc" ? 1 : -1;
  const valueOf = (row) => {
    if (sort === "creators") return row.creators;
    if (sort === "mains") return row.mains;
    if (sort === "lag") return row.medianLag;
    return row.posts;
  };
  return [...rows].sort((a, b) => {
    const av = valueOf(a);
    const bv = valueOf(b);
    if (av == null && bv == null) return a.handle.localeCompare(b.handle, "ja");
    if (av == null) return 1;
    if (bv == null) return -1;
    if (av !== bv) return (av - bv) * sign;
    return a.handle.localeCompare(b.handle, "ja");
  });
}

export const bacc = {
  id: "bacc",
  label: "B垢",
  count: (ds) => bAccounts(asList(ds.units)).length,
  render(el, ctx) {
    const units = asList(ctx.dataset.units);
    const rows = bAccounts(units);
    const touched = unitsWithRole(units, "B");
    const lags = lagSummary(units);
    const underOne = lags.bLags.filter((value) => value < 1).length;
    const sort = ["posts", "creators", "mains", "lag"].includes(ctx.query.get("sort")) ? ctx.query.get("sort") : "posts";
    const dir = ctx.query.get("dir") === "asc" ? "asc" : "desc";
    const ordered = sortRows(rows, sort, dir);
    const col = (label, key) => {
      const active = sort === key;
      const next = active && dir === "desc" ? "asc" : "desc";
      const href = ctx.href("bacc", new URLSearchParams({ sort: key, dir: next }));
      return `<th class="num${active ? " is-sort" : ""}"><a href="${esc(href)}">${esc(label)}<span class="arrow">${active ? (dir === "asc" ? "↑" : "↓") : ""}</span></a></th>`;
    };
    const body = ordered.map((row) => {
      const href = ctx.href("posts", new URLSearchParams({ b: row.key }));
      const user = xUserUrl(row.handle);
      return `<tr>
        <td>${user ? ext(user, row.handle) : esc(row.handle)}</td>
        <td class="num"><a href="${esc(href)}">${esc(fmt(row.posts))}</a></td>
        <td class="num">${esc(fmt(row.medianLag, 1))}</td>
        <td class="num">${row.minLag == null ? "—" : esc(fmt(row.minLag, 1))}</td>
        <td class="num">${row.maxLag == null ? "—" : esc(fmt(row.maxLag, 1))}</td>
        <td class="num">${esc(fmt(row.mains))}</td>
        <td class="clip">${namedList(row.mainList)}</td>
        <td class="num">${esc(fmt(row.creators))}</td>
        <td class="clip">${namedList(row.creatorList)}</td>
        <td class="clip" title="${esc(row.services)}">${esc(row.services || "—")}</td>
      </tr>`;
    }).join("");
    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">投稿者とは別の宣伝アカウント</p>
          <h1>B垢</h1>
          <p class="lede">宣伝リプのアカウントがメイン投稿者と違うものを B垢として集計しています。件数は、その垢が宣伝リプを付けたユニット数です。</p>
        </div>
      </header>
      <section class="stats">
        ${statCard("B垢", fmt(rows.length), `対象ユニット ${fmt(touched.length)}`)}
        ${statCard("遅延の中央値", `${fmt(lags.b, 1)} 分`, `A垢の自己リプは ${fmt(lags.a, 1)} 分`)}
        ${statCard("1分未満", pct(underOne, lags.bN), `${fmt(underOne)} / ${fmt(lags.bN)} 件のBリプ`)}
        ${statCard("リプ数", fmt(lags.bN), "ラグが取れた B垢リプ")}
      </section>
      <section class="split section">
        <article class="card">
          <h2>B垢が付くまでの時間</h2>
          ${barList(lagBuckets(lags.bLags).map((row) => ({ label: row.label, value: row.n, display: fmt(row.n) })))}
        </article>
        <article class="card">
          <h2>A垢の自己リプ</h2>
          ${barList(lagBuckets(lags.aLags).map((row) => ({ label: row.label, value: row.n, display: fmt(row.n) })))}
        </article>
      </section>
      <section class="section">
        <h2>アカウント別</h2>
        ${table(
          `<th>アカウント</th>${col("投稿", "posts")}${col("遅延", "lag")}<th class="num">最短</th><th class="num">最長</th>${col("相手", "mains")}<th>相手アカウント</th>${col("クリエイター", "creators")}<th>名前</th><th>リンク</th>`,
          body,
        )}
      </section>`;
  },
};
