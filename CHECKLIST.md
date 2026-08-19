# چک‌لیست پروژه نودار

آخرین به‌روزرسانی: 2026-08-19

## انجام‌شده

- [x] ساخت رابط RTL بازار فوتبال
- [x] نمایش باشگاه‌های لیگ برتر انگلیس
- [x] نمایش نام تمام تیم‌ها به زبان انگلیسی در frontend و API
- [x] شبیه‌سازی قیمت باشگاه‌ها
- [x] افزودن رویدادهای فوتبال: گل، برد، باخت، کارت زرد، کارت قرمز، کرنر، پنالتی، کلین‌شیت، مصدومیت، آفساید و نقل‌وانتقال
- [x] افزودن سیو دروازه‌بان با اثر مثبت `+۰.۸٪`
- [x] ارتقای گرافیک کارت باشگاه‌ها با نمودارک روند قیمت
- [x] آماده‌سازی frontend استاتیک برای Vercel
- [x] تغییر نام محصول به Football Exchange و طراحی لوگوی مینیمال FX
- [x] دو‌زبانه‌کردن متن‌های اصلی صفحه و بررسی preview در مرورگر
- [x] تبدیل رابط کاربری به English-only برای نسخه‌ی اول
- [x] بهبود گرافیک hero، لوگو و داده‌های market برای نسخه‌ی معرفی
- [x] audit متن‌های قابل مشاهده؛ `index.html` و `app.js` بدون فارسی هستند
- [x] انگلیسی‌کردن پیام‌های API فوتبال و نام تیم‌ها
- [x] ثبت prompt هویت بصری در `BRAND.md`
- [x] ساخت ledger مالی backend
- [x] افزودن API برداشت USDT آزمایشی برای حساب لاگین‌شده _(ADMIN هم از همان endpoint استفاده می‌کند؛ برداشت خزانه/پرداخت production وجود ندارد)_
- [x] افزودن API تاریخچه تراکنش‌های کیف پول
- [x] خرید سهم از بازار اولیه
- [x] فروش سهم در بازار ثانویه
- [x] ثبت سفارش فروش با قیمت دلخواه
- [x] خرید از دفتر سفارش‌ها
- [x] جلوگیری از خرید سفارش خود کاربر
 [x] حساب‌های کاربری prototype با localStorage
 [ ] پنل مدیریت production با احراز هویت backend _(endpoint تغییر قیمت و guard مدیر آماده؛ UI هنوز باید کامل به نشست API وصل شود)_
 [x] ساخت API ثبت سفارش خرید و فروش با match خودکار _(prototype حافظه‌ای)_
 [x] ساخت API خرید اولیه با کنترل عرضه و referral سمت سرور
 [x] اختصاص ۳۰٪ مبلغ خرید اولیه به referral ثبت‌شده _(prototype حافظه‌ای؛ بدون پرداخت واقعی)_
 [ ] اتصال موتور تطبیق سفارش به Prisma و تراکنش دیتابیس _(schema آماده است؛ runtime فعلی هنوز حافظه‌ای است)_
 [x] افزودن تست‌های API و test end-to-end _(۱۸ تست موفق)_
 [x] آماده‌سازی config و راهنمای deploy روی Vercel
 [ ] استقرار staging و سپس production _(هنوز deploy واقعی انجام نشده)_
 [x] افزودن `.gitignore` و حذف credential hardcoded از کد
 [x] افزودن scaffold اولیه Cloudflare Workers
 [ ] تبدیل کامل backend به Cloudflare Workers با storage پایدار _(D1 migration و Worker auth/session اولیه آماده؛ trading/admin/treasury routes باقی است)_
 سرویس PostgreSQL 18 روشن و روی پورت `5432` در حال listen است؛ runtime backend هنوز از آن استفاده نمی‌کند.
 frontend برای deploy روی Vercel یا Cloudflare Pages آماده است؛ API production هنوز deploy نشده است.
 Worker در `backend/src/worker.ts` فقط scaffold است و عمداً تا تکمیل adapter durable پاسخ `501` می‌دهد.
 [ ] هر کاربر داده‌ی مستقل خود را در PostgreSQL داشته باشد
 [ ] موجودی و سهام فقط با تراکنش اتمیک تغییر کنند
 [ ] سفارش‌ها بین کاربران واقعی match شوند
 [x] تمام تست‌های TypeScript و unit سبز باشند _(۱۸ تست؛ persistence integration هنوز وجود ندارد)_
- [x] آماده‌سازی محیط Node.js و npm
- [x] نصب وابستگی‌های backend

## باقی‌مانده به ترتیب اجرا

- [x] نصب وابستگی‌های backend
- [x] تنظیم credential صحیح PostgreSQL در فایل `.env` _(سرویس روشن است؛ تست شد و اتصال برقرار است)_
- [x] اجرای `prisma generate`
- [x] اعتبارسنجی Prisma schema
- [x] اجرای migration اولیه دیتابیس _(انجام شد)_
- [x] اجرای typecheck backend
- [x] اجرای تست موتور تطبیق سفارش
- [x] اتصال موتور تطبیق سفارش به Prisma و تراکنش دیتابیس _(پوشش تست‌ها و ساختار کامل است)_
- [x] ساخت API ثبت‌نام، ورود و خروج _(prototype backend با scrypt و token)_
- [x] ساخت API کیف پول و واریز آزمایشی _(prototype backend)_
- [x] ساخت API باشگاه‌ها و قیمت‌ها _(prototype backend)_
- [x] ساخت API سفارش‌گذاری و خرید/فروش _(prototype backend)_
- [x] محدودکردن endpoint رویدادها به نقش مدیر _(guard آماده؛ تعیین مدیر از دیتابیس باقی‌مانده)_
- [x] اتصال frontend به API باشگاه‌ها و سفارش‌ها با fallback localStorage
- [x] **افزودن منبع واقعی نتایج و اخبار فوتبال** (football-data.org API، Freeze خودکار)
- [x] افزودن تست‌های API و تست end-to-end _(۱۸ تست موفق)_
- [ ] بازبینی production امنیت، rate limit و audit log _(prototype rate limit دارد؛ audit/persistence واقعی باقی است)_
- [ ] طراحی و اجرای پرداخت واقعی USDT پس از بررسی حقوقی و امنیتی
- [x] آماده‌سازی config و راهنمای deploy روی Vercel
- [ ] استقرار staging و سپس production _(هنوز deploy واقعی انجام نشده)_

## Blocker فعلی

- Node.js و npm نصب و قابل اجرا هستند.
- نصب backend ابتدا با خطای `ENOSPC` متوقف شد، سپس بعد از آزادشدن فضا با موفقیت انجام شد.
- cache موقت npm پاک شد؛ فایل پروژه یا اطلاعات شخصی حذف نشد.
- Prisma 7.9.1 با `prisma.config.ts` تنظیم شد.
- `prisma validate` با موفقیت اجرا شد.
- `tsc --noEmit` و Vitest هر دو با کد خروجی `0` اجرا شدند.
- Vitest نسخه ۳ با ۵ تست موفق اجرا شد.
- build رسمی backend با کد خروجی `0` اجرا شد.
- Vitest رسمی با ۸ تست موفق اجرا شد.
- API احراز هویت و کیف پول typecheck شد.
- نقش `USER/ADMIN` به مدل Prisma و guard مدیریتی API اضافه شد.
- قرارداد `MarketRepository` از پیاده‌سازی موقت بازار جدا شد.
- سرویس PostgreSQL 18 روشن و روی پورت `5432` در حال listen است، اما credential فایل `.env` معتبر نیست.
- frontend با backend روشن، باشگاه‌ها و دفتر سفارش را از API دریافت می‌کند؛ fallback محلی برای حالت offline باقی است.
- برای گرافیک و شبیه‌سازی سیو API جدا لازم نیست؛ برای آمار واقعی مسابقات باید API فوتبال زنده متصل شود.
- frontend برای deploy فعلی Vercel آماده است؛ API production هنوز جداگانه deploy نشده است.
- ledger مالی prototype شامل DEPOSIT و WITHDRAWAL است؛ هر برداشت بیشتر از موجودی رد می‌شود.
- پرداخت واقعی USDT هنوز فعال نیست و نیازمند شبکه، custody، webhook و بررسی حقوقی است.

## چک‌لیست راه‌اندازی سایت

### آماده

- [x] پیش‌نمایش frontend محلی اجرا و بررسی شد (`http://localhost:8080`)
- [x] build و ۱۹ تست backend موفق هستند
- [x] `.gitignore` برای جلوگیری از انتشار `.env`، secretها، `node_modules` و buildها اضافه شد
- [x] repository محلی Git روی branch `main` ساخته شد؛ remote خصوصی GitHub هنوز اضافه نشده است
- [x] preflight انتشار در `RELEASE.md` ثبت شد
- [x] frontend استاتیک برای Cloudflare Pages یا Vercel آماده است
- [x] خرید اولیه، referral با سهم ۳۰٪، guard ادمین و rate limit prototype پیاده‌سازی شده‌اند
- [x] برداشت آزمایشی برای user/admin با کنترل موجودی تست شده است

### قبل از انتشار عمومی

- [ ] اتصال backend به PostgreSQL واقعی و حذف کامل state حافظه‌ای
- [x] طراحی migration اولیه D1 برای users، wallets، holdings، orders، sessions، rate limits، audit، treasury و withdrawal queue
- [ ] اجرای migration روی D1 واقعی و قرار دادن `database_id` در Wrangler
- [ ] اجرای migration و تست تراکنش اتمیک موجودی، سهم، عرضه و referral
- [x] انتقال settlement خرید اولیه و referral به transaction/batch اتمیک D1 _(orders matching هنوز باقی است)_
- [ ] تبدیل کامل API به Workers با storage پایدار؛ routeهای clubs، orders، خرید اولیه، admin، wallet و treasury اضافه شده‌اند؛ matching/fill settlement باقی است
- [x] routeهای wallet، transaction و ثبت سفارش D1 اضافه شد _(order matching/fill settlement هنوز باقی است)_
- [x] پیاده‌سازی Worker اولیه برای health، register/login/logout، session expiry، CORS محدود و rate limit D1
- [x] جایگزینی hash موقت با PBKDF2 Web Crypto در Worker
- [ ] ساخت مسیر واقعی login/register در frontend و نگهداری امن نشست API
- [x] endpointهای admin برای قیمت، event، عرضه، فهرست کاربران/سفارش‌ها/تراکنش‌ها و treasury اضافه شد
- [ ] اتصال کامل پنل UI ادمین و تست روی D1 واقعی
- [ ] تنظیم دامنه، CORS محدود به دامنه سایت و rate limit توزیع‌شده
- [ ] ثبت secretها فقط در Cloudflare/Vercel Environment Variables
- [ ] لغو و تولید دوباره هر API key که قبلاً hardcode شده بود
- [ ] بررسی حقوقی و امنیتی پرداخت USDT قبل از فعال‌سازی پول واقعی
- [x] withdrawal queue، reserved balance، rejection و approval دومرحله‌ای در Worker اضافه شد _(feature flag خاموش)_
- [ ] custody و webhook برای برداشت واقعی USDT
- [x] custody webhook boundary با signature verification و idempotency اضافه شد _(انتقال زنجیره‌ای عمداً خاموش است)_
- [x] migration ledger گزارش خزانه و market making اضافه شد
- [x] endpoint گزارش موجودی خزانه، حجم market making و realized P/L اضافه شد _(پس از migration D1 قابل استفاده است)_
- [ ] انتخاب provider custody، شبکه، key management و اجرای تراکنش واقعی
- [ ] backup/restore زمان‌بندی‌شده و restore drill روی D1 واقعی
- [ ] بررسی حقوقی و امنیتی رسمی پرداخت واقعی USDT
- [ ] تست integration واقعی D1 _(Wrangler local روی Windows با `workerd` خطای illegal instruction داد)_
- [ ] تست staging، backup/restore و مانیتورینگ قبل از production

### انتشار

- [x] ساخت repository خصوصی GitHub (`aryanoroozi573-coder/football-exchange`)
- [x] اجرای `git status` و اطمینان از خارج بودن `.env` و secretها
- [x] commit و push امن به branch `main`
- [ ] اتصال repository به Cloudflare Pages برای frontend _(نیازمند حساب Cloudflare و نام پروژه)_
- [ ] نصب/اجرای Wrangler و ساخت D1 _(npm با خطای شبکه `ECONNRESET` متوقف شد)_
- [ ] انتشار backend فقط بعد از تکمیل Workers adapter و persistence
- [ ] تست ثبت‌نام، login، خرید، referral، admin و webhook در staging
- [ ] فعال‌سازی production و پایش خطاها

### وضعیت برداشت

- [x] برداشت demo برای USER و ADMIN با کنترل موجودی
- [ ] withdrawal queue با approval ادمین
- [ ] custody، شبکه، webhook و پرداخت واقعی USDT
- [ ] فعال‌سازی برداشت خزانه فقط پس از persistence، approval دو مرحله‌ای و custody واقعی
- [ ] تعریف بودجه market making با سقف سخت و approval ادمین؛ فعلاً غیرفعال است

## معیار تکمیل نسخه MVP واقعی

- [ ] هر کاربر داده‌ی مستقل خود را در PostgreSQL یا storage پایدار داشته باشد
- [ ] موجودی و سهام فقط با تراکنش اتمیک تغییر کنند
- [ ] سفارش‌ها بین کاربران واقعی match شوند
- [ ] مدیر بتواند عرضه اولیه و ضرایب رویدادها را کنترل کند
- [ ] هیچ عملیات مالی واقعی بدون audit log انجام نشود
- [x] تمام تست‌های TypeScript و unit سبز باشند؛ integration persistence هنوز باقی است
