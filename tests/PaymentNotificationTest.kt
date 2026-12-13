package expo.modules.notificationcapture

fun main() {
  val ip = "com.egyptianbanks.instapay"
  val cib = "com.cibeg.ddc1.digitalbanking.live"
  fun expect(pkg: String, body: String, amount: Double, kind: String = "expense", card: String? = null) {
    val payment = PaymentNotification.parse(pkg, "", body)
    check(payment?.amount == amount && payment.kind == kind && payment.card == card) { "Unexpected result for fixture: $payment" }
  }
  expect(ip, "تم تحويل ٢٥٠٫٥٠ جنيه إلى أحمد رقم العملية 99887766", 250.5)
  expect(ip, "You received EGP 1,250.50 from Alex", 1250.5, "income")
  expect(cib, "Your credit card ending with#1234 was charged for EGP 326.00 at SPINNEYS on 12/10/26 at 18:30. Card available limit is EGP 5000.00.", 326.0, card = "1234")
  expect("com.ofss.obdx.and.nbe.com.eg", "تم خصم 150.00EGP من بطاقة الخصم المباشر رقم 1234 عند Talabat يوم 12/10 الساعه 18:30 المتاح 5000.00", 150.0, card = "1234")
  for (body in listOf("Your verification code is 482913", "Purchase of EGP 25 declined", "تم شراء 250 جنيه تحت قيد المراجعة", "Purchase of EGP 25 at Store; total EGP 90", "Purchase card 1234. Balance EGP 55", "Purchase of -25 EGP", "Purchase of EUR 7,90", "Purchase of EGP 100.001", "Available balance EGP 50", "Purchase of EGP 50 with OTP 999999")) {
    check(PaymentNotification.parse(cib, "", body) == null) { "Should reject fixture: $body" }
  }
  check(PaymentNotification.parse("com.example.shop", "", "Purchase of EGP 450.00") == null)
  check(PaymentNotification.parseSms("cibeg", "Purchase of EGP 450.00 on card ending 4417 at CARREFOUR MAADI")?.amount == 450.0)
  check(PaymentNotification.parseSms("NBE", "كود التحقق لشراء بقيمة 200 EGP هو 9876") == null)
  check(PaymentNotification.parseSms("+201000000000", "Purchase of EGP 450.00") == null)
  for ((text, category) in listOf(
    "Salary credited EGP 10,000.00" to "salary",
    "Salary paid EGP 10,000.00" to "salary",
    "تم صرف المرتب ١٠٠٠ جنيه" to "salary",
    "You received EGP 900.00 from Ahmed Ali" to "personTransfer",
    "You received EGP 900.00 from a bank account" to "unsortedIncome",
    "You received EGP 900.00" to "unsortedIncome",
    "تم استلام ٧٠٠ جنيه من شخص" to "personTransfer"
  )) {
    val result = PaymentNotification.parse(ip, "", text)
    check(result?.kind == "income" && result.incomeClass == category) { "Incorrect income classification: $result" }
  }
  check(PaymentNotification.parse(cib, "", "Salary deposit pending EGP 1000") == null)
  check(PaymentNotification.parse(cib, "", "Purchase credited and debited EGP 1000") == null)
  check(PaymentNotification.parse(ip, "", "تم تحويل ٢٥٠٫٥٠ جنيه رقم العملية 99887766") == null)
  check(PaymentNotification.parseSms("BANQUEMISR", "BM credit card *****1234 now debited by EGP 240 at MARKET on 12/10/2026, available now EGP 5000.00")?.amount == 240.0)
  check(PaymentNotification.parseSms("QNBALAHLI", "Your Credit Card ****1234 had a Successful transaction of EGP 250 @MARKET, your available bal.EGP 9100.50.")?.amount == 250.0)
  check(PaymentNotification.parseSms("AAIB", "تم تحويل مبلغ ٣٠٠٫٠٠ جنيه من حسابك إلى حساب سامي يوم 12/10/26")?.amount == 300.0)
  check(PaymentNotification.parseSms("AAIB-OTP", "تم خصم ٢٠٠ جنيه") == null)
  check(PaymentNotification.parseSms("QNB", "Successful transaction of EGP 250") == null)
  println("32 payment parser assertions passed")
}
