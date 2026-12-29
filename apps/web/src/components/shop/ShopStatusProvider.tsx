"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ShopStatus } from "@/lib/shop-state";

const ShopStatusContext = createContext<ShopStatus>({
  mode: "hidden",
  message: "",
});

/** Hands the shop's state, read on the server by the layout, to the client components. */
export default function ShopStatusProvider({
  status,
  children,
}: {
  status: ShopStatus;
  children: ReactNode;
}) {
  return <ShopStatusContext value={status}>{children}</ShopStatusContext>;
}

/** Whether the shop is open. The page may be cached: the checkout itself decides. */
export const useShopStatus = () => useContext(ShopStatusContext);
