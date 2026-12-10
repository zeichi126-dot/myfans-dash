import {
  BOMB_TYPES, FORM_ORDER, asList, bAccounts, bombCounts, filterUnits, formStats,
  hourCounts, lagSummary, mediaStats, median, phraseCounts, serviceCounts,
  sortUnits, summarizeShortlinks, textLengthStats,
} from "./domain.js";
import { esc, fmt, fmtJst, pct } from "./format.js";
import { accountRows, spreadGroups } from "./derive.js";
import { bars, chips, heat, inferred, kpi, miss, table, xLink } from "./widgets.js";

export const MYFANS_NAV = [
  ["overview", "概要", (ds) => ds.units.length],
  ["posts", "投稿", (ds) => ds.units.length],
  ["format", "形式", (ds) => new Set(ds.units.map((u) => u.form)).size],
  ["mf-accounts", "アカウント", (ds) => new Set(ds.units.map((u) => u.account)).size],
  ["bacc", "B垢", (ds) => bAccounts(ds.units).length],
  ["links", "リンク", (ds) => asList(ds.shortlinks).length],
  ["likebomb", "いいね爆", (ds) => bombCounts(ds.units).total],
  ["deleted", "消えた", (ds) => asList(ds.orphans).length],
  ["patterns", "パターン", null],
  ["groups", "つながり", null],
  ["guide", "解説", null],
];

function clip(text, n = 72) {
  const s = String(text || "");
  return s.length > n ? `${s.slice(0, n)}…` : s;
}

function postDetail(unit) {
  return `<p>${esc(unit.text || "—")}</p><p class="sm mut">${esc(unit.reply_text || "宣伝リプなし")}</p><p>${xLink(unit.url, "投稿") } ${xLink(String(unit.promo_reply_urls || "").split(/\s+/)[0], "リプ")}</p><p class="sm">到達 ${esc(unit.dest || "データ不足")}</p>`;
}

export function renderMyfans(ds, ui) {
  const units = asList(ds.units);
  const forms = formStats(units);
  const hours = hourCounts(units);
  const bombs = bombCounts(units);
  const services = serviceCounts(units);
  const shorts = summarizeShortlinks(asList(ds.shortlinks));
  const accounts = accountRows(units);
  const groups = spreadGroups(units);
  const sumImps = units.reduce((s, u) => s + (Number(u.imps) || 0), 0);
  const within = units.filter((u) => {
    const t = Date.parse(u.created);
    const a = Date.parse(ds.window?.start);
    const b = Date.parse(ds.window?.end);
    return !Number.isNaN(t) && t >= a && t <= b;
  }).length;
  const f = ui.posts;
  const filtered = sortUnits(filterUnits(units, f), f.sort, f.dir).map((unit) => ({
    ...unit,
    _id: unit.id,
    _detail: postDetail(unit),
  }));
  const postCols = [
    { key: "created", label: "日時", main: true, title: true, html: (u) => esc(u.jst || fmtJst(u.created)) },
    { key: "form", label: "形式", main: true, html: (u) => esc(u.form || "—") },
    { key: "account", label: "アカウント", main: true, html: (u) => esc(u.account || "—") },
    { key: "imps", label: "表示", num: true, main: true, html: (u) => fmt(u.imps) },
    { key: "imps_per_h", label: "表示/h", num: true, main: true, html: (u) => fmt(u.imps_per_h, 1) },
    { key: "likes", label: "いいね", num: true, main: true, html: (u) => fmt(u.likes) },
    { key: "g_imps", label: "伸び", num: true, html: (u) => miss(u.g_imps) },
    { key: "rts", label: "RT", num: true, html: (u) => fmt(u.rts) },
    { key: "promo", label: "宣伝", html: (u) => esc(u.promo_accounts || "—") },
    { key: "creator", label: "クリエイター", html: (u) => esc(u.creator || "—") },
    { key: "services", label: "リンク", html: (u) => esc(u.services || "—") },
  ];
  const activeChips = [f.q && `検索 ${f.q}`, f.form && f.form, f.service && f.service, f.bomb && f.bomb, f.min && `表示≥${f.min}`].filter(Boolean);
  const acc = ui.acc;
  const accRows = accounts.filter((row) => !acc.q || `${row.handle} ${row.formText} ${row.bText}`.toLowerCase().includes(acc.q.toLowerCase()));
  accRows.sort((a, b) => ((Number(b[acc.sort] ?? b.n) || 0) - (Number(a[acc.sort] ?? a.n) || 0)) * (acc.dir === "asc" ? -1 : 1));
  const accView = accRows.map((row) => ({
    ...row,
    _detail: `<p>形式 ${esc(row.formText || "—")}</p><p>B垢 ${esc(row.bText || "なし")}</p>`,
  }));

  return `
  <section id="overview">
    <h2>概要</h2>
    <p class="sub">${esc(ds.description || "")} 観測は ${esc(ds.window?.label || "—")}。窓の中の投稿は ${fmt(within)} 件、それより前が ${fmt(units.length - within)} 件です。</p>
    <div class="cards">
      ${kpi(fmt(units.length), "ユニット", "メイン投稿＋宣伝")}
      ${kpi(fmt(new Set(units.map((u) => u.account)).size), "アカウント")}
      ${kpi(fmt(sumImps), "表示の合計")}
      ${kpi(fmt(median(units.map((u) => u.imps))), "表示の中央値")}
      ${kpi(fmt(units.reduce((s, u) => s + (Number(u.likes) || 0), 0)), "いいねの合計")}
      ${kpi(fmt(asList(ds.orphans).length), "消えた親", "リプだけ残った")}
      ${kpi(fmt(bombs.total), "いいね爆", "【推測】")}
      ${kpi(fmt(groups.bGroups.length), "拡散グループ", "B垢が2人以上")}
      ${kpi(fmt(bAccounts(units).length), "B垢")}
      ${kpi(fmt(shorts.myfans), "MyFans着地", `展開 ${fmt(shorts.total)}`)}
    </div>
    <div class="grid">
      <div class="box"><h3>形式ごとの表示中央値</h3>${bars(forms.map((row) => ({ label: row.form, value: row.medianImps, display: fmt(row.medianImps) })))}</div>
      <div class="box"><h3>表示が多い投稿</h3>${bars(sortUnits(units, "imps", "desc").slice(0, 5).map((u) => ({ label: u.account || "—", value: u.imps, display: fmt(u.imps) })))}</div>
      <div class="box"><h3>表示/h が高い投稿</h3>${bars(sortUnits(units, "imps_per_h", "desc").slice(0, 5).map((u) => ({ label: u.account || "—", value: u.imps_per_h, display: `${fmt(u.imps_per_h, 1)} /時` })))}</div>
      <div class="box"><h3>投稿時刻</h3>${heat(hours)}</div>
    </div>
  </section>
  <section id="posts">
    <h2>投稿</h2>
    <p class="sub">全 ${fmt(units.length)} 件。初期は新しい順です。行を開くと本文と宣伝リプが出ます。</p>
    <div class="ctl"><div class="ctl-b">
      <label class="f">検索<input id="f-posts-q" data-sec="posts" data-key="q" type="search" placeholder="アカウント・本文・クリエイター・B垢" value="${esc(f.q)}"></label>
      <label class="f">形式<select data-sec="posts" data-key="form">${["", ...FORM_ORDER].map((v) => `<option value="${esc(v)}"${f.form === v ? " selected" : ""}>${esc(v || "すべて")}</option>`).join("")}</select></label>
      <label class="f">リンク<select data-sec="posts" data-key="service"><option value="">すべて</option>${services.map((s) => `<option ${f.service === s.service ? "selected" : ""}>${esc(s.service)}</option>`).join("")}</select></label>
      <label class="f">いいね爆<select data-sec="posts" data-key="bomb"><option value="">すべて</option><option value="any" ${f.bomb === "any" ? "selected" : ""}>疑いあり</option>${BOMB_TYPES.map((t) => `<option ${f.bomb === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
      <label class="f">表示の下限<input data-sec="posts" data-key="min" inputmode="numeric" value="${esc(f.min)}" placeholder="0"></label>
    </div></div>
    ${chips(activeChips)}
    ${table({ id: "t-posts", columns: postCols, rows: filtered, sort: f.sort, dir: f.dir, open: f.open, showExtra: f.cols, limit: f.limit })}
  </section>
  <section id="format">
    <h2>形式</h2>
    <p class="sub">大きな数字は表示数の中央値です。上位は各形式の一部で、全件は投稿にあります。</p>
    <div class="cards">${forms.map((row) => kpi(fmt(row.medianImps), row.form, `${fmt(row.n)}件 · /h ${fmt(row.medianImpsH, 1)}`)).join("")}</div>
    ${forms.map((row) => `<h3>${esc(row.form)}</h3>${table({
      id: `t-form-${row.form}`,
      columns: postCols.filter((c) => ["created", "account", "imps", "imps_per_h", "likes"].includes(c.key)).map((c) => ({ ...c, main: true })),
      rows: sortUnits(units.filter((u) => u.form === row.form), "imps", "desc").slice(0, 8).map((u) => ({ ...u, _id: u.id })),
      sort: "imps", dir: "desc", open: new Set(), showExtra: true, limit: 8,
    })}`).join("")}
  </section>
  <section id="mf-accounts">
    <h2>アカウント</h2>
    <p class="sub">メイン投稿のアカウントごとに、件数・表示の中央値・表示/h・使った形式・つながったB垢をまとめています。</p>
    <div class="ctl"><div class="ctl-b"><label class="f">検索<input id="f-acc-q" data-sec="acc" data-key="q" type="search" value="${esc(acc.q)}" placeholder="@アカウント"></label></div></div>
    ${table({
      id: "t-acc",
      columns: [
        { key: "handle", label: "アカウント", main: true, title: true, html: (r) => esc(r.handle) },
        { key: "n", label: "投稿数", num: true, main: true, html: (r) => fmt(r.n) },
        { key: "medianImps", label: "表示中央値", num: true, main: true, html: (r) => miss(r.medianImps) },
        { key: "medianImph", label: "表示/h", num: true, main: true, html: (r) => miss(r.medianImph, 1) },
        { key: "formText", label: "形式", main: true, html: (r) => esc(r.formText || "—") },
        { key: "bCount", label: "B垢", num: true, html: (r) => fmt(r.bCount) },
        { key: "bText", label: "B垢の名前", wrap: true, html: (r) => esc(r.bText || "—") },
        { key: "medianFollowers", label: "フォロワー中央値", num: true, html: (r) => miss(r.medianFollowers) },
      ],
      rows: accView, sort: acc.sort, dir: acc.dir, open: acc.open, showExtra: acc.cols, limit: acc.limit,
    })}
  </section>
  <section id="bacc">
    <h2>B垢</h2>
    <p class="sub">宣伝リプのアカウントが投稿者と違うものをB垢としています。遅延は分です。${inferred()}</p>
    ${(() => {
      const lags = lagSummary(units);
      const rows = bAccounts(units).sort((a, b) => b.posts - a.posts);
      return `<div class="cards">${kpi(`${fmt(lags.b, 1)}分`, "B垢の遅延中央値", `A垢は ${fmt(lags.a, 1)}分`)}${kpi(fmt(rows.length), "B垢")}</div>${table({
        id: "t-bacc",
        columns: [
          { key: "handle", label: "B垢", main: true, title: true, html: (r) => esc(r.handle) },
          { key: "posts", label: "投稿", num: true, main: true, html: (r) => fmt(r.posts) },
          { key: "mains", label: "相手", num: true, main: true, html: (r) => fmt(r.mains) },
          { key: "medianLag", label: "遅延", num: true, main: true, html: (r) => miss(r.medianLag, 1) },
          { key: "creators", label: "クリエイター", num: true, html: (r) => fmt(r.creators) },
          { key: "services", label: "リンク", html: (r) => esc(r.services || "—") },
        ],
        rows: rows.map((r) => ({ ...r, _id: r.key })),
        sort: "posts", dir: "desc", open: new Set(), showExtra: ui.bacc.cols, limit: ui.bacc.limit,
      })}`;
    })()}
  </section>
  <section id="links">
    <h2>リンク</h2>
    <p class="sub">投稿に付いた表記と、短縮URLを開いた結果です。MyFans着地 ${fmt(shorts.myfans)} / ${fmt(shorts.total)}。</p>
    <div class="box">${bars(services.slice(0, 8).map((s) => ({ label: s.service, value: s.n, display: fmt(s.n) })))}</div>
    ${table({
      id: "t-links",
      columns: [
        { key: "url", label: "短縮", main: true, title: true, html: (r) => esc(clip(r.url, 42)) },
        { key: "host", label: "サービス", main: true, html: (r) => esc(r.host || "—") },
        { key: "final", label: "着地", main: true, wrap: true, html: (r) => esc(clip(r.final || r.error || "データ不足", 80)) },
        { key: "flag", label: "結果", main: true, html: (r) => r.final_is_myfans === true ? "MyFans" : r.final_is_myfans === false ? "他" : "データ不足" },
      ],
      rows: asList(ds.shortlinks).map((r, i) => ({ ...r, _id: i, host: (() => { try { return new URL(r.url).hostname; } catch { return "—"; } })() })),
      sort: "url", dir: "asc", open: new Set(), showExtra: true, limit: ui.links.limit,
    })}
  </section>
  <section id="likebomb">
    <h2>いいね爆 ${inferred()}</h2>
    <p class="sub">いいねした人の一覧は取れていないので、比率からの印です。断定ではありません。</p>
    <div class="cards">${bombs.rows.map((row) => kpi(fmt(row.n), row.type)).join("")}</div>
    ${table({
      id: "t-bomb",
      columns: postCols.filter((c) => ["created", "account", "imps", "likes", "rts"].includes(c.key)).map((c) => ({ ...c, main: true })),
      rows: sortUnits(units.filter((u) => u.bomb), "likes", "desc").map((u) => ({ ...u, _id: u.id, _detail: `<p>${esc(u.bomb)}</p>${postDetail(u)}` })),
      sort: "likes", dir: "desc", open: ui.bombs.open, showExtra: true, limit: ui.bombs.limit,
    })}
  </section>
  <section id="deleted">
    <h2>消えた投稿</h2>
    <p class="sub">親投稿は無く、宣伝リプだけが残っています。ユニットの件数には入っていません。</p>
    ${table({
      id: "t-del",
      columns: [
        { key: "t", label: "日時", main: true, title: true, html: (r) => esc(fmtJst(r.reply_time)) },
        { key: "user", label: "返信", main: true, html: (r) => esc(r.reply_user || "—") },
        { key: "parent", label: "親", main: true, html: (r) => esc(r.parent_user || "—") },
        { key: "self", label: "関係", main: true, html: (r) => r.self ? "自己" : "別垢" },
        { key: "text", label: "本文", wrap: true, html: (r) => esc(clip(r.text, 80)) },
      ],
      rows: asList(ds.orphans).map((r) => ({ ...r, _id: r.reply_id })),
      sort: "t", dir: "desc", open: new Set(), showExtra: true, limit: ui.deleted.limit,
    })}
  </section>
  <section id="patterns">
    <h2>形式パターン</h2>
    <div class="grid">
      <div class="box"><h3>メディア</h3>${bars(mediaStats(units).groups.map((r) => ({ label: r.key, value: r.n, display: `中央値 ${fmt(r.medianImps)}` })))}</div>
      <div class="box"><h3>本文の長さ</h3>${bars(textLengthStats(units).map((r) => ({ label: r.label, value: r.n, display: `中央値 ${fmt(r.medianImps)}` })))}</div>
    </div>
    <h3>言い回し</h3>
    ${table({
      id: "t-phrase",
      columns: [
        { key: "label", label: "語句", main: true, title: true, html: (r) => esc(r.label) },
        { key: "main", label: "本文", num: true, main: true, html: (r) => fmt(r.main) },
        { key: "reply", label: "リプ", num: true, main: true, html: (r) => fmt(r.reply) },
        { key: "either", label: "どちらか", num: true, main: true, html: (r) => fmt(r.either) },
      ],
      rows: phraseCounts(units).filter((r) => r.either > 0),
      sort: "either", dir: "desc", open: new Set(), showExtra: true, limit: 30,
    })}
  </section>
  <section id="groups">
    <h2>つながり ${inferred()}</h2>
    <p class="sub">同じB垢が複数の投稿者に付く、同じアフィリエイトコード、15分以内のよく似た本文です。運営が同一だという断定ではありません。</p>
    <h3>B垢がつないでいる組</h3>
    <p class="sm mut">${fmt(groups.bGroups.length)} 組。相手が2アカウント以上のB垢です。</p>
    ${table({
      id: "t-bgrp",
      columns: [
        { key: "handle", label: "B垢", main: true, title: true, html: (r) => esc(r.handle) },
        { key: "mainCount", label: "相手", num: true, main: true, html: (r) => fmt(r.mainCount) },
        { key: "n", label: "リプ", num: true, main: true, html: (r) => fmt(r.n) },
        { key: "mains", label: "アカウント", wrap: true, main: true, html: (r) => esc(r.mains.slice(0, 8).join(" ")) },
      ],
      rows: groups.bGroups.map((r) => ({ ...r, _id: r.handle })),
      sort: "mainCount", dir: "desc", open: new Set(), showExtra: true, limit: ui.groups.limit,
    })}
    <h3>同じリンクコード</h3>
    <p class="sm mut">${fmt(groups.affGroups.length)} コード。dest の aff= が2アカウント以上で一致。</p>
    ${table({
      id: "t-aff",
      columns: [
        { key: "code", label: "コード", main: true, title: true, html: (r) => esc(clip(r.code, 18)) },
        { key: "n", label: "アカウント", num: true, main: true, html: (r) => fmt(r.n) },
        { key: "accounts", label: "名前", wrap: true, main: true, html: (r) => esc(r.accounts.slice(0, 6).join(" ")) },
      ],
      rows: groups.affGroups.map((r) => ({ ...r, _id: r.code })),
      sort: "n", dir: "desc", open: new Set(), showExtra: true, limit: 30,
    })}
    <h3>近い時刻の似た本文</h3>
    <p class="sm mut">${fmt(groups.syncGroups.length)} 組。15分枠で本文の先頭が同じ、別アカウント。</p>
    ${table({
      id: "t-sync",
      columns: [
        { key: "text", label: "本文", main: true, title: true, wrap: true, html: (r) => esc(r.text) },
        { key: "n", label: "人数", num: true, main: true, html: (r) => fmt(r.n) },
        { key: "accounts", label: "アカウント", main: true, html: (r) => esc(r.accounts.slice(0, 6).join(" ")) },
      ],
      rows: groups.syncGroups.slice(0, 40).map((r, i) => ({ ...r, _id: i })),
      sort: "n", dir: "desc", open: new Set(), showExtra: true, limit: 20,
    })}
  </section>
  <section id="guide">
    <h2>数字の見方</h2>
    <dl class="guide">
      <dt>ユニット</dt><dd>メイン投稿1件と、それに付いた宣伝リプライを1件と数えます。</dd>
      <dt>表示</dt><dd>取得時点のインプレッションです。合計は足し上げ、中央値は件数のちょうど真ん中です。</dd>
      <dt>表示/h</dt><dd>表示 ÷ 投稿からの経過時間です。新しい投稿と古い投稿を同じ土俵で見るための速度です。</dd>
      <dt>伸び</dt><dd>2時点で測れた表示の増分（g_imps）です。測れていない投稿は「データ不足」です。</dd>
      <dt>形式</dt><dd>メインのみ=本文にリンク。A垢リプ=投稿者自身の返信。B垢リプ=別アカウントの返信です。</dd>
      <dt>B垢</dt><dd>宣伝したアカウントが投稿者と違うもの。遅延は投稿から返信までの分です。</dd>
      <dt>いいね爆 ${inferred()}</dt><dd>いいねとRTが一緒、RTが0でいいねだけ、いいねとブックマークが同数で表示がほとんどない、の3種類です。いいねした人は見えていないので推測です。</dd>
      <dt>消えた投稿</dt><dd>親が削除され、リンク付きリプライだけが残ったものです。</dd>
      <dt>拡散グループ ${inferred()}</dt><dd>1つのB垢が2つ以上の投稿アカウントに付いているまとまりです。同一運営とは断定しません。</dd>
      <dt>同じリンクコード ${inferred()}</dt><dd>到達URLの aff= が一致するアカウントです。コードの共有は運営が同じだという証拠ではありません。</dd>
      <dt>近い時刻の似た本文 ${inferred()}</dt><dd>15分以内に、別アカウントが本文の先頭36字まで同じ投稿をしています。</dd>
      <dt>中央値</dt><dd>小さい順に並べたとき真ん中の値です。平均より、1件の巨大な表示に引っ張られません。</dd>
      <dt>データ不足</dt><dd>その項目が観測に入っていない、または計算できない状態です。0とは違います。</dd>
    </dl>
  </section>`;
}
