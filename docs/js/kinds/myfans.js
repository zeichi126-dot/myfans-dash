import { bacc } from "../tabs/bacc.js";
import { deleted } from "../tabs/deleted.js";
import { formatTab } from "../tabs/format.js";
import { likebomb } from "../tabs/likebomb.js";
import { links } from "../tabs/links.js";
import { overview } from "../tabs/overview.js";
import { patterns } from "../tabs/patterns.js";
import { posts } from "../tabs/posts.js";

// 画面を足すときは tabs 配列に1つ足す。id がハッシュのタブ名になる。
export const myfansKind = {
  id: "myfans_x_promo",
  home: "overview",
  tabs: [overview, posts, formatTab, bacc, links, likebomb, deleted, patterns],
};
