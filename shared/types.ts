export type Audience = "all" | "retail" | "retail-only" | "wholesale" | "wholesale-only";
export type SortKey = "delivery" | "buyout" | "name" | "rating" | "reviews";
export type Channel = "site" | "avito" | "vk" | "telegram";
export type ChannelFilter = "all" | Channel;
export type Confidence = "official" | "mixed" | "review";
export type PriceKind = "parcel" | "cargo" | "turnkey" | "unknown";
export type ServiceStatus = "active" | "caution" | "paused";

export interface Service {
  id: string;
  name: string;
  url: string;
  tagline: string;
  marketplaces: string[];
  retail: boolean;
  wholesale: boolean;
  /** Ставка, по которой фильтр сравнивает сервис. */
  buyoutTypical: number | null;
  buyoutMin: number | null;
  buyoutMax: number | null;
  /** Нижняя граница «от N%»: реальный процент на маленьком заказе может быть выше. */
  buyoutIsFrom: boolean;
  buyoutNote: string;
  /** Сравнимый тариф, ₽/кг. Для долларовых ставок уже пересчитан по курсу каталога. */
  deliveryMin: number | null;
  deliveryMax: number | null;
  deliveryIsFrom: boolean;
  deliveryEstimated: boolean;
  deliveryNote: string;
  priceKind: PriceKind;
  minOrder: string;
  leadTime: string;
  catalog: boolean;
  photoSearch: boolean;
  whiteImport: boolean;
  features: string[];
  warning?: string;
  status: ServiceStatus;
  confidence: Confidence;
  source: string;
  /** Где нашли сервис. Пустое значение значит обычный сайт. */
  channel?: Channel;
  reputation?: Reputation;
}

export interface Reputation {
  /** Оценка по шкале источника, обычно до 5. */
  rating: number | null;
  reviewCount: number | null;
  /** Подписчики или участники. Это охват, не отзывы. */
  audienceCount: number | null;
  source: string;
  url: string;
  note: string;
}

export interface ServiceQuery {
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

export interface CatalogResponse {
  items: Service[];
  total: number;
  matched: number;
  meta: {
    asOf: string;
    usdRub: number;
    marketplaces: string[];
  };
}
