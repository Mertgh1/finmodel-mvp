import { ADMIN } from "./ar/admin";
import { ANALYSIS } from "./ar/analysis";
import { APP } from "./ar/app";
import { DRIVERS } from "./ar/drivers";
import { IMPORTING } from "./ar/importing";
import { LANDING } from "./ar/landing";
import { PAGES } from "./ar/pages";
import { RESULTS } from "./ar/results";
import { SETUP } from "./ar/setup";

/** English → Arabic. Financial terms stay in English by design. */
export const AR: Record<string, string> = { ...APP, ...PAGES, ...RESULTS, ...SETUP, ...LANDING, ...ANALYSIS, ...ADMIN, ...DRIVERS, ...IMPORTING };
