const footballExchangeDictionary = [
  ['آرسنال', 'Arsenal'],
  ['منچستریونایتد', 'Manchester United'],
  ['منچسترسیتی', 'Manchester City'],
  ['لیورپول', 'Liverpool'],
  ['چلسی', 'Chelsea'],
  ['تاتنهام', 'Tottenham'],
  ['نیوکاسل', 'Newcastle'],
  ['استون ویلا', 'Aston Villa'],
  ['لیگ برتر انگلیس', 'Premier League'],
  ['بازار ثانویه', 'Secondary market'],
  ['بازار اولیه', 'Primary market'],
  ['بازار زنده', 'Live market'],
  ['حساب کاربری', 'Account'],
  ['ورود به نودار', 'Sign in to Football Exchange'],
  ['خرید و فروش', 'buying and selling'],
  ['افزایش موجودی', 'Add funds'],
  ['واریز آزمایشی USDT', 'Demo USDT deposit'],
  ['خرید سهم', 'Buy shares'],
  ['فروش سهم', 'Sell shares'],
  ['ثبت سفارش فروش', 'Create sell order'],
  ['دفتر سفارش', 'Order book'],
  ['رویدادهای اخیر', 'Latest events'],
  ['شبیه‌سازی رویداد', 'Simulate event'],
  ['حسابداری شفاف', 'Clear accounting'],
  ['تاریخچه تراکنش‌ها', 'Transaction history'],
  ['سبد سرمایه‌گذاری', 'Portfolio'],
  ['دارایی‌های شما', 'Your assets'],
  ['مشاهده همه', 'View all'],
  ['موجودی', 'Balance'],
  ['باشگاه', 'Club'],
  ['باشگاه‌ها', 'Clubs'],
  ['سهم', 'shares'],
  ['سفارش تو', 'Your order'],
  ['سفارش‌های فروش باز', 'Open sell orders'],
  ['قیمت لحظه‌ای', 'live price'],
  ['قیمت هر سهم', 'Price per share'],
  ['تعداد', 'Quantity'],
  ['عملیات', 'Action'],
  ['کارمزد معامله', 'Trading fee'],
  ['موجودی USDT برای این سفارش کافی نیست', 'Insufficient USDT balance'],
  ['هنوز سهمی در سبدت نیست. اولین باشگاهت را انتخاب کن.', 'No holdings yet. Pick your first club.'],
  ['هنوز سفارشی در بازار نیست.', 'No open orders yet.'],
  ['هنوز تراکنشی ثبت نشده است.', 'No transactions yet.'],
  ['برای نسخه‌ی آزمایشی، موجودی تتر به‌صورت شبیه‌سازی‌شده اضافه می‌شود.', 'Demo USDT is added to your wallet for testing.'],
  ['برای خرید و فروش، یک حساب آزمایشی بساز.', 'Create a demo account to trade.'],
  ['برای ثبت سفارش ابتدا سهم بخر', 'Buy shares before creating an order'],
  ['نمی‌توانی سفارش خودت را بخری', 'You cannot buy your own order'],
  ['حالت رنگی نمایش تغییر کرد', 'Theme changed'],
  ['بازار باز است', 'Market is open'],
  ['گل دقیقه ۸۷', '87th-minute goal'],
  ['گل برای', 'Goal for'],
  ['پیروزی', 'Victory for'],
  ['شکست', 'Loss for'],
  ['کارت زرد برای', 'Yellow card for'],
  ['کارت قرمز برای', 'Red card for'],
  ['کرنرهای خطرناک', 'Dangerous corners for'],
  ['پنالتی گل‌شده برای', 'Scored penalty for'],
  ['پنالتی از دست‌رفته', 'Missed penalty for'],
  ['سیو دروازه‌بان', 'Goalkeeper save for'],
  ['کلین‌شیت', 'Clean sheet for'],
  ['مصدومیت بازیکن', 'Player injury at'],
  ['آفساید مهم', 'Important offside at'],
  ['خبر نقل‌وانتقال مثبت برای', 'Positive transfer news for'],
  ['ثبت رویداد مدیریتی برای', 'Admin event for'],
  ['همین حالا', 'Just now'],
  ['دقیقه پیش', 'minutes ago'],
  ['ساعت پیش', 'hours ago'],
  ['در بازار', 'on the market'],
  ['در بازار اولیه', 'Primary market'],
  ['بازار ثانویه · کارمزد ۰.۵٪', 'Secondary market · 0.5% fee'],
  ['با موفقیت انجام شد', 'completed successfully'],
  ['بسته (بازی در جریان)', 'Closed (match in progress)']
].sort((left, right) => right[0].length - left[0].length);

function translateFootballExchangeUi() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    if (!node.nodeValue?.trim()) continue;
    let text = node.nodeValue;
    for (const [source, target] of footballExchangeDictionary) text = text.split(source).join(target);
    node.nodeValue = text;
  }
}

document.documentElement.lang = 'en';
document.documentElement.dir = 'ltr';
translateFootballExchangeUi();
new MutationObserver(translateFootballExchangeUi).observe(document.body, { childList: true, subtree: true });
