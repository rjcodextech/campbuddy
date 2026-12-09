package club.campbuddy.shared.data

import club.campbuddy.shared.model.AppConfig
import club.campbuddy.shared.model.ContributorTable
import club.campbuddy.shared.model.Data
import club.campbuddy.shared.model.Deal
import club.campbuddy.shared.model.DelayInfo
import club.campbuddy.shared.model.DiscoveryCard
import club.campbuddy.shared.model.EventBundle
import club.campbuddy.shared.model.EventCard
import club.campbuddy.shared.model.EventDetail
import club.campbuddy.shared.model.FreeSteal
import club.campbuddy.shared.model.Guide
import club.campbuddy.shared.model.InfoGroup
import club.campbuddy.shared.model.LegalDoc
import club.campbuddy.shared.model.Memories
import club.campbuddy.shared.model.Quest
import club.campbuddy.shared.model.RosterEntry
import club.campbuddy.shared.model.Session
import club.campbuddy.shared.model.Speaker
import club.campbuddy.shared.model.Sponsor
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.encodeToString

/** Small persistent storage: SharedPreferences on Android, NSUserDefaults on iOS. */
interface KeyValueStore {
    fun get(key: String): String?
    fun put(key: String, value: String)
    fun remove(key: String)
}

/** What a screen shows, and whether it is a saved copy because the network failed. */
data class Loaded<T>(val value: T, val fromCache: Boolean)

/**
 * Offline-first reads: try the server, keep the answer on the phone, and fall back to the last
 * saved answer when the server cannot be reached. A screen never sees a half result.
 */
class Repository(private val api: ApiClient, private val store: KeyValueStore) {
    /** Monotonic ticks observed by UI loaders when background cron syncs land new server data. */
    val catalogTick = MutableStateFlow(0)
    val eventTick = MutableStateFlow(0)

    private var lastSyncedCatalogAt = 0L
    private var lastCatalogCheckAt = 0L
    private var lastConfigCheckAt = 0L
    private val lastSyncedEventAt = mutableMapOf<String, Long>()
    private val lastEventCheckAt = mutableMapOf<String, Long>()
    private val catalogMutex = Mutex()
    private val configMutex = Mutex()
    private val eventMutex = Mutex()

    /** Bundled default first (the very first launch, offline), then the last good copy, then fresh. */
    fun cachedConfig(): AppConfig {
        val saved = store.get(KEY_CONFIG)?.let { runCatching { AppJson.decodeFromString<AppConfig>(it) }.getOrNull() }

        return saved ?: AppJson.decodeFromString(DEFAULT_CONFIG_JSON)
    }

    suspend fun freshConfig(force: Boolean = false): AppConfig? = configMutex.withLock {
        val now = nowMillis()
        if (!force && now - lastConfigCheckAt < CATALOG_FRESH_MS && store.get(KEY_CONFIG) != null) {
            return@withLock null
        }
        val etag = store.get(KEY_CONFIG_ETAG)
        val reply = runCatching { api.getConditionalText("/app/config", etag) }.getOrNull() ?: return@withLock null
        lastConfigCheckAt = nowMillis()
        val parsed = runCatching { AppJson.decodeFromString<AppConfig>(reply.first) }.getOrNull()
        if (parsed != null && parsed.tabs.isNotEmpty()) {
            store.put(KEY_CONFIG, reply.first)
            reply.second?.let { store.put(KEY_CONFIG_ETAG, it) }
            return@withLock parsed
        }
        null
    }

    suspend fun events(): Loaded<List<EventCard>> {
        val now = nowMillis()
        if (now - lastSyncedCatalogAt < CATALOG_FRESH_MS) {
            store.get("cache:events")?.let { raw ->
                runCatching { AppJson.decodeFromString(ListSerializer(EventCard.serializer()), raw) }.getOrNull()
                    ?.let { return Loaded(it, fromCache = false) }
            }
        }
        return cachedConditional("events", "/app/events", ListSerializer(EventCard.serializer())) {
            api.events().also { lastSyncedCatalogAt = nowMillis() }
        }
    }

    suspend fun event(slug: String): Loaded<EventDetail> = eventCached(slug, "event:$slug", EventDetail.serializer()) {
        api.event(slug).also { detail ->
            detail.dataVersion?.takeIf { it.isNotBlank() }?.let { store.put("dataver:$slug", it) }
        }
    }

    suspend fun sessions(slug: String): Loaded<List<Session>> = eventCached(slug, "sessions:$slug", ListSerializer(Session.serializer())) { api.sessions(slug) }

    suspend fun sponsors(slug: String): Loaded<List<Sponsor>> = eventCached(slug, "sponsors:$slug", ListSerializer(Sponsor.serializer())) { api.sponsors(slug) }

    suspend fun deals(slug: String): Loaded<List<Deal>> = eventCached(slug, "deals:$slug", ListSerializer(Deal.serializer())) { api.deals(slug) }

    suspend fun freeSteals(slug: String): Loaded<List<FreeSteal>> = eventCached(slug, "steals:$slug", ListSerializer(FreeSteal.serializer())) { api.freeSteals(slug) }

    suspend fun quests(slug: String): Loaded<List<Quest>> = eventCached(slug, "quests:$slug", ListSerializer(Quest.serializer())) { api.quests(slug) }

    suspend fun tables(slug: String): Loaded<List<ContributorTable>> = eventCached(slug, "tables:$slug", ListSerializer(ContributorTable.serializer())) { api.tables(slug) }

    suspend fun delays(slug: String): Loaded<List<DelayInfo>> = eventCached(slug, "delay:$slug", ListSerializer(DelayInfo.serializer())) { api.eventDelays(slug) }

    suspend fun discovery(slug: String): Loaded<List<DiscoveryCard>> =
        cachedConditional("discovery:$slug", "/events/$slug/discovery", ListSerializer(DiscoveryCard.serializer())) { api.discovery(slug) }

    suspend fun speakers(slug: String): Loaded<List<Speaker>> = eventCached(slug, "speakers:$slug", ListSerializer(Speaker.serializer())) { api.speakers(slug) }

    suspend fun info(slug: String): Loaded<List<InfoGroup>> = eventCached(slug, "info:$slug", ListSerializer(InfoGroup.serializer())) { api.info(slug) }

    suspend fun guide(slug: String): Loaded<Guide> = eventCached(slug, "guide:$slug", Guide.serializer()) { api.guide(slug) }

    suspend fun memories(slug: String): Loaded<Memories> = eventCached(slug, "memories:$slug", Memories.serializer()) { api.memories(slug) }

    suspend fun roster(slug: String): Loaded<List<RosterEntry>> = eventCached(slug, "roster:$slug", ListSerializer(RosterEntry.serializer())) { api.roster(slug) }

    suspend fun legal(slug: String): Loaded<LegalDoc> = cached("legal:$slug", LegalDoc.serializer()) { api.legal(slug) }

    /**
     * Checks the server's catalog fingerprint (`GET /api/v1/events-version`, ETag-aware) and refreshes
     * the event picker list & app config whenever a cron publishes, archives, or updates an event.
     * Single-flight + throttled so concurrent startup/resume triggers do not send duplicate calls.
     */
    suspend fun syncCatalogIfChanged(force: Boolean = false): Boolean = catalogMutex.withLock {
        val now = nowMillis()
        if (!force && now - lastCatalogCheckAt < MIN_CHECK_GAP_MS) return@withLock false
        lastCatalogCheckAt = now

        val etag = store.get(KEY_CATALOG_ETAG)
        val verReply = runCatching { api.getConditionalText("/events-version", etag) }.getOrNull()
        val stored = store.get(KEY_CATALOG_VER)
        if (verReply == null) {
            // 304 Not Modified or network hiccup: if cache exists, nothing changed.
            if (store.get("cache:events") != null) {
                lastSyncedCatalogAt = nowMillis()
            }
            return@withLock false
        }

        val remote = runCatching { AppJson.decodeFromString<VersionReply>(verReply.first).version }.getOrNull()
            ?.takeIf { it.isNotBlank() } ?: return@withLock false
        verReply.second?.let { store.put(KEY_CATALOG_ETAG, it) }

        if (remote == stored && store.get("cache:events") != null) {
            lastSyncedCatalogAt = nowMillis()
            return@withLock false
        }

        // Fetch fresh events straight from the server and store locally.
        lastSyncedCatalogAt = 0L
        val freshEvents = runCatching { api.events() }.getOrNull() ?: return@withLock false
        store.put("cache:events", AppJson.encodeToString(ListSerializer(EventCard.serializer()), freshEvents))
        runCatching { freshConfig(force = true) }
        store.put(KEY_CATALOG_VER, remote)
        lastSyncedCatalogAt = nowMillis()
        if (stored != null) catalogTick.value += 1
        return@withLock true
    }

    /**
     * Checks `GET /api/v1/events/{slug}/data-version` (ETag-aware) against the saved fingerprint.
     * When anything changed, fetches the single `/bundle` endpoint (1 request instead of 12+)
     * and writes all fresh sections to the local store, bumping [eventTick] for active screens.
     */
    suspend fun syncEventIfChanged(slug: String, force: Boolean = false): Boolean = eventMutex.withLock {
        val now = nowMillis()
        if (!force && now - (lastEventCheckAt[slug] ?: 0L) < MIN_CHECK_GAP_MS) return@withLock false
        lastEventCheckAt[slug] = now

        val stored = store.get("dataver:$slug")
        val verReply = runCatching { api.getConditionalText("/events/$slug/data-version", store.get("etag:dataver:$slug")) }.getOrNull()
        if (verReply == null) {
            if (stored != null && hasCoreEventCache(slug)) {
                lastSyncedEventAt[slug] = nowMillis()
            }
            return@withLock false
        }

        val remote = runCatching { AppJson.decodeFromString<VersionReply>(verReply.first).version }.getOrNull()
            ?.takeIf { it.isNotBlank() } ?: return@withLock false
        verReply.second?.let { store.put("etag:dataver:$slug", it) }

        if (remote == stored && hasCoreEventCache(slug)) {
            lastSyncedEventAt[slug] = nowMillis()
            return@withLock false
        }

        val epochNow = kotlinx.datetime.Clock.System.now().epochSeconds
        val ok = syncViaBundleOrFallback(slug, since = stored, expectedVersion = remote, nowEpoch = epochNow, force = true)
        if (!ok) return@withLock false
        store.put("dataver:$slug", remote)
        lastSyncedEventAt[slug] = nowMillis()
        if (stored != null) eventTick.value += 1
        return@withLock true
    }

    /**
     * Saves the whole event on the phone in one `/bundle` call (with individual fallback),
     * skipping completely if already warmed within [WARM_EVERY_SECONDS].
     */
    suspend fun warmUp(slug: String, now: Long = kotlinx.datetime.Clock.System.now().epochSeconds) {
        val last = store.get("warm:$slug")?.toLongOrNull() ?: 0L
        if (now - last < WARM_EVERY_SECONDS) return
        syncViaBundleOrFallback(slug, since = store.get("dataver:$slug"), expectedVersion = null, nowEpoch = now, force = false)
    }

    private suspend fun syncViaBundleOrFallback(
        slug: String,
        since: String?,
        expectedVersion: String?,
        nowEpoch: Long,
        force: Boolean,
    ): Boolean {
        val bundleAttempt = runCatching { api.eventBundle(slug, since = if (hasCoreEventCache(slug)) since else null) }
        if (bundleAttempt.isSuccess) {
            val bundle = bundleAttempt.getOrNull()
            if (bundle == null) {
                // 304 Not Modified: local cache is already current.
                store.put("warm:$slug", nowEpoch.toString())
                lastSyncedEventAt[slug] = nowMillis()
                return true
            }
            persistBundle(slug, bundle, expectedVersion, nowEpoch)
            // Roster is paged separately; refresh it when missing or during forced syncs.
            if (force || store.get("cache:roster:$slug") == null) {
                runCatching { cached("roster:$slug", ListSerializer(RosterEntry.serializer())) { api.roster(slug) } }
            }
            if (force) {
                runCatching { cached("memories:$slug", Memories.serializer()) { api.memories(slug) } }
            }
            return true
        }

        return warmUpLegacy(slug, nowEpoch, force)
    }

    private fun persistBundle(slug: String, b: EventBundle, expectedVersion: String?, nowEpoch: Long) {
        store.put("cache:event:$slug", AppJson.encodeToString(EventDetail.serializer(), b.event))
        store.put("cache:sessions:$slug", AppJson.encodeToString(ListSerializer(Session.serializer()), b.sessions))
        store.put("cache:speakers:$slug", AppJson.encodeToString(ListSerializer(Speaker.serializer()), b.speakers))
        store.put("cache:sponsors:$slug", AppJson.encodeToString(ListSerializer(Sponsor.serializer()), b.sponsors))
        store.put("cache:deals:$slug", AppJson.encodeToString(ListSerializer(Deal.serializer()), b.deals))
        store.put("cache:steals:$slug", AppJson.encodeToString(ListSerializer(FreeSteal.serializer()), b.freeSteals))
        store.put("cache:quests:$slug", AppJson.encodeToString(ListSerializer(Quest.serializer()), b.quests))
        store.put("cache:tables:$slug", AppJson.encodeToString(ListSerializer(ContributorTable.serializer()), b.contributorTables))
        store.put("cache:info:$slug", AppJson.encodeToString(ListSerializer(InfoGroup.serializer()), b.info))
        store.put("cache:delay:$slug", AppJson.encodeToString(ListSerializer(DelayInfo.serializer()), b.delay))
        store.put("cache:guide:$slug", AppJson.encodeToString(Guide.serializer(), b.guide))
        val ver = b.dataVersion?.takeIf { it.isNotBlank() } ?: expectedVersion
        if (!ver.isNullOrBlank()) store.put("dataver:$slug", ver)
        store.put("warm:$slug", nowEpoch.toString())
        lastSyncedEventAt[slug] = nowMillis()
    }

    private fun hasCoreEventCache(slug: String): Boolean =
        store.get("cache:event:$slug") != null &&
            store.get("cache:sessions:$slug") != null &&
            store.get("cache:deals:$slug") != null &&
            store.get("cache:sponsors:$slug") != null

    private suspend fun warmUpLegacy(slug: String, now: Long, force: Boolean): Boolean {
        val last = store.get("warm:$slug")?.toLongOrNull() ?: 0L
        if (!force && now - last < WARM_EVERY_SECONDS && hasCoreEventCache(slug)) return false
        val loads: List<suspend () -> Any> = mutableListOf<suspend () -> Any>(
            { cached("event:$slug", EventDetail.serializer()) { api.event(slug).also { d -> d.dataVersion?.let { store.put("dataver:$slug", it) } } } },
            { cached("sessions:$slug", ListSerializer(Session.serializer())) { api.sessions(slug) } },
            { cached("speakers:$slug", ListSerializer(Speaker.serializer())) { api.speakers(slug) } },
            { cached("sponsors:$slug", ListSerializer(Sponsor.serializer())) { api.sponsors(slug) } },
            { cached("deals:$slug", ListSerializer(Deal.serializer())) { api.deals(slug) } },
            { cached("steals:$slug", ListSerializer(FreeSteal.serializer())) { api.freeSteals(slug) } },
            { cached("quests:$slug", ListSerializer(Quest.serializer())) { api.quests(slug) } },
            { cached("tables:$slug", ListSerializer(ContributorTable.serializer())) { api.tables(slug) } },
            { cached("info:$slug", ListSerializer(InfoGroup.serializer())) { api.info(slug) } },
            { cached("guide:$slug", Guide.serializer()) { api.guide(slug) } },
            { cached("roster:$slug", ListSerializer(RosterEntry.serializer())) { api.roster(slug) } },
            { cached("delay:$slug", ListSerializer(DelayInfo.serializer())) { api.eventDelays(slug) } },
        ).apply {
            if (force) {
                add { cached("discovery:$slug", ListSerializer(DiscoveryCard.serializer())) { api.discovery(slug) } }
                add { cached("memories:$slug", Memories.serializer()) { api.memories(slug) } }
            }
        }
        val done = kotlinx.coroutines.coroutineScope {
            loads.map { load -> async { runCatching { load() }.getOrNull() } }.awaitAll()
        }
        // Only a run that reached the server counts; offline, the next open tries again.
        val reached = done.any { (it as? Loaded<*>)?.fromCache == false }
        if (reached) {
            store.put("warm:$slug", now.toString())
            lastSyncedEventAt[slug] = nowMillis()
        }
        return reached
    }

    private suspend fun <T> eventCached(slug: String, key: String, serializer: kotlinx.serialization.KSerializer<T>, fetch: suspend () -> T): Loaded<T> {
        val syncedAt = lastSyncedEventAt[slug] ?: 0L
        if (nowMillis() - syncedAt < EVENT_FRESH_MS) {
            store.get("cache:$key")?.let { raw ->
                runCatching { AppJson.decodeFromString(serializer, raw) }.getOrNull()
                    ?.let { return Loaded(it, fromCache = false) }
            }
        }
        return cached(key, serializer, fetch)
    }

    /**
     * Fetches a `{ "data": ... }` endpoint with `If-None-Match` ETag support, falling back to
     * local cache on `304 Not Modified`, slow networks (> [SLOW_NETWORK_MS]), or offline errors.
     */
    private suspend fun <T> cachedConditional(
        key: String,
        path: String,
        serializer: kotlinx.serialization.KSerializer<T>,
        fallbackFetch: suspend () -> T,
    ): Loaded<T> {
        val saved = store.get("cache:$key")?.let { runCatching { AppJson.decodeFromString(serializer, it) }.getOrNull() }
        val etag = if (saved != null) store.get("etag:$key") else null
        val fresh = background.async {
            val reply = api.getConditionalText(path, etag)
            if (reply == null && saved != null) {
                return@async saved
            }
            if (reply != null) {
                val decoded = AppJson.decodeFromString(Data.serializer(serializer), reply.first).data
                store.put("cache:$key", AppJson.encodeToString(serializer, decoded))
                reply.second?.let { store.put("etag:$key", it) }
                return@async decoded
            }
            fallbackFetch().also { store.put("cache:$key", AppJson.encodeToString(serializer, it)) }
        }
        if (saved == null) return Loaded(fresh.await(), fromCache = false)

        val outcome: Result<T>? = kotlinx.coroutines.withTimeoutOrNull(SLOW_NETWORK_MS) {
            try {
                Result.success(fresh.await())
            } catch (stop: kotlinx.coroutines.CancellationException) {
                throw stop
            } catch (error: Exception) {
                Result.failure(error)
            }
        }

        return when {
            outcome == null -> Loaded(saved, fromCache = false)
            outcome.isSuccess -> Loaded(outcome.getOrThrow(), fromCache = false)
            else -> Loaded(saved, fromCache = true)
        }
    }

    /**
     * The server's answer, saved for offline use. With a saved copy already on the phone a slow network
     * (venue wifi that connects but barely moves) gets [SLOW_NETWORK_MS]: then the saved copy shows and the
     * answer, when it comes, is saved for next time. With no saved copy it waits as long as it takes.
     */
    private suspend fun <T> cached(key: String, serializer: kotlinx.serialization.KSerializer<T>, fetch: suspend () -> T): Loaded<T> {
        val saved = store.get("cache:$key")?.let { runCatching { AppJson.decodeFromString(serializer, it) }.getOrNull() }
        val fresh = background.async {
            fetch().also { store.put("cache:$key", AppJson.encodeToString(serializer, it)) }
        }
        if (saved == null) return Loaded(fresh.await(), fromCache = false)

        val outcome: Result<T>? = kotlinx.coroutines.withTimeoutOrNull(SLOW_NETWORK_MS) {
            try {
                Result.success(fresh.await())
            } catch (stop: kotlinx.coroutines.CancellationException) {
                throw stop
            } catch (error: Exception) {
                Result.failure(error)
            }
        }

        return when {
            // Slow, not offline: the saved copy shows quietly, like the website's service worker does.
            outcome == null -> Loaded(saved, fromCache = false)
            outcome.isSuccess -> Loaded(outcome.getOrThrow(), fromCache = false)
            // The server could not be reached: the saved copy, with the "you are offline" line.
            else -> Loaded(saved, fromCache = true)
        }
    }

    /** Refreshes outlive the screen that asked (a slow answer is still saved). */
    private val background = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob() + kotlinx.coroutines.Dispatchers.Default)

    // ---- organizer token (kept in the platform secure store by the app shell) ----

    fun organizerToken(): String? = store.get(KEY_TOKEN)

    fun saveOrganizer(token: String, role: String, name: String) {
        store.put(KEY_TOKEN, token)
        store.put(KEY_ROLE, role)
        store.put(KEY_NAME, name)
    }

    fun organizerRole(): String? = store.get(KEY_ROLE)

    fun organizerName(): String? = store.get(KEY_NAME)

    fun forgetOrganizer() {
        store.remove(KEY_TOKEN)
        store.remove(KEY_ROLE)
        store.remove(KEY_NAME)
    }

    private fun nowMillis(): Long = kotlinx.datetime.Clock.System.now().toEpochMilliseconds()

    private companion object {
        const val SLOW_NETWORK_MS = 4_000L
        const val WARM_EVERY_SECONDS = 30 * 60L
        const val CATALOG_FRESH_MS = 60_000L
        const val EVENT_FRESH_MS = 90_000L
        const val MIN_CHECK_GAP_MS = 15_000L
        const val KEY_CATALOG_VER = "catalog_ver"
        const val KEY_CATALOG_ETAG = "etag:catalog_ver"
        const val KEY_CONFIG = "config"
        const val KEY_CONFIG_ETAG = "etag:config"
        const val KEY_TOKEN = "organizer.token"
        const val KEY_ROLE = "organizer.role"
        const val KEY_NAME = "organizer.name"
    }
}
