import type { Translation } from "../texts";
import { account } from "./ar/account";
import { calculators } from "./ar/calculators";
import { compare } from "./ar/compare";
import { content } from "./ar/content";
import { sectionsText } from "./ar/home";
import { cms, demo, priceTrends } from "./ar/misc";
import { newsletter } from "./ar/newsletter";
import { pages } from "./ar/pages";
import { property } from "./ar/property";
import { search } from "./ar/search";
import { site } from "./ar/site";
import { valuation } from "./ar/valuation";
import { viewings } from "./ar/viewings";

/**
 * Arabic (Modern Standard, right to left) for the public site. Missing strings fall back to
 * English. The admin stays English.
 */
export const ar: Translation = {
  site,
  account,
  pages,
  property,
  search,
  content,
  sectionsText,
  newsletter,
  viewings,
  compare,
  calculators,
  valuation,
  cms,
  priceTrends,
  demo,
};
