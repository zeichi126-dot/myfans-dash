import {
  asList,
  creatorForShortlink,
  creatorStats,
  hostOf,
  indexCreatorsByPost,
  serviceCounts,
  summarizeShortlinks,
} from "../domain.js";
import { esc, fmt, pct, safeUrl } from "../format.js";
import { barList, ext, statCard, table } from "../ui.js";

let epoch = 0;
let timer = 0;

function outcome(row) {
  if (row.final_is_myfans === true) return { label: "MyFans", tone: "sage" };
  if (row.final_is_myfans === false) return { label: "他", tone: "slate" };
  return { label: "失敗", tone: "coral" };
}

export const links = {
  id: "links",
  label: "短縮リンク",
  render(el, ctx) {
    const units = asList(ctx.dataset.units);
    const shortlinks = asList(ctx.dataset.shortlinks);
    const services = serviceCounts(units);
    const summary = summarizeShortlinks(shortlinks);
    const creators = creatorStats(units);
    const index = indexCreatorsByPost(units);
    const q = (ctx.query.get("q") || "").trim().toLowerCase();
    const direct = services.find((row) => row.service === "直リンク")?.n || 0;
    const mfco = services.find((row) => row.service === "mfco.link")?.n || 0;
    const otherServices = services.filter((row) => row.service !== "直リンク" && row.service !== "mfco.link").reduce((sum, row) => sum + row.n, 0);
    let matched = 0;
    const enriched = shortlinks.map((row) => {
      const creator = creatorForShortlink(row, index);
      if (creator) matched += 1;
      return { row, creator };
    });
    const visible = enriched.filter(({ row, creator }) => {
      if (!q) return true;
      const hay = [row.url, row.final, row.code, creator, hostOf(row.url), row.error].join("\n").toLowerCase();
      return hay.includes(q);
    });
    const serviceBody = services.map((row) => `<tr><td>${esc(row.service)}</td><td class="num">${fmt(row.n)}</td><td class="num">${pct(row.n, units.length)}</td></tr>`).join("");
    const creatorBody = creators.map((row) => `<tr><td class="clip" title="${esc(row.name)}">${esc(row.name)}</td><td class="num">${fmt(row.n)}</td><td class="num">${fmt(row.medianImps)}</td><td class="clip" title="${esc(row.services)}">${esc(row.services || "—")}</td></tr>`).join("");
    const hostBody = summary.byHost.map((row) => `<tr><td>${esc(row.host)}</td><td class="num">${fmt(row.n)}</td><td class="num">${fmt(row.myfans)}</td><td class="num">${fmt(row.other)}</td><td class="num">${fmt(row.failed)}</td><td class="num">${pct(row.myfans, row.n)}</td></tr>`).join("");
    const finalBody = summary.otherFinals.slice(0, 12).map((row) => `<tr><td>${esc(row.host)}</td><td class="num">${fmt(row.n)}</td></tr>`).join("");
    const linkBody = visible.map(({ row, creator }) => {
      const mark = outcome(row);
      const final = safeUrl(row.final);
      return `<tr>
        <td class="clip">${ext(row.url, row.url)}</td>
        <td>${esc(row.code || "—")}</td>
        <td><span class="badge tone-${mark.tone}">${esc(mark.label)}</span></td>
        <td class="clip">${final ? ext(final, final) : esc(row.error ? "展開できず" : "—")}</td>
        <td class="clip" title="${esc(creator)}">${esc(creator || "—")}</td>
      </tr>`;
    }).join("");

    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">表記と、実際に開いた先</p>
          <h1>短縮リンク</h1>
          <p class="lede">上段は投稿に付いていたリンクの表記です。下段は短縮URLを開いて記録した到達先で、サービスごとの件数と、着地先からつながったクリエイターを分けています。</p>
        </div>
      </header>
      <section class="stats">
        ${statCard("直リンク", fmt(direct), "投稿の表記")}
        ${statCard("mfco.link", fmt(mfco), "投稿の表記")}
        ${statCard("その他の表記", fmt(otherServices), "延べ件数")}
        ${statCard("展開したURL", fmt(summary.total), `失敗 ${fmt(summary.failed)}`)}
        ${statCard("MyFans着地", fmt(summary.myfans), pct(summary.myfans, summary.total))}
        ${statCard("投稿と一致", fmt(matched), "posts のIDが一致")}
      </section>
      <section class="split section">
        <article class="card">
          <h2>投稿側のサービス</h2>
          <p class="fine">1投稿に複数ある場合はそれぞれ数えます。</p>
          ${barList(services.slice(0, 8).map((row) => ({ label: row.service, value: row.n, display: fmt(row.n) })))}
          ${table(`<th>サービス</th><th class="num">件数</th><th class="num">投稿比</th>`, serviceBody)}
        </article>
        <article class="card">
          <h2>MyFans以外の着地</h2>
          <p class="fine">展開の結果、MyFansではなかったURLのホストです。</p>
          ${table(`<th>ホスト</th><th class="num">件数</th>`, finalBody || `<tr><td class="empty" colspan="2">なし</td></tr>`)}
        </article>
      </section>
      <section class="section card">
        <h2>クリエイター別</h2>
        <p class="fine">名前が付いていない投稿は「（不明）」にまとめています。全 ${fmt(creators.length)} 行。</p>
        ${table(`<th>クリエイター</th><th class="num">投稿</th><th class="num">表示中央値</th><th>リンク</th>`, creatorBody)}
      </section>
      <section class="section card">
        <h2>短縮URLのホスト</h2>
        ${table(`<th>ホスト</th><th class="num">件数</th><th class="num">MyFans</th><th class="num">他</th><th class="num">失敗</th><th class="num">着地率</th>`, hostBody)}
      </section>
      <section class="section">
        <h2>展開の一覧</h2>
        <div class="filters">
          <input id="q" data-filter="q" type="search" placeholder="URL・到達先・クリエイター" value="${esc(ctx.query.get("q") || "")}" autocomplete="off" spellcheck="false">
        </div>
        <p class="result-line">${fmt(visible.length)} / ${fmt(shortlinks.length)} 件</p>
        ${table(`<th>短縮URL</th><th>コード</th><th>結果</th><th>到達先</th><th>クリエイター</th>`, linkBody, `id="shortlink-table" data-total="${visible.length}"`)}
      </section>`;

    const myEpoch = ++epoch;
    clearTimeout(timer);
    const input = el.querySelector("#q");
    if (!input) return;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (myEpoch !== epoch) return;
        const next = ctx.readQuery();
        const value = input.value.trim();
        if (value) next.set("q", value);
        else next.delete("q");
        ctx.go("links", next, { replace: true });
      }, 200);
    };
    input.addEventListener("input", schedule);
  },
};
