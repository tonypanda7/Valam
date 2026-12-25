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
      val alerts = mutableListOf<Map<String, Any>>()
      resolver.query(Telephony.Sms.Inbox.CONTENT_URI, arrayOf("body", "address", "date"),
        "date >= ? AND body LIKE ?", arrayOf((System.currentTimeMillis()-90L*86400000).toString(), "%$suffix%"), "date DESC")?.use { cursor ->
        while (alerts.size < 2000 && cursor.moveToNext()) {
          val text = cursor.getString(0)?.replace(Regex("\\s+"), " ") ?: continue
          val sender = cursor.getString(1) ?: continue
          alerts.add(mapOf("body" to text, "sender" to sender, "timestamp" to cursor.getLong(2)))
        }
      }
      alerts.reversed()
    }
  }
}
