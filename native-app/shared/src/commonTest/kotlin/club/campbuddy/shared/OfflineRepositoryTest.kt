package club.campbuddy.shared

import club.campbuddy.shared.data.ApiClient
import club.campbuddy.shared.data.AppJson
import club.campbuddy.shared.data.KeyValueStore
import club.campbuddy.shared.data.Repository
import io.ktor.client.HttpClient
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.client.engine.mock.respondError
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import io.ktor.serialization.kotlinx.json.json
import kotlinx.coroutines.delay
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

private class OfflineTestStore : KeyValueStore {
    val map = mutableMapOf<String, String>()
    override fun get(key: String) = map[key]
    override fun put(key: String, value: String) { map[key] = value }
    override fun remove(key: String) { map.remove(key) }
}

/** The app with no connection, or a connection that barely moves (venue wifi). */
class OfflineRepositoryTest {
    private val lock = kotlinx.coroutines.sync.Mutex()
    // On the real clock: the 4-second wait for slow wifi is a real wait, not the test scheduler's virtual time.
    private suspend fun <T> real(block: suspend () -> T): T = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Default) { block() }

    private fun repository(store: OfflineTestStore, seen: MutableList<String>, waitMillis: Long = 0, fail: Boolean = false): Repository {
        val engine = MockEngine { request ->
            // Requests arrive on several threads at once (the warm-up runs in parallel).
            lock.withLock { seen += request.url.encodedPath }
            if (waitMillis > 0) delay(waitMillis)
            if (fail) respondError(HttpStatusCode.ServiceUnavailable) else respond("""{"data":[]}""", HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
        }
        val api = ApiClient(baseUrl = "https://campbuddy.test/api/v1", client = HttpClient(engine) { install(ContentNegotiation) { json(AppJson) } })
        return Repository(api, store)
    }

    @Test
    fun openingAnEventSavesEveryTabForOfflineUseOnceEveryHalfHour() = runTest {
        val store = OfflineTestStore()
        val seen = mutableListOf<String>()
        val repo = repository(store, seen)

        real { repo.warmUp("wc", now = 1_000_000) }
        for (tab in listOf("sessions", "speakers", "sponsors", "deals", "free-steals", "quests", "contributor-tables", "info", "guide", "delay")) {
            assertTrue(seen.any { it.endsWith("/app/events/wc/$tab") }, "warm-up fetched $tab")
        }
        assertTrue(store.map.containsKey("cache:speakers:wc"), "a tab nobody opened is saved")

        val before = seen.size
        real { repo.warmUp("wc", now = 1_000_000 + 60) }
        assertEquals(before, seen.size, "not again within half an hour")
        real { repo.warmUp("wc", now = 1_000_000 + 31 * 60) }
        assertTrue(seen.size > before, "again after half an hour")
    }

    @Test
    fun offlineTheWarmUpIsNotCountedSoTheNextOpenTriesAgain() = runTest {
        val store = OfflineTestStore()
        val repo = repository(store, mutableListOf(), fail = true)

        real { repo.warmUp("wc", now = 1_000_000) }
        assertEquals(null, store.map["warm:wc"])
    }

    @Test
    fun onSlowWifiTheSavedCopyShowsInsteadOfWaitingForTheNetwork() = runTest {
        val store = OfflineTestStore().apply { put("cache:sessions:wc", "[]") }
        val repo = repository(store, mutableListOf(), waitMillis = 15_000)

        val loaded = real { repo.sessions("wc") }
        assertEquals(emptyList(), loaded.value)
        assertEquals(false, loaded.fromCache, "slow is not offline: no \"you are offline\" line")
    }

    @Test
    fun withNoConnectionTheSavedCopyShowsWithTheOfflineLine() = runTest {
        val store = OfflineTestStore().apply { put("cache:sessions:wc", "[]") }
        val repo = repository(store, mutableListOf(), fail = true)

        val loaded = real { repo.sessions("wc") }
        assertTrue(loaded.fromCache)
    }

    @Test
    fun withNoSavedCopyItStillWaitsForTheAnswer() = runTest {
        val store = OfflineTestStore()
        val repo = repository(store, mutableListOf(), waitMillis = 50)

        val loaded = real { repo.sessions("wc") }
        assertEquals(false, loaded.fromCache)
        assertTrue(store.map.containsKey("cache:sessions:wc"))
    }

    @Test
    fun cronDataVersionChangeRefreshesEventCacheAndBumpsEventTick() = runTest {
        val store = OfflineTestStore().apply { put("dataver:wc", "v1") }
        var version = "v2"
        val seen = mutableListOf<String>()
        val engine = MockEngine { request ->
            val p = request.url.encodedPath
            lock.withLock { seen += p }
            when {
                p.endsWith("/events/wc/data-version") -> respond("""{"version":"$version"}""", HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
                p.endsWith("/app/events/wc") -> respond("""{"data":{"slug":"wc","name":"WordCamp Test","data_version":"$version"}}""", HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
                p.endsWith("/app/events/wc/guide") -> respond("""{"data":{}}""", HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
                p.endsWith("/events/wc/roster") -> respond("""{"data":[],"last_page":1}""", HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
                else -> respond("""{"data":[]}""", HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
            }
        }
        val api = ApiClient(baseUrl = "https://campbuddy.test/api/v1", client = HttpClient(engine) { install(ContentNegotiation) { json(AppJson) } })
        val repo = Repository(api, store)

        val changed = real { repo.syncEventIfChanged("wc") }
        assertTrue(changed)
        assertEquals(1, repo.eventTick.value)
        assertEquals("v2", store.map["dataver:wc"])
        assertTrue(seen.any { it.endsWith("/app/events/wc/sessions") })

        // Same version again -> no refetch or tick bump
        val unchanged = real { repo.syncEventIfChanged("wc") }
        assertEquals(false, unchanged)
        assertEquals(1, repo.eventTick.value)
    }

    @Test
    fun cronCatalogVersionChangeRefreshesEventsAndBumpsCatalogTick() = runTest {
        val store = OfflineTestStore().apply { put("catalog_ver", "cat1") }
        val engine = MockEngine { request ->
            val p = request.url.encodedPath
            when {
                p.endsWith("/events-version") -> respond("""{"version":"cat2"}""", HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
                p.endsWith("/app/config") -> respond("""{}""", HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
                else -> respond("""{"data":[]}""", HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
            }
        }
        val api = ApiClient(baseUrl = "https://campbuddy.test/api/v1", client = HttpClient(engine) { install(ContentNegotiation) { json(AppJson) } })
        val repo = Repository(api, store)

        val changed = real { repo.syncCatalogIfChanged() }
        assertTrue(changed)
        assertEquals(1, repo.catalogTick.value)
        assertEquals("cat2", store.map["catalog_ver"])
    }

    @Test
    fun bundleSyncCachesAllEventSectionsInOneRequestAndAvoidsDuplicateTabFetches() = runTest {
        val store = OfflineTestStore().apply { put("dataver:wc", "v1") }
        val seen = mutableListOf<String>()
        val bundleJson = """
            {
              "data": {
                "event": {"slug": "wc", "name": "WordCamp Test", "data_version": "v2"},
                "sessions": [{"id": 1, "title": "Opening"}],
                "speakers": [{"id": 2, "name": "Asha"}],
                "sponsors": [{"id": 3, "name": "HostCo"}],
                "deals": [{"id": 4, "title": "50% off"}],
                "free_steals": [{"id": 5, "name": "FreeTool"}],
                "quests": [{"id": 6, "title": "Say Hi"}],
                "contributor_tables": [{"name": "Docs"}],
                "info": [{"title": "Venue", "rows": []}],
                "delay": [],
                "guide": {},
                "data_version": "v2"
              }
            }
        """.trimIndent()
        val engine = MockEngine { request ->
            val p = request.url.encodedPath
            lock.withLock { seen += p }
            when {
                p.endsWith("/events/wc/data-version") -> respond("""{"version":"v2"}""", HttpStatusCode.OK, headersOf("Content-Type" to listOf("application/json"), "ETag" to listOf("""W/"v2"""")))
                p.endsWith("/app/events/wc/bundle") -> respond(bundleJson, HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
                p.endsWith("/events/wc/roster") -> respond("""{"data":[],"last_page":1}""", HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
                else -> respond("""{"data":{}}""", HttpStatusCode.OK, headersOf("Content-Type", "application/json"))
            }
        }
        val api = ApiClient(baseUrl = "https://campbuddy.test/api/v1", client = HttpClient(engine) { install(ContentNegotiation) { json(AppJson) } })
        val repo = Repository(api, store)

        val changed = real { repo.syncEventIfChanged("wc") }
        assertTrue(changed)
        assertEquals("v2", store.map["dataver:wc"])
        assertEquals(1, seen.count { it.endsWith("/app/events/wc/bundle") })
        assertEquals(0, seen.count { it.endsWith("/app/events/wc/sessions") })

        val beforeTabReads = seen.size
        assertEquals(1, real { repo.sessions("wc") }.value.size)
        assertEquals(1, real { repo.deals("wc") }.value.size)
        assertEquals(1, real { repo.sponsors("wc") }.value.size)
        assertEquals(1, real { repo.quests("wc") }.value.size)
        assertEquals(beforeTabReads, seen.size, "verified tabs read from local cache with zero extra requests")
    }
}
