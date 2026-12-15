import type { Audience, CatalogResponse, ChannelFilter, SortKey } from "./types.ts";

export interface Filters {
  q: string;
  audience: Audience;
  buyoutMax: number | null;
  deliveryMax: number | null;
  includeUnknown: boolean;
  marketplaces: string[];
  catalog: boolean;
  whiteImport: boolean;
  hidePaused: boolean;
  sort: SortKey;
  channel: ChannelFilter;
  minRating: number | null;
  minReviews: number | null;
}

export async function fetchServices(filters: Filters): Promise<CatalogResponse> {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.audience !== "all") params.set("audience", filters.audience);
  if (filters.buyoutMax != null) params.set("buyoutMax", String(filters.buyoutMax));
  if (filters.deliveryMax != null) params.set("deliveryMax", String(filters.deliveryMax));
  params.set("includeUnknown", filters.includeUnknown ? "1" : "0");
  if (filters.marketplaces.length) params.set("marketplaces", filters.marketplaces.join(","));
  if (filters.catalog) params.set("catalog", "1");
  if (filters.whiteImport) params.set("whiteImport", "1");
  if (filters.hidePaused) params.set("hidePaused", "1");
  if (filters.channel !== "all") params.set("channel", filters.channel);
  if (filters.minRating != null) params.set("minRating", String(filters.minRating));
  if (filters.minReviews != null) params.set("minReviews", String(filters.minReviews));
  params.set("sort", filters.sort);

  const response = await fetch(`/api/services?${params.toString()}`);
  if (!response.ok) throw new Error(`API ${response.status}`);
  return response.json() as Promise<CatalogResponse>;
}
