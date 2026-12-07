package club.campbuddy.shared

import club.campbuddy.shared.data.KeyValueStore
import club.campbuddy.shared.data.Meeting
import club.campbuddy.shared.data.MyDiscovery
import club.campbuddy.shared.data.Profile
import club.campbuddy.shared.data.UserData
import club.campbuddy.shared.model.Session
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

private class TransferMemoryStore : KeyValueStore {
    val map = mutableMapOf<String, String>()
    override fun get(key: String) = map[key]
    override fun put(key: String, value: String) { map[key] = value }
    override fun remove(key: String) { map.remove(key) }
}

class DeviceTransferTest {
    @Test
    fun roundTripsSealedBundleBetweenOldAndNewDevice() {
        val slug = "wordcamp-delhi-2026"
        val old = UserData(TransferMemoryStore())
        old.saveProfile(Profile(firstWordCamp = "yes", interests = listOf("developer", "design"), profession = "Engineer", wporg = "sunil", completedAt = 123L))
        old.saveCard(mapOf("name" to "Sunil Sharma", "role" to "Engineer", "linkedin" to "linkedin.com/in/sunil", "qrField" to "linkedin", "visible" to "role,interests"))
        old.toggle(slug, Session(id = 42L, title = "Block Themes", startsAt = "2026-12-12T10:00:00Z", endsAt = "2026-12-12T10:45:00Z"))
        old.toggleQuest(slug, 7L)
        old.saveMeeting(slug, Meeting(rosterId = 99L, name = "Asha", note = "Coffee at break"))
        old.saveDiscovery(slug, MyDiscovery("disc-1", "old-token"))

        val bundle = old.exportTransferBundle(slug, 37L)
        val newPhone = UserData(TransferMemoryStore())

        if (DeviceTransferCrypto.supported) {
            val keys = DeviceTransferCrypto.newKeyPair()
            val code = DeviceTransferCrypto.codeFor(keys.publicKey)
            assertEquals(6, code.length)
            assertTrue(code.all { it.isDigit() })

            val sealed = DeviceTransferCrypto.seal(bundle, keys.publicKey, "xfer-abc-123")
            val opened = DeviceTransferCrypto.open(sealed.senderKey, sealed.iv, sealed.payload, keys.privateKey, "xfer-abc-123")
            newPhone.importTransferBundle(slug, 37L, opened, "disc-1", "rotated-token")
        } else {
            newPhone.importTransferBundle(slug, 37L, bundle, "disc-1", "rotated-token")
        }

        assertEquals("Engineer", newPhone.profile.profession)
        assertEquals("Sunil Sharma", newPhone.card()["name"])
        assertEquals(listOf(42L), newPhone.bookmarks(slug).map { it.sessionId })
        assertTrue(7L in newPhone.completedQuests(slug))
        assertEquals("Coffee at break", newPhone.meeting(slug, 99L)?.note)
        assertEquals("rotated-token", newPhone.discovery(slug)?.ownerToken)
        assertNotNull(newPhone.bookmarks(slug).first().startsAt)
    }
}
