package club.campbuddy.shared.ui

import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import club.campbuddy.shared.data.MyShare
import club.campbuddy.shared.domain.CampCard
import club.campbuddy.shared.domain.ProfileSync
import club.campbuddy.shared.model.RosterEntry
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

private val SAMPLE = CampCard(name = "Sunil Kumar Sharma", role = "WordPress Engineer", interests = listOf("Gutenberg", "WooCommerce"), visible = setOf("role", "interests"))

private const val LINK_MESSAGE = "That doesn't look like a link. Try something like yoursite.com."
private const val HANDLE_MESSAGE = "Use just your handle: letters, numbers or underscores, up to 15."

/** What the attendee-list copy of a card holds: only what is on the card, and the link its QR opens (the website's sharedFields). */
private fun sharedFields(card: CampCard): JsonObject = buildJsonObject {
    CampCard.VISIBLE_FIELDS.forEach { (key, _) ->
        if (key !in card.visible) return@forEach
        if (key == "interests") {
            if (card.interests.isNotEmpty()) put("interests", JsonArray(card.interests.map { JsonPrimitive(it) }))
        } else if (card.value(key).isNotBlank()) put(key, card.value(key).trim())
    }
    card.qr?.let { field -> card.qrLink?.let { url -> put("qr", buildJsonObject { put("type", field); put("url", url) }) } }
}

/** The Camp Card tab: the seven layouts, the form that fills them, and the switch that puts the card on the attendee list. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CampCardTab(slug: String, eventName: String, logo: String?, mark: String? = null) {
    val env = LocalEnv.current
    val words = LocalWords.current
    val brand = LocalBrand.current
    val scope = rememberCoroutineScope()
    var saved by remember { mutableStateOf(CampCard.fromMap(env.user.card())) }
    // Empty fields start from what the person already told CampBuddy (ProfileSync, the website's profile-sync.js):
    // the onboarding answers now, this event's discovery profile once it has loaded. Kept only when they press Save.
    val startFill = remember { ProfileSync.campCardPrefill(saved, null, env.user.profile) }

    // The form's own values; Save copies them to the card.
    var name by remember { mutableStateOf(saved.name) }
    var role by remember { mutableStateOf(saved.role.ifBlank { startFill["role"].orEmpty() }) }
    var company by remember { mutableStateOf(saved.company) }
    var city by remember { mutableStateOf(saved.city) }
    var interests by remember { mutableStateOf(saved.interests) }
    var ask by remember { mutableStateOf(saved.askMeAbout) }
    var linkedin by remember { mutableStateOf(saved.linkedin) }
    var website by remember { mutableStateOf(saved.website) }
    var wporg by remember { mutableStateOf(saved.wordpressOrg.ifBlank { startFill["wordpressOrg"].orEmpty() }) }
    var twitter by remember { mutableStateOf(saved.twitter) }
    var qrField by remember { mutableStateOf(saved.qrField) }
    var visible by remember { mutableStateOf(saved.visible) }
    var errors by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    var editOpen by rememberSaveable { mutableStateOf(true) }
    var note by remember { mutableStateOf<String?>(null) }
    // Whether some empty field was filled in for them (a line under "About you" says so).
    var filledIn by remember { mutableStateOf(startFill.isNotEmpty()) }
    // "Claim my profile" was pressed before the card could be shared: the name picker opens right after the first good Save.
    var claimAfterSave by remember { mutableStateOf(false) }
    val listState = androidx.compose.foundation.lazy.rememberLazyListState()

    // This event's discovery profile (name, profession, WordPress.org) fills what is still empty once it is in.
    val myDiscovery = env.user.discovery(slug)
    // The attendee-list name their discovery profile is linked to: the name picker starts there.
    var listedName by remember { mutableStateOf<String?>(null) }
    androidx.compose.runtime.LaunchedEffect(slug, myDiscovery?.discoveryId) {
        val mine = myDiscovery ?: return@LaunchedEffect
        val card = runCatching { env.repository.discovery(slug).value.firstOrNull { it.discoveryId == mine.discoveryId } }.getOrNull() ?: return@LaunchedEffect
        if (card.onAttendeeList) listedName = card.name
        val fill = ProfileSync.campCardPrefill(CampCard(name = name, role = role, wordpressOrg = wporg), card, env.user.profile)
        fill["name"]?.let { name = it }
        fill["role"]?.let { role = it }
        fill["wordpressOrg"]?.let { wporg = it }
        if (fill.isNotEmpty()) filledIn = true
    }

    val draftCard = CampCard(
        name.trim(), role.trim(), company.trim(), city.trim(), interests, ask.trim(),
        linkedin.trim(), website.trim(), wporg.trim(), twitter.trim(), qrField, visible,
    )
    val live = draftCard.complete || saved.complete
    val shown = when {
        draftCard.complete -> draftCard
        saved.complete -> saved
        else -> SAMPLE
    }
    val faceData = CardFaceData(eventName, logo, mark, shown, sample = !live)
    val layers = CAMP_CARD_LAYOUTS.associate { (key, _) -> key to rememberGraphicsLayer() }
    var activeStyleIndex by rememberSaveable { mutableStateOf(0) }
    val carouselState = androidx.compose.foundation.lazy.rememberLazyListState(initialFirstVisibleItemIndex = activeStyleIndex)
    var scannerOpen by remember { mutableStateOf(false) }

    androidx.compose.runtime.LaunchedEffect(carouselState.firstVisibleItemIndex) {
        activeStyleIndex = carouselState.firstVisibleItemIndex.coerceIn(0, CAMP_CARD_LAYOUTS.lastIndex)
    }

    // ---- the attendee-list copy ----
    var share by remember { mutableStateOf(env.user.share(slug)) }
    var picking by remember { mutableStateOf(false) }
    // The consent tick before the card is first shared (DPDP Act; App\Support\Consent).
    var agreed by remember { mutableStateOf(false) }
    var shareBusy by remember { mutableStateOf(false) }
    val claimQuery = listedName ?: saved.name
    val rosterLoader = rememberLoader("roster:$slug") { env.repository.roster(slug) }

    fun payload(card: CampCard, rosterId: Long): JsonObject {
        val mine = env.user.discovery(slug)
        return buildJsonObject {
            put("attendee_roster_id", rosterId)
            mine?.let { put("discovery_id", it.discoveryId); put("discovery_token", it.ownerToken) }
            put("card", sharedFields(card))
            put("consent", true)
        }
    }

    fun turnOn(rosterId: Long, who: String) {
        scope.launch {
            shareBusy = true
            try {
                val reply = env.api.shareCard(slug, payload(saved, rosterId))
                val mine = MyShare(reply.shareId, reply.ownerToken, rosterId, who)
                env.user.saveShare(slug, mine); share = mine; note = "Your Camp Card is on the attendee list."
            } catch (e: club.campbuddy.shared.data.ApiException) {
                note = if (e.status == 422) "Someone has already linked this name. If that wasn't you, ask an organizer." else "Couldn't share it right now. Try again."
            } catch (_: Exception) {
                note = "Couldn't share it right now. Try again."
            } finally { shareBusy = false; picking = false }
        }
    }

    fun turnOff() {
        val mine = share ?: return
        scope.launch {
            shareBusy = true
            runCatching { env.api.removeSharedCard(slug, mine.shareId, mine.ownerToken) }
            env.user.forgetShare(slug); share = null; note = "Your Camp Card is off the attendee list."; shareBusy = false
        }
    }

    // The list's rows in order, so "Claim my profile" can scroll to a row that is not on screen yet. Keep it in step with the items below.
    fun rowIndex(key: String): Int = buildList {
        addAll(listOf("head", "pills", "claim", "lead", "carousel", "badges"))
        if (note != null) add("note")
        add("edit-head")
        if (editOpen) addAll(listOf("privacy", "about", "interests", "links", "on-card", "needed", "save"))
        add("share")
    }.indexOf(key).coerceAtLeast(0)

    fun scrollTo(key: String) {
        scope.launch {
            // Two frames: the rows the state change adds are composed before the list scrolls to them.
            repeat(2) { androidx.compose.runtime.withFrameNanos { } }
            listState.animateScrollToItem(rowIndex(key))
        }
    }

    fun save() {
        val e = mutableMapOf<String, String>()
        if (name.isBlank()) e["name"] = "Enter your name. It goes on your card."
        val tidy = mutableMapOf<String, String>()
        fun link(field: String, raw: String) {
            if (raw.isBlank()) return
            val ok = if (field == "twitter") CampCard.normalizeHandle(raw) else CampCard.tidyLink(field, raw)
            if (ok == null) e[field] = if (field == "twitter") HANDLE_MESSAGE else LINK_MESSAGE else tidy[field] = ok
        }
        link("linkedin", linkedin); link("website", website); link("wordpressOrg", wporg); link("twitter", twitter)
        if (e.isEmpty() && tidy.isEmpty()) e["links"] = "Add at least one link so your QR code has somewhere to go."
        errors = e
        if (e.isNotEmpty()) return

        linkedin = tidy["linkedin"].orEmpty(); website = tidy["website"].orEmpty(); wporg = tidy["wordpressOrg"].orEmpty(); twitter = tidy["twitter"].orEmpty()
        val card = CampCard(name.trim(), role.trim(), company.trim(), city.trim(), interests, ask.trim(), linkedin, website, wporg, twitter, qrField, visible)
        env.user.saveCard(card.toMap())
        // The role and WordPress.org link become the onboarding answers too, so the next discovery profile starts from them (on this phone only).
        env.user.saveProfile(ProfileSync.profileAfterCampCard(env.user.profile, card))
        saved = card
        filledIn = false
        note = "Camp Card saved on this phone."
        if (claimAfterSave && share == null) {
            claimAfterSave = false
            picking = true
            note = "Camp Card saved. Now pick your name on the attendee list."
            scrollTo("share")
        }
        // The attendee-list copy follows the card.
        share?.let { mine ->
            scope.launch {
                try { env.api.updateSharedCard(slug, mine.shareId, mine.ownerToken, payload(card, mine.rosterId)) }
                catch (ex: club.campbuddy.shared.data.ApiException) { if (ex.status == 403) { env.user.forgetShare(slug); share = null } else note = "Saved on this phone. The attendee list copy updates next time you save." }
                catch (_: Exception) { note = "Saved on this phone. The attendee list copy updates next time you save." }
            }
        }
    }

    // "Claim my profile": the same steps as the attendee-list switch, brought on screen (the website's button jumps to #cc-share).
    fun claim() {
        if (shareBusy) return
        if (!saved.complete) {
            editOpen = true
            claimAfterSave = true
            note = "First save your Camp Card: your name and at least one link. Then pick your name on the attendee list."
            // The message row sits just above the form: both are on screen, the message first.
            scrollTo("note")
        } else {
            picking = true
            scrollTo("share")
        }
    }

    if (scannerOpen) {
        QrConnectSheet(
            eventName = eventName,
            onOpenUrl = { url -> env.deps.openUrl(url) },
            onClose = { scannerOpen = false },
        )
    }

    LazyColumn(Modifier.fillMaxSize(), state = listState, contentPadding = pagePadding(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item(key = "head") {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                BasicText(
                    words("tabs.camp_card"),
                    style = MaterialTheme.typography.headlineSmall.copy(fontSize = 20.sp, lineHeight = 24.sp, fontWeight = FontWeight.ExtraBold, color = brand.ink),
                    maxLines = 1,
                    softWrap = false,
                    autoSize = TextAutoSize.StepBased(minFontSize = 15.sp, maxFontSize = 20.sp, stepSize = 0.5.sp),
                    modifier = Modifier.weight(1f).padding(end = 8.dp),
                )
                Box(
                    Modifier.size(40.dp).clip(CircleShape).background(brand.peach).clickable(role = Role.Button, onClickLabel = "Open a shared Camp Card") { scannerOpen = true },
                    contentAlignment = Alignment.Center,
                ) {
                    LineIcon("camera", brand.primary, size = 20.dp)
                }
            }
        }
        item(key = "pills") {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                CAMP_CARD_LAYOUTS.forEachIndexed { idx, (_, label) ->
                    item(key = "style-$label") {
                        ChoicePill(label, selected = activeStyleIndex == idx) {
                            activeStyleIndex = idx
                            scope.launch { carouselState.animateScrollToItem(idx) }
                        }
                    }
                }
            }
        }
        item(key = "claim") {
            ClaimProfileBanner(
                share = share,
                onClaim = { claim() },
                onUnlink = { turnOff() },
            )
        }
        item(key = "lead") {
            Text(
                if (live) "Swipe through the layouts. Your card stays on this phone until you choose to share it." else "This is a preview. Fill in the form below to make it yours.",
                style = MaterialTheme.typography.bodyLarge.copy(color = brand.muted),
            )
        }
        item(key = "carousel") {
            // Most of the row (the next card peeks in), but never wider than a card: on a tablet its 3:5 face would
            // otherwise fill the screen. A set width, so the face inside is drawn at the card's own size.
            val cardWidth = androidx.compose.ui.unit.min((LocalWindowWidth.current - pageSide() * 2) * 0.915f, Page.MaxCampCard)
            LazyRow(state = carouselState, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                CAMP_CARD_LAYOUTS.forEach { (key, label) ->
                    item(key = key) {
                        Card(Modifier.width(cardWidth)) {
                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Text(label, style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted, fontWeight = FontWeight.SemiBold))
                                CampCardFace(key, faceData, Modifier.capture(layers.getValue(key)))
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Row(
                                        Modifier.weight(1f).heightIn(min = 48.dp).clip(Radii.pill).background(brand.primary)
                                            .clickable(role = Role.Button) { scope.launch { env.deps.shareImage(layers.getValue(key).toImageBitmap(), "campbuddy-$key.png") } }
                                            .padding(horizontal = 12.dp),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        LineIcon("share", Color.White, size = 18.dp)
                                        Text("Share", style = MaterialTheme.typography.labelLarge.copy(color = Color.White, fontWeight = FontWeight.Bold))
                                    }
                                    IconButtonOutline("download", "Download", Modifier.weight(1f)) {
                                        scope.launch { note = if (env.deps.saveImage(layers.getValue(key).toImageBitmap(), "campbuddy-$key.png")) "Saved to your photos." else "Could not save. Use Share instead." }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        item(key = "badges") {
            ActiveSocialBadges(card = shown)
        }
        note?.let { n -> item(key = "note") { Text(n, style = MaterialTheme.typography.bodyMedium.copy(color = brand.primaryText, fontWeight = FontWeight.SemiBold)) } }

        // ---- Edit Camp Card ----
        item(key = "edit-head") {
            Row(Modifier.fillMaxWidth().clickable(role = Role.Button) { editOpen = !editOpen }.padding(vertical = 8.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Edit Camp Card", style = MaterialTheme.typography.headlineSmall.copy(fontSize = 17.sp, lineHeight = 22.sp), maxLines = 1)
                Box(Modifier.rotate(if (editOpen) 180f else 0f)) { LineIcon("chevron-down", brand.ink, size = 22.dp) }
            }
        }
        if (editOpen) {
            item(key = "privacy") {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.Top) {
                    Box(Modifier.padding(top = 3.dp)) { LineIcon("lock", brand.muted, size = 16.dp) }
                    Text(
                        "Saved on this device only. Nothing you type here is sent to CampBuddy, unless you turn on \"Show my Camp Card on the attendee list\" below.",
                        style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted),
                    )
                }
            }
            item(key = "about") {
                FormCard("About you", "This is what shows on your card.") {
                    if (filledIn) Text("Some fields are filled in from your answers and attendee profile. Check them and press Save to keep them.", style = MaterialTheme.typography.bodySmall.copy(color = brand.muted))
                    FormField("Name", name, { name = it.take(60) }, "e.g. Sunil Kumar Sharma", required = true, error = errors["name"])
                    FormField("Role or title", role, { role = it.take(60) }, "e.g. WordPress Engineer")
                    FormField("Company or community", company, { company = it.take(60) }, "e.g. WPSimplified")
                    FormField("City", city, { city = it.take(40) }, "e.g. Jaipur")
                }
            }
            item(key = "interests") {
                FormCard("Your interests", "So people know what to talk to you about.") {
                    TagInput(interests, { interests = it })
                    FormField("Ask me about", ask, { ask = it.take(80) }, "e.g. Block themes", hint = "A conversation starter for people who see your card.")
                }
            }
            item(key = "links") {
                FormCard("Find me online", "Add at least one. Your QR code points to one of them.", required = true) {
                    errors["links"]?.let { Text(it, style = MaterialTheme.typography.bodyMedium.copy(color = brand.danger)) }
                    FormField("LinkedIn", linkedin, { linkedin = it }, "linkedin.com/in/your-name", keyboard = KeyboardType.Uri, error = errors["linkedin"])
                    FormField("Personal website", website, { website = it }, "yoursite.com", keyboard = KeyboardType.Uri, error = errors["website"])
                    FormField("WordPress.org profile", wporg, { wporg = it }, "profiles.wordpress.org/your-name", keyboard = KeyboardType.Uri, error = errors["wordpressOrg"])
                    FormField("X / Twitter", twitter, { twitter = it }, "yourhandle", prefix = "@", error = errors["twitter"])
                }
            }
            item(key = "on-card") {
                FormCard("On your card", "Choose what's visible and where your QR code goes.") {
                    val draft = CampCard(linkedin = linkedin, website = website, wordpressOrg = wporg, twitter = twitter)
                    val activeQr = qrField?.takeIf { draft.link(it) != null } ?: CampCard.LINK_FIELDS.firstOrNull { draft.link(it) != null }
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("QR code links to", style = MaterialTheme.typography.titleMedium.copy(fontSize = 14.sp))
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf("linkedin" to "LinkedIn", "website" to "Website", "wordpressOrg" to "WordPress.org", "twitter" to "X / Twitter").forEach { (field, label) ->
                                val has = draft.link(field) != null
                                Box(Modifier.graphicsLayer { alpha = if (has) 1f else 0.42f }) {
                                    ChoicePill(label, selected = has && activeQr == field) {
                                        if (has) {
                                            qrField = field
                                            if (saved.complete && saved.link(field) != null) {
                                                val updated = CampCard(
                                                    saved.name, saved.role, saved.company, saved.city, saved.interests,
                                                    saved.askMeAbout, saved.linkedin, saved.website, saved.wordpressOrg, saved.twitter,
                                                    field, saved.visible,
                                                )
                                                env.user.saveCard(updated.toMap())
                                                saved = updated
                                            }
                                        } else {
                                            note = "Fill in $label above first to point your QR code there."
                                        }
                                    }
                                }
                            }
                        }
                        Text("Faded options need their link filled in above.", style = MaterialTheme.typography.bodySmall)
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Show on my card", style = MaterialTheme.typography.titleMedium.copy(fontSize = 14.sp))
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            CampCard.VISIBLE_FIELDS.forEach { (key, label) -> ChoicePill(label, selected = key in visible) { visible = if (key in visible) visible - key else visible + key } }
                        }
                        Text("Your name and QR code always show.", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
            item(key = "needed") {
                Text(
                    buildAnnotatedString { withStyle(SpanStyle(color = brand.primary, fontWeight = FontWeight.Bold)) { append("* ") }; append("Needed to generate your card: your name and at least one link.") },
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            item(key = "save") { PrimaryButton("Save Camp Card", { save() }, Modifier.fillMaxWidth()) }
        }

        // ---- on the attendee list ----
        item(key = "share") {
            Card {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.Top) {
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("Show my Camp Card on the attendee list", style = MaterialTheme.typography.titleMedium)
                            Text(
                                "People who tap your name in Explore → People see your card and can save it. Only what is on your card is shared: the fields you chose under \"Show on my card\" and the link your QR opens. Turn it off any time.",
                                style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted),
                            )
                        }
                        Switch(share != null || picking) {
                            if (shareBusy) return@Switch
                            if (share != null) turnOff()
                            else if (picking) { picking = false; agreed = false }
                            else claim()
                        }
                    }
                    if (share != null) Text("Shown on the attendee list as ${share?.name.orEmpty()}.", style = MaterialTheme.typography.bodyMedium.copy(color = brand.primaryText, fontWeight = FontWeight.SemiBold))
                    if (picking && share == null) {
                        ConsentCheck("what is on my Camp Card with attendees of this WordCamp", agreed) { agreed = it }
                        if (agreed) SharePicker(rosterLoader.state.value, startQuery = claimQuery, onPick = { turnOn(it.id, it.name) }, onCancel = { picking = false; agreed = false })
                        else QuietButton("Cancel", { picking = false })
                    }
                }
            }
        }
    }
}

/** Records what a composable draws into [layer] as well, so the card can be turned into a picture on demand. */
private fun Modifier.capture(layer: GraphicsLayer): Modifier = this.drawWithContent {
    layer.record { this@drawWithContent.drawContent() }
    drawLayer(layer)
}

@Composable
private fun IconButtonOutline(icon: String, text: String, modifier: Modifier, onClick: () -> Unit) {
    val brand = LocalBrand.current
    Row(
        modifier.heightIn(min = 50.dp).border(1.dp, brand.line, Radii.pill).clickable(role = Role.Button, onClick = onClick).padding(horizontal = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), verticalAlignment = Alignment.CenterVertically,
    ) {
        LineIcon(icon, brand.ink, size = 20.dp)
        // One line, a little smaller if large system text would otherwise break "Download" mid-word.
        BasicText(
            text,
            style = MaterialTheme.typography.titleMedium.copy(color = brand.ink),
            maxLines = 1,
            softWrap = false,
            autoSize = TextAutoSize.StepBased(minFontSize = 12.sp, maxFontSize = MaterialTheme.typography.titleMedium.fontSize, stepSize = 0.5.sp),
        )
    }
}

/** A rounded on/off switch like the website's (.cc-share__switch). */
@Composable
private fun Switch(on: Boolean, onToggle: () -> Unit) {
    val brand = LocalBrand.current
    Box(
        Modifier.size(width = 48.dp, height = 28.dp).background(if (on) brand.success else Color(0xFFCDC4BD), RoundedCornerShape(50))
            .clickable(role = Role.Switch, onClick = onToggle).semantics { contentDescription = "Show my Camp Card on the attendee list" },
        contentAlignment = if (on) Alignment.CenterEnd else Alignment.CenterStart,
    ) { Box(Modifier.padding(3.dp).size(22.dp).background(Color.White, RoundedCornerShape(50))) }
}

@Composable
private fun FormCard(title: String, desc: String, required: Boolean = false, content: @Composable () -> Unit) {
    val brand = LocalBrand.current
    Card {
        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Column {
                Text(
                    buildAnnotatedString { append(title); if (required) withStyle(SpanStyle(color = brand.primary)) { append("*") } },
                    style = MaterialTheme.typography.titleLarge,
                )
                Text(desc, style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted), modifier = Modifier.padding(top = 2.dp))
            }
            content()
        }
    }
}

@Composable
private fun FormField(
    label: String, value: String, onChange: (String) -> Unit, placeholder: String, required: Boolean = false, hint: String? = null,
    prefix: String? = null, keyboard: KeyboardType = KeyboardType.Text, error: String? = null,
) {
    val brand = LocalBrand.current
    val shape = Radii.input
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
            buildAnnotatedString { append(label); if (required) withStyle(SpanStyle(color = brand.primary)) { append(" *") } },
            style = MaterialTheme.typography.titleMedium.copy(fontSize = 14.sp),
        )
        Row(
            Modifier.fillMaxWidth().heightIn(min = 46.dp).background(Color.White, shape).border(1.dp, if (error != null) brand.danger else brand.line, shape).padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            prefix?.let { Text(it, style = MaterialTheme.typography.bodyLarge.copy(color = brand.muted), modifier = Modifier.padding(end = 4.dp)) }
            Box(Modifier.weight(1f)) {
                if (value.isEmpty()) Text(placeholder, style = MaterialTheme.typography.bodyLarge.copy(color = brand.muted.copy(alpha = 0.7f)))
                BasicTextField(
                    value, onChange, singleLine = true, textStyle = MaterialTheme.typography.bodyLarge, cursorBrush = SolidColor(brand.primary),
                    keyboardOptions = KeyboardOptions(keyboardType = keyboard, autoCorrectEnabled = keyboard == KeyboardType.Text),
                    modifier = Modifier.fillMaxWidth().semantics { contentDescription = label },
                )
            }
        }
        hint?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
        error?.let { Text(it, style = MaterialTheme.typography.bodyMedium.copy(color = brand.danger)) }
    }
}

/** The interests box: tags inside it, added with Enter or comma, up to eight, with tap-to-add ideas underneath. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun TagInput(tags: List<String>, onChange: (List<String>) -> Unit) {
    val brand = LocalBrand.current
    val shape = Radii.input
    var text by remember { mutableStateOf("") }

    fun add(raw: String) {
        val tag = raw.trim().take(30)
        if (tag.isEmpty() || tags.any { it.equals(tag, ignoreCase = true) } || tags.size >= CampCard.MAX_INTERESTS) return
        onChange(tags + tag)
    }

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text("WordPress interests", style = MaterialTheme.typography.titleMedium.copy(fontSize = 14.sp))
        Column(Modifier.fillMaxWidth().background(Color.White, shape).border(1.dp, brand.line, shape).padding(horizontal = 12.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            if (tags.isNotEmpty()) {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    tags.forEach { tag ->
                        Row(
                            Modifier.background(brand.ink, RoundedCornerShape(50)).padding(start = 12.dp, end = 8.dp, top = 5.dp, bottom = 5.dp),
                            horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(tag, style = MaterialTheme.typography.bodyMedium.copy(color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 12.sp))
                            Box(Modifier.size(20.dp).clickable(role = Role.Button, onClickLabel = "Remove $tag") { onChange(tags - tag) }, contentAlignment = Alignment.Center) { LineIcon("x", Color.White, size = 12.dp) }
                        }
                    }
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f).heightIn(min = 30.dp), contentAlignment = Alignment.CenterStart) {
                    if (text.isEmpty()) Text("Add an interest", style = MaterialTheme.typography.bodyLarge.copy(color = brand.muted.copy(alpha = 0.7f)))
                    BasicTextField(
                        text,
                        { v -> if (v.contains(',')) { v.split(',').forEach { add(it) }; text = "" } else text = v.take(30) },
                        singleLine = true, textStyle = MaterialTheme.typography.bodyLarge, cursorBrush = SolidColor(brand.primary),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done), keyboardActions = KeyboardActions(onDone = { add(text); text = "" }),
                        modifier = Modifier.fillMaxWidth().semantics { contentDescription = "Add an interest" },
                    )
                }
                if (text.isNotBlank()) Text("Add", style = MaterialTheme.typography.labelLarge.copy(color = brand.primaryText), modifier = Modifier.clickable(role = Role.Button) { add(text); text = "" }.padding(8.dp))
            }
        }
        Text("${tags.size} of ${CampCard.MAX_INTERESTS} added. Press Enter or comma after each one.", style = MaterialTheme.typography.bodySmall)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            CampCard.SUGGESTED_INTERESTS.filter { s -> tags.none { it.equals(s, ignoreCase = true) } }.forEach { s ->
                val pill = RoundedCornerShape(50)
                Row(
                    Modifier.heightIn(min = 44.dp).drawBehind { drawRoundRect(brand.muted.copy(alpha = 0.6f), style = Stroke(1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 5f))), cornerRadius = androidx.compose.ui.geometry.CornerRadius(size.height / 2)) }
                        .clickable(role = Role.Button) { add(s) }.padding(horizontal = 14.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("+", style = MaterialTheme.typography.labelLarge.copy(color = brand.primaryText, fontWeight = FontWeight.ExtraBold))
                    Text(s, style = MaterialTheme.typography.labelLarge.copy(color = brand.ink, fontWeight = FontWeight.SemiBold))
                }
            }
        }
    }
}

/** "Which one are you?": the attendee-list names matching what was typed. */
@Composable
private fun SharePicker(state: LoadState<List<RosterEntry>>, startQuery: String, onPick: (RosterEntry) -> Unit, onCancel: () -> Unit) {
    val brand = LocalBrand.current
    // Starts with the name they already gave (the card, or their discovery profile), so their entry is usually right there.
    var query by remember { mutableStateOf(startQuery) }
    val entries = (state as? LoadState.Ready)?.value.orEmpty()
    val matches = ProfileSync.findName(entries, query, 8) { it.name }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("Which name on the list is yours?", style = MaterialTheme.typography.titleMedium)
        SearchField(query, "Type your name…") { query = it }
        if (state is LoadState.Loading) Text("Loading the attendee list…", style = MaterialTheme.typography.bodySmall)
        if (state is LoadState.Failed) Text("Couldn't load the attendee list. Check your connection and try again.", style = MaterialTheme.typography.bodyMedium.copy(color = brand.danger))
        matches.forEach { entry ->
            Text(
                entry.name, style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                modifier = Modifier.fillMaxWidth().border(1.dp, brand.line, Radii.input).clickable(role = Role.Button) { onPick(entry) }.padding(12.dp),
            )
        }
        LinkButton("Cancel", onCancel)
    }
}

/**
 * "Claim your name on the attendee list": the way to the attendee-list switch at the bottom of the screen
 * (the website's profile-claim banner). Once linked it says so, with Unlink. A platform-sign surface:
 * card corners, a row-tier marker tile, brand tokens only.
 */
@Composable
private fun ClaimProfileBanner(
    share: MyShare?,
    onClaim: () -> Unit,
    onUnlink: () -> Unit,
) {
    val brand = LocalBrand.current
    val shape = Radii.card

    @Composable
    fun Marker(icon: String, tint: Color, ground: Color) {
        Box(Modifier.size(44.dp).clip(Radii.row).background(ground).border(1.dp, tint.copy(alpha = 0.18f), Radii.row), contentAlignment = Alignment.Center) {
            LineIcon(icon, tint, size = 22.dp)
        }
    }

    if (share == null) {
        Column(
            Modifier.fillMaxWidth().clip(shape).background(brand.surface, shape).border(1.dp, brand.primary.copy(alpha = 0.35f), shape).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Marker("user-check", brand.primaryText, brand.peach)
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text("Claim your attendee profile", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold, color = brand.ink))
                    Text("Link your Camp Card to your name on the list", style = MaterialTheme.typography.bodySmall.copy(color = brand.muted))
                }
            }
            Text(
                "Find your name on this WordCamp's attendee list. People who tap it in Explore → People will see your Camp Card and can save it.",
                style = MaterialTheme.typography.bodyMedium.copy(color = brand.ink),
            )
            PrimaryButton(text = "Claim my profile →", onClick = onClaim, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp))
        }
    } else {
        Row(
            Modifier.fillMaxWidth().clip(shape).background(brand.surface, shape).border(1.dp, brand.success.copy(alpha = 0.5f), shape).padding(14.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Marker("shield-check", brand.success, brand.success.copy(alpha = 0.12f))
            // "On the attendee list", not "verified": CampBuddy does not check who claims a name.
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text("On the attendee list", style = MaterialTheme.typography.labelMedium.copy(color = brand.success, fontWeight = FontWeight.Bold))
                Text(share.name, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold), maxLines = 2, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                Text("People who tap your name see your Camp Card", style = MaterialTheme.typography.bodySmall.copy(color = brand.muted))
                Text(
                    "Unlink",
                    style = MaterialTheme.typography.labelLarge.copy(color = brand.danger, fontWeight = FontWeight.SemiBold),
                    modifier = Modifier.clip(Radii.pill).clickable(role = Role.Button, onClick = onUnlink).padding(vertical = 10.dp, horizontal = 2.dp),
                )
            }
        }
    }
}

@Composable
private fun QrConnectSheet(eventName: String, onOpenUrl: (String) -> Unit, onClose: () -> Unit) {
    val brand = LocalBrand.current
    var link by remember { mutableStateOf("") }
    Sheet(
        onClose = onClose,
        head = {
            Column {
                Text("Open a shared Camp Card", style = MaterialTheme.typography.titleLarge)
                Text(eventName, style = MaterialTheme.typography.bodySmall.copy(color = brand.muted))
            }
        },
        actions = {
            SheetActions(
                primary = "Open Profile",
                onPrimary = {
                    val trimmed = link.trim()
                    if (trimmed.isNotBlank()) {
                        val url = if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) trimmed else "https://$trimmed"
                        onOpenUrl(url)
                    }
                    onClose()
                },
                secondary = "Close",
                onSecondary = onClose,
                enabled = link.isNotBlank(),
            )
        },
    ) {
        Text(
            // There is no scanner in the app: the phone's own camera app reads a Camp Card QR code and opens its link.
            "To scan someone's Camp Card, point your phone's camera app at its QR code. Or paste a Camp Card or profile link they shared with you below.",
            style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted),
        )
        androidx.compose.material3.OutlinedTextField(
            value = link,
            onValueChange = { link = it.take(300) },
            label = { Text("Shared CampCard or profile URL") },
            placeholder = { Text("https://campbuddy.club/...") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

@Composable
private fun ActiveSocialBadges(card: CampCard) {
    val brand = LocalBrand.current
    val links = listOfNotNull(
        if (card.linkedin.isNotBlank()) "LinkedIn" else null,
        if (card.wordpressOrg.isNotBlank()) "WordPress.org" else null,
        if (card.twitter.isNotBlank()) "Twitter / X" else null,
        if (card.website.isNotBlank()) "Website" else null,
    )
    if (links.isEmpty()) return

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text("ACTIVE SOCIAL CHANNELS IN QR", style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.sp, color = brand.muted))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            links.forEach { label ->
                Row(
                    Modifier
                        .background(brand.peach, RoundedCornerShape(50))
                        .padding(horizontal = 10.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(Modifier.size(6.dp).background(brand.primary, CircleShape))
                    Text(label, style = MaterialTheme.typography.labelSmall.copy(color = brand.ink, fontWeight = FontWeight.Bold))
                }
            }
        }
    }
}
