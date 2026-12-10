import { esc, fmt, fmtJstDate } from "../../format.js";
import { categoryHtml, guessBadge, list, templateLabel } from "../../region/labels.js";
import { badge, ext, namedList, statCard, table } from "../../ui.js";

export const rNetwork = {
  id: "r-network",
  label: "ネットワーク",
  count: (ds) => list(ds.network?.b_or_contact_accounts).length,
  render(el, ctx) {
    const network = ctx.dataset.network || {};
    const nodes = list(network.nodes);
    const edges = list(network.edges);
    const contacts = list(network.b_or_contact_accounts);
    const syncs = list(network.sync_posting_groups);
    const families = network.template_families_by_bio;
    const familyRows = families && !Array.isArray(families)
      ? Object.entries(families)
      : list(families).flatMap((item) => Object.entries(item));
    const reposts = list(network.repost_by_lists);
    const replies = network.stol29_reply_templates || {};
    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">連絡先と、同じ時刻の投稿</p>
          <h1>ネットワーク</h1>
          <p class="lede">${esc(network.thread_third_party_repliers_note || "")}</p>
        </div>
      </header>
      <section class="stats">
        ${statCard("ノード", fmt(nodes.length), "アカウント")}
        ${statCard("関係", fmt(edges.length), "コード共有とメンション")}
        ${statCard("連絡先", fmt(contacts.length), "B / 連絡用")}
        ${statCard("同時投稿", fmt(syncs.length), "推測")}
      </section>
      <section class="section">
        <h2>連絡先アカウント</h2>
        ${table(
          `<th>アカウント</th><th class="num">フォロワー</th><th>プロフィール</th><th>リンク</th><th>着地</th>`,
          contacts.map((account) => `<tr>
            <td>${account.profile_url ? ext(account.profile_url, `@${account.username}`) : esc(account.username)}${account.protected ? ` ${badge("非公開", "rose")}` : ""}</td>
            <td class="num">${fmt(account.followers)}</td>
            <td class="text-cell">${esc(account.bio || "")}</td>
            <td class="clip">${account.bio_link ? ext(account.bio_link, account.bio_link) : "—"}</td>
            <td>${categoryHtml(account.bio_link_destination?.category)}<div class="fine">${esc(account.bio_link_destination?.service || "")}</div></td>
          </tr>`).join(""),
          `id="r-contact-table" data-total="${contacts.length}"`,
        )}
      </section>
      <section class="section card">
        <h2>関係</h2>
        ${table(
          `<th>from</th><th>to</th><th>種類</th><th>メモ</th>`,
          edges.map((edge) => `<tr><td>${esc(edge.source)}</td><td>${esc(edge.target)}</td><td>${esc(edge.type)}</td><td>${esc(edge.note || "")}</td></tr>`).join(""),
          `id="r-edge-table" data-total="${edges.length}"`,
        )}
      </section>
      <section class="section">
        <h2>同時投稿の組 ${guessBadge(true)}</h2>
        <p class="fine">同じ型が同じ5分枠に3アカウント以上。予約や同一運用の推測で、APIがそう断言しているわけではありません。</p>
        ${table(
          `<th>型</th><th>時刻</th><th class="num">人数</th><th>アカウント</th><th>例</th>`,
          syncs.map((group) => `<tr>
            <td>${esc(templateLabel(group.template))}</td>
            <td class="nowrap">${esc(group.bucket_5min_jst || "")}</td>
            <td class="num">${fmt(group.n)}</td>
            <td class="clip">${namedList(group.accounts || [])}</td>
            <td>${list(group.example_urls).slice(0, 2).map((url) => ext(url, "投稿")).join(" ")}</td>
          </tr>`).join(""),
          `id="r-sync-table" data-total="${syncs.length}"`,
        )}
      </section>
      <section class="section card">
        <h2>プロフィール文が似ている組</h2>
        ${table(
          `<th>プロフィールの型</th><th class="num">人数</th><th>アカウント</th>`,
          familyRows.map(([label, names]) => `<tr><td class="text-cell">${esc(label)}</td><td class="num">${fmt(list(names).length)}</td><td class="clip">${namedList(names)}</td></tr>`).join(""),
        )}
      </section>
      <section class="split section">
        <article class="card">
          <h2>リポストした人</h2>
          <p class="fine">取得できた一部だけです。</p>
          ${reposts.map((item) => `<h3>${esc(item.source_account)} ${item.post_id ? esc(item.post_id) : ""}</h3>${table(
            `<th>アカウント</th><th class="num">フォロワー</th><th class="num">投稿</th><th>開設</th>`,
            list(item.retweeters).map((user) => `<tr><td>${esc(user.username)}</td><td class="num">${fmt(user.followers)}</td><td class="num">${fmt(user.tweets)}</td><td>${esc(fmtJstDate(user.created))}</td></tr>`).join(""),
          )}`).join("") || "<p>—</p>"}
        </article>
        <article class="card">
          <h2>自動リプライの文面</h2>
          <p class="fine">${esc(Object.entries(network).filter(([key, value]) => key.endsWith("_replies_total") && typeof value === "number").map(([key, value]) => `${key.replace(/_replies_total$/, "")} ${fmt(value)}件`).join("、") || "—")}</p>
          ${table(
            `<th>文面</th><th class="num">回数</th>`,
            Object.entries(replies).sort((a, b) => b[1] - a[1]).map(([text, n]) => `<tr><td>${esc(text)}</td><td class="num">${fmt(n)}</td></tr>`).join(""),
          )}
        </article>
      </section>`;
  },
};
