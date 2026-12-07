package club.campbuddy.shared

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import java.math.BigInteger
import java.security.AlgorithmParameters
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.SecureRandom
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.ECParameterSpec
import java.security.spec.ECPoint
import java.security.spec.ECPublicKeySpec
import java.security.spec.PKCS8EncodedKeySpec
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.KeyAgreement
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

@Composable
actual fun PlatformBackHandler(enabled: Boolean, onBack: () -> Unit) {
    BackHandler(enabled = enabled, onBack = onBack)
}

actual object DeviceTransferCrypto {
    actual val supported: Boolean = true
    private val INFO = "campbuddy-device-transfer-v1".toByteArray(Charsets.UTF_8)

    private fun b64uEncode(bytes: ByteArray): String =
        Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)

    private fun b64uDecode(text: String): ByteArray =
        Base64.getUrlDecoder().decode(text)

    private fun ecParams(): ECParameterSpec {
        val params = AlgorithmParameters.getInstance("EC")
        params.init(ECGenParameterSpec("secp256r1"))
        return params.getParameterSpec(ECParameterSpec::class.java)
    }

    private fun fixed32(value: BigInteger): ByteArray {
        val raw = value.toByteArray()
        return when {
            raw.size == 32 -> raw
            raw.size > 32 -> raw.copyOfRange(raw.size - 32, raw.size)
            else -> ByteArray(32 - raw.size) + raw
        }
    }

    private fun encodeUncompressedPoint(pub: ECPublicKey): ByteArray {
        val w = pub.w
        return byteArrayOf(0x04) + fixed32(w.affineX) + fixed32(w.affineY)
    }

    private fun decodeUncompressedPoint(raw: ByteArray): ECPublicKey {
        require(raw.size == 65 && raw[0] == 0x04.toByte()) { "Invalid P-256 point" }
        val x = BigInteger(1, raw.copyOfRange(1, 33))
        val y = BigInteger(1, raw.copyOfRange(33, 65))
        val spec = ECPublicKeySpec(ECPoint(x, y), ecParams())
        return KeyFactory.getInstance("EC").generatePublic(spec) as ECPublicKey
    }

    private fun deriveAesKey(privateKeyBytes: ByteArray, peerPublicKeyB64: String, transferId: String): ByteArray {
        val kf = KeyFactory.getInstance("EC")
        val priv = kf.generatePrivate(PKCS8EncodedKeySpec(privateKeyBytes))
        val peer = decodeUncompressedPoint(b64uDecode(peerPublicKeyB64))
        val ka = KeyAgreement.getInstance("ECDH")
        ka.init(priv)
        ka.doPhase(peer, true)
        val secret = ka.generateSecret()

        val salt = transferId.toByteArray(Charsets.UTF_8)
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(if (salt.isEmpty()) ByteArray(32) else salt, "HmacSHA256"))
        val prk = mac.doFinal(secret)

        mac.init(SecretKeySpec(prk, "HmacSHA256"))
        return mac.doFinal(INFO + byteArrayOf(0x01))
    }

    actual fun newKeyPair(): DeviceKeyPair {
        val kpg = KeyPairGenerator.getInstance("EC")
        kpg.initialize(ECGenParameterSpec("secp256r1"))
        val pair = kpg.generateKeyPair()
        val rawPub = encodeUncompressedPoint(pair.public as ECPublicKey)
        return DeviceKeyPair(publicKey = b64uEncode(rawPub), privateKey = pair.private.encoded)
    }

    actual fun codeFor(publicKey: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(b64uDecode(publicKey))
        val n = ((digest[0].toLong() and 0xFF) shl 24) or
            ((digest[1].toLong() and 0xFF) shl 16) or
            ((digest[2].toLong() and 0xFF) shl 8) or
            (digest[3].toLong() and 0xFF)
        return (n % 1_000_000L).toString().padStart(6, '0')
    }

    actual fun seal(plaintextJson: String, peerPublicKey: String, transferId: String): SealedEnvelope {
        val mine = newKeyPair()
        val keyBytes = deriveAesKey(mine.privateKey, peerPublicKey, transferId)
        val iv = ByteArray(12).also { SecureRandom().nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(keyBytes, "AES"), GCMParameterSpec(128, iv))
        val ciphertext = cipher.doFinal(plaintextJson.toByteArray(Charsets.UTF_8))
        return SealedEnvelope(senderKey = mine.publicKey, iv = b64uEncode(iv), payload = b64uEncode(ciphertext))
    }

    actual fun open(senderKey: String, iv: String, payload: String, privateKey: ByteArray, transferId: String): String {
        val keyBytes = deriveAesKey(privateKey, senderKey, transferId)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(keyBytes, "AES"), GCMParameterSpec(128, b64uDecode(iv)))
        val plain = cipher.doFinal(b64uDecode(payload))
        return plain.toString(Charsets.UTF_8)
    }
}
