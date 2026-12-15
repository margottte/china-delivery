import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { AS_OF, USD_RUB, marketplaces, services } from "../shared/services.ts";
import type { Audience, ChannelFilter, Service, ServiceQuery, SortKey } from "../shared/types.ts";

const audiences = new Set<Audience>(["all", "retail", "retail-only", "wholesale", "wholesale-only"]);
const sorts = new Set<SortKey>(["delivery", "buyout", "name", "rating", "reviews"]);
const channels = new Set<ChannelFilter>(["all", "site", "avito", "vk", "telegram"]);

const app = express();

app.get("/api/meta", (_req, res) => {
  res.json({
    asOf: AS_OF,
    usdRub: USD_RUB,
    total: services.length,
    marketplaces,
  });
});

app.get("/api/services", (req, res) => {
  const query = readQuery(req.query);
  const items = services.filter((service) => matches(service, query)).sort((a, b) => compare(a, b, query.sort));
  res.json({
    items,
    total: services.length,
    matched: items.length,
    meta: { asOf: AS_OF, usdRub: USD_RUB, marketplaces },
  });
});

app.get("/api/services/:id", (req, res) => {
  const service = services.find((item) => item.id === req.params.id);
  if (!service) {
    res.status(404).json({ error: "Сервис не найден" });
    return;
  }
  res.json(service);
});

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
app.use(express.static(dist));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api")) {
    next();
    return;
  }
  res.sendFile(path.join(dist, "index.html"), (error) => {
    if (error) next();
  });
});

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? "127.0.0.1";
app.listen(port, host, () => {
  console.log(`Каталог http://${host}:${port}`);
});

function readQuery(input: express.Request["query"]): ServiceQuery {
  const audience = String(input.audience ?? "all");
  const sort = String(input.sort ?? "delivery");
  const channel = String(input.channel ?? "all");
  return {
    q: String(input.q ?? "").trim().toLowerCase(),
    audience: audiences.has(audience as Audience) ? (audience as Audience) : "all",
    buyoutMax: numberOrNull(input.buyoutMax),
    deliveryMax: numberOrNull(input.deliveryMax),
    includeUnknown: input.includeUnknown !== "0",
    marketplaces: String(input.marketplaces ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    catalog: input.catalog === "1",
    whiteImport: input.whiteImport === "1",
    hidePaused: input.hidePaused === "1",
    sort: sorts.has(sort as SortKey) ? (sort as SortKey) : "delivery",
    channel: channels.has(channel as ChannelFilter) ? (channel as ChannelFilter) : "all",
    minRating: numberOrNull(input.minRating),
    minReviews: numberOrNull(input.minReviews),
  };
}

function numberOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function matches(service: Service, query: ServiceQuery): boolean {
  if (query.hidePaused && service.status === "paused") return false;
  if (query.catalog && !service.catalog) return false;
  if (query.whiteImport && !service.whiteImport) return false;
  if (query.channel !== "all" && (service.channel ?? "site") !== query.channel) return false;

  if (query.audience === "retail" && !service.retail) return false;
  if (query.audience === "retail-only" && !(service.retail && !service.wholesale)) return false;
  if (query.audience === "wholesale" && !service.wholesale) return false;
  if (query.audience === "wholesale-only" && !(service.wholesale && !service.retail)) return false;

  if (query.marketplaces.length > 0) {
    const hit = query.marketplaces.some((name) => service.marketplaces.includes(name));
    if (!hit) return false;
  }

  if (query.q) {
    const haystack = [
      service.name,
      service.tagline,
      service.buyoutNote,
      service.deliveryNote,
      service.minOrder,
      service.features.join(" "),
      service.marketplaces.join(" "),
      service.channel ?? "",
      service.reputation?.source ?? "",
      service.reputation?.note ?? "",
    ]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(query.q)) return false;
  }

  if (query.buyoutMax != null) {
    if (service.buyoutTypical == null) {
      if (!query.includeUnknown) return false;
    } else if (service.buyoutTypical > query.buyoutMax) {
      return false;
    }
  }

  if (query.deliveryMax != null) {
    if (service.deliveryMin == null) {
      if (!query.includeUnknown) return false;
    } else if (service.deliveryMin > query.deliveryMax) {
      return false;
    }
  }

  if (query.minRating != null) {
    const rating = service.reputation?.rating ?? null;
    if (rating == null || rating < query.minRating) return false;
  }

  if (query.minReviews != null) {
    const reviews = service.reputation?.reviewCount ?? null;
    if (reviews == null || reviews < query.minReviews) return false;
  }

  return true;
}

function compare(a: Service, b: Service, sort: SortKey): number {
  const name = a.name.localeCompare(b.name, "ru");
  if (sort === "name") return name;
  if (sort === "buyout") return compareNullable(a.buyoutTypical, b.buyoutTypical) || name;
  if (sort === "rating") return compareDesc(a.reputation?.rating ?? null, b.reputation?.rating ?? null) || name;
  if (sort === "reviews") return compareDesc(a.reputation?.reviewCount ?? null, b.reputation?.reviewCount ?? null) || name;
  return compareNullable(a.deliveryMin, b.deliveryMin) || name;
}

function compareDesc(a: number | null, b: number | null): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return b - a;
}

function compareNullable(a: number | null, b: number | null): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return a - b;
}
