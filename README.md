<div dir="rtl">

# فلوس

تطبيق ميزانية شخصي بالعربي والإنجليزي، بيشتغل على أندرويد، وبيسجّل مصاريفك بسرعة من غير ما تفتح التطبيق وتفضل تدوّر.

فلوس بيقرا إشعارات إنستاباي والبنوك اللي انت سمحت له بيها، ورسايل البنك لو وافقت، ويحوّلها لعملية مستنية مراجعتك. مفيش حاجة بتتحسب في ميزانيتك غير لما تشوفها وتحفظها بنفسك.

## الشاشات

| الرئيسية | العمليات | الميزانية |
| --- | --- | --- |
| ![الرئيسية](docs/screenshots/home-ar.png) | ![العمليات](docs/screenshots/ledger-ar.png) | ![الميزانية](docs/screenshots/budgets-ar.png) |

| الالتقاط التلقائي | القفل | إضافة مصروف |
| --- | --- | --- |
| ![الالتقاط التلقائي](docs/screenshots/capture-ar.png) | ![القفل](docs/screenshots/lock-ar.png) | ![إضافة مصروف](docs/screenshots/add-en-dark.png) |

## اللي بيعمله

**سجّل**
- إضافة مصروف أو دخل أو سحب، بكاميرا أو بكتابة أو بالصوت.
- قراءة الإشعارات من إنستاباي والبنوك المدعومة، ورسايل البنك لو سمحت لها، وكل حاجة بتوصلك كمسودة تراجعها وتعدّلها قبل الحفظ.
- تصوير فاتورة وقراءة الإجمالي منها.
- تكرار العملية نفسها تلقائيًا مع تذكير قبل الميعاد.

**شوف**
- الرئيسية فيها فلوسك دلوقتي، تقدر تصرف كام النهاردة، وخط الشهر: بيعلى مع كل مصروف ووراه خط الشهر اللي قبله.
- العمليات: بحث وفلترة بالتاريخ والفئة والحساب.
- تقارير لأي أسبوع أو شهر: أعلى الفئات، متوسط اليوم، وأماكن الصرف، ودوسة على أي فئة تفتح عملياتها.
- تقويم شهري: كل يوم بصرفه، ودوس على اليوم تشوف عملياته.

**تحكم**
- ميزانية لكل فئة مع تنبيه قبل ما تتعداها.
- أهداف توفير بشريط تقدّم.
- أكتر من حساب، كل واحد بعملته، والإجمالي في عملة واحدة.
- ميزانية البيت مقسومة على الأعضاء، ومخزون البيت بتنبيهات لما يخلص.
- قفل التطبيق ببصمة التليفون، اختياري.
- تصدير CSV ونسخة كاملة تقدر ترجّعها.
- ودجت على الشاشة الرئيسية يفتح إضافة مصروف على خانة المبلغ.

## التقنيات

React Native مع Expo، وTypeScript. الجزء الأصلي من أندرويد مكتوب بـ Kotlin في وحدات محلية: قارئ الإشعارات، وقارئ رسايل البنك، والودجت. قراءة الفواتير بـ ML Kit مع Tesseract كخطة بديلة، وده بيشتغل على التليفون نفسه.

## تشغيله عندك

```bash
npm install
npx expo start
```

على أندرويد:

```bash
npx expo run:android
```

الوحدات الأصلية (قارئ الإشعارات والودجت) مش بتشتغل في Expo Go، محتاجة بناء أندرويد.

## بناء الـ APK والتوقيع

البناء بيحصل على GitHub Actions: `.github/workflows/android-release.yml` بيطلّع APK لمعمارية ARM64 من غير توقيع، والتوقيع بيحصل على الجهاز بمفتاح مش موجود في المستودع. الـ workflow بيبني من غير resource shrinking عن قصد، لأن ضغط الموارد بيشيل نغمة الإشعارات اللي بيتنادى عليها من الجافاسكريبت ومش بيتشاور عليها من الكود المترجم.

## العربي والإنجليزي

التطبيق كامل بالعربي والإنجليزي، بخط Cairo، وبيتبع لغة التليفون أول مرة وبعد كده تختار انت. الاتجاه RTL حقيقي مش معكوس بالعافية، والأرقام والعملات بتتعرض في الاتجاه الصح في اللغتين.

## اللي لسه متجرّبش على تليفون

الشفافية أهم من الشكل: الحاجات دي متأكدين منها في المحاكي والاختبارات لكن لسه محتاجة تجربة على جهاز حقيقي.

- البصمة نفسها والحوار اللي بيفتح من النظام، والرجوع لرمز قفل الشاشة.
- إن القفل يستنى ٣٠ ثانية غياب قبل ما يرجع.
- شاشة البداية ٤ ثواني على تشغيل بارد حقيقي.
- إن نغمة الإشعارات بتتسمع فعلًا على التليفون، وإن القنوات الجديدة بتظهر في إعدادات أندرويد.
- إشعار المسودات لما عملية تتسجل.
- ودجت الشاشة الرئيسية على لانشر جهاز حقيقي.
- إذن رسايل البنك على تثبيت من برّه المتجر.
- قراءة الفواتير على فواتير حقيقية متنوعة.

</div>

---

# Feloos

A personal budget app for Android, in Arabic and English, built to record a purchase before you lose the receipt or the will to type it.

Feloos reads the notifications of InstaPay and the banks you allow, and bank texts if you grant that, and turns each one into a draft. Nothing enters your budget until you have seen it, edited it and saved it yourself.

## What it does

**Record** - expenses, income and withdrawals by camera, typing or voice; drafts from supported bank notifications and texts, every one editable before it counts; receipt photos read on the phone; repeating bills with a reminder before they land.

**See** - today and the last seven days on the home screen; a searchable, filterable ledger; reports with top categories, daily average and places; a month calendar with each day's total.

**Control** - a limit per category with an alert before you cross it; savings goals; several accounts, each in its own currency, totalled in one; a shared household budget and home stock with low alerts; an optional app lock; CSV and full backup export; a home screen widget that opens a new expense with the amount ready.

## Stack

React Native with Expo and TypeScript. The Android side is Kotlin in local Expo modules: the notification listener, the bank SMS receiver and the widget. Receipts are read with ML Kit and Tesseract as the fallback, entirely on the device.

## Run it

```bash
npm install
npx expo start
npx expo run:android   # needed for the native modules
```

The native modules do not run in Expo Go.

## Build and signing

`.github/workflows/android-release.yml` builds an unsigned ARM64 APK on GitHub Actions; signing happens offline with a key that is not in this repository. The build runs with resource shrinking off on purpose: shrinking removes the notification chime, which is referenced by name from JavaScript and never from compiled code.

## Honest note

These are verified in tests and in the app's own screens but not yet on a physical device: the real biometric prompt and its device-credential fallback; the 30 second grace before the lock returns; the four second launch screen on a cold start; that the custom chime is heard and the new channels appear in Android settings; the capture-draft notice; the widget on a real launcher; the SMS permission on a sideloaded install; and receipt reading on a wide range of real receipts.

## Licence

Personal project, shared as it is.
