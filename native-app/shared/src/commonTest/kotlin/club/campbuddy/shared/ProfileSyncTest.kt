package club.campbuddy.shared

import club.campbuddy.shared.data.Profile
import club.campbuddy.shared.domain.CONTRIB_QUESTION_TAGS
import club.campbuddy.shared.domain.CampCard
import club.campbuddy.shared.domain.DiscoveryPrefill
import club.campbuddy.shared.domain.Onboarding
import club.campbuddy.shared.domain.ProfileSync
import club.campbuddy.shared.model.DiscoveryCard
import club.campbuddy.shared.model.DiscoveryFields
import club.campbuddy.shared.model.DiscoveryForm
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** The same cases as the website's tests/js/profile-sync.test.mjs: one person's forms fill each other's empty fields. */
class ProfileSyncTest {
    private val onboarding = Profile(
        firstWordCamp = "yes",
        interests = listOf("student", "content creator", "developer"),
        profession = "Plugin developer",
        whoToMeet = "  other plugin developers ",
        wporg = "sunilkumar",
        attendingContributorDay = "yes",
        completedAt = 1,
    )

    private val campCard = CampCard(name = "Sunil Kumar", role = "WordPress Engineer", wordpressOrg = "https://profiles.wordpress.org/sunil-card/", city = "Jaipur")

    @Test
    fun oldAnswersStillCountInListOrderNeverMoreThanFive() {
        assertEquals(listOf("content creator", "student"), ProfileSync.describeTags(listOf("Student", "Content creator", "Astronaut")))
        assertEquals(5, ProfileSync.describeTags(Onboarding.TAGS).size)
        assertEquals(emptyList(), ProfileSync.describeTags(null))
    }

    @Test
    fun aNewDiscoveryProfileStartsFromTheOnboardingAnswersThenTheCampCard() {
        assertEquals(
            DiscoveryPrefill(
                tags = listOf("developer", "content creator", "student"),
                whoToMeet = "other plugin developers",
                displayName = "Sunil Kumar",
                profession = "Plugin developer",
                wporgUsername = "sunilkumar",
            ),
            ProfileSync.discoveryPrefill(onboarding, campCard),
        )

        val fromCard = ProfileSync.discoveryPrefill(Profile(), campCard)
        assertEquals("WordPress Engineer", fromCard.profession, "the card fills what onboarding left blank")
        assertEquals("sunil-card", fromCard.wporgUsername)
    }

    @Test
    fun nothingToGoOnGivesEmptyFormsNeverACrash() {
        assertEquals(DiscoveryPrefill(), ProfileSync.discoveryPrefill(null, null))
        assertEquals(emptyMap(), ProfileSync.campCardPrefill(null, null, null))
        assertEquals(emptyList(), ProfileSync.contributePrefill(null, listOf("development")))
    }

    @Test
    fun anEmptyCampCardStartsFromTheDiscoveryProfileThenTheOnboardingAnswers() {
        val discovery = DiscoveryCard("d1", name = "Jane Doe", wporgUrl = "https://profiles.wordpress.org/jane/")
        assertEquals(
            mapOf("name" to "Jane Doe", "role" to "Plugin developer", "wordpressOrg" to "https://profiles.wordpress.org/jane/"),
            ProfileSync.campCardPrefill(CampCard(), discovery, onboarding),
        )
        assertEquals(
            mapOf("role" to "Plugin developer", "wordpressOrg" to "https://profiles.wordpress.org/sunilkumar/"),
            ProfileSync.campCardPrefill(null, null, onboarding),
        )
        // The discovery profession comes before the onboarding answer.
        val withProfession = DiscoveryCard("d1", fields = DiscoveryFields(profession = "Designer"))
        assertEquals("Designer", ProfileSync.campCardPrefill(null, withProfession, onboarding)["role"])
    }

    @Test
    fun whatTheCampCardAlreadyHasIsNeverReplacedOnlyItsEmptyFieldsAreFilled() {
        val discovery = DiscoveryCard("d1", name = "Someone Else", wporgUrl = "https://profiles.wordpress.org/other/", fields = DiscoveryFields(profession = "Designer"))
        assertEquals(emptyMap(), ProfileSync.campCardPrefill(campCard, discovery, onboarding))

        val nameOnly = CampCard(name = "Asha")
        assertEquals(
            mapOf("role" to "Designer", "wordpressOrg" to "https://profiles.wordpress.org/other/"),
            ProfileSync.campCardPrefill(nameOnly, discovery, onboarding),
        )
        assertEquals(emptyMap(), ProfileSync.campCardPrefill(CampCard(name = "  Asha  ", role = "Dev", wordpressOrg = "asha"), discovery, onboarding))
    }

    @Test
    fun theOnboardingQuestionsStartFromWhatWasSaidThenTheCampCard() {
        val fresh = ProfileSync.onboardingPrefill(null, campCard)
        assertEquals("WordPress Engineer", fresh.profession)
        assertEquals("sunil-card", fresh.wporg)
        assertEquals(0L, fresh.completedAt, "a pre-fill is not a finished onboarding")

        val kept = ProfileSync.onboardingPrefill(onboarding, campCard)
        assertEquals("Plugin developer", kept.profession, "an answer already given is not replaced")
        assertEquals("sunilkumar", kept.wporg)
        assertEquals(listOf("content creator", "student", "developer").sorted(), kept.interests.sorted())
    }

    @Test
    fun savingDiscoveryUpdatesTheAnswersItSharesAndKeepsTheRest() {
        val after = ProfileSync.profileAfterDiscovery(
            onboarding,
            DiscoveryForm(tags = listOf("designer", "content creator"), profession = "Designer", whoToMeet = "agency owners", wporgUsername = "jane"),
        )
        assertEquals(listOf("designer", "content creator"), after.interests)
        assertEquals("Designer", after.profession)
        assertEquals("agency owners", after.whoToMeet)
        assertEquals("jane", after.wporg)
        assertEquals("yes", after.firstWordCamp)
        assertEquals("yes", after.attendingContributorDay)
        assertEquals(1L, after.completedAt)
    }

    @Test
    fun savingTheCampCardUpdatesProfessionAndWordPressOrgButABlankFieldChangesNothing() {
        val after = ProfileSync.profileAfterCampCard(onboarding, CampCard(role = "WordPress Engineer", wordpressOrg = "profiles.wordpress.org/new"))
        assertEquals("WordPress Engineer", after.profession)
        assertEquals("new", after.wporg)
        assertEquals(onboarding.interests, after.interests)

        val blank = ProfileSync.profileAfterCampCard(onboarding, CampCard())
        assertEquals("Plugin developer", blank.profession)
        assertEquals("sunilkumar", blank.wporg)
    }

    @Test
    fun whatDescribesYouAnswersTheContributeQuestionsOnlyWithKeysItOffers() {
        val offered = CONTRIB_QUESTION_TAGS.map { it.key }
        assertEquals(listOf("development", "writing", "curious"), ProfileSync.contributePrefill(onboarding, offered))
        assertEquals(listOf("support", "translation"), ProfileSync.contributePrefill(Profile(interests = listOf("translator", "mentor")), offered))
        assertEquals(emptyList(), ProfileSync.contributePrefill(Profile(interests = listOf("developer")), listOf("design")))

        for (tag in Onboarding.TAGS) {
            assertTrue(ProfileSync.contributePrefill(Profile(interests = listOf(tag)), offered).isNotEmpty(), "\"$tag\" maps to a Contribute answer")
        }
    }

    @Test
    fun findingYourNameMatchesTheWholeQueryFirstThenNamesSharingAWord() {
        val names = listOf("Sunil Sharma", "Anil Kumar", "Sunil Kumar Sharma", "Priya")
        assertEquals(listOf("Sunil Kumar Sharma", "Sunil Sharma", "Anil Kumar"), ProfileSync.findName(names, "Sunil Kumar Sharma", 8) { it })
        assertEquals(listOf("Priya"), ProfileSync.findName(names, "pri", 8) { it })
        assertEquals(emptyList(), ProfileSync.findName(names, " s ", 8) { it }, "under two letters, nothing")
        assertEquals(listOf("Sunil Sharma"), ProfileSync.findName(names, "ar", 1) { it }, "the limit holds")
    }

    @Test
    fun aWordPressOrgUsernameBecomesTheLinkTheCampCardStores() {
        assertEquals("https://profiles.wordpress.org/jane/", ProfileSync.wporgProfileUrl("jane"))
        assertEquals(null, ProfileSync.wporgProfileUrl("  "))
        assertEquals(null, ProfileSync.wporgProfileUrl(null))
    }
}
