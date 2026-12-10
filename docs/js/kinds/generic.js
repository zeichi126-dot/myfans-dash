import { esc, fmt } from "../format.js";

const SKIP = new Set(["id", "kind", "title", "description", "window"]);

function describe(value) {
  if (Array.isArray(value)) {
    const first = value.find((item) => item && typeof item === "object");
    return {
      kind: "配列",
      n: value.length,
      keys: first ? Object.keys(first) : [],
    };
  }
  if (value && typeof value === "object") {
    return { kind: "オブジェクト", n: Object.keys(value).length, keys: Object.keys(value).slice(0, 24) };
  }
  return { kind: typeof value, n: 0, keys: [] };
}

export const genericKind = {
  id: "generic",
  tabs: [
    {
      id: "overview",
      label: "内容",
      render(el, ctx) {
        const rows = Object.entries(ctx.dataset)
          .filter(([key]) => !SKIP.has(key))
          .map(([key, value]) => {
            const info = describe(value);
            return `<tr><td>${esc(key)}</td><td>${esc(info.kind)}</td><td class="num">${fmt(info.n)}</td><td>${esc(info.keys.join(", ") || "—")}</td></tr>`;
          }).join("");
        el.innerHTML = `
          <header class="page-head">
            <div>
              <p class="kicker">${esc(ctx.dataset.kind || "未登録")}</p>
              <h1>${esc(ctx.dataset.title || ctx.dataset.id)}</h1>
              <p class="lede">この kind 用の画面はまだありません。コレクションの件数と項目名だけを表示しています。画面を足す手順は README にあります。</p>
            </div>
          </header>
          <div class="table-wrap"><table><thead><tr><th>名前</th><th>型</th><th class="num">件数</th><th>項目</th></tr></thead><tbody>${rows || `<tr><td class="empty" colspan="4">コレクションがありません。</td></tr>`}</tbody></table></div>`;
      },
    },
  ],
};
