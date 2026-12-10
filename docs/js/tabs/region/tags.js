import { esc, fmt } from "../../format.js";
import { list, templateLabel } from "../../region/labels.js";
import { barList, hourChart, table } from "../../ui.js";

export const rTags = {
  id: "r-tags",
  label: "タグ・地域",
  render(el, ctx) {
    const tags = ctx.dataset.tags || {};
    const hashtags = list(tags.hashtags);
    const regions = list(tags.regions);
    const templates = list(tags.templates).slice().sort((a, b) => b.views_median - a.views_median);
    const lifts = list(tags.hashtag_lift_within_account);
    const features = list(tags.features_vs_views);
    const hours = list(tags.jst_hour_stats);
    const volume = tags.template_volume_7d || {};
    const hourCounts = Array.from({ length: 24 }, (_, hour) => hours.find((row) => row.jst_hour === hour)?.posts || 0);
    const queries = volume.queries || {};
    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">${esc(tags.generated_jst || "")}</p>
          <h1>タグ・地域</h1>
          <p class="lede">ハッシュタグと地域の頻度、同じアカウントの中でのハッシュタグ有無の表示差、型ごとの表示です。検索で集めた投稿が混ざるので、差はサンプルの記述です。</p>
        </div>
      </header>
      <section class="split section">
        <article class="card">
          <h2>ハッシュタグ</h2>
          ${table(
            `<th>タグ</th><th class="num">投稿</th><th class="num">アカウント</th><th class="num">表示中央値</th><th class="num">最大</th><th class="num">いいね率</th>`,
            hashtags.map((row) => `<tr><td>#${esc(row.tag)}</td><td class="num">${fmt(row.posts)}</td><td class="num">${fmt(row.accounts)}</td><td class="num">${fmt(row.views_median)}</td><td class="num">${fmt(row.views_max)}</td><td class="num">${fmt(row.like_rate_median_pct, 2)}</td></tr>`).join(""),
            `id="r-tag-table" data-total="${hashtags.length}"`,
          )}
        </article>
        <article class="card">
          <h2>地域</h2>
          ${barList(regions.slice(0, 8).map((row) => ({ label: row.region, value: row.views_median, display: `中央値 ${fmt(row.views_median)}` })))}
          ${table(
            `<th>地域</th><th class="num">投稿</th><th class="num">アカウント</th><th class="num">表示中央値</th><th class="num">最大</th>`,
            regions.map((row) => `<tr><td>${esc(row.region)}</td><td class="num">${fmt(row.posts)}</td><td class="num">${fmt(row.accounts)}</td><td class="num">${fmt(row.views_median)}</td><td class="num">${fmt(row.views_max)}</td></tr>`).join(""),
            `id="r-region-table" data-total="${regions.length}"`,
          )}
        </article>
      </section>
      <section class="section card">
        <h2>同じアカウント内のハッシュタグ</h2>
        <p class="fine">タグありの表示中央値 ÷ タグなし。1より小さいとそのアカウントではタグ付きの方が少ない、という意味です。</p>
        ${table(
          `<th>アカウント</th><th class="num">タグあり</th><th class="num">タグなし</th><th class="num">あり中央値</th><th class="num">なし中央値</th><th class="num">比</th>`,
          lifts.map((row) => `<tr><td>${esc(row.username)}</td><td class="num">${fmt(row.tagged_n)}</td><td class="num">${fmt(row.untagged_n)}</td><td class="num">${fmt(row.tagged_median_views)}</td><td class="num">${fmt(row.untagged_median_views)}</td><td class="num">${fmt(row.lift, 2)}</td></tr>`).join("") || `<tr><td class="empty" colspan="6">なし</td></tr>`,
        )}
      </section>
      <section class="section card">
        <h2>型の順位</h2>
        <p class="fine">表示中央値の多い順。件数は検索に偏ったサンプルです。</p>
        ${table(
          `<th>型</th><th class="num">投稿</th><th class="num">アカウント</th><th class="num">表示中央値</th><th class="num">最大</th><th class="num">いいね中央値</th><th class="num">RTゼロ</th>`,
          templates.map((row) => `<tr>
            <td title="${esc(row.template)}">${esc(templateLabel(row.template))}</td>
            <td class="num">${fmt(row.posts)}</td>
            <td class="num">${fmt(row.accounts)}</td>
            <td class="num">${fmt(row.views_median)}</td>
            <td class="num">${fmt(row.views_max)}</td>
            <td class="num">${fmt(row.likes_median)}</td>
            <td class="num">${fmt(row.rt_zero_share, 2)}</td>
          </tr>`).join(""),
          `id="r-template-table" data-total="${templates.length}"`,
        )}
      </section>
      <section class="split section">
        <article class="card">
          <h2>特徴と表示の中央値</h2>
          <p class="fine">あり ÷ なし。検索サンプルの記述で、アカウントの大きさや予約投稿が混ざります。</p>
          ${table(
            `<th>特徴</th><th class="num">あり</th><th class="num">なし</th><th class="num">あり中央値</th><th class="num">なし中央値</th><th class="num">比</th>`,
            features.map((row) => `<tr><td>${esc(row.feature)}</td><td class="num">${fmt(row.with_n)}</td><td class="num">${fmt(row.without_n)}</td><td class="num">${fmt(row.with_median)}</td><td class="num">${fmt(row.without_median)}</td><td class="num">${fmt(row.ratio, 2)}</td></tr>`).join(""),
          )}
        </article>
        <article class="card">
          <h2>時刻と、7日の件数</h2>
          ${hourChart(hourCounts)}
          <p class="fine">${esc(volume.unit || "")} ${esc(volume.fetched_at_jst || "")}</p>
          ${table(
            `<th>検索</th><th class="num">7日合計</th>`,
            Object.entries(queries).map(([query, row]) => `<tr><td class="clip" title="${esc(query)}">${esc(query)}</td><td class="num">${fmt(row.total)}</td></tr>`).join(""),
          )}
        </article>
      </section>`;
  },
};
