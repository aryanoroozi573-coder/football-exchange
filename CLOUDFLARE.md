# استقرار Cloudflare

## وضعیت فعلی

- frontend استاتیک برای Cloudflare Pages آماده است.
- `backend/wrangler.toml` و `backend/src/worker.ts` اسکلت Workers را فراهم می‌کنند.
- Worker فعلی عمداً پاسخ `501` می‌دهد؛ backend فعلی Express/Node و حافظه‌ای است و نباید بدون بازطراحی روی ترافیک production قرار بگیرد.
- repository محلی روی branch `main` آماده است؛ اتصال به GitHub و Cloudflare نیازمند ورود مالک حساب است.
- متغیرهای `TREASURY_WITHDRAWALS_ENABLED` و `TREASURY_MARKET_MAKING_ENABLED` باید تا تکمیل storage و audit روی `false` بمانند.

## پیش‌نیاز backend واقعی Workers

1. انتقال routeها از Express به `fetch(request, env)` یا Hono.
2. جایگزینی `node:crypto` با Web Crypto.
3. انتقال کاربران، ledger، سهام، سفارش‌ها، referral و idempotency به storage پایدار؛ مثلاً D1/Hyperdrive یا PostgreSQL سازگار با Workers.
4. انتقال sync فوتبال و rate limit به Cron Triggers، KV/Durable Objects یا سرویس پایدار.
5. تعریف secretها فقط با `wrangler secret put` و هرگز در GitHub یا فایل `.env`.
6. اضافه‌کردن تست integration روی محیط preview و فعال‌سازی production بعد از بررسی migration و تراکنش اتمیک.

## Frontend Pages

برای frontend فعلی در Cloudflare Pages:

- Build command: خالی
- Build output directory: ریشه پروژه
- متغیر عمومی API فقط پس از انتشار backend تنظیم شود.

## امنیت GitHub

فایل‌های `.env`، `.dev.vars`، `node_modules`، `dist` و `.wrangler` با `.gitignore` حذف شده‌اند. قبل از اولین push مقدار secret فایل‌های محلی را چاپ نکنید و در صورت افشای قبلی کلید Football API، آن را لغو و دوباره تولید کنید.
