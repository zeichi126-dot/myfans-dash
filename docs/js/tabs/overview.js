import {
  asList,
  bAccounts,
  bombCounts,
  createdInWindow,
  formStats,
  hourCounts,
  lagSummary,
  mediaStats,
  median,
  phraseCounts,
  retweeterRows,
  serviceCounts,
  sortUnits,
  summarizeShortlinks,
} from "../domain.js";
import { esc, fmt, fmtJst, pct, xPostUrl, xUserUrl } from "../format.js";
import { barList, ext, formBadge, hourChart, statCard, table } from "../ui.js";

function findings(ds, units) {
  const accounts = new Set(units.map((unit) => unit.account).filter(Boolean)).size;
  const named = units.filter((unit) => String(unit.creator ?? "").trim()).length;
  const creators = new Set(units.map((unit) => String(unit.creator ?? "").trim()).filter(Boolean)).size;
  let within = 0;
  let older = 0;
  for (const unit of units) {
    const inside = createdInWindow(unit.created, ds.window);
    if (inside === true) within += 1;
    else if (inside === false) older += 1;
  }
  const forms = Object.fromEntries(formStats(units).map((row) => [row.form, row]));
  const a = forms["A垢リプ"];
  const b = forms["B垢リプ"];
  const main = forms["メインのみ"];
  const bAcc = bAccounts(units).sort((x, y) => y.posts - x.posts);
  const lags = lagSummary(units);
  const media = Object.fromEntries(mediaStats(units).groups.map((row) => [row.key, row]));
  const services = serviceCounts(units).slice(0, 3).map((row) => `${row.service} ${fmt(row.n)}`).join("、");
  const shorts = summarizeShortlinks(asList(ds.shortlinks));
  const bombs = bombCounts(units);
  const bombText = bombs.rows.map((row) => `${row.type} ${fmt(row.n)}`).join("、");
  const reposts = retweeterRows(ds.reposted_by);
  const repeats = reposts.rows.filter((row) => row.n >= 2).length;
  const suspected = reposts.posts.filter((post) => !post.control).length;
  const controls = reposts.posts.filter((post) => post.control).length;
  const orphans = asList(ds.orphans);
  const selfOrphans = orphans.filter((row) => row.self === true || row.self === "true").length;
  const phrases = Object.fromEntries(phraseCounts(units).map((row) => [row.label, row.either]));
  const growth = units.filter((unit) => unit.g_imps != null && unit.g_imps !== "");
  const phraseText = ["フル見つけました", "フル👇", "すぐ消す", "24時間で消す", "本編はこちら", "動画の続き"]
    .filter((label) => phrases[label])
    .map((label) => `「${label}」${fmt(phrases[label])}`)
    .join("、");

  const lines = [
    `ユニットは ${fmt(units.length)} 件です。投稿アカウント ${fmt(accounts)}、クリエイター名が付いているもの ${fmt(named)} 件（${fmt(creators)} 人）。観測窓のあいだに投稿されたものは ${fmt(within)} 件で、それより前の投稿が ${fmt(older)} 件残っています。`,
  ];
  if (a && b && main) {
    lines.push(`形式は A垢リプ ${fmt(a.n)}、メインのみ ${fmt(main.n)}、B垢リプ ${fmt(b.n)}。表示数の中央値は B垢リプ ${fmt(b.medianImps)}、A垢リプ ${fmt(a.medianImps)}、メインのみ ${fmt(main.medianImps)}。1時間あたりの表示も ${fmt(b.medianImpsH, 1)}、${fmt(a.medianImpsH, 1)}、${fmt(main.medianImpsH, 1)} と同じ順です。フォロワー中央値はメインのみが ${fmt(main.medianFollowers)} と最も高く、フォロワーの多さと表示数は揃っていません。`);
  }
  if (bAcc[0]) {
    lines.push(`別アカウント（B垢）は ${fmt(bAcc.length)}。最多は ${bAcc[0].handle} の ${fmt(bAcc[0].posts)} 件です。B垢リプの遅延中央値は ${fmt(lags.b, 1)} 分、A垢の自己リプは ${fmt(lags.a, 1)} 分で、どちらも投稿の直後に付きます。`);
  }
  lines.push(`動画つきの表示中央値は ${fmt(media["動画"]?.medianImps)}（${fmt(media["動画"]?.n)} 件）、メディアなしは ${fmt(media["なし"]?.medianImps)}（${fmt(media["なし"]?.n)} 件）です。判定できないものが ${fmt(media["不明"]?.n)} 件あるので、この差は判明した分だけの比較です。リンク表記は ${services}。短縮URLの展開 ${fmt(shorts.total)} 件のうち、MyFans に着地したのは ${fmt(shorts.myfans)} 件です。`);
  lines.push(`いいねの付き方が不自然な投稿は ${fmt(bombs.total)} 件（${bombText}）。RTした人を追った疑い投稿は ${fmt(suspected)} 件で、そのうち2件以上に出るアカウントは ${fmt(repeats)} です。通常の伸びの対照が ${fmt(controls)} 件入っています。`);
  lines.push(`親投稿が消え、宣伝リプだけ残ったものは ${fmt(orphans.length)} 件（自己リプ ${fmt(selfOrphans)}）。ユニットに入れなかった部外者リプは ${fmt(asList(ds.excluded_totsu).length)} 件です。リプの定型は ${phraseText}。表示の増分を測れた投稿は ${fmt(growth.length)} 件で、増分の中央値は ${fmt(median(growth.map((unit) => unit.g_imps)))} です。`);
  return lines;
}

function miniRows(units, key, hrefForPost) {
  return sortUnits(units.filter((unit) => unit[key] != null && unit[key] !== ""), key, "desc")
    .slice(0, 5)
    .map((unit) => {
      const account = xUserUrl(unit.account);
      const post = safePost(unit);
      return `<tr>
        <td>${esc(unit.jst || fmtJst(unit.created))}</td>
        <td>${account ? ext(account, unit.account) : esc(unit.account || "—")}</td>
        <td>${formBadge(unit.form)}</td>
        <td class="num">${fmt(unit[key], key === "imps_per_h" ? 1 : 0)}</td>
        <td>${post ? ext(post, "開く") : "—"}</td>
      </tr>`;
    }).join("");
}

function safePost(unit) {
  return xPostUrl(unit.id) || unit.url || "";
}

export const overview = {
  id: "overview",
  label: "概要",
  render(el, ctx) {
    const ds = ctx.dataset;
    const units = asList(ds.units);
    const forms = formStats(units);
    const hours = hourCounts(units);
    const peak = hours.indexOf(Math.max(...hours));
    const services = serviceCounts(units);
    const media = mediaStats(units).groups;
    const bombs = bombCounts(units);
    const accounts = new Set(units.map((unit) => unit.account).filter(Boolean)).size;
    const creators = new Set(units.map((unit) => String(unit.creator ?? "").trim()).filter(Boolean)).size;
    const named = units.filter((unit) => String(unit.creator ?? "").trim()).length;
    const bCount = bAccounts(units).length;
    let within = 0;
    for (const unit of units) if (createdInWindow(unit.created, ds.window) === true) within += 1;
    const sumImps = units.reduce((sum, unit) => sum + (Number(unit.imps) || 0), 0);
    const sumLikes = units.reduce((sum, unit) => sum + (Number(unit.likes) || 0), 0);
    const sumRts = units.reduce((sum, unit) => sum + (Number(unit.rts) || 0), 0);
    const orphans = asList(ds.orphans);
    const selfOrphans = orphans.filter((row) => row.self === true || row.self === "true").length;
    const postsByImps = ctx.href("posts", new URLSearchParams({ sort: "imps", dir: "desc" }));
    const postsByGrowth = ctx.href("posts", new URLSearchParams({ sort: "g_imps", dir: "desc" }));

    const formRows = forms.map((row) => `<tr>
      <td>${formBadge(row.form)}</td>
      <td class="num">${fmt(row.n)}</td>
      <td class="num">${pct(row.n, units.length)}</td>
      <td class="num">${fmt(row.medianImps)}</td>
      <td class="num">${fmt(row.medianImpsH, 1)}</td>
      <td class="num">${fmt(row.maxImps)}</td>
      <td class="num">${fmt(row.medianFollowers)}</td>
      <td class="num">${row.medianLag == null ? "—" : fmt(row.medianLag, 1)}</td>
      <td><a href="${esc(ctx.href("posts", new URLSearchParams({ form: row.form, sort: "imps", dir: "desc" })))}">一覧</a></td>
    </tr>`).join("");

    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">${esc(ds.title || "データセット")}</p>
          <h1>概要</h1>
          <p class="lede">${esc(ds.description || "")}${ds.window?.label ? `観測期間は ${esc(ds.window.label)}。` : ""}</p>
        </div>
      </header>
      <section class="stats">
        ${statCard("ユニット", fmt(units.length), `窓内の投稿 ${fmt(within)}`, "units")}
        ${statCard("アカウント", fmt(accounts), `B垢 ${fmt(bCount)}`, "accounts")}
        ${statCard("クリエイター", fmt(creators), `判明 ${fmt(named)} 件`, "creators")}
        ${statCard("表示の合計", fmt(sumImps), `中央値 ${fmt(median(units.map((unit) => unit.imps)))}`, "imps")}
        ${statCard("いいねの合計", fmt(sumLikes), `RT ${fmt(sumRts)}`, "likes")}
        ${statCard("消えた親投稿", fmt(orphans.length), `自己リプ ${fmt(selfOrphans)}`, "orphans")}
      </section>
      <section class="split section">
        <article class="card">
          <h2>要点</h2>
          <ol class="findings">${findings(ds, units).map((line) => `<li>${esc(line)}</li>`).join("")}</ol>
        </article>
        <article class="card">
          <h2>形式ごとの表示</h2>
          <p class="fine">中央値。表示/h は観測時点の表示数を経過時間で割ったもの。</p>
          ${barList(forms.map((row) => ({ label: row.form, value: row.medianImps, display: fmt(row.medianImps) })))}
        </article>
      </section>
      <section class="section card">
        <h2>形式の数値</h2>
        ${table(
          `<th>形式</th><th class="num">件数</th><th class="num">割合</th><th class="num">表示</th><th class="num">表示/h</th><th class="num">最大</th><th class="num">フォロワー</th><th class="num">遅延(分)</th><th></th>`,
          formRows,
        )}
      </section>
      <section class="section card">
        <h2>投稿時刻（日本時間）</h2>
        <p class="fine">いちばん多いのは ${peak}時台（${fmt(hours[peak])} 件）。</p>
        ${hourChart(hours)}
      </section>
      <section class="thirds section">
        <article class="card">
          <h2>リンク表記</h2>
          ${barList(services.slice(0, 6).map((row) => ({ label: row.service, value: row.n, display: fmt(row.n) })))}
          <p class="more"><a href="${esc(ctx.href("links"))}">短縮リンクへ</a></p>
        </article>
        <article class="card">
          <h2>いいね爆の疑い</h2>
          ${barList(bombs.rows.map((row) => ({ label: row.type, value: row.n, display: fmt(row.n) })))}
          <p class="more"><a href="${esc(ctx.href("likebomb"))}">いいね爆 / RT爆へ</a></p>
        </article>
        <article class="card">
          <h2>メディア</h2>
          ${barList(media.map((row) => ({ label: row.key, value: row.medianImps, display: `中央値 ${fmt(row.medianImps)}` })))}
          <p class="more"><a href="${esc(ctx.href("patterns"))}">形式パターンへ</a></p>
        </article>
      </section>
      <section class="split section">
        <article class="card">
          <h2>表示数の多い投稿</h2>
          ${table(`<th>日時</th><th>アカウント</th><th>形式</th><th class="num">表示</th><th></th>`, miniRows(units, "imps"))}
          <p class="more"><a href="${esc(postsByImps)}">表示数の順で一覧</a></p>
        </article>
        <article class="card">
          <h2>計測できた伸び</h2>
          <p class="fine">2時点のあいだの表示増分（g_imps）。未計測は除いています。</p>
          ${table(`<th>日時</th><th>アカウント</th><th>形式</th><th class="num">伸び</th><th></th>`, miniRows(units, "g_imps"))}
          <p class="more"><a href="${esc(postsByGrowth)}">伸びの順で一覧</a></p>
        </article>
      </section>`;
  },
};
