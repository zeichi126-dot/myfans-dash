import { esc, fmt } from "../../format.js";
import { AGE_BUCKETS, list } from "../../region/labels.js";
import { barList, statCard, table } from "../../ui.js";

function cell(bucket) {
  if (!bucket || bucket.median == null) return "—";
  return `${fmt(bucket.median)} <span class="fine">n=${fmt(bucket.n)}</span>`;
}

export const rGrowth = {
  id: "r-growth",
  label: "伸び",
  render(el, ctx) {
    const growth = ctx.dataset.growth || {};
    const curves = growth.age_curve_per_account || {};
    const names = Object.keys(curves).sort((a, b) => a.localeCompare(b));
    const targets = list(ctx.dataset.accounts).filter((account) => account.role === "target").map((account) => account.username);
    const preferred = targets.find((name) => curves[name]) || names[0] || "";
    const selected = curves[ctx.query.get("u")] ? ctx.query.get("u") : preferred;
    const current = curves[selected] || {};
    const buckets = current.views_median_by_post_age || {};
    const snaps = growth.snapshot_deltas || {};
    const snapNames = Object.keys(snaps);
    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">投稿してからの時間と表示</p>
          <h1>伸び</h1>
          <p class="lede">${esc(growth.note || "")} 取得時点の断面です。直後の数分を追った差分は、対象3アカウントの新しい25件だけです。</p>
        </div>
      </header>
      <section class="stats">
        ${statCard("曲線のあるアカウント", fmt(names.length), "年齢バケット")}
        ${statCard("短時間の差分", fmt(snapNames.length), "約11分、朝の閑散")}
      </section>
      <section class="section card">
        <div class="section-head">
          <h2>アカウントを選ぶ</h2>
          <select id="growth-account" aria-label="アカウント">${names.map((name) => `<option value="${esc(name)}"${name === selected ? " selected" : ""}>@${esc(name)}</option>`).join("")}</select>
        </div>
        ${barList(AGE_BUCKETS.map((label) => ({
          label,
          value: buckets[label]?.median || 0,
          display: buckets[label] ? `${fmt(buckets[label].median)}（n=${fmt(buckets[label].n)}）` : "—",
        })))}
      </section>
      <section class="section">
        <h2>全員の年齢別中央値</h2>
        ${table(
          `<th>アカウント</th>${AGE_BUCKETS.map((label) => `<th class="num">${esc(label)}</th>`).join("")}`,
          names.map((name) => {
            const row = curves[name]?.views_median_by_post_age || {};
            const href = ctx.href("r-growth", new URLSearchParams({ u: name }));
            return `<tr>${`<td><a href="${esc(href)}">@${esc(name)}</a></td>`}${AGE_BUCKETS.map((label) => `<td class="num">${cell(row[label])}</td>`).join("")}</tr>`;
          }).join(""),
          `id="r-growth-table" data-total="${names.length}"`,
        )}
      </section>
      ${snapNames.map((name) => {
        const snap = snaps[name] || {};
        const posts = list(snap.posts).slice().sort((a, b) => (b.views_delta || 0) - (a.views_delta || 0));
        return `<section class="section card">
          <h2>${esc(name)} の短時間差分</h2>
          <p class="fine">${esc(snap.note || "")} 25件の表示増分合計 ${esc(fmt(snap.total_views_delta_25posts))}。</p>
          ${table(
            `<th>投稿</th><th class="num">開始</th><th class="num">終了</th><th class="num">増分</th><th class="num">時間</th>`,
            posts.map((post) => `<tr>
              <td class="clip">${esc(post.id)}</td>
              <td class="num">${fmt(post.views_t1)}</td>
              <td class="num">${fmt(post.views_t3 ?? post.views_t2)}</td>
              <td class="num">${fmt(post.views_delta)}</td>
              <td class="num">${fmt(post.hours_between, 2)}</td>
            </tr>`).join(""),
          )}
        </section>`;
      }).join("")}`;
    el.querySelector("#growth-account")?.addEventListener("change", (event) => {
      const next = ctx.readQuery();
      next.set("u", event.target.value);
      ctx.go("r-growth", next, { replace: true });
    });
  },
};
