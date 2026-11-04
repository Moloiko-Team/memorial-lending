# Лічильник свічок (Cloudflare Worker + KV)

Один Worker обслуговує всі меморіальні сторінки. Ключ — `slug` сторінки, який задано в `index.html`
атрибутом `data-slug` на секції «Запаліть свічку».

## Розгортання (один раз)

```bash
cd worker                                       # команди kv виконуються з цієї папки
npx wrangler login                              # відкриє браузер
npx wrangler kv namespace create CANDLES        # поверне id → вставте його в wrangler.toml
npx wrangler deploy                             # надрукує адресу, напр. https://memorial-candles.<акаунт>.workers.dev
```

Поточна адреса: `https://memorial-candles.oleksiimoloiko.workers.dev`. Вона вказана в `index.html`
в атрибуті `data-candle-endpoint` на секції `#candle`.

Домени, яким дозволено звертатися до API, задано в `wrangler.toml` → `ALLOWED_ORIGINS`
(через кому, без пробілів). Додайте туди домен сайту, якщо він не на GitHub Pages.

## Початкове значення лічильника

```bash
npx wrangler kv key put --binding CANDLES "count:ponyushenko-serhii" "1248" --remote
```

## Локальна перевірка

```bash
cd worker && npx wrangler dev --port 8787
curl http://localhost:8787/candles/ponyushenko-serhii
curl -X POST http://localhost:8787/candles/ponyushenko-serhii
```

## Захист від накруток

Один POST з однієї IP-адреси на один `slug` раз на `COOLDOWN_HOURS` (24 год).
У KV зберігається лише SHA-256 від `slug|IP` з TTL, сам IP не зберігається.
