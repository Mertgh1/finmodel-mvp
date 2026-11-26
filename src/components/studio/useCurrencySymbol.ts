"use client";

import { currencySymbol } from "@/lib/format";
import { useModelStore } from "@/store/useModelStore";

export const useCurrencySymbol = () => currencySymbol(useModelStore((s) => s.state.config.currency));
