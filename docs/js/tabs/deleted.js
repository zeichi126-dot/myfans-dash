import { asList, extractUrls, hostOf } from "../domain.js";
import { esc, fmt, fmtJst, xPostUrl, xUserUrl } from "../format.js";
import { badge, ext, statCard, table } from "../ui.js";

function isSelf(row) {
  return row.self === true || row.self === "true";
}

function linkCell(value) {
  const urls = extractUrls(value);
  const text = String(value ?? "").replace(/https?:\/\/\S+/g, "").trim();
  const links = urls.map((url) => `<div>${ext(url, url)}</div>`).join("");
  return `${text ? `<div>${esc(text)}</div>` : ""}${links || (text ? "" : "—")}`;
}

export const deleted = {
  id: "deleted",
  label: "消えた投稿",
  count: (ds) => asList(ds.orphans).length,
  render(el, ctx) {
    const orphans = asList(ctx.dataset.orphans);
    const excluded = asList(ctx.dataset.excluded_totsu);
    const self = orphans.filter(isSelf).length;
    const other = orphans.length - self;
    const services = new Map();
    for (const row of orphans) {
      const label = String(row.link ?? "").split(" ")[0] || "（なし）";
      services.set(label, (services.get(label) || 0) + 1);
    }
    const body = [...orphans].sort((a, b) => Date.parse(b.reply_time) - Date.parse(a.reply_time)).map((row) => {
      const reply = xPostUrl(row.reply_id);
      const parent = xPostUrl(row.parent_id);
      return `<tr>
        <td class="nowrap">${esc(fmtJst(row.reply_time))}</td>
        <td>${xUserUrl(row.reply_user) ? ext(xUserUrl(row.reply_user), row.reply_user) : esc(row.reply_user || "—")}</td>
        <td>${xUserUrl(row.parent_user) ? ext(xUserUrl(row.parent_user), row.parent_user) : esc(row.parent_user || "—")}</td>
        <td>${badge(isSelf(row) ? "自己" : "別垢", isSelf(row) ? "sage" : "gold")}</td>
        <td class="text-cell">${esc(row.text || "—")}</td>
        <td>${linkCell(row.link)}</td>
        <td>${reply ? ext(reply, "リプ") : "—"}</td>
        <td>${parent ? ext(parent, "親") : "—"}</td>
      </tr>`;
    }).join("");
    const excludedBody = excluded.map((row) => `<tr>
      <td>${xUserUrl(row.user) ? ext(xUserUrl(row.user), row.user) : esc(row.user || "—")}</td>
      <td>${xUserUrl(row.to) ? ext(xUserUrl(row.to), row.to) : esc(row.to || "—")}</td>
      <td class="num">${fmt(row.lag, 1)}</td>
      <td class="text-cell">${esc(row.text || "—")}</td>
      <td>${row.url ? ext(row.url, "開く") : "—"}</td>
    </tr>`).join("");
    const serviceText = [...services.entries()].map(([name, n]) => `${name} ${fmt(n)}`).join(" · ");
    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">親が消え、宣伝リプだけ残ったもの</p>
          <h1>消えた投稿</h1>
          <p class="lede">メイン投稿はもう無く、リンク付きリプライだけが残っている記録です。ユニットの件数には入っていません。</p>
        </div>
      </header>
      <section class="stats">
        ${statCard("孤児リプ", fmt(orphans.length), serviceText || "—", "orphan-count")}
        ${statCard("自己リプ", fmt(self), "投稿者自身")}
        ${statCard("別垢", fmt(other), "投稿者とは別")}
        ${statCard("除外した部外者リプ", fmt(excluded.length), "ユニットには未収録")}
      </section>
      <section class="section">
        ${table(
          `<th>返信日時</th><th>返信</th><th>親</th><th>関係</th><th>本文</th><th>リンク</th><th></th><th></th>`,
          body,
          `id="orphan-table" data-total="${orphans.length}"`,
        )}
      </section>
      <section class="section">
        <h2>観測から外した部外者リプ</h2>
        <p class="fine">本筋と関係がないとしてユニットに入れなかったリプライです。遅延は分。ホストの例: ${esc([...new Set(excluded.flatMap((row) => extractUrls(row.text).map(hostOf)))].slice(0, 4).join("、") || "—")}</p>
        ${table(`<th>返信</th><th>宛先</th><th class="num">遅延(分)</th><th>本文</th><th></th>`, excludedBody, `id="excluded-table" data-total="${excluded.length}"`)}
      </section>`;
  },
};
