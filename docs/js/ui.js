import { esc, fmt, safeUrl } from "./format.js";

export function statCard(label, value, sub, stat) {
  return `<article class="stat">
    <div class="stat-label">${esc(label)}</div>
    <div class="stat-value"${stat ? ` data-stat="${esc(stat)}"` : ""}>${esc(value)}</div>
    ${sub ? `<div class="stat-sub">${esc(sub)}</div>` : ""}
  </article>`;
}

export function badge(text, tone = "slate") {
  return `<span class="badge tone-${esc(tone)}">${esc(text)}</span>`;
}

export function formBadge(form) {
  const tone = {
    メインのみ: "slate",
    A垢リプ: "sage",
    B垢リプ: "gold",
    "A垢+B垢リプ": "sky",
    "メイン+リプ": "sky",
  }[form] || "slate";
  return badge(form || "—", tone);
}

export function ext(url, label) {
  const href = safeUrl(url);
  const text = label ?? url ?? "—";
  if (!href) return esc(text);
  return `<a class="ext" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
}

export function barList(items) {
  const max = Math.max(1, ...items.map((item) => Number(item.value) || 0));
  return `<div class="bars">${items.map((item) => {
    const width = Math.max(0, Math.min(100, ((Number(item.value) || 0) / max) * 100));
    return `<div class="bar">
      <div class="bar-label" title="${esc(item.label)}">${esc(item.label)}</div>
      <div class="bar-track"><div class="bar-fill" style="width:${width.toFixed(1)}%"></div></div>
      <div class="bar-val">${esc(item.display ?? fmt(item.value))}</div>
    </div>`;
  }).join("")}</div>`;
}

export function hourChart(counts) {
  const max = Math.max(1, ...counts);
  const peak = counts.indexOf(max);
  return `<div class="hours" role="img" aria-label="投稿時刻の分布（日本時間）">${counts.map((count, hour) => {
    const height = Math.max(count ? 4 : 0, (count / max) * 100);
    return `<div class="hour${hour === peak ? " is-peak" : ""}" title="${hour}時台 ${fmt(count)}件">
      <div class="hour-col"><div class="hour-fill" style="height:${height.toFixed(1)}%"></div></div>
      <div class="hour-label">${hour % 3 === 0 ? hour : ""}</div>
    </div>`;
  }).join("")}</div>`;
}

export function selectOptions(items, selected, allLabel) {
  const options = [`<option value="">${esc(allLabel)}</option>`];
  for (const item of items) {
    const value = item.value ?? item;
    const label = item.label ?? item;
    const isSelected = String(value) === String(selected) ? " selected" : "";
    options.push(`<option value="${esc(value)}"${isSelected}>${esc(label)}</option>`);
  }
  return options.join("");
}

export function table(headers, rows, attrs = "") {
  return `<div class="table-wrap"><table ${attrs}><thead><tr>${headers}</tr></thead><tbody>${rows || `<tr><td class="empty" colspan="12">該当なし</td></tr>`}</tbody></table></div>`;
}

export function namedList(items, empty = "—") {
  const list = [...items];
  if (!list.length) return esc(empty);
  const text = list.length > 2 ? `${list.slice(0, 2).join("、")} ほか${list.length - 2}` : list.join("、");
  return `<span title="${esc(list.join("、"))}">${esc(text)}</span>`;
}
