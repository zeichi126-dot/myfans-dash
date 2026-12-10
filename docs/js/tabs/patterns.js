import {
  asList,
  hourCounts,
  lagBuckets,
  lagSummary,
  mediaStats,
  median,
  percentile,
  phraseCounts,
  tagCounts,
  textLengthStats,
} from "../domain.js";
import { esc, fmt } from "../format.js";
import { barList, hourChart, statCard, table } from "../ui.js";

let showAllTags = false;

export const patterns = {
  id: "patterns",
  label: "形式パターン",
  render(el, ctx) {
    const units = asList(ctx.dataset.units);
    const media = mediaStats(units);
    const lengths = textLengthStats(units);
    const tags = tagCounts(units);
    const phrases = phraseCounts(units).filter((row) => row.either > 0 || row.needle === "フル👇" || row.needle === "※すぐ消す");
    const lags = lagSummary(units);
    const hours = hourCounts(units);
    const durations = units.map((unit) => unit.vdur).filter((value) => value != null && value !== "");
    const shownTags = showAllTags ? tags.rows : tags.rows.slice(0, 40);
    const aBuckets = lagBuckets(lags.aLags);
    const bBuckets = lagBuckets(lags.bLags);
    const lagBody = aBuckets.map((row, index) => `<tr><td>${esc(row.label)}</td><td class="num">${fmt(row.n)}</td><td class="num">${fmt(bBuckets[index].n)}</td></tr>`).join("");
    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">本文・メディア・リプの型</p>
          <h1>形式パターン</h1>
          <p class="lede">メディア、本文の長さ、ハッシュタグ、リプライまでの時間、繰り返し出る言い回しです。言い回しは部分一致で、短い語は長い定型にも含まれます。</p>
        </div>
      </header>
      <section class="stats">
        ${statCard("ハッシュタグあり", fmt(tags.posts), `${fmt(tags.rows.length)} 種類`)}
        ${statCard("動画の長さ", durations.length ? `${fmt(median(durations), 1)} 秒` : "—", `中央値 · ${fmt(durations.length)} 件`)}
        ${statCard("長さの90%点", durations.length ? `${fmt(percentile(durations, 0.9), 1)} 秒` : "—", "vdur があるもの")}
        ${statCard("タグなし", fmt(units.length - tags.posts), "本文にもタグ欄にも無し")}
      </section>
      <section class="split section">
        <article class="card">
          <h2>メディア</h2>
          <p class="fine">棒の長さは件数、数値は表示数の中央値です。</p>
          ${barList(media.groups.map((row) => ({ label: row.key, value: row.n, display: `n ${fmt(row.n)} · 中央値 ${fmt(row.medianImps)}` })))}
        </article>
        <article class="card">
          <h2>本文の長さ</h2>
          ${barList(lengths.map((row) => ({ label: row.label, value: row.n, display: `${fmt(row.n)} 件 · 中央値 ${fmt(row.medianImps)}` })))}
        </article>
      </section>
      <section class="section card">
        <h2>メディアの生の値</h2>
        ${table(
          `<th>値</th><th class="num">件数</th><th class="num">表示中央値</th><th class="num">いいね中央値</th>`,
          media.raw.map((row) => `<tr><td>${esc(row.key)}</td><td class="num">${fmt(row.n)}</td><td class="num">${fmt(row.medianImps)}</td><td class="num">${fmt(row.medianLikes)}</td></tr>`).join(""),
        )}
      </section>
      <section class="section card">
        <h2>投稿時刻（日本時間）</h2>
        ${hourChart(hours)}
      </section>
      <section class="section card">
        <h2>リプライまでの時間</h2>
        <p class="fine">A垢 ${fmt(lags.aN)} 件、中央値 ${fmt(lags.a, 1)} 分。B垢 ${fmt(lags.bN)} 件、中央値 ${fmt(lags.b, 1)} 分。</p>
        ${table(`<th>区分</th><th class="num">A垢</th><th class="num">B垢</th>`, lagBody)}
      </section>
      <section class="section card">
        <div class="section-head">
          <h2>ハッシュタグ</h2>
          ${tags.rows.length > 40 ? `<button type="button" class="ghost" id="toggle-tags">${showAllTags ? "上位40件だけ" : `すべて表示（${fmt(tags.rows.length)}）`}</button>` : ""}
        </div>
        ${table(
          `<th>タグ</th><th class="num">投稿</th>`,
          shownTags.map((row) => `<tr><td>#${esc(row.tag)}</td><td class="num">${fmt(row.n)}</td></tr>`).join(""),
          `id="tag-table" data-total="${shownTags.length}"`,
        )}
      </section>
      <section class="section card">
        <h2>言い回し</h2>
        ${table(
          `<th>語句</th><th class="num">本文</th><th class="num">リプ</th><th class="num">どちらか</th>`,
          phrases.map((row) => `<tr><td>${esc(row.label)}</td><td class="num">${fmt(row.main)}</td><td class="num">${fmt(row.reply)}</td><td class="num">${fmt(row.either)}</td></tr>`).join(""),
        )}
      </section>`;
    el.querySelector("#toggle-tags")?.addEventListener("click", () => {
      showAllTags = !showAllTags;
      patterns.render(el, ctx);
    });
  },
};
