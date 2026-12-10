export const FORM_ORDER = ["メインのみ", "A垢リプ", "B垢リプ", "A垢+B垢リプ", "メイン+リプ"];

export const BOMB_TYPES = [
  "いいね+RT同期型",
  "いいねのみ型(RTなし)",
  "いいね+ブクマ同数型(表示ほぼ0)",
];

export const PHRASES = [
  { label: "フル見つけました", needle: "フル見つけました" },
  { label: "フル👇", needle: "フル👇" },
  { label: "フルはこちら", needle: "フルはこちら" },
  { label: "※すぐ消す", needle: "※すぐ消す" },
  { label: "すぐ消す", needle: "すぐ消す" },
  { label: "24時間で消す", needle: "24時間で消す" },
  { label: "本編はこちら", needle: "本編はこちら" },
  { label: "動画の続き", needle: "動画の続き" },
  { label: "続き👇", needle: "続き👇" },
  { label: "続きはこちら", needle: "続きはこちら" },
  { label: "置いとく", needle: "置いとく" },
  { label: "今だけ公開", needle: "今だけ公開" },
  { label: "限定", needle: "限定" },
];

export const TEXT_BUCKETS = [
  { label: "〜20", min: 0, max: 20 },
  { label: "21–40", min: 21, max: 40 },
  { label: "41–80", min: 41, max: 80 },
  { label: "81–120", min: 81, max: 120 },
  { label: "121–200", min: 121, max: 200 },
  { label: "201〜", min: 201, max: Infinity },
];

export const LAG_BUCKETS = [
  { label: "1分未満", test: (n) => n < 1 },
  { label: "1–3分", test: (n) => n >= 1 && n < 3 },
  { label: "3–10分", test: (n) => n >= 3 && n < 10 },
  { label: "10–60分", test: (n) => n >= 10 && n < 60 },
  { label: "60分以上", test: (n) => n >= 60 },
];

export const PAGE_SIZE = 50;
export const SORT_KEYS = new Set(["created", "imps", "imps_per_h", "g_imps", "likes", "rts"]);

export function asList(value) {
  return Array.isArray(value) ? value : [];
}

export function median(values) {
  const nums = values
    .filter((value) => value != null && value !== "" && !Number.isNaN(Number(value)))
    .map(Number)
    .sort((a, b) => a - b);
  if (!nums.length) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}

export function percentile(values, p) {
  const nums = values
    .filter((value) => value != null && value !== "" && !Number.isNaN(Number(value)))
    .map(Number)
    .sort((a, b) => a - b);
  if (!nums.length) return null;
  const index = Math.min(nums.length - 1, Math.max(0, Math.round((nums.length - 1) * p)));
  return nums[index];
}

export function normHandle(value) {
  return String(value ?? "").trim().replace(/^@/, "").toLowerCase();
}

export function splitWs(value) {
  return String(value ?? "").trim().split(/\s+/).filter(Boolean);
}

export function extractUrls(value) {
  return (String(value ?? "").match(/https?:\/\/[^\s<>"']+/g) || []).map((url) => url.replace(/[),。、]+$/g, ""));
}

export function postIdFromUrl(url) {
  const match = String(url ?? "").match(/\/posts\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  return match ? match[1].toLowerCase() : "";
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "（不明）";
  }
}

export function parsePromos(unit) {
  const accounts = splitWs(unit?.promo_accounts);
  const urls = splitWs(unit?.promo_reply_urls);
  const lagRaw = String(unit?.reply_lag_min ?? "");
  const lags = lagRaw === "" ? [] : lagRaw.split(";");
  const main = normHandle(unit?.account);
  const count = Math.max(accounts.length, urls.length, lags.length);
  const promos = [];
  for (let i = 0; i < count; i += 1) {
    const account = accounts[i] || "";
    const handle = normHandle(account);
    let role = "";
    if (handle) role = handle === main ? "A" : "B";
    const lagText = lags[i] == null ? "" : String(lags[i]).trim();
    const lag = lagText === "" ? null : Number(lagText);
    promos.push({
      account,
      url: urls[i] || "",
      lag: lag == null || Number.isNaN(lag) ? null : lag,
      role,
    });
  }
  return promos;
}

export function mediaGroup(media) {
  const text = String(media ?? "").trim();
  if (!text || text.startsWith("?")) return "不明";
  if (text === "なし") return "なし";
  const video = text.includes("動画");
  const image = text.includes("画像");
  if (video && image) return "動画+画像";
  if (video) return "動画";
  if (image) return "画像";
  return "その他";
}

export function createdInWindow(iso, windowMeta) {
  if (!windowMeta?.start || !windowMeta?.end) return null;
  const time = Date.parse(iso);
  const start = Date.parse(windowMeta.start);
  const end = Date.parse(windowMeta.end);
  if ([time, start, end].some((value) => Number.isNaN(value))) return null;
  return time >= start && time <= end;
}

export function formStats(units) {
  const grouped = new Map();
  for (const unit of units) {
    const form = unit.form || "（不明）";
    if (!grouped.has(form)) {
      grouped.set(form, {
        form,
        n: 0,
        imps: [],
        impsH: [],
        likes: [],
        followers: [],
        lags: [],
        accounts: new Set(),
      });
    }
    const row = grouped.get(form);
    row.n += 1;
    row.imps.push(unit.imps);
    row.impsH.push(unit.imps_per_h);
    row.likes.push(unit.likes);
    row.followers.push(unit.followers);
    row.accounts.add(normHandle(unit.account));
    for (const promo of parsePromos(unit)) {
      if (promo.lag != null) row.lags.push(promo.lag);
    }
  }
  const order = new Map(FORM_ORDER.map((form, index) => [form, index]));
  return [...grouped.values()]
    .map((row) => ({
      form: row.form,
      n: row.n,
      accounts: row.accounts.size,
      medianImps: median(row.imps),
      medianImpsH: median(row.impsH),
      medianLikes: median(row.likes),
      medianFollowers: median(row.followers),
      medianLag: median(row.lags),
      maxImps: row.imps.length ? Math.max(...row.imps.map(Number)) : null,
    }))
    .sort((a, b) => (order.get(a.form) ?? 99) - (order.get(b.form) ?? 99) || b.n - a.n);
}

export function serviceCounts(units) {
  const counts = new Map();
  for (const unit of units) {
    const services = splitWs(unit.services);
    for (const service of services.length ? services : ["（なし）"]) {
      counts.set(service, (counts.get(service) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([service, n]) => ({ service, n }))
    .sort((a, b) => b.n - a.n || a.service.localeCompare(b.service, "ja"));
}

export function bombCounts(units) {
  const counts = new Map(BOMB_TYPES.map((type) => [type, 0]));
  let none = 0;
  for (const unit of units) {
    const type = String(unit.bomb ?? "").trim();
    if (!type) {
      none += 1;
      continue;
    }
    counts.set(type, (counts.get(type) || 0) + 1);
  }
  return {
    rows: [...counts.entries()].map(([type, n]) => ({ type, n })),
    none,
    total: units.length - none,
  };
}

export function bAccounts(units) {
  const grouped = new Map();
  for (const unit of units) {
    const promos = parsePromos(unit);
    for (const promo of promos) {
      if (promo.role !== "B" || !promo.account) continue;
      const key = normHandle(promo.account);
      if (!grouped.has(key)) {
        grouped.set(key, {
          handle: promo.account.startsWith("@") ? promo.account : `@${promo.account}`,
          key,
          posts: 0,
          mains: new Set(),
          creators: new Set(),
          lags: [],
          services: new Map(),
        });
      }
      const row = grouped.get(key);
      row.posts += 1;
      if (unit.account) row.mains.add(unit.account);
      if (String(unit.creator ?? "").trim()) row.creators.add(String(unit.creator).trim());
      if (promo.lag != null) row.lags.push(promo.lag);
      for (const service of splitWs(unit.services)) {
        row.services.set(service, (row.services.get(service) || 0) + 1);
      }
    }
  }
  return [...grouped.values()].map((row) => ({
    handle: row.handle,
    key: row.key,
    posts: row.posts,
    mains: row.mains.size,
    mainList: [...row.mains],
    creators: row.creators.size,
    creatorList: [...row.creators],
    medianLag: median(row.lags),
    minLag: row.lags.length ? Math.min(...row.lags) : null,
    maxLag: row.lags.length ? Math.max(...row.lags) : null,
    services: [...row.services.entries()].sort((a, b) => b[1] - a[1]).map(([service, n]) => `${service} ${n}`).join(" · "),
  }));
}

export function unitsWithRole(units, role) {
  return units.filter((unit) => parsePromos(unit).some((promo) => promo.role === role));
}

export function lagSummary(units) {
  const a = [];
  const b = [];
  for (const unit of units) {
    for (const promo of parsePromos(unit)) {
      if (promo.lag == null) continue;
      if (promo.role === "A") a.push(promo.lag);
      if (promo.role === "B") b.push(promo.lag);
    }
  }
  return { a: median(a), b: median(b), aN: a.length, bN: b.length, aLags: a, bLags: b };
}

export function mediaStats(units) {
  const grouped = new Map();
  const raw = new Map();
  for (const unit of units) {
    const group = mediaGroup(unit.media);
    const label = String(unit.media ?? "").trim() || "（空）";
    for (const [map, key] of [[grouped, group], [raw, label]]) {
      if (!map.has(key)) map.set(key, { key, n: 0, imps: [], likes: [] });
      const row = map.get(key);
      row.n += 1;
      row.imps.push(unit.imps);
      row.likes.push(unit.likes);
    }
  }
  const finish = (map) => [...map.values()]
    .map((row) => ({
      key: row.key,
      n: row.n,
      medianImps: median(row.imps),
      medianLikes: median(row.likes),
    }))
    .sort((a, b) => b.n - a.n);
  return { groups: finish(grouped), raw: finish(raw) };
}

export function hourCounts(units) {
  const counts = Array.from({ length: 24 }, () => 0);
  for (const unit of units) {
    const hour = Number(unit.hour_jst);
    if (Number.isInteger(hour) && hour >= 0 && hour <= 23) counts[hour] += 1;
  }
  return counts;
}

export function textLengthStats(units) {
  return TEXT_BUCKETS.map((bucket) => {
    const rows = units.filter((unit) => {
      const len = Number(unit.textlen);
      return Number.isFinite(len) && len >= bucket.min && len <= bucket.max;
    });
    return {
      label: bucket.label,
      n: rows.length,
      medianImps: median(rows.map((unit) => unit.imps)),
    };
  });
}

export function tagCounts(units) {
  const counts = new Map();
  let posts = 0;
  for (const unit of units) {
    const tags = new Set();
    const source = `${unit.hashtags || ""}\n${unit.text || ""}`;
    for (const match of source.matchAll(/#([^\s#]+)/g)) tags.add(match[1]);
    if (tags.size) posts += 1;
    for (const tag of tags) counts.set(tag, (counts.get(tag) || 0) + 1);
  }
  return {
    posts,
    rows: [...counts.entries()]
      .map(([tag, n]) => ({ tag, n }))
      .sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag, "ja")),
  };
}

export function phraseCounts(units) {
  return PHRASES.map((phrase) => {
    let main = 0;
    let reply = 0;
    let either = 0;
    for (const unit of units) {
      const inMain = String(unit.text ?? "").includes(phrase.needle);
      const inReply = String(unit.reply_text ?? "").includes(phrase.needle);
      if (inMain) main += 1;
      if (inReply) reply += 1;
      if (inMain || inReply) either += 1;
    }
    return { ...phrase, main, reply, either };
  }).sort((a, b) => b.either - a.either || a.label.localeCompare(b.label, "ja"));
}

export function lagBuckets(lags) {
  return LAG_BUCKETS.map((bucket) => ({
    label: bucket.label,
    n: lags.filter((value) => bucket.test(value)).length,
  }));
}

export function creatorStats(units) {
  const grouped = new Map();
  for (const unit of units) {
    const name = String(unit.creator ?? "").trim();
    const key = name || "（不明）";
    if (!grouped.has(key)) {
      grouped.set(key, { name: key, unknown: !name, n: 0, imps: [], services: new Map() });
    }
    const row = grouped.get(key);
    row.n += 1;
    row.imps.push(unit.imps);
    for (const service of splitWs(unit.services)) {
      row.services.set(service, (row.services.get(service) || 0) + 1);
    }
  }
  return [...grouped.values()]
    .map((row) => ({
      name: row.name,
      unknown: row.unknown,
      n: row.n,
      medianImps: median(row.imps),
      services: [...row.services.entries()].sort((a, b) => b[1] - a[1]).map(([service, n]) => `${service} ${n}`).join(" · "),
    }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ja"));
}

export function indexCreatorsByPost(units) {
  const index = new Map();
  for (const unit of units) {
    const creator = String(unit.creator ?? "").trim();
    if (!creator) continue;
    for (const url of extractUrls(unit.dest)) {
      const id = postIdFromUrl(url);
      if (id && !index.has(id)) index.set(id, creator);
    }
  }
  return index;
}

export function creatorForShortlink(row, index) {
  const ids = [postIdFromUrl(row?.final), ...asList(row?.myfans_links).map(postIdFromUrl)].filter(Boolean);
  for (const id of ids) {
    if (index.has(id)) return index.get(id);
  }
  return "";
}

export function summarizeShortlinks(shortlinks) {
  const byHost = new Map();
  const otherFinals = new Map();
  let myfans = 0;
  let other = 0;
  let failed = 0;
  for (const row of shortlinks) {
    const host = hostOf(row.url);
    if (!byHost.has(host)) byHost.set(host, { host, n: 0, myfans: 0, other: 0, failed: 0 });
    const bucket = byHost.get(host);
    bucket.n += 1;
    if (row.final_is_myfans === true) {
      bucket.myfans += 1;
      myfans += 1;
    } else if (row.final_is_myfans === false) {
      bucket.other += 1;
      other += 1;
      if (row.final) {
        const finalHost = hostOf(row.final);
        otherFinals.set(finalHost, (otherFinals.get(finalHost) || 0) + 1);
      }
    } else {
      bucket.failed += 1;
      failed += 1;
    }
  }
  return {
    total: shortlinks.length,
    myfans,
    other,
    failed,
    byHost: [...byHost.values()].sort((a, b) => b.n - a.n || a.host.localeCompare(b.host)),
    otherFinals: [...otherFinals.entries()]
      .map(([host, n]) => ({ host, n }))
      .sort((a, b) => b.n - a.n || a.host.localeCompare(b.host)),
  };
}

export function parseReposted(reposted) {
  const posts = [];
  for (const [label, users] of Object.entries(reposted?.posts || {})) {
    const match = String(label).match(/^(\d+)\s+(\S+)\s+L(\d+)\s+RT(\d+)/);
    posts.push({
      label,
      id: match ? match[1] : String(label).split(" ")[0],
      handle: match ? match[2] : "",
      likes: match ? Number(match[3]) : null,
      rts: match ? Number(match[4]) : null,
      control: /\(control\)/.test(label),
      retweeters: asList(users),
    });
  }
  return posts;
}

export function retweeterRows(reposted) {
  const posts = parseReposted(reposted);
  const users = reposted?.users || {};
  const freq = new Map();
  for (const post of posts) {
    if (post.control) continue;
    for (const username of post.retweeters) {
      if (!freq.has(username)) freq.set(username, { username, posts: [], control: false });
      freq.get(username).posts.push(post);
    }
  }
  for (const post of posts) {
    if (!post.control) continue;
    for (const username of post.retweeters) {
      const row = freq.get(username);
      if (row) row.control = true;
    }
  }
  const rows = [...freq.values()].map((row) => {
    const user = users[row.username] || {};
    const metrics = user.public_metrics || {};
    return {
      username: row.username,
      name: user.name || "",
      n: row.posts.length,
      handles: row.posts.map((post) => post.handle).filter(Boolean),
      control: row.control,
      followers: metrics.followers_count ?? null,
      following: metrics.following_count ?? null,
      tweets: metrics.tweet_count ?? null,
      created: user.created_at || "",
    };
  }).sort((a, b) => b.n - a.n || (a.followers ?? 0) - (b.followers ?? 0) || a.username.localeCompare(b.username));
  return { posts, rows };
}

export function filterUnits(units, filters) {
  const query = String(filters.q ?? "").trim().toLowerCase();
  const min = filters.min === "" || filters.min == null ? null : Number(filters.min);
  const bHandle = normHandle(filters.b || "");
  return units.filter((unit) => {
    if (filters.form && unit.form !== filters.form) return false;
    if (filters.service && !splitWs(unit.services).includes(filters.service)) return false;
    const bomb = String(unit.bomb ?? "").trim();
    if (filters.bomb === "any" && !bomb) return false;
    if (filters.bomb === "none" && bomb) return false;
    if (filters.bomb && filters.bomb !== "any" && filters.bomb !== "none" && bomb !== filters.bomb) return false;
    if (min != null && Number.isFinite(min) && Number(unit.imps) < min) return false;
    if (bHandle && !parsePromos(unit).some((promo) => promo.role === "B" && normHandle(promo.account) === bHandle)) {
      return false;
    }
    if (query) {
      const haystack = [
        unit.id,
        unit.account,
        unit.text,
        unit.reply_text,
        unit.creator,
        unit.promo_accounts,
        unit.dest,
        unit.services,
        unit.bomb,
      ].join("\n").toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function sortUnits(units, sort, dir) {
  const key = SORT_KEYS.has(sort) ? sort : "created";
  const sign = dir === "asc" ? 1 : -1;
  const valueOf = (unit) => {
    if (key === "created") {
      const time = Date.parse(unit.created);
      return Number.isNaN(time) ? null : time;
    }
    if (unit[key] == null || unit[key] === "") return null;
    const num = Number(unit[key]);
    return Number.isNaN(num) ? null : num;
  };
  return [...units].sort((a, b) => {
    const av = valueOf(a);
    const bv = valueOf(b);
    if (av == null && bv == null) return String(a.id).localeCompare(String(b.id));
    if (av == null) return 1;
    if (bv == null) return -1;
    if (av !== bv) return (av - bv) * sign;
    return String(a.id).localeCompare(String(b.id));
  });
}

export function readPostFilters(query) {
  const sort = query.get("sort") || "created";
  return {
    q: query.get("q") || "",
    form: query.get("form") || "",
    service: query.get("service") || "",
    bomb: query.get("bomb") || "",
    min: query.get("min") || "",
    b: query.get("b") || "",
    sort: SORT_KEYS.has(sort) ? sort : "created",
    dir: query.get("dir") === "asc" ? "asc" : "desc",
    page: Math.max(1, Number(query.get("page")) || 1),
  };
}

export function bombShort(type) {
  const text = String(type ?? "");
  if (!text) return "";
  if (text.includes("RT同期")) return "RT同期";
  if (text.includes("のみ")) return "いいねのみ";
  if (text.includes("ブクマ")) return "ブクマ同数";
  return "爆";
}
