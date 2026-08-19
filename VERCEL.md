# استقرار نودار روی Vercel

این نسخه‌ی فعلی frontend استاتیک است و بدون build framework روی Vercel deploy می‌شود.

## روش پیشنهادی

1. پروژه را در GitHub قرار بده.
2. در Vercel گزینه‌ی **Add New Project** را بزن.
3. repository را انتخاب کن.
4. `Framework Preset` را روی `Other` بگذار.
5. `Build Command` را خالی بگذار.
6. `Output Directory` را `.` بگذار.
7. Deploy را بزن.

## اتصال API بعدی

بعد از deploy کردن backend، مقدار زیر را در `index.html` با آدرس API واقعی عوض کن:

```html
<script>window.NODAR_API_BASE = 'https://api.example.com';</script>
```

در وضعیت فعلی اگر API در دسترس نباشد، frontend به‌صورت خودکار از داده‌ی آزمایشی `localStorage` استفاده می‌کند.

## محدودیت مهم

واریز واقعی USDT، سفارش‌های مشترک بین کاربران و احراز هویت واقعی با این deploy استاتیک انجام نمی‌شود. برای آن‌ها backend باید جداگانه روی یک سرویس production و با PostgreSQL اجرا شود.