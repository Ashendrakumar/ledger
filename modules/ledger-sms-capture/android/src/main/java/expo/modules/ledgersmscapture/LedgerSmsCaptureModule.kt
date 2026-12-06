package expo.modules.ledgersmscapture

import android.Manifest
import android.app.KeyguardManager
import android.content.Context
import android.content.pm.PackageManager
import android.provider.Telephony
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.MessageDigest

class LedgerSmsCaptureModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LedgerSmsCapture")

    AsyncFunction("readBankMessages") { senderHints: List<String>, sinceTimestamp: Double, untilTimestamp: Double ->
      val context = appContext.reactContext ?: throw IllegalStateException("Android context is unavailable.")
      if (context.checkSelfPermission(Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
        throw IllegalStateException("SMS read permission has not been granted.")
      }

      val hints = senderHints
        .map { it.uppercase() }
        .filter { it.matches(Regex("^[A-Z0-9]{2,20}$")) }
        .distinct()
      if (hints.isEmpty()) return@AsyncFunction emptyList<Map<String, Any>>()

      val senderSelection = hints.joinToString(" OR ") { "${Telephony.Sms.ADDRESS} LIKE ?" }
      val selection = "($senderSelection) AND ${Telephony.Sms.DATE} >= ? AND ${Telephony.Sms.DATE} < ?"
      val selectionArgs = hints.map { "%$it%" } + sinceTimestamp.toLong().toString() + untilTimestamp.toLong().toString()
      val projection = arrayOf(Telephony.Sms._ID, Telephony.Sms.DATE, Telephony.Sms.BODY)
      val messages = mutableListOf<Map<String, Any>>()
      val inboxUri = Telephony.Sms.Inbox.CONTENT_URI.buildUpon()
        .appendQueryParameter("limit", "500")
        .build()

      context.contentResolver.query(
        inboxUri,
        projection,
        selection,
        selectionArgs.toTypedArray(),
        "${Telephony.Sms.DATE} DESC",
      )?.use { cursor ->
        val idIndex = cursor.getColumnIndexOrThrow(Telephony.Sms._ID)
        val dateIndex = cursor.getColumnIndexOrThrow(Telephony.Sms.DATE)
        val bodyIndex = cursor.getColumnIndexOrThrow(Telephony.Sms.BODY)
        while (cursor.moveToNext()) {
          val id = cursor.getLong(idIndex)
          val body = cursor.getString(bodyIndex) ?: continue
          messages.add(
            mapOf(
              "messageIdHash" to hashMessageId(id),
              "body" to body,
              "receivedAt" to cursor.getLong(dateIndex),
            ),
          )
        }
      }
      messages
    }

    AsyncFunction("isDeviceLocked") {
      val context = appContext.reactContext ?: return@AsyncFunction true
      val keyguard = context.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
      keyguard?.isDeviceLocked ?: true
    }
  }

  private fun hashMessageId(id: Long): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(id.toString().toByteArray())
    return digest.joinToString("") { "%02x".format(it.toInt() and 0xff) }
  }
}
