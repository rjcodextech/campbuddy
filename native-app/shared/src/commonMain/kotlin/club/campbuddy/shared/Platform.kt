package club.campbuddy.shared

import androidx.compose.runtime.Composable

/** The system back gesture / button. Android handles it; iOS has swipe-back from the screen edge. */
@Composable
expect fun PlatformBackHandler(enabled: Boolean, onBack: () -> Unit)

data class DeviceKeyPair(val publicKey: String, val privateKey: ByteArray)

data class SealedEnvelope(val senderKey: String, val iv: String, val payload: String)

/**
 * E2EE primitives matching resources/js/attendee/transfer-crypto.js (ECDH P-256 + HKDF-SHA-256 + AES-256-GCM).
 */
expect object DeviceTransferCrypto {
    val supported: Boolean
    fun newKeyPair(): DeviceKeyPair
    fun codeFor(publicKey: String): String
    fun seal(plaintextJson: String, peerPublicKey: String, transferId: String): SealedEnvelope
    fun open(senderKey: String, iv: String, payload: String, privateKey: ByteArray, transferId: String): String
}
