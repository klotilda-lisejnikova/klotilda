import { unstable_cache } from "next/cache";
import { ApiError } from "@eleansphere/entity-core";
import { DEFAULT_SHOP_MODE, shopMessageFor } from "@klotilda/domain";
import type { ShopMode, ShopState } from "@klotilda/domain";
import { redirect } from "@/i18n/navigation";
import { getShopState } from "@/services";
import { loadStaticData } from "./static-data";

/** What `POST /api/revalidate` names to drop the cached state. */
export const SHOP_STATE_TAG = "shop-state";
const HOUR = 3600;

/** Whether the shop is open, as a page in one language needs it. */
export interface ShopStatus {
  mode: ShopMode;
  /** What the admin tells the visitors of a paused shop; empty when they wrote nothing. */
  message: string;
}

/** One request an hour at most, whatever the number of pages rendered meanwhile. */
const cachedShopState = unstable_cache(
  async (): Promise<ShopState | null> => (await getShopState()) ?? null,
  [SHOP_STATE_TAG],
  { revalidate: HOUR, tags: [SHOP_STATE_TAG] },
);

/** The cached state; none while the API has no such route yet (a web deployed before its API). */
async function shopStateOrNone(): Promise<ShopState | null> {
  try {
    return await cachedShopState();
  } catch (err) {
    if (err instanceof ApiError && err.isNotFound) return null;
    throw err;
  }
}

/** The shop's state as the admin set it; hidden without an API or its row. */
export async function loadShopStatus(locale: string): Promise<ShopStatus> {
  const state = await loadStaticData("ShopState", shopStateOrNone, null);
  if (!state) return { mode: DEFAULT_SHOP_MODE, message: "" };
  return { mode: state.mode, message: shopMessageFor(state, locale) };
}

/** Sends the visitor of a shop page to the home page while the shop is hidden. */
export async function requireShop(locale: string): Promise<void> {
  const { mode } = await loadShopStatus(locale);
  if (mode === "hidden") redirect({ href: "/", locale });
}
