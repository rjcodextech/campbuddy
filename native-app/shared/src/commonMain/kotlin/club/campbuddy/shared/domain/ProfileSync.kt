package club.campbuddy.shared.domain

import club.campbuddy.shared.data.Profile
import club.campbuddy.shared.model.DiscoveryCard
import club.campbuddy.shared.model.DiscoveryForm

/** What a new discovery profile starts with: the "Make CampBuddy yours" answers first, the Camp Card for the rest. */
data class DiscoveryPrefill(
    val tags: List<String> = emptyList(),
    val whoToMeet: String? = null,
    val displayName: String? = null,
    val profession: String? = null,
    val wporgUsername: String? = null,
)

/**
 * One person, four forms: the picker's "Make CampBuddy yours" answers ([Profile]), the Camp Card, an event's
 * attendee discovery profile and the Contribute questions. What someone told one of them fills the empty fields
 * of the others, so nobody types the same thing twice. The website keeps the same rules (profile-sync.js).
 *
 * Only ever a pre-fill: nothing here is sent anywhere. A discovery profile is public, so it changes only when the
 * person presses Save on its own form, and a field they already filled in is never replaced. Pure functions, no
 * storage, so the rules are tested on their own (ProfileSyncTest).
 */
object ProfileSync {
    private fun text(value: String?): String? = value?.trim()?.takeIf { it.isNotEmpty() }

    /** Older answers were saved as "Content creator"; everything now uses the lower-case tag, in the list order, at most five. */
    fun describeTags(values: List<String>?): List<String> {
        val chosen = values.orEmpty().map { it.trim().lowercase() }.toSet()

        return Onboarding.TAGS.filter { it in chosen }.take(Onboarding.MAX_TAGS)
    }

    /** A WordPress.org username as the Camp Card stores it: the profile link. */
    fun wporgProfileUrl(username: String?): String? = text(username)?.let { CampCard.tidyLink("wordpressOrg", it) }

    /** What a new discovery profile starts with: the onboarding answers first, the Camp Card for whatever they don't say (and the name). */
    fun discoveryPrefill(profile: Profile?, card: CampCard?): DiscoveryPrefill = DiscoveryPrefill(
        tags = describeTags(profile?.interests),
        whoToMeet = text(profile?.whoToMeet),
        displayName = text(card?.name),
        profession = text(profile?.profession) ?: text(card?.role),
        wporgUsername = Onboarding.wporgUsername(profile?.wporg) ?: Onboarding.wporgUsername(card?.wordpressOrg),
    )

    /**
     * What a Camp Card's empty fields start with: this event's discovery profile (its name, its profession as the role,
     * its WordPress.org), then the onboarding answers. Only the fields the card doesn't have yet.
     */
    fun campCardPrefill(card: CampCard?, discovery: DiscoveryCard?, profile: Profile?): Map<String, String> {
        val found = listOf(
            "name" to text(discovery?.name),
            "role" to (text(discovery?.fields?.profession) ?: text(profile?.profession)),
            "wordpressOrg" to (wporgProfileUrl(Onboarding.wporgUsername(discovery?.wporgUrl)) ?: wporgProfileUrl(Onboarding.wporgUsername(profile?.wporg))),
        )
        val has = mapOf("name" to card?.name, "role" to card?.role, "wordpressOrg" to card?.wordpressOrg)

        return found.mapNotNull { (key, value) -> value?.takeIf { text(has[key]) == null }?.let { key to it } }.toMap()
    }

    /** The onboarding answers to start the questions with: what was already said, then the Camp Card's role and WordPress.org. */
    fun onboardingPrefill(profile: Profile?, card: CampCard?): Profile {
        val base = profile ?: Profile()

        return base.copy(
            interests = describeTags(base.interests),
            profession = text(base.profession) ?: text(card?.role),
            wporg = Onboarding.wporgUsername(base.wporg) ?: Onboarding.wporgUsername(card?.wordpressOrg),
        )
    }

    /** The onboarding answers after a discovery profile was saved: its tags, profession, "who to meet" and WordPress.org are the latest word. */
    fun profileAfterDiscovery(profile: Profile?, saved: DiscoveryForm): Profile = (profile ?: Profile()).copy(
        interests = describeTags(saved.tags),
        profession = text(saved.profession),
        whoToMeet = text(saved.whoToMeet),
        wporg = Onboarding.wporgUsername(saved.wporgUsername),
    )

    /** The onboarding answers after the Camp Card was saved: its role is the profession, its WordPress.org link the username. A blank card field changes nothing. */
    fun profileAfterCampCard(profile: Profile?, card: CampCard): Profile {
        val base = profile ?: Profile()

        return base.copy(
            profession = text(card.role) ?: text(base.profession),
            wporg = Onboarding.wporgUsername(card.wordpressOrg) ?: Onboarding.wporgUsername(base.wporg),
        )
    }

    /**
     * "Which name on the list is yours?": names holding the whole query first, then names sharing a word with it,
     * so a pre-filled "Sunil Kumar Sharma" still finds "Sunil Sharma". Under two letters, nothing.
     */
    fun <T> findName(entries: List<T>, query: String, limit: Int, name: (T) -> String): List<T> {
        val q = query.trim()
        if (q.length < 2) return emptyList()
        val words = q.split(' ').map { it.trim() }.filter { it.length >= 2 }

        return entries
            .map { e -> e to (if (name(e).contains(q, ignoreCase = true)) 100 else words.count { w -> name(e).contains(w, ignoreCase = true) }) }
            .filter { it.second > 0 }
            .sortedByDescending { it.second }
            .take(limit)
            .map { it.first }
    }

    /** "What describes you?" → the Contribute questions' answers (CONTRIB_QUESTION_TAGS keys). */
    private val CONTRIBUTE_FOR = mapOf(
        "developer" to listOf("development"),
        "designer" to listOf("design"),
        "content creator" to listOf("writing"),
        "site builder" to listOf("testing"),
        "community organizer" to listOf("organizing"),
        "marketer" to listOf("writing"),
        "business owner" to listOf("people"),
        "blogger" to listOf("writing"),
        "translator" to listOf("translation"),
        "speaker" to listOf("documentation"),
        "student" to listOf("curious"),
        "mentor" to listOf("support"),
    )

    /** The Contribute questions, answered in advance from "What describes you?" (only keys the screen offers, in its order). */
    fun contributePrefill(profile: Profile?, offered: List<String>): List<String> {
        val keys = describeTags(profile?.interests).flatMap { CONTRIBUTE_FOR[it].orEmpty() }.toSet()

        return offered.filter { it in keys }
    }
}
