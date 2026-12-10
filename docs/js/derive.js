import { median, normHandle, parsePromos, splitWs } from "./domain.js";

export function accountRows(units) {
  const grouped = new Map();
  for (const unit of units) {
    const key = normHandle(unit.account) || "(empty)";
    if (!grouped.has(key)) {
      grouped.set(key, {
        _id: key,
        handle: unit.account || "—",
        n: 0,
        imps: [],
        imph: [],
        followers: [],
        forms: new Map(),
        b: new Set(),
      });
    }
    const row = grouped.get(key);
    row.n += 1;
    row.imps.push(unit.imps);
    row.imph.push(unit.imps_per_h);
    row.followers.push(unit.followers);
    const form = unit.form || "—";
    row.forms.set(form, (row.forms.get(form) || 0) + 1);
    for (const promo of parsePromos(unit)) {
      if (promo.role === "B" && promo.account) row.b.add(promo.account);
    }
  }
  return [...grouped.values()].map((row) => ({
    ...row,
    medianImps: median(row.imps),
    medianImph: median(row.imph),
    medianFollowers: median(row.followers),
    formText: [...row.forms.entries()].sort((a, b) => b[1] - a[1]).map(([form, n]) => `${form} ${n}`).join(" · "),
    bCount: row.b.size,
    bText: [...row.b].join(" "),
  }));
}

function affCode(dest) {
  const match = String(dest || "").match(/[?&]aff=([^&\s]+)/i);
  return match ? decodeURIComponent(match[1]) : "";
}

export function spreadGroups(units) {
  const bGrouped = new Map();
  for (const unit of units) {
    for (const promo of parsePromos(unit)) {
      if (promo.role !== "B" || !promo.account) continue;
      const key = normHandle(promo.account);
      if (!bGrouped.has(key)) bGrouped.set(key, { handle: promo.account, mains: new Set(), n: 0 });
      const row = bGrouped.get(key);
      row.n += 1;
      if (unit.account) row.mains.add(unit.account);
    }
  }
  const bGroups = [...bGrouped.values()]
    .filter((row) => row.mains.size >= 2)
    .map((row) => ({ handle: row.handle, n: row.n, mains: [...row.mains], mainCount: row.mains.size }))
    .sort((a, b) => b.mainCount - a.mainCount || b.n - a.n);

  const codes = new Map();
  for (const unit of units) {
    const code = affCode(unit.dest);
    if (!code) continue;
    if (!codes.has(code)) codes.set(code, new Set());
    if (unit.account) codes.get(code).add(unit.account);
  }
  const affGroups = [...codes.entries()]
    .map(([code, accounts]) => ({ code, accounts: [...accounts], n: accounts.size }))
    .filter((row) => row.n >= 2)
    .sort((a, b) => b.n - a.n);

  const sync = new Map();
  for (const unit of units) {
    const text = String(unit.text || "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 36);
    if (text.length < 10) continue;
    const time = Date.parse(unit.created);
    if (Number.isNaN(time)) continue;
    const bucket = Math.floor(time / (15 * 60 * 1000));
    const key = `${text}|${bucket}`;
    if (!sync.has(key)) sync.set(key, { text, time, accounts: new Set() });
    if (unit.account) sync.get(key).accounts.add(unit.account);
  }
  const syncGroups = [...sync.values()]
    .map((row) => ({ text: row.text, time: row.time, accounts: [...row.accounts], n: row.accounts.size }))
    .filter((row) => row.n >= 2)
    .sort((a, b) => b.n - a.n || b.time - a.time);

  return { bGroups, affGroups, syncGroups };
}

export function serviceToken(unit) {
  return splitWs(unit.services);
}
