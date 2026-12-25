package com.tonypanda.alerts

import android.provider.Telephony
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BankAlertsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BankAlerts")
    AsyncFunction("read") { suffix: String ->
      require(suffix.matches(Regex("\\d{4}")))
      val resolver = requireNotNull(appContext.reactContext).contentResolver
      val alerts = mutableListOf<String>()
      resolver.query(Telephony.Sms.Inbox.CONTENT_URI, arrayOf("body"),
        "date >= ? AND body LIKE ?", arrayOf((System.currentTimeMillis()-90L*86400000).toString(), "%$suffix%"), "date ASC")?.use { cursor ->
        while (cursor.moveToNext()) {
          val text = cursor.getString(0)?.replace(Regex("\\s+"), " ") ?: continue
          if (Regex("(?i)\\b(debited|credited|paid|spent|withdrawn|received)\\b").containsMatchIn(text)
            && Regex("(?i)(?:a/c|acct?|account|card)[ .:*x-]*$suffix\\b").containsMatchIn(text)
            && Regex("(?i)(ref|utr|rrn|txn id)").containsMatchIn(text)
            && !Regex("(?i)otp|password|failed|declined|request|unsuccessful").containsMatchIn(text)) alerts.add(text)
        }
      }
      alerts.takeLast(500)
    }
  }
}
