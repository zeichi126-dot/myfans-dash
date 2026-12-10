import { BOMB_TYPES, asList, bombCounts, retweeterRows, sortUnits } from "../domain.js";
import { esc, fmt, fmtJstDate, pct, xPostUrl, xUserUrl } from "../format.js";
import { badge, ext, formBadge, statCard, table } from "../ui.js";

function userLink(username) {
  const href = xUserUrl(username);
  const label = `@${String(username || "").replace(/^@/, "")}`;
  return href ? ext(href, label) : esc(label);
}

export const likebomb = {
  id: "likebomb",
  label: "いいね爆/RT爆",
  count: (ds) => bombCounts(asList(ds.units)).total,
  render(el, ctx) {
    const units = asList(ctx.dataset.units);
    const bombs = bombCounts(units);
    const byId = new Map(units.map((unit) => [String(unit.id), unit]));
    const flagged = sortUnits(units.filter((unit) => String(unit.bomb ?? "").trim()), "likes", "desc");
    const { posts, rows } = retweeterRows(ctx.dataset.reposted_by);
    const suspected = posts.filter((post) => !post.control);
    const controls = posts.filter((post) => post.control);
    const repeats = rows.filter((row) => row.n >= 2);
    const bombBody = flagged.map((unit) => {
      const post = xPostUrl(unit.id) || unit.url;
      return `<tr>
        <td>${badge(unit.bomb, "coral")}</td>
        <td class="nowrap">${esc(unit.jst || "")}</td>
        <td>${xUserUrl(unit.account) ? ext(xUserUrl(unit.account), unit.account) : esc(unit.account || "—")}</td>
        <td>${formBadge(unit.form)}</td>
        <td class="num">${fmt(unit.likes)}</td>
        <td class="num">${fmt(unit.rts)}</td>
        <td class="num">${fmt(unit.bookmarks)}</td>
        <td class="num">${fmt(unit.imps)}</td>
        <td class="num">${fmt(unit.like_imp, 3)}</td>
        <td>${post ? ext(post, "投稿") : "—"}</td>
      </tr>`;
    }).join("");
    const repeatBody = repeats.map((row) => `<tr>
      <td>${userLink(row.username)}</td>
      <td class="clip" title="${esc(row.name)}">${esc(row.name || "—")}</td>
      <td class="num">${fmt(row.n)}</td>
      <td>${esc(row.handles.join("、") || "—")}</td>
      <td class="num">${fmt(row.followers)}</td>
      <td class="num">${fmt(row.following)}</td>
      <td class="num">${fmt(row.tweets)}</td>
      <td class="nowrap">${esc(fmtJstDate(row.created))}</td>
      <td>${row.control ? badge("対照にもいる", "slate") : ""}</td>
    </tr>`).join("");
    const onceBody = rows.filter((row) => row.n < 2).map((row) => `<tr>
      <td>${userLink(row.username)}</td>
      <td class="num">${fmt(row.followers)}</td>
      <td class="num">${fmt(row.following)}</td>
      <td class="num">${fmt(row.tweets)}</td>
      <td class="nowrap">${esc(fmtJstDate(row.created))}</td>
      <td>${esc(row.handles.join("、") || "—")}</td>
    </tr>`).join("");

    const postBlock = (list) => list.map((post) => {
      const unit = byId.get(String(post.id));
      const href = xPostUrl(post.id);
      return `<article class="repost">
        <header>
          ${href ? ext(href, `@${post.handle}`) : esc(`@${post.handle}`)}
          <span class="faint">いいね ${esc(fmt(post.likes))} · RT ${esc(fmt(post.rts))}</span>
          ${unit?.bomb ? badge(unit.bomb, "coral") : badge("分類なし", "slate")}
          ${post.control ? badge("対照", "sky") : ""}
        </header>
        <div class="chips">${post.retweeters.map((name) => userLink(name)).join("")}</div>
      </article>`;
    }).join("");

    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">いいね・RT・ブックマークの付き方</p>
          <h1>いいね爆 / RT爆</h1>
          <p class="lede">分類はデータ側のラベルです。同期型はいいねとRTが一緒に乗り、いいねのみ型はRTが0、同数型はいいねとブックマークがほぼ同じで表示がほとんどありません。下のRT一覧は、疑い投稿を誰がリポストしたかの別記録です。</p>
        </div>
      </header>
      <section class="stats">
        ${statCard("疑い", fmt(bombs.total), pct(bombs.total, units.length))}
        ${BOMB_TYPES.map((type) => {
          const n = bombs.rows.find((row) => row.type === type)?.n || 0;
          return statCard(type, fmt(n), "件");
        }).join("")}
      </section>
      <section class="section">
        <h2>該当した投稿</h2>
        <p class="more"><a href="${esc(ctx.href("posts", new URLSearchParams({ bomb: "any", sort: "likes", dir: "desc" })))}">投稿一覧で開く</a></p>
        ${table(
          `<th>種別</th><th>日時</th><th>アカウント</th><th>形式</th><th class="num">いいね</th><th class="num">RT</th><th class="num">ブクマ</th><th class="num">表示</th><th class="num">いいね/表示</th><th></th>`,
          bombBody,
          `id="bomb-table" data-total="${flagged.length}"`,
        )}
      </section>
      <section class="section">
        <h2>複数の疑い投稿をRTしたアカウント</h2>
        <p class="fine">対照投稿は数に含めていません。対照にも出た人だけ印を付けています。${fmt(repeats.length)} アカウント。</p>
        ${table(`<th>アカウント</th><th>名前</th><th class="num">件数</th><th>投稿</th><th class="num">フォロワー</th><th class="num">フォロー</th><th class="num">投稿数</th><th>開設</th><th></th>`, repeatBody || `<tr><td class="empty" colspan="9">繰り返しは見つかりませんでした。</td></tr>`)}
      </section>
      <section class="section">
        <h2>疑い投稿ごとのRT</h2>
        <div class="repost-list">${postBlock(suspected)}</div>
      </section>
      <section class="section">
        <h2>一度だけのRTアカウント</h2>
        <p class="fine">疑い投稿側だけです。フォロワーが少ない、開設が新しい、といった見え方の確認用です。</p>
        ${table(`<th>アカウント</th><th class="num">フォロワー</th><th class="num">フォロー</th><th class="num">投稿数</th><th>開設</th><th>投稿</th>`, onceBody)}
      </section>
      <section class="section">
        <details class="card">
          <summary>対照投稿（${fmt(controls.length)}）</summary>
          <p class="fine">通常に伸びた投稿です。いいね爆の判定には入れていません。</p>
          <div class="repost-list">${postBlock(controls)}</div>
        </details>
      </section>`;
  },
};
