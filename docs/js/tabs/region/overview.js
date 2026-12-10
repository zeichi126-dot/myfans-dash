import { esc, fmt, pct } from "../../format.js";
import { categoryInfo, depthLabel, guessBadge, list, templateLabel } from "../../region/labels.js";
import { barList, statCard } from "../../ui.js";

function median(values) {
  const nums = values.filter((value) => value != null && !Number.isNaN(Number(value))).map(Number).sort((a, b) => a - b);
  if (!nums.length) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}

export const rOverview = {
  id: "r-overview",
  label: "概要",
  render(el, ctx) {
    const accounts = list(ctx.dataset.accounts);
    const posts = list(ctx.dataset.posts);
    const tags = ctx.dataset.tags || {};
    const network = ctx.dataset.network || {};
    const linkRows = list(ctx.dataset.links?.links);
    const targets = accounts.filter((account) => account.role === "target");
    const contacts = accounts.filter((account) => account.role === "b_or_contact_account");
    const timeline = accounts.filter((account) => account.depth === "timeline");
    const mains = posts.filter((post) => post.kind === "main");
    const replies = posts.filter((post) => post.kind === "reply");
    const viewMedian = median(timeline.map((account) => account.stats?.views_median));
    const templates = list(tags.templates).slice().sort((a, b) => b.posts - a.posts).slice(0, 6);
    const regions = list(tags.regions).slice().sort((a, b) => b.posts - a.posts).slice(0, 6);
    const inferredLinks = linkRows.filter((row) => categoryInfo(row.destination?.category).inferred).length;
    const bombs = posts.filter((post) => list(post.bomb_signal).length).length;
    const syncs = list(network.sync_posting_groups);
    const lines = [
      `アカウントは ${fmt(accounts.length)} 件。対象 ${fmt(targets.length)}（${targets.map((account) => `@${account.username}`).join("、") || "—"}）、連絡先 ${fmt(contacts.length)}、類似 ${fmt(accounts.length - targets.length - contacts.length)}。タイムラインまで取れたのは ${fmt(timeline.length)} 件で、それ以外は検索ヒットかプロフィールだけです。`,
      `投稿は ${fmt(posts.length)} 件（本文 ${fmt(mains.length)}、リプライ ${fmt(replies.length)}）。タイムライン取得分の表示中央値は ${fmt(viewMedian)} です。観測は ${ctx.dataset.window?.label || "取得時刻"}。`,
      `同時刻に同じ型を出した組は ${fmt(syncs.length)}。同じ5分枠に3アカウント以上、というまとめ方で、データ側は推測と記しています。`,
      `いいねの付き方の印は ${fmt(bombs)} 件の投稿に付いています。いいねした人の一覧は取れないため、データ側は推測と記しています。`,
      `プロフィールのリンクを展開したのは ${fmt(linkRows.length)} 件。着地の分類に推測と書いてあるものが ${fmt(inferredLinks)} 件あります。`,
    ];
    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">${esc(ctx.dataset.title || "地域系")}</p>
          <h1>概要</h1>
          <p class="lede">${esc(ctx.dataset.description || "")}${ctx.dataset.window?.label ? `取得は ${esc(ctx.dataset.window.label)}。` : ""}</p>
        </div>
      </header>
      <section class="stats">
        ${statCard("アカウント", fmt(accounts.length), `タイムライン ${fmt(timeline.length)}`, "r-accounts")}
        ${statCard("投稿", fmt(posts.length), `本文 ${fmt(mains.length)}`, "r-posts")}
        ${statCard("対象", fmt(targets.length), targets.map((account) => account.username).join(" · ") || "—")}
        ${statCard("連絡先", fmt(contacts.length), "B / 連絡用")}
        ${statCard("表示中央値", fmt(viewMedian), "タイムライン取得分")}
        ${statCard("同時投稿", fmt(syncs.length), "推測の組")}
      </section>
      <section class="split section">
        <article class="card">
          <h2>要点</h2>
          <ol class="findings">${lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ol>
          <p class="fine">上の文章は件数だけを埋め込んでいます。推測の印は、データの注記が inference としているものに付けています。</p>
        </article>
        <article class="card">
          <h2>型の件数</h2>
          ${barList(templates.map((row) => ({ label: templateLabel(row.template), value: row.posts, display: fmt(row.posts) })))}
          <p class="more"><a href="${esc(ctx.href("r-tags"))}">タグ・地域へ</a></p>
        </article>
      </section>
      <section class="split section">
        <article class="card">
          <h2>地域の件数</h2>
          ${barList(regions.map((row) => ({ label: row.region, value: row.posts, display: `${fmt(row.posts)} · 中央値 ${fmt(row.views_median)}` })))}
        </article>
        <article class="card">
          <h2>深さ</h2>
          ${barList(["timeline", "search_hits_only", "profile_only"].map((depth) => {
            const n = accounts.filter((account) => account.depth === depth).length;
            return { label: depthLabel(depth), value: n, display: `${fmt(n)} · ${pct(n, accounts.length)}` };
          }))}
          <p class="more"><a href="${esc(ctx.href("r-accounts"))}">アカウント一覧へ</a></p>
        </article>
      </section>`;
    // The findings were escaped, so the guess badges inside the strings became text.
    // Rebuild the list items that need a real badge.
    const items = el.querySelectorAll(".findings li");
    items.forEach((item) => {
      if (item.textContent.includes("推測")) {
        item.insertAdjacentHTML("beforeend", ` ${guessBadge(true)}`);
      }
    });
  },
};
