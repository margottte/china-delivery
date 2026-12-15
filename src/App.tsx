import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { fetchServices, type Filters } from "./api.ts";
import type { CatalogResponse, ChannelFilter, PriceKind, Service } from "./types.ts";

const BUYOUT_CAP = 12;
const DELIVERY_CAP = 1500;

const initialFilters: Filters = {
  q: "",
  audience: "all",
  buyoutMax: null,
  deliveryMax: null,
  includeUnknown: true,
  marketplaces: [],
  catalog: false,
  whiteImport: false,
  hidePaused: false,
  sort: "delivery",
  channel: "all",
  minRating: null,
  minReviews: null,
};

const priceKindLabel: Record<PriceKind, string> = {
  parcel: "посылка",
  cargo: "карго",
  turnkey: "под ключ",
  unknown: "ставка не опубликована",
};

const confidenceLabel = {
  official: "страница сервиса",
  mixed: "страница и оговорка",
  review: "сводка, не прайс",
};

function rangeFill(value: number, min: number, max: number) {
  return `${((value - min) / (max - min)) * 100}%`;
}

const channelTones: { id: ChannelFilter; label: string }[] = [
  { id: "all", label: "Все" },
  { id: "site", label: "Сайты" },
  { id: "avito", label: "Авито" },
  { id: "vk", label: "ВК" },
  { id: "telegram", label: "Telegram" },
];

export function App() {
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [query, setQuery] = useState("");
  const [data, setData] = useState<CatalogResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setFilters((current) => ({ ...current, q: query }));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    fetchServices(filters)
      .then((payload) => {
        if (!controller.signal.aborted) setData(payload);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Не удалось получить каталог. Проверьте, что API запущен.");
      });
    return () => controller.abort();
  }, [filters]);

  const marketplaces = data?.meta.marketplaces ?? [];

  function patch(partial: Partial<Filters>) {
    setFilters((current) => ({ ...current, ...partial }));
  }

  function toggleMarketplace(name: string) {
    patch({
      marketplaces: filters.marketplaces.includes(name)
        ? filters.marketplaces.filter((item) => item !== name)
        : [...filters.marketplaces, name],
    });
  }

  return (
    <main className="app">
      <div className="wash" aria-hidden="true" />
      <header className="hero">
        <div>
          <h1>Доставка товаров из Китая</h1>
          <p className="lede">
            Сравните, кто привезёт одну вещь, а кто работает только с партией. В карточке — комиссия за
            выкуп, цена килограмма и отзывы, чтобы решить до перевода денег.
          </p>
          <p className="lede quiet">
            Долларовые тарифы для сравнения пересчитаны по {data?.meta.usdRub ?? 90} ₽/$. Это ориентир
            по открытым страницам, перед оплатой сверьте смету на маленьком заказе.
          </p>
        </div>
      </header>

      <div className="layout">
        <form className="filters" onSubmit={(event) => event.preventDefault()}>
          <h2>Фильтры</h2>
          <label className="field">
            <span>Поиск</span>
            <input
              type="search"
              value={query}
              placeholder="Название, площадка, условие"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          <div className="field">
            <span>Где нашли</span>
            <div className="swatches" role="group" aria-label="Где нашли">
              {channelTones.map((tone) => (
                <button
                  key={tone.id}
                  type="button"
                  className={filters.channel === tone.id ? "swatch on" : "swatch"}
                  data-channel={tone.id}
                  onClick={() => patch({ channel: tone.id })}
                >
                  <i />
                  {tone.label}
                </button>
              ))}
            </div>
            <span className="hint">Цвет карточки повторяет этот набор. Полоска слева — розница, опт или оба.</span>
          </div>

          <label className="field">
            <span>Розница и опт</span>
            <Menu
              label="Розница и опт"
              value={filters.audience}
              options={[
                { value: "all", label: "Все" },
                { value: "retail", label: "Работают с розницей" },
                { value: "retail-only", label: "Только розница" },
                { value: "wholesale", label: "Работают с оптом" },
                { value: "wholesale-only", label: "Только опт" },
              ]}
              onChange={(audience) => patch({ audience })}
            />
          </label>

          <label className="field">
            <span>Комиссия выкупа до {filters.buyoutMax ?? BUYOUT_CAP}%</span>
            <input
              type="range"
              min={0}
              max={BUYOUT_CAP}
              step={0.5}
              value={filters.buyoutMax ?? BUYOUT_CAP}
              style={{ "--fill": rangeFill(filters.buyoutMax ?? BUYOUT_CAP, 0, BUYOUT_CAP) } as CSSProperties}
              onChange={(event) => {
                const value = Number(event.target.value);
                patch({ buyoutMax: value >= BUYOUT_CAP ? null : value });
              }}
            />
            <span className="hint">Сравнивается обычная ставка, не оптовая скидка. Край шкалы снимает фильтр.</span>
          </label>

          <label className="field">
            <span>Доставка до {filters.deliveryMax ?? DELIVERY_CAP} ₽/кг</span>
            <input
              type="range"
              min={200}
              max={DELIVERY_CAP}
              step={10}
              value={filters.deliveryMax ?? DELIVERY_CAP}
              style={{ "--fill": rangeFill(filters.deliveryMax ?? DELIVERY_CAP, 200, DELIVERY_CAP) } as CSSProperties}
              onChange={(event) => {
                const value = Number(event.target.value);
                patch({ deliveryMax: value >= DELIVERY_CAP ? null : value });
              }}
            />
            <span className="hint">Берётся нижняя опубликованная ставка. Карго «от $0,8» и посылка за 450 ₽ — разные услуги.</span>
          </label>

          <label className="field">
            <span>Рейтинг от {filters.minRating == null ? "любого" : filters.minRating.toFixed(1).replace(".", ",")}</span>
            <input
              type="range"
              min={0}
              max={5}
              step={0.1}
              value={filters.minRating ?? 0}
              style={{ "--fill": rangeFill(filters.minRating ?? 0, 0, 5) } as CSSProperties}
              onChange={(event) => {
                const value = Number(event.target.value);
                patch({ minRating: value <= 0 ? null : value });
              }}
            />
            <span className="hint">Карточки без средней оценки при пороге скрываются. Число отзывов без звёзд сюда не входит.</span>
          </label>

          <label className="field">
            <span>Отзывов</span>
            <Menu
              label="Отзывов"
              value={filters.minReviews == null ? "" : String(filters.minReviews)}
              options={[
                { value: "", label: "Сколько угодно" },
                { value: "50", label: "от 50" },
                { value: "100", label: "от 100" },
                { value: "300", label: "от 300" },
                { value: "500", label: "от 500" },
              ]}
              onChange={(value) => patch({ minReviews: value === "" ? null : Number(value) })}
            />
          </label>

          <div className="checks">
            <label className="check">
              <input
                type="checkbox"
                checked={filters.includeUnknown}
                onChange={(event) => patch({ includeUnknown: event.target.checked })}
              />
              <span>Показывать карточки без опубликованной цены</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={filters.catalog}
                onChange={(event) => patch({ catalog: event.target.checked })}
              />
              <span>Есть каталог, не только выкуп по ссылке</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={filters.whiteImport}
                onChange={(event) => patch({ whiteImport: event.target.checked })}
              />
              <span>Белый импорт и документы</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={filters.hidePaused}
                onChange={(event) => patch({ hidePaused: event.target.checked })}
              />
              <span>Скрыть сервис на паузе</span>
            </label>
          </div>

          <div className="field">
            <span>Площадки, любая из выбранных</span>
            <div className="chips">
              {marketplaces.map((name) => (
                <button
                  key={name}
                  type="button"
                  className={filters.marketplaces.includes(name) ? "chip on" : "chip"}
                  onClick={() => toggleMarketplace(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          <button type="button" className="reset" onClick={() => { setQuery(""); setFilters(initialFilters); }}>
            Сбросить фильтры
          </button>
        </form>

        <section>
          <div className="toolbar">
            <div>
              <h2>{data ? `${data.matched} из ${data.total}` : "Загрузка"}</h2>
              <p>Список приходит из REST API, карточки сами прайс не хранят.</p>
            </div>
            <label>
              <span className="hint">Сортировка</span>
              <Menu
                label="Сортировка"
                value={filters.sort}
                options={[
                  { value: "delivery", label: "Сначала дешевле доставка" },
                  { value: "buyout", label: "Сначала ниже комиссия" },
                  { value: "name", label: "По названию" },
                  { value: "rating", label: "Сначала выше рейтинг" },
                  { value: "reviews", label: "Сначала больше отзывов" },
                ]}
                onChange={(sort) => patch({ sort })}
              />
            </label>
          </div>

          {error ? <p className="error">{error}</p> : null}
          {!error && data && data.items.length === 0 ? (
            <p className="empty">Никто не попал в фильтр. Сдвиньте порог цены или верните сервисы без опубликованной ставки.</p>
          ) : null}

          <div className="grid" key={`${filters.channel}-${filters.audience}`}>
            {data?.items.map((service, index) => (
              <ServiceCard key={service.id} service={service} index={index} />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

function ServiceCard({ service, index }: { service: Service; index: number }) {
  const audience = service.retail && service.wholesale ? "both" : service.wholesale ? "wholesale" : "retail";
  return (
    <article
      className={service.status === "paused" ? "card paused" : "card"}
      data-channel={service.channel ?? "site"}
      data-audience={audience}
      style={{ animationDelay: `${Math.min(index, 10) * 45}ms` }}
    >
      <div className="card-top">
        <h3>
          <span className="card-name">{service.name}</span>
          <span className="card-kind">{kindLabel(service)}</span>
        </h3>
        <a href={service.url} target="_blank" rel="noreferrer">
          Открыть
        </a>
      </div>
      <p className="tagline">{service.tagline}</p>
      <div className="badges">
        {service.retail ? <span className="badge">Розница</span> : null}
        {service.wholesale ? <span className="badge">Опт</span> : null}
        {!service.retail && service.wholesale ? <span className="badge">Только опт</span> : null}
        {service.retail && !service.wholesale ? <span className="badge">Только розница</span> : null}
        <span className="badge">{priceKindLabel[service.priceKind]}</span>
        {service.catalog ? <span className="badge">Каталог</span> : null}
        {service.photoSearch ? <span className="badge">Поиск по фото</span> : null}
        {service.whiteImport ? <span className="badge">Белый ввоз</span> : null}
        {service.status === "paused" ? <span className="badge danger">На паузе</span> : null}
        {service.status === "caution" ? <span className="badge warn">Проверить перед оплатой</span> : null}
        <span className="badge">{confidenceLabel[service.confidence]}</span>
      </div>
      <div className="stats">
        <div className="stat">
          <span>Выкуп</span>
          <b>{formatBuyout(service)}</b>
        </div>
        <div className="stat">
          <span>Доставка</span>
          <b>{formatDelivery(service)}</b>
        </div>
        <div className="stat">
          <span>Надёжность</span>
          <b>{formatReputation(service)}</b>
        </div>
      </div>
      {service.reputation ? <p className="note">{service.reputation.note}</p> : <p className="note">Рейтинг и число отзывов на открытых страницах не найдены.</p>}
      <p className="note">{service.buyoutNote}</p>
      <p className="note">{service.deliveryNote}</p>
      {service.warning ? <p className="warnbox">{service.warning}</p> : null}
      <div className="meta">
        <div>
          <div>{service.marketplaces.join(" · ")}</div>
          <div>{service.minOrder}</div>
        </div>
        <div>{service.leadTime}</div>
      </div>
      <p className="source">Источник: {service.source}</p>
    </article>
  );
}

function kindLabel(service: Service): string {
  if (service.id === "tg-cargowb") return "чат";
  const channel = service.channel ?? "site";
  if (channel === "vk") return "группа";
  if (channel === "telegram") return "канал";
  if (channel === "avito") return "объявление";
  return "сайт";
}

function formatReputation(service: Service): string {
  const reputation = service.reputation;
  if (!reputation) return "нет данных";
  const parts: string[] = [];
  if (reputation.rating != null) parts.push(reputation.rating.toFixed(1).replace(".", ","));
  if (reputation.reviewCount != null) parts.push(`${reputation.reviewCount.toLocaleString("ru-RU")} отзывов`);
  if (parts.length === 0 && reputation.audienceCount != null) {
    return `${reputation.audienceCount.toLocaleString("ru-RU")} участников`;
  }
  if (parts.length === 0) return "без оценки";
  return parts.join(" · ");
}

function formatBuyout(service: Service): string {
  if (service.buyoutTypical == null) return "не опубликована";
  if (service.buyoutMin != null && service.buyoutMax != null && service.buyoutMin !== service.buyoutMax) {
    return `${service.buyoutMin}–${service.buyoutMax}%`;
  }
  return `${service.buyoutIsFrom ? "от " : ""}${service.buyoutTypical}%`;
}

function Menu<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [box, setBox] = useState({ top: 0, left: 0, width: 220 });

  function place() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    setBox({ top: rect.bottom + 6, left: rect.left, width: Math.max(rect.width, 220) });
  }

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  const current = options.find((item) => item.value === value)?.label ?? "";

  return (
    <div className={open ? "menu open" : "menu"} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="menu-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => {
          place();
          setOpen((currentOpen) => !currentOpen);
        }}
      >
        {current}
      </button>
      {createPortal(
        <ul
          ref={listRef}
          className={open ? "menu-list open" : "menu-list"}
          inert={!open}
          role="listbox"
          aria-label={label}
          style={{ top: box.top, left: box.left, width: box.width }}
        >
          {options.map((item) => (
            <li key={item.value}>
              <button
                type="button"
                role="option"
                aria-selected={item.value === value}
                className={item.value === value ? "on" : ""}
                onClick={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </div>
  );
}

function formatDelivery(service: Service): string {
  if (service.deliveryMin == null) return "по запросу";
  const prefix = service.deliveryIsFrom ? "от " : "";
  const estimate = service.deliveryEstimated ? "*" : "";
  if (service.deliveryMax != null && service.deliveryMax !== service.deliveryMin) {
    return `${prefix}${service.deliveryMin}–${service.deliveryMax} ₽/кг${estimate}`;
  }
  return `${prefix}${service.deliveryMin} ₽/кг${estimate}`;
}
