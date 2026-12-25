package com.tonypanda.alerts

import android.provider.Telephony
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BankAlertsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BankAlerts")
    AsyncFunction("inbox") {
      val resolver = requireNotNull(appContext.reactContext).contentResolver
      val alerts = mutableListOf<Map<String, Any>>()
      resolver.query(Telephony.Sms.Inbox.CONTENT_URI, arrayOf("_id", "body", "address", "date"),
        "date >= ?", arrayOf((System.currentTimeMillis()-90L*86400000).toString()), "date DESC")?.use { cursor ->
        while (alerts.size < 2000 && cursor.moveToNext()) {
          val text = cursor.getString(1) ?: continue
          val sender = cursor.getString(2) ?: continue
          alerts.add(mapOf("smsId" to cursor.getString(0), "smsBody" to text, "sender" to sender, "timeStamp" to cursor.getLong(3)))
        }
      }
      alerts
    }
  }
}
