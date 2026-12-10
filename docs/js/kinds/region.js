import { rAccounts } from "../tabs/region/accounts.js";
import { rGrowth } from "../tabs/region/growth.js";
import { rLinks } from "../tabs/region/links.js";
import { rNetwork } from "../tabs/region/network.js";
import { rOverview } from "../tabs/region/overview.js";
import { rPosts } from "../tabs/region/posts.js";
import { rTags } from "../tabs/region/tags.js";

export const regionKind = {
  id: "region",
  home: "r-overview",
  tabs: [rOverview, rAccounts, rPosts, rTags, rLinks, rNetwork, rGrowth],
};
