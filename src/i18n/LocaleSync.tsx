"use client";

import { useEffect } from "react";
import { useLocaleStore } from "./locale";

/** Applies the saved language (and right-to-left direction) once the page has loaded. */
export function LocaleSync() {
  useEffect(() => useLocaleStore.getState().hydrate(), []);
  return null;
}
