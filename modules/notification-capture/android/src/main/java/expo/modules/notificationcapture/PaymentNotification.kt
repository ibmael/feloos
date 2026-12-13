package expo.modules.notificationcapture

/** Runs before disk storage. Only structured, unambiguous payment amounts leave this parser. */
internal object PaymentNotification {
  private val sources = mapOf(
    "com.egyptianbanks.instapay" to "InstaPay",
    "com.cibeg.ddc1.digitalbanking.live" to "CIB",
    "com.CIB.Digital.MB" to "CIB",
    "com.ofss.obdx.and.nbe.com.eg" to "NBE",
    "com.BanqueMisr.MobileBanking" to "Banque Misr",
    "eg.com.qnb.eazymobile" to "QNB Egypt",
    "com.aaib" to "AAIB"
  )
  private val smsSources = mapOf(
    "CIB" to "CIB", "CIBEG" to "CIB", "CIB-BANK" to "CIB",
    "NBE" to "NBE", "ALAHLY" to "NBE", "NBE-EG" to "NBE", "الأهلي" to "NBE",
    "BANQUEMISR" to "Banque Misr", "BM MISR" to "Banque Misr", "BM ONLINE" to "Banque Misr",
    "QNB" to "QNB Egypt", "QNBALAHLI" to "QNB Egypt",
    "AAIB" to "AAIB", "ARABAFRICAN" to "AAIB"
  )
  fun supports(packageName: String) = sources.containsKey(packageName)
  fun smsSource(sender: String) = smsSources[sender.trim().uppercase()]


  private val expense = Regex("\\b(purchase(?:d)?|paid|debited|charged|spent|sent|transfer(?:red)? out)\\b|تم (?:الخصم|خصم|شراء|دفع|إرسال)|(?:^|\\s)(?:شراء|خصم|دفع)(?=\\s)", RegexOption.IGNORE_CASE)
  private val income = Regex("\\b(credited|deposited|received|refunded|transfer(?:red)? in)\\b|(?:تم (?:إضافة|استلام|إيداع)|أضيف|وارد|استلمت|استرداد)", RegexOption.IGNORE_CASE)
  private val transfer = Regex("\\btransfer(?:red)?\\s+(?:successfully|sent|to)\\b|تم (?:التحويل|تحويل)[^\\r\\n]{0,110} (?:إلى|الى|لصالح)(?:\\s|$)", RegexOption.IGNORE_CASE)
  private val exclude = Regex("\\b(otp|pin|password|verification|passcode|code|failed|declined|pending|scheduled|cancel(?:led|ed)|unsuccessful|requested|request|offer|promo|discount|cashback|statement|due|reminder|withdrawal|atm)\\b|one[\\s-]*time|كود|رمز|كلمة المرور|فشل|مرفوض|رفض|قيد|معلق|معلّق|طلب|لم يتم|غير ناجح|إلغاء|الغاء|تم الإلغاء|عرض|تذكير|كشف حساب|مستحق|سحب نقد", RegexOption.IGNORE_CASE)
  private val balance = Regex("(?:\\b(?:available|remaining|current)\\s+)?\\b(?:balance|available (?:limit|bal\\.?|now))\\b|الرصيد|رصيد|المتاح", RegexOption.IGNORE_CASE)
  private val currency = "EGP|SAR|AED|EUR|€|euro|جنيه(?:ا|اً)?|ج\\.\\s?م\\.?|ريال|ر\\.\\s?س\\.?|درهم|د\\.\\s?إ\\.?|يورو"
  private val number = "(?<![\\p{L}\\p{N}.,+−-])(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\\.[0-9]{1,2})?(?![0-9]|[.,][0-9])"
  private val amountPattern = Regex("(?<![\\p{L}\\p{N}])($currency)\\s*($number)|($number)\\s*($currency)(?![\\p{L}\\p{N}])", RegexOption.IGNORE_CASE)
  private val masking = Regex("(?:card(?: ending)?|كارت|بطاقة(?: تنتهي)?|بطاقة الخصم المباشر رقم)[^0-9\\r\\n]{0,14}([0-9]{4})(?![0-9])", RegexOption.IGNORE_CASE)
  private val shop = Regex("(?:\\bat\\s+|@\\s*|(?:لدى|عند)\\s+)([\\p{L}][\\p{L} &'-]{1,39}?)(?=\\s+(?:on|using|with|يوم|ببطاقة|بكارت|عبر)\\b|[.,;\\n]|$)", RegexOption.IGNORE_CASE)

  private val salary = Regex("\\b(?:salary|payroll|wages)\\b|راتب|المرتب|مرتب|الأجر", RegexOption.IGNORE_CASE)
  private val salaryPosted = Regex("\\b(?:salary|payroll|wages)\\s+(?:has been |was )?(?:paid|posted)\\b|تم صرف (?:الراتب|المرتب)|(?:المرتب|الراتب) نزل", RegexOption.IGNORE_CASE)
  private val person = Regex("\\b(?:received|transfer(?:red)?)\\b[^\\r\\n]{0,120}\\bfrom\\s+([\\p{L}]+(?:[ '-][\\p{L}]+){0,2})(?=\\s*(?:[.@,;]|$))|(?:استلمت|استلام|تحويل وارد)[^\\r\\n]{0,110} من (?:شخص|السيد|السيدة)\\b", RegexOption.IGNORE_CASE)

  data class Match(val source: String, val amount: Double, val currency: String, val kind: String, val merchant: String?, val card: String?, val incomeClass: String?)

  fun parse(packageName: String, title: String, body: String): Match? {
    return parseFrom(sources[packageName] ?: return null, title, body)
  }

  fun parseSms(sender: String, body: String): Match? {
    return parseFrom(smsSource(sender) ?: return null, "", body)
  }

  private fun parseFrom(source: String, title: String, body: String): Match? {
    val text = normalize("${title.take(256)}\n${body.take(768)}")
    if (exclude.containsMatchIn(text)) return null
    // Banks often append a balance to a purchase. Never select a number from that suffix.
    val payment = balance.find(text)?.let { text.substring(0, it.range.first) } ?: text
    val explicitSalary = salaryPosted.containsMatchIn(payment)
    val credit = explicitSalary || income.containsMatchIn(payment)
    val cardPurchase = Regex("\\bcredit card\\b[^\\r\\n]{0,75}\\bsuccessful transaction of\\b[^\\r\\n]{0,40}\\s@", RegexOption.IGNORE_CASE).containsMatchIn(payment)
    val debit = cardPurchase || expense.containsMatchIn(salaryPosted.replace(payment, "")) || (!credit && transfer.containsMatchIn(payment))
    if (credit == debit) return null
    val match = amountPattern.findAll(payment).singleOrNull() ?: return null
    val amount = match.groupValues[2].ifEmpty { match.groupValues[3] }.replace(",", "").toDoubleOrNull() ?: return null
    if (amount <= 0 || amount >= 100_000_000) return null
    val marker = match.groupValues[1].ifEmpty { match.groupValues[4] }.uppercase()
    val code = when {
      marker == "EGP" || marker.startsWith("ج") -> "EGP"
      marker == "SAR" || marker.startsWith("ر") -> "SAR"
      marker == "AED" || marker.startsWith("د") -> "AED"
      else -> "EUR"
    }
    val personMatch = person.find(payment)
    val candidate = personMatch?.groupValues?.get(1)?.trim().orEmpty()
    val namedPerson = candidate.split(' ').size >= 2 &&
      !Regex("\\b(?:a|an|the|bank|account|wallet|company|inc|ltd|limited|llc|instapay|team)\\b|البنك|حساب|محفظة|شركة", RegexOption.IGNORE_CASE).containsMatchIn(candidate)
    val incomeClass = if (!credit) null else when {
      salary.containsMatchIn(payment) -> "salary"
      namedPerson || (personMatch != null && candidate.isEmpty()) -> "personTransfer"
      else -> "unsortedIncome"
    }
    return Match(source, amount, code, if (credit) "income" else "expense",
      shop.find(payment)?.groupValues?.get(1)?.trim(), masking.find(payment)?.groupValues?.get(1), incomeClass)
  }

  private fun normalize(text: String) = text.map { c ->
    when (c) {
      in '٠'..'٩' -> '0' + (c - '٠')
      in '۰'..'۹' -> '0' + (c - '۰')
      '٫' -> '.'
      '٬' -> ','
      '\u00a0', '\u202f', '\u200e', '\u200f', '\u061c' -> ' '
      else -> c
    }
  }.joinToString("")
}
