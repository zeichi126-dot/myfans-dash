import { clip, esc, fmt } from "../../format.js";
import { categoryHtml, list } from "../../region/labels.js";
import { ext, namedList, statCard, table } from "../../ui.js";

const open = new Set();

export const rLinks = {
  id: "r-links",
  label: "リンク",
  count: (ds) => list(ds.links?.links).length,
  render(el, ctx) {
    const pack = ctx.dataset.links || {};
    const rows = list(pack.links);
    const groups = list(pack.groups);
    const services = pack.short_link_services || {};
    const example = list(pack.affiliate_chain_example);
    const body = rows.map((row, index) => {
      const id = String(index);
      const shown = open.has(id);
      const chain = list(row.redirect_chain);
      return `<tr>
        <td>${esc(row.short_domain || "—")}</td>
        <td class="clip">${row.bio_url ? ext(row.bio_url, clip(row.bio_url, 36)) : "—"}</td>
        <td>${namedList(row.owners || [])}</td>
        <td>${esc(row.asp_code || "—")}</td>
        <td class="clip">${esc(row.final_host || "—")}</td>
        <td>${categoryHtml(row.destination?.category)}<div class="fine">${esc(clip(row.destination?.service || "", 72))}</div></td>
        <td><button type="button" class="ghost" data-open="${esc(id)}">${shown ? "閉じる" : `${chain.length}段`}</button></td>
      </tr>${shown ? `<tr class="detail"><td colspan="7"><ol class="chain">${chain.map((step) => `<li>${esc(step)}</li>`).join("") || "<li>連鎖なし</li>"}</ol>${row.final_url ? `<p>${ext(row.final_url, row.final_url)}</p>` : ""}${row.asp_final_url ? `<p class="fine">ASP着地 ${ext(row.asp_final_url, row.asp_final_url)}</p>` : ""}</td></tr>` : ""}`;
    }).join("");
    el.innerHTML = `
      <header class="page-head">
        <div>
          <p class="kicker">短縮 → ASP → 着地</p>
          <h1>リンク</h1>
          <p class="lede">${esc(pack.note || "プロフィールのリンクを展開した結果です。")} 分類名に inferred とあるものには「推測」を付けています。</p>
        </div>
      </header>
      <section class="stats">
        ${statCard("展開", fmt(rows.length), `ASPコード ${fmt(rows.filter((row) => row.asp_code).length)}`)}
        ${statCard("共有グループ", fmt(groups.length), "同じ着地・コード")}
        ${Object.entries(services).slice(0, 2).map(([host, text]) => statCard(host, "短縮", clip(text, 42))).join("")}
      </section>
      <section class="section card">
        <h2>短縮サービスのメモ</h2>
        ${table(
          `<th>ホスト</th><th>説明</th>`,
          Object.entries(services).map(([host, text]) => `<tr><td>${esc(host)}</td><td>${esc(text)}</td></tr>`).join(""),
        )}
      </section>
      <section class="section">
        <h2>連鎖</h2>
        ${table(
          `<th>短縮</th><th>URL</th><th>アカウント</th><th>ASP</th><th>最終ホスト</th><th>着地</th><th></th>`,
          body,
          `id="r-link-table" data-total="${rows.length}"`,
        )}
      </section>
      <section class="section card">
        <h2>同じコード・同じ着地</h2>
        ${table(
          `<th>グループ</th><th class="num">人数</th><th>アカウント</th><th>着地</th>`,
          groups.map((group) => `<tr>
            <td>${esc(group.group)}</td>
            <td class="num">${fmt(group.n_accounts)}</td>
            <td class="clip">${namedList(group.accounts || [])}</td>
            <td>${categoryHtml(group.destination?.category)}<div class="fine">${esc(clip(group.destination?.service || "", 80))}</div></td>
          </tr>`).join(""),
        )}
      </section>
      ${example.length ? `<section class="section card"><h2>連鎖の例</h2><ol class="chain">${example.map((step) => `<li>${esc(step)}</li>`).join("")}</ol></section>` : ""}`;
    el.querySelectorAll("[data-open]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-open");
        if (open.has(id)) open.delete(id);
        else open.add(id);
        rLinks.render(el, ctx);
      });
    });
  },
};
