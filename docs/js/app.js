import { decryptBundle } from "./crypto.js";
import { fmt, fmtJst, esc } from "./format.js";
import { resolveKind } from "./kinds/index.js";
import { go, parseRoute, routeHash, startRouter } from "./router.js";
import { invalidatePosts } from "./tabs/posts.js";

const BUNDLE_KEY = "kansoku.bundle.v2";
const PASS_KEY = "kansoku.pass.v2";
const MESSAGES = {
  empty: "パスワードを入力してください。",
  password: "パスワードが違います。",
  missing: "暗号化ファイルがありません。README の手順で docs/data.enc を生成してください。",
  format: "暗号化ファイルの形式を読めません。",
  network: "暗号化ファイルを取得できません。",
};

const root = document.getElementById("root");
const state = { bundle: null };
let lastKey = "";

function tabCount(tab, dataset) {
  if (typeof tab.count !== "function") return null;
  try {
    return tab.count(dataset);
  } catch {
    return null;
  }
}

function indexBundle(bundle) {
  const ids = Object.keys(bundle.datasets);
  const tabOwner = {};
  const homeByDataset = {};
  for (const id of ids) {
    const kind = resolveKind(bundle.datasets[id]);
    homeByDataset[id] = kind.home || kind.tabs?.[0]?.id || "overview";
    for (const tab of kind.tabs || []) tabOwner[tab.id] = id;
  }
  return { ids, tabOwner, homeByDataset };
}

function switcherHtml(dataset, ids, bundle, homeByDataset) {
  if (ids.length < 2) return "";
  const links = ids.map((id) => {
    const item = bundle.datasets[id];
    const href = routeHash(id, homeByDataset[id] || "overview", null);
    const on = id === dataset.id ? ` aria-current="true"` : "";
    return `<a class="switch" href="${esc(href)}"${on}>${esc(item.short || item.title || id)}</a>`;
  }).join("");
  return `<div class="topbar"><div class="switcher" role="tablist" aria-label="データセット">${links}</div></div>`;
}

function shell(dataset, tabs, activeId, ids, bundle, homeByDataset) {
  const nav = tabs.map((tab) => {
    const count = tabCount(tab, dataset);
    const href = routeHash(dataset.id, tab.id, null, ids);
    const current = tab.id === activeId ? ` aria-current="page"` : "";
    return `<a class="nav-link" href="${esc(href)}"${current}><span>${esc(tab.label)}</span>${count == null ? "" : `<span class="nav-count">${esc(fmt(count))}</span>`}</a>`;
  }).join("");
  return `<div class="shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="mark" aria-hidden="true">観</div>
        <div>
          <div class="brand-name">観測台</div>
          <div class="brand-sub">${esc(dataset.title || dataset.id)}</div>
        </div>
      </div>
      ${dataset.window?.label ? `<p class="window">${esc(dataset.window.label)}</p>` : ""}
      <nav class="nav" aria-label="画面">${nav}</nav>
      <div class="side-foot">
        <p class="fine">復号結果はこのタブを閉じるまで残します。</p>
        <p class="fine">バンドル ${esc(fmtJst(bundle.createdAt))}</p>
        <button type="button" class="lock" id="lock">ロック</button>
      </div>
    </aside>
    <div class="workspace">
      ${switcherHtml(dataset, ids, bundle, homeByDataset)}
      <main id="main"></main>
    </div>
  </div>`;
}

function render() {
  const bundle = state.bundle;
  if (!bundle) return;
  const { ids, tabOwner, homeByDataset } = indexBundle(bundle);
  if (!ids.length) {
    root.innerHTML = `<p class="gate-error stand">データセットがありません。</p>`;
    return;
  }
  const route = parseRoute(ids, tabOwner, homeByDataset);
  const dataset = bundle.datasets[route.datasetId] || bundle.datasets[ids[0]];
  const kind = resolveKind(dataset);
  const tabs = kind.tabs?.length ? kind.tabs : resolveKind({ kind: "generic" }).tabs;
  const tab = tabs.find((item) => item.id === route.tab) || tabs[0];
  const active = document.activeElement;
  const focusId = active && root.contains(active) ? active.id : "";
  const selectionStart = focusId ? active.selectionStart : null;
  const selectionEnd = focusId ? active.selectionEnd : null;

  root.innerHTML = shell(dataset, tabs, tab.id, ids, bundle, homeByDataset);
  const main = document.getElementById("main");
  const page = document.createElement("div");
  page.className = "page";
  page.dataset.tab = tab.id;
  main.append(page);
  const ctx = {
    dataset,
    datasetIds: ids,
    query: route.query,
    href(tabId, query) {
      return routeHash(dataset.id, tabId, query, ids);
    },
    go(tabId, query, opts) {
      go(dataset.id, tabId, query, ids, opts);
    },
    readQuery() {
      return parseRoute(ids).query;
    },
  };
  try {
    tab.render(page, ctx);
  } catch (error) {
    console.error(error);
    page.innerHTML = `<p class="gate-error">この画面を表示できませんでした。</p>`;
  }
  if (route.tab !== tab.id) {
    page.insertAdjacentHTML("afterbegin", `<p class="note">「${esc(route.tab)}」という画面はこのデータセットにありません。</p>`);
  }
  const key = `${dataset.id}/${tab.id}`;
  if (key !== lastKey) {
    window.scrollTo(0, 0);
    lastKey = key;
  }
  if (focusId) {
    const node = root.querySelector(`#${CSS.escape(focusId)}`);
    if (node) {
      node.focus();
      if (typeof selectionStart === "number" && node.setSelectionRange) {
        try { node.setSelectionRange(selectionStart, selectionEnd); } catch { /* number inputs */ }
      }
    }
  }
}

function showGate({ error = "", busy = false, password = "" } = {}) {
  document.body.dataset.view = "gate";
  lastKey = "";
  root.innerHTML = `<div class="gate">
    <form class="gate-card" id="gate-form" autocomplete="off">
      <div class="mark lg" aria-hidden="true">観</div>
      <p class="kicker">X の観測</p>
      <h1>観測台</h1>
      <p class="lede">パスワードで暗号化ファイルを、このブラウザの中だけで復号します。結果はこのタブを閉じるまで残します。</p>
      <label for="gate-password">パスワード</label>
      <input id="gate-password" name="password" type="password" autocomplete="current-password" ${busy ? "disabled" : ""}>
      <p id="gate-error" class="gate-error" role="alert">${esc(error)}</p>
      <button class="primary" id="gate-submit" type="submit" ${busy ? "disabled" : ""}>${busy ? "復号しています…" : "開く"}</button>
      <p class="fine">鍵の導出に数十万回の計算を使うため、開くまで数秒かかることがあります。</p>
    </form>
  </div>`;
  const form = document.getElementById("gate-form");
  const input = document.getElementById("gate-password");
  if (password && input) input.value = password;
  if (!busy) input?.focus();
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = String(new FormData(form).get("password") ?? "");
    if (!value) {
      showGate({ error: MESSAGES.empty });
      return;
    }
    showGate({ busy: true });
    try {
      showApp(await unlock(value));
    } catch (err) {
      showGate({ error: MESSAGES[err.code] || MESSAGES.password, password: value });
    }
  });
}

async function loadEncrypted() {
  let response;
  try {
    response = await fetch("./data.enc", { cache: "no-store" });
  } catch {
    throw Object.assign(new Error("network"), { code: "network" });
  }
  if (response.status === 404) throw Object.assign(new Error("missing"), { code: "missing" });
  if (!response.ok) throw Object.assign(new Error("network"), { code: "network" });
  try {
    return await response.json();
  } catch {
    throw Object.assign(new Error("format"), { code: "format" });
  }
}

async function unlock(password) {
  const payload = await loadEncrypted();
  const bundle = await decryptBundle(payload, password);
  const text = JSON.stringify(bundle);
  try {
    sessionStorage.setItem(BUNDLE_KEY, text);
    sessionStorage.removeItem(PASS_KEY);
  } catch {
    sessionStorage.removeItem(BUNDLE_KEY);
    try { sessionStorage.setItem(PASS_KEY, password); } catch { /* 容量不足でも、このタブでは開いたままにする */ }
  }
  return bundle;
}

function showApp(bundle) {
  state.bundle = bundle;
  document.body.dataset.view = "app";
  render();
}

function lock() {
  invalidatePosts();
  sessionStorage.removeItem(BUNDLE_KEY);
  sessionStorage.removeItem(PASS_KEY);
  state.bundle = null;
  history.replaceState(null, "", `${location.pathname}${location.search}`);
  showGate();
}

root.addEventListener("click", (event) => {
  if (event.target.closest("#lock")) lock();
});

root.addEventListener("change", (event) => {
  if (event.target.id !== "dataset" || !state.bundle) return;
  const { ids, homeByDataset } = indexBundle(state.bundle);
  const id = event.target.value;
  go(id, homeByDataset[id] || "overview", new URLSearchParams(), ids);
});

startRouter(() => {
  if (state.bundle) render();
});

async function boot() {
  const cached = sessionStorage.getItem(BUNDLE_KEY);
  if (cached) {
    try {
      showApp(JSON.parse(cached));
      return;
    } catch {
      sessionStorage.removeItem(BUNDLE_KEY);
    }
  }
  const saved = sessionStorage.getItem(PASS_KEY);
  if (saved) {
    showGate({ busy: true });
    try {
      showApp(await unlock(saved));
      return;
    } catch {
      sessionStorage.removeItem(PASS_KEY);
    }
  }
  showGate();
}

boot();
