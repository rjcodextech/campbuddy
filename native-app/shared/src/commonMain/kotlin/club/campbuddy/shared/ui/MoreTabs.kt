package club.campbuddy.shared.ui

import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import club.campbuddy.shared.model.LeadRequest
import club.campbuddy.shared.model.Deal
import club.campbuddy.shared.model.FreeSteal
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.draw.rotate
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.width
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.draw.drawWithContent
import kotlinx.coroutines.launch
import campbuddy_native.shared.generated.resources.wordmark
import androidx.compose.ui.graphics.Brush
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.horizontalScroll
import org.jetbrains.compose.resources.painterResource
import campbuddy_native.shared.generated.resources.app_icon
import campbuddy_native.shared.generated.resources.pattern_event
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.draw.drawBehind
import campbuddy_native.shared.generated.resources.pattern_guide
import campbuddy_native.shared.generated.resources.pattern_contribute
import campbuddy_native.shared.generated.resources.pattern_icons
import campbuddy_native.shared.generated.resources.art_avatar
import campbuddy_native.shared.generated.resources.art_first_badge
import campbuddy_native.shared.generated.resources.Res
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.Image
import club.campbuddy.shared.model.ContributorTable
import club.campbuddy.shared.domain.ContribTeam
import club.campbuddy.shared.domain.CONTRIB_TEAMS
import club.campbuddy.shared.domain.CONTRIB_QUESTION_TAGS
import club.campbuddy.shared.domain.ProfileSync
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.material3.AlertDialog
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.ui.unit.sp
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.FilterChip
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.text.KeyboardOptions
import club.campbuddy.shared.data.Profile

/** A list screen that loads, shows a saved copy when offline, and can retry. */
@Composable
private fun <T> Listing(
    title: String,
    loader: Loader<List<T>>,
    emptyText: String,
    header: (@Composable () -> Unit)? = null,
    row: @Composable (T) -> Unit,
) {
    val state by loader.state

    LazyColumn(Modifier.fillMaxSize(), contentPadding = pagePadding(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (title.isNotBlank()) item { Text(title, style = MaterialTheme.typography.headlineSmall) }
        if (header != null) item { header() }
        when (val s = state) {
            LoadState.Loading -> item { Loading() }
            is LoadState.Failed -> item { ErrorState(s.message, loader.reload) }
            is LoadState.Ready -> {
                if (s.fromCache) item { OfflineNote() }
                if (s.value.isEmpty()) item { Text(emptyText, style = MaterialTheme.typography.bodyMedium) }
                items(s.value.size) { index -> row(s.value[index]) }
            }
        }
    }
}

// ---- Quest -----------------------------------------------------------------------------------------

/** The quests the website shows as "Things to do" cards, by title: icon and where the extra button goes. */
private class QuestMeta(val icon: String, val tab: String? = null, val label: String = "Open")

private val QUEST_META = mapOf(
    "First Hello" to QuestMeta("hand"),
    "Beyond My City" to QuestMeta("globe"),
    "Speaker Hello" to QuestMeta("mic"),
    "Contribution Curious" to QuestMeta("wrench", "contribute", "Go to Contribute"),
    "Sponsor Explore" to QuestMeta("tag", "explore", "View sponsors"),
    "Asked Something" to QuestMeta("help-circle"),
    "Keep The Connection" to QuestMeta("users", "explore", "Find people"),
    "Share Camp Card" to QuestMeta("id-card", "camp-card", "Open Camp Card"),
    "Career Chat" to QuestMeta("briefcase", "explore", "See who's here"),
)

@Composable
fun QuestTab(slug: String, onTab: (String) -> Unit = {}) {
    val env = LocalEnv.current
    val words = LocalWords.current
    val brand = LocalBrand.current
    val loader = rememberLoader("quests:$slug") { env.repository.quests(slug) }
    val done = env.user.completedQuests(slug)
    val state by loader.state

    LazyColumn(Modifier.fillMaxSize(), contentPadding = pagePadding(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        when (val st = state) {
            LoadState.Loading -> {
                item {
                    BasicText(
                        words("tabs.quest"),
                        style = MaterialTheme.typography.headlineSmall.copy(fontSize = 20.sp, lineHeight = 24.sp, fontWeight = FontWeight.ExtraBold, color = brand.ink),
                        maxLines = 1, softWrap = false,
                        autoSize = TextAutoSize.StepBased(minFontSize = 15.sp, maxFontSize = 20.sp, stepSize = 0.5.sp),
                    )
                }
                item { Loading() }
            }
            is LoadState.Failed -> {
                item {
                    BasicText(
                        words("tabs.quest"),
                        style = MaterialTheme.typography.headlineSmall.copy(fontSize = 20.sp, lineHeight = 24.sp, fontWeight = FontWeight.ExtraBold, color = brand.ink),
                        maxLines = 1, softWrap = false,
                        autoSize = TextAutoSize.StepBased(minFontSize = 15.sp, maxFontSize = 20.sp, stepSize = 0.5.sp),
                    )
                }
                item { ErrorState(st.message, loader.reload) }
            }
            is LoadState.Ready -> {
                val quests = st.value
                val total = quests.size
                val count = quests.count { it.id in done }
                val things = quests.filter { QUEST_META.containsKey(it.title) }
                val checklist = quests.filter { !QUEST_META.containsKey(it.title) }

                item {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        BasicText(
                            words("tabs.quest"),
                            style = MaterialTheme.typography.headlineSmall.copy(fontSize = 20.sp, lineHeight = 24.sp, fontWeight = FontWeight.ExtraBold, color = brand.ink),
                            maxLines = 1, softWrap = false,
                            autoSize = TextAutoSize.StepBased(minFontSize = 15.sp, maxFontSize = 20.sp, stepSize = 0.5.sp),
                        )
                        if (total > 0) {
                            val level = (count / 2) + 1
                            Column(
                                Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Color(0xFF0F172A)).border(1.dp, Color(0xFF334155), RoundedCornerShape(16.dp)).padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    Text("Level $level Contributor", style = MaterialTheme.typography.titleMedium.copy(color = Color(0xFFF59E0B), fontWeight = FontWeight.Bold))
                                    Text("$count of $total done", style = MaterialTheme.typography.labelMedium.copy(color = Color.White))
                                }
                                Box(Modifier.fillMaxWidth().height(8.dp).background(Color(0xFF334155), RoundedCornerShape(50))) {
                                    if (count > 0) Box(Modifier.fillMaxWidth(count.toFloat() / total).height(8.dp).background(Color(0xFFF59E0B), RoundedCornerShape(50)))
                                }
                                Text(
                                    if (count == total) "All event challenges unlocked!" else "Complete quests below to unlock event milestones.",
                                    style = MaterialTheme.typography.bodySmall.copy(color = Color(0xFF94A3B8)),
                                )
                            }
                        }
                    }
                }
                if (st.fromCache) item { OfflineNote() }
                if (total == 0) item { Text("No quests yet.", style = MaterialTheme.typography.bodyMedium) }

                if (things.isNotEmpty()) {
                    item { Text("Things to do", style = MaterialTheme.typography.headlineSmall) }
                    items(things.size, key = { things[it].id }) { i ->
                        val quest = things[i]
                        val meta = QUEST_META.getValue(quest.title)
                        val checked = quest.id in done
                        Card {
                            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.Top) {
                                Box(
                                    Modifier.size(44.dp).background(brand.peach, RoundedCornerShape(brand.radius.dp)),
                                    contentAlignment = Alignment.Center,
                                ) { LineIcon(meta.icon, brand.primary, size = 22.dp) }
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text(quest.title, style = MaterialTheme.typography.titleLarge)
                                    quest.description?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted)) }
                                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        meta.tab?.let { tab -> ActionButton(meta.label + "  →", filled = false) { onTab(tab) } }
                                        ActionButton(if (checked) "Done ✓" else "Mark done", filled = !checked) { env.user.toggleQuest(slug, quest.id) }
                                    }
                                }
                            }
                        }
                    }
                }

                if (checklist.isNotEmpty()) {
                    item { Text("Checklist", style = MaterialTheme.typography.headlineSmall) }
                    items(checklist.size, key = { checklist[it].id }) { i ->
                        val quest = checklist[i]
                        val checked = quest.id in done
                        Row(
                            Modifier.fillMaxWidth().background(brand.surface, RoundedCornerShape(brand.radius.dp)).border(1.dp, brand.line, RoundedCornerShape(brand.radius.dp))
                                .clickable(role = Role.Checkbox) { env.user.toggleQuest(slug, quest.id) }.padding(horizontal = 16.dp, vertical = 12.dp)
                                .semantics { contentDescription = quest.title + if (checked) ", done" else "" },
                            horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.Top,
                        ) {
                            Box(
                                Modifier.padding(top = 3.dp).size(18.dp).background(if (checked) brand.primary else Color.White, RoundedCornerShape(3.dp)).border(1.5.dp, if (checked) brand.primary else brand.muted, RoundedCornerShape(3.dp)),
                                contentAlignment = Alignment.Center,
                            ) { if (checked) Text("✓", style = MaterialTheme.typography.labelMedium.copy(color = Color.White, fontSize = 12.sp)) }
                            Column(Modifier.weight(1f)) {
                                Text(quest.title, style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold))
                                quest.description?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                            }
                        }
                    }
                }
            }
        }
    }
}

/** The website's compact button: 44 high, a pill, 14 bold; filled brand colour, or an outline once the thing is done. */
@Composable
fun ActionButton(text: String, filled: Boolean, onClick: () -> Unit) {
    val brand = LocalBrand.current
    val shape = Radii.pill
    Box(
        Modifier.heightIn(min = 44.dp)
            .background(if (filled) brand.primaryText else androidx.compose.ui.graphics.Color.Transparent, shape)
            .border(1.dp, if (filled) brand.primary else brand.line, shape)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(text, style = MaterialTheme.typography.labelLarge.copy(color = if (filled) androidx.compose.ui.graphics.Color.White else brand.ink))
    }
}

// ---- Contribute ----------------------------------------------------------------------------------------

private val CONTRIBUTOR_DAY_NOTES = mapOf(
    "yes" to "Nice. Pick what you enjoy below to see which tables to head for. Many WordCamps ask you to register for Contributor Day separately, so check that you have.",
    "no" to "No problem. Have a look anyway: most teams also work online, any time you like.",
    "" to "It's a hands-on day improving WordPress. You don't need to code, and every table welcomes beginners.",
)

/** "Floor 2 · Hall B · Leads: Asha, Ravi" for one team's tables (the website's wording). */
private fun whereText(tables: List<ContributorTable>): String =
    tables.map { t -> listOfNotNull(t.place.takeIf { it.isNotBlank() }, t.leads.takeIf { it.isNotEmpty() }?.let { "Leads: " + it.joinToString(", ") }).joinToString(" · ") }
        .filter { it.isNotBlank() }.joinToString(" | ")

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ContributeTab(slug: String) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    val profile = env.user.profile
    val tablesLoader = rememberLoader("tables:$slug") { env.repository.tables(slug) }
    val questsLoader = rememberLoader("quests:$slug") { env.repository.quests(slug) }
    val tables = (tablesLoader.state.value as? LoadState.Ready)?.value.orEmpty()
    val questId = (questsLoader.state.value as? LoadState.Ready)?.value
        ?.firstOrNull { it.source == "contributor_day" || (it.source == "default" && it.title == "Contribution Curious") }?.id
    val byTeam = tables.filter { it.team != null && it.team != "other" }.groupBy { it.team }

    // "What describes you?" answers the questions in advance (they can still change them), as on the website (ProfileSync).
    val prefilled = remember(profile.interests) { ProfileSync.contributePrefill(profile, CONTRIB_QUESTION_TAGS.map { it.key }).toSet() }
    var selected by rememberSaveable { mutableStateOf(prefilled) }
    var results by rememberSaveable { mutableStateOf<List<String>?>(null) }
    var open by remember { mutableStateOf<ContribTeam?>(null) }
    val day = profile.attendingContributorDay ?: ""

    fun show(team: ContribTeam) {
        open = team
        if (questId != null && questId !in env.user.completedQuests(slug)) env.user.toggleQuest(slug, questId)
    }

    @Composable
    fun TeamCard(team: ContribTeam) {
        val where = whereText(byTeam[team.id].orEmpty())
        Card(onClick = { show(team) }) {
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                LineIcon(team.icon, brand.primary, size = 24.dp)
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(team.name, style = MaterialTheme.typography.titleMedium)
                    Text(team.description, style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted))
                    if (where.isNotBlank()) Text("Table: $where", style = MaterialTheme.typography.bodyMedium.copy(color = brand.primaryText, fontWeight = FontWeight.SemiBold))
                }
            }
        }
    }

    open?.let { team ->
        val where = whereText(byTeam[team.id].orEmpty())
        Sheet(team.name, onClose = { open = null }, actions = { SheetActions("Got it", { open = null }) }) {
            Text(if (team.technical) "TECHNICAL BACKGROUND HELPS" else "NO TECHNICAL BACKGROUND NEEDED", style = MaterialTheme.typography.labelMedium.copy(color = brand.primaryText, fontWeight = FontWeight.Bold))
            Text(team.description, style = MaterialTheme.typography.bodyLarge)
            Text("Who it suits", style = MaterialTheme.typography.titleMedium)
            Text(team.whoItSuits, style = MaterialTheme.typography.bodyMedium)
            Text("A beginner-friendly task", style = MaterialTheme.typography.titleMedium)
            Text(team.beginnerTask, style = MaterialTheme.typography.bodyMedium)
            Text("At their table", style = MaterialTheme.typography.titleMedium)
            Text(team.atTheTable, style = MaterialTheme.typography.bodyMedium)
            if (where.isNotBlank()) {
                Text("Find the table", style = MaterialTheme.typography.titleMedium)
                Text(where, style = MaterialTheme.typography.bodyMedium)
            }
            val teamTables = byTeam[team.id].orEmpty()
            val teamPointers = teamTables.flatMap { it.pointers }.filter { it.isNotBlank() }.distinct()
            if (teamPointers.isNotEmpty()) {
                Text("What you can do", style = MaterialTheme.typography.titleMedium)
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    teamPointers.forEach { pointer ->
                        Text("• $pointer", style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
            val teamLeads = teamTables.flatMap { it.leadDetails }.distinctBy { it.rosterId ?: it.name.trim().lowercase() }
            if (teamLeads.isNotEmpty()) {
                Text("Table Leads", style = MaterialTheme.typography.titleMedium)
                teamLeads.forEach { lead ->
                    ContributorLeadCard(lead)
                }
            } else {
                val plainLeads = teamTables.flatMap { it.leads }.distinct()
                if (plainLeads.isNotEmpty()) {
                    Text("Table Leads", style = MaterialTheme.typography.titleMedium)
                    Text(plainLeads.joinToString(", "), style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted))
                }
            }
        }
    }

    LazyColumn(Modifier.fillMaxSize(), contentPadding = pagePadding(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item {
            Card(Modifier.clip(RoundedCornerShape(brand.radius.dp)).patternBackground(Res.drawable.pattern_contribute, brand.surface)) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        "CONTRIBUTE",
                        style = MaterialTheme.typography.labelMedium.copy(color = Color.White, fontWeight = FontWeight.Bold, letterSpacing = 1.sp),
                        modifier = Modifier.background(brand.primaryText, RoundedCornerShape(50)).padding(horizontal = 8.dp, vertical = 4.dp),
                    )
                    BasicText(
                        "Where could you help?",
                        style = MaterialTheme.typography.headlineSmall.copy(fontSize = 20.sp, lineHeight = 24.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.4).sp, color = brand.ink),
                        maxLines = 1, softWrap = false,
                        autoSize = TextAutoSize.StepBased(minFontSize = 15.sp, maxFontSize = 20.sp, stepSize = 0.5.sp),
                    )
                    Text(
                        buildAnnotatedString {
                            append("You don't need to code. Writers, designers, translators and people who are just curious all have a table. Answer a few quick questions to find your team. ")
                            withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append("Students:") }
                            append(" your contributions show on your WordPress.org profile, which you can put on your CV.")
                        },
                        style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted),
                    )
                }
            }
        }
        item {
            Card {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Going to Contributor Day?", style = MaterialTheme.typography.titleLarge)
                    Text(CONTRIBUTOR_DAY_NOTES.getValue(if (day in CONTRIBUTOR_DAY_NOTES) day else ""), style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted))
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("yes" to "Yes", "" to "Not sure yet", "no" to "Not this time").forEach { (value, label) ->
                            ChoicePill(label, selected = day == value) { env.user.saveProfile(profile.copy(attendingContributorDay = value.ifEmpty { null })) }
                        }
                    }
                }
            }
        }

        val shown = results
        if (shown == null) {
            item {
                Card {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("What kind of work do you enjoy?", style = MaterialTheme.typography.titleLarge)
                        Text(
                            if (prefilled.isNotEmpty()) "Some are picked from what you told us about yourself. Change them as you like, or go straight to the matches."
                            else "Pick as many as you like, or skip straight to the matches.",
                            style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted),
                        )
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            CONTRIB_QUESTION_TAGS.forEach { tag ->
                                ChoicePill(tag.label, selected = tag.key in selected) { selected = if (tag.key in selected) selected - tag.key else selected + tag.key }
                            }
                        }
                        PrimaryButton("See my matches", { results = selected.toList() }, Modifier.fillMaxWidth())
                    }
                }
            }
        } else {
            item {
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(brand.peach)
                        .border(1.dp, Color(0xFFFB923C), RoundedCornerShape(16.dp))
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Text("Conversation starter:", style = MaterialTheme.typography.labelLarge.copy(color = brand.primaryText, fontWeight = FontWeight.Bold))
                    Text("\"Hi, this is my first Contributor Day. Can you help me get started?\"", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold, color = brand.ink))
                }
            }
            val ranked = CONTRIB_TEAMS.sortedByDescending { t -> t.matches.count { it in shown } }
            items((if (shown.isNotEmpty()) ranked else CONTRIB_TEAMS).take(3), key = { "match-" + it.id }) { TeamCard(it) }
            item { QuietButton("Answer again", { results = null }, Modifier.fillMaxWidth()) }
        }

        if (tables.isNotEmpty()) {
            item {
                Card {
                    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("Tables at this WordCamp", style = MaterialTheme.typography.titleLarge)
                            Text("Where each team sits on Contributor Day, and who to say hi to.", style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted))
                        }
                        tables.forEach { table ->
                            Box(
                                Modifier
                                    .fillMaxWidth()
                                    .background(brand.surface)
                                    .border(1.dp, brand.line, RoundedCornerShape(brand.radius.dp))
                                    .padding(12.dp)
                            ) {
                                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    FlowRow(
                                        Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        FlowRow(
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalArrangement = Arrangement.spacedBy(4.dp),
                                            modifier = Modifier.padding(end = 8.dp)
                                        ) {
                                            Text(
                                                table.name.ifBlank { table.team ?: "Table" },
                                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                                            )
                                            table.levelLabel?.takeIf { it.isNotBlank() }?.let { lvl ->
                                                val (bg, border, fg) = when (table.level) {
                                                    "beginner" -> Triple(Color(0xFFECFDF5), Color(0xFFA7F3D0), Color(0xFF047857))
                                                    "medium" -> Triple(Color(0xFFFFFBEB), Color(0xFFFDE68A), Color(0xFF92400E))
                                                    "advanced" -> Triple(Color(0xFFEFF6FF), Color(0xFFBFDBFE), Color(0xFF1D4ED8))
                                                    else -> Triple(Color.White, brand.line, brand.ink)
                                                }
                                                Box(
                                                    Modifier
                                                        .background(bg, Radii.chip)
                                                        .border(1.dp, border, Radii.chip)
                                                        .padding(horizontal = 6.dp, vertical = 2.dp)
                                                ) {
                                                    Text(lvl, style = MaterialTheme.typography.labelSmall.copy(color = fg, fontWeight = FontWeight.Bold))
                                                }
                                            }
                                        }
                                        if (table.place.isNotBlank()) {
                                            Row(
                                                modifier = Modifier
                                                    .background(Color.White)
                                                    .border(1.dp, brand.line, Radii.input)
                                                    .padding(horizontal = 6.dp, vertical = 2.dp),
                                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                LineIcon("map-pin", brand.primary, size = 12.dp)
                                                Text(
                                                    table.place,
                                                    style = MaterialTheme.typography.labelSmall.copy(
                                                        color = brand.primaryText,
                                                        fontWeight = FontWeight.SemiBold
                                                    )
                                                )
                                            }
                                        }
                                    }

                                    table.note?.takeIf { it.isNotBlank() }?.let {
                                        Text(it, style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted))
                                    }

                                    if (table.pointers.isNotEmpty()) {
                                        Column(
                                            Modifier
                                                .fillMaxWidth()
                                                .background(Color.White, Radii.input)
                                                .border(1.dp, brand.line, Radii.input)
                                                .padding(10.dp),
                                            verticalArrangement = Arrangement.spacedBy(4.dp)
                                        ) {
                                            Text(
                                                "What you can do",
                                                style = MaterialTheme.typography.labelSmall.copy(
                                                    color = brand.muted,
                                                    fontWeight = FontWeight.Bold,
                                                    letterSpacing = 0.5.sp
                                                )
                                            )
                                            table.pointers.forEach { pointer ->
                                                Text("• $pointer", style = MaterialTheme.typography.bodySmall.copy(color = brand.ink))
                                            }
                                        }
                                    }

                                    if (table.leadDetails.isNotEmpty()) {
                                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Text(
                                                "Table Leads",
                                                style = MaterialTheme.typography.labelSmall.copy(
                                                    color = brand.muted,
                                                    fontWeight = FontWeight.Bold,
                                                    letterSpacing = 0.5.sp
                                                )
                                            )
                                            table.leadDetails.forEach { lead ->
                                                ContributorLeadCard(lead)
                                            }
                                        }
                                    } else if (table.leads.isNotEmpty()) {
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            LineIcon("users", brand.muted, size = 14.dp)
                                            Text(
                                                (if (table.leads.size == 1) "Table lead: " else "Table leads: ") + table.leads.joinToString(", "),
                                                style = MaterialTheme.typography.bodySmall.copy(color = brand.muted)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        item { Text("All contributor teams", style = MaterialTheme.typography.headlineSmall, modifier = Modifier.padding(top = 10.dp)) }
        items(CONTRIB_TEAMS, key = { "team-" + it.id }) { TeamCard(it) }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ContributorLeadCard(lead: club.campbuddy.shared.model.ContributorLeadDetail) {
    val brand = LocalBrand.current
    val uriHandler = androidx.compose.ui.platform.LocalUriHandler.current

    Box(
        Modifier
            .fillMaxWidth()
            .background(Color.White, RoundedCornerShape(8.dp))
            .border(1.dp, brand.line, RoundedCornerShape(8.dp))
            .padding(10.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    Modifier
                        .size(46.dp)
                        .clip(CircleShape)
                        .border(1.dp, brand.line, CircleShape)
                ) {
                    RemoteImage(
                        url = lead.avatar,
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Crop,
                        fallback = {
                            Box(
                                Modifier.fillMaxSize().background(brand.primary.copy(alpha = 0.1f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    lead.name.take(1).uppercase(),
                                    style = MaterialTheme.typography.titleMedium.copy(color = brand.primaryText, fontWeight = FontWeight.Bold)
                                )
                            }
                        }
                    )
                }

                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            lead.name,
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold)
                        )
                        Box(
                            Modifier
                                .background(Color(0xFFFFF9E6), Radii.input)
                                .border(1.dp, Color(0xFFD4A017), Radii.input)
                                .padding(horizontal = 5.dp, vertical = 1.dp)
                        ) {
                            Text(
                                "Table Lead",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    color = Color(0xFF7A4B00),
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 11.sp
                                )
                            )
                        }
                        if (lead.alsoLeads.isNotEmpty()) {
                            Box(
                                Modifier
                                    .background(Color(0xFFFFFBEB), Radii.chip)
                                    .border(1.dp, Color(0xFFFDE68A), Radii.chip)
                                    .padding(horizontal = 5.dp, vertical = 1.dp)
                            ) {
                                Text(
                                    "Also leads: " + lead.alsoLeads.joinToString(", "),
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        color = Color(0xFF92400E),
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = 11.sp
                                    )
                                )
                            }
                        }
                    }

                    lead.designation?.takeIf { it.isNotBlank() }?.let { desig ->
                        Text(
                            desig,
                            style = MaterialTheme.typography.bodySmall.copy(
                                color = brand.primaryText,
                                fontWeight = FontWeight.Medium
                            )
                        )
                    }
                }
            }

            lead.bio?.takeIf { it.isNotBlank() }?.let { bio ->
                Text(
                    bio,
                    style = MaterialTheme.typography.bodySmall.copy(
                        color = brand.ink.copy(alpha = 0.85f),
                        lineHeight = 16.sp
                    )
                )
            }

            val validLinks = lead.links.filter { it.url.isNotBlank() }
            if (validLinks.isNotEmpty() || !lead.url.isNullOrBlank()) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.padding(top = 2.dp)
                ) {
                    lead.url?.takeIf { it.isNotBlank() }?.let { profileUrl ->
                        Box(
                            modifier = Modifier
                                .clip(Radii.input)
                                .background(brand.surface)
                                .border(1.dp, brand.line, Radii.input)
                                .clickable { runCatching { uriHandler.openUri(profileUrl) } }
                                .padding(horizontal = 6.dp, vertical = 2.dp)
                        ) {
                            Text(
                                "Speaker Profile ↗",
                                style = MaterialTheme.typography.labelSmall.copy(color = brand.ink, fontWeight = FontWeight.SemiBold)
                            )
                        }
                    }
                    validLinks.forEach { link ->
                        val label = when (link.type?.lowercase()) {
                            "linkedin" -> "LinkedIn ↗"
                            "twitter", "x" -> "X / Twitter ↗"
                            "website" -> "Website ↗"
                            else -> "${link.type?.replaceFirstChar { it.uppercase() } ?: "Link"} ↗"
                        }
                        Box(
                            modifier = Modifier
                                .clip(Radii.input)
                                .background(brand.surface)
                                .border(1.dp, brand.line, Radii.input)
                                .clickable { runCatching { uriHandler.openUri(link.url) } }
                                .padding(horizontal = 6.dp, vertical = 2.dp)
                        ) {
                            Text(
                                label,
                                style = MaterialTheme.typography.labelSmall.copy(color = brand.ink, fontWeight = FontWeight.SemiBold)
                            )
                        }
                    }
                }
            }
        }
    }
}

// ---- Explore: people, sponsors, deals, free steals ---------------------------------------------------------------

@Composable
fun ExploreTab(slug: String, start: String? = null, onOpenCampCard: () -> Unit = {}) {
    val words = LocalWords.current
    val brand = LocalBrand.current
    // The website's five sections (explore.blade.php). Quests live in their own bottom tab, not here.
    var section by rememberSaveable(slug) { mutableStateOf(start?.takeIf { it in setOf("people", "sponsors", "deals", "steals", "info") } ?: "people") }

    Column(Modifier.fillMaxSize()) {
        Column(Modifier.padding(start = pageSide(), end = pageSide(), top = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            BasicText(
                words("tabs.explore"),
                style = MaterialTheme.typography.headlineSmall.copy(fontSize = 20.sp, lineHeight = 24.sp, fontWeight = FontWeight.ExtraBold, color = brand.ink),
                maxLines = 1,
                softWrap = false,
                autoSize = TextAutoSize.StepBased(minFontSize = 15.sp, maxFontSize = 20.sp, stepSize = 0.5.sp),
            )
            // Equal tiles, but never narrower than a label's longest word ("Sponsors" in large system text).
            FitTabsRow(Modifier.bleedX(4.dp), byWord = true) {
                listOf(
                    Triple("people", "People", "users"),
                    Triple("sponsors", "Sponsors", "heart"),
                    Triple("deals", "Deals", "tag"),
                    Triple("steals", "Steals", "sparkles"),
                    Triple("info", "Info", "ticket"),
                ).forEach { (key, label, icon) ->
                    ExploreTile(label, icon, selected = section == key, modifier = Modifier.padding(horizontal = 4.dp)) { section = key }
                }
            }
        }
        Box(Modifier.weight(1f)) {
            when (section) {
                "people" -> PeopleList(slug, onOpenCampCard)
                "sponsors" -> SponsorList(slug)
                "deals" -> DealList(slug)
                "info" -> InfoList(slug)
                else -> StealList(slug)
            }
        }
    }
}

/**
 * One of the website's Explore tiles (.tab-strip--icons): a row-tier rounded square, an icon over a one-word label;
 * white with a hairline, or peach with a brand-colour outline when selected.
 */
@Composable
private fun ExploreTile(label: String, icon: String, selected: Boolean, modifier: Modifier, onClick: () -> Unit) {
    val brand = LocalBrand.current
    val shape = Radii.row
    val tint = if (selected) brand.primaryText else brand.ink
    Column(
        modifier.heightIn(min = 64.dp)
            .shadow(if (selected) 0.dp else 1.dp, shape, clip = false)
            .clip(shape)
            .background(if (selected) brand.peach else Color.White, shape)
            .border(if (selected) 1.5.dp else 1.dp, if (selected) brand.primary else brand.line, shape)
            .clickable(role = Role.Tab, onClickLabel = label, onClick = onClick)
            .semantics { this.selected = selected }
            .padding(horizontal = 2.dp, vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterVertically),
    ) {
        LineIcon(icon, tint, size = 22.dp)
        // One word, one line: on a small phone with large text it steps down in size instead of breaking ("Peopl/e").
        BasicText(
            label,
            style = MaterialTheme.typography.labelMedium.copy(color = tint, lineHeight = 13.8.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center),
            maxLines = 1,
            softWrap = false,
            autoSize = TextAutoSize.StepBased(minFontSize = 8.sp, maxFontSize = MaterialTheme.typography.labelMedium.fontSize, stepSize = 0.5.sp),
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun PeopleList(slug: String, onOpenCampCard: () -> Unit = {}) {
    val env = LocalEnv.current
    val scope = rememberCoroutineScope()
    val brand = LocalBrand.current
    val loader = rememberLoader("roster:$slug") { env.repository.roster(slug) }
    val state by loader.state
    var query by rememberSaveable { mutableStateOf("") }
    var role by rememberSaveable { mutableStateOf("") }
    var visibleLimit by rememberSaveable(slug, query, role) { mutableStateOf(50) }
    var inspected by remember { mutableStateOf<club.campbuddy.shared.model.RosterEntry?>(null) }
    val model = remember(slug) { DiscoveryModel(slug, env, scope) }

    inspected?.let { person ->
        PersonDetailSheet(person = person, slug = slug, onClose = { inspected = null })
    }

    LazyColumn(Modifier.fillMaxSize(), contentPadding = pagePadding(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        discoveryItems(model, (state as? LoadState.Ready)?.value.orEmpty(), onOpenCampCard)
        when (val s = state) {
            LoadState.Loading -> item { Loading() }
            is LoadState.Failed -> item { ErrorState(s.message, loader.reload) }
            is LoadState.Ready -> {
                if (s.fromCache) item { OfflineNote() }
                val roles = ROLE_ORDER.filter { r -> s.value.any { r in it.roles } }
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        SearchField(query, "Search attendees…") { query = it }
                        if (roles.isNotEmpty()) {
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp), contentPadding = PaddingValues(horizontal = 2.dp)) {
                                item { ChoicePill("All ${s.value.size}", role == "") { role = "" } }
                                items(roles) { r ->
                                    ChoicePill((ROLE_FILTER_LABELS[r] ?: r) + " " + s.value.count { r in it.roles }, role == r) { role = r }
                                }
                            }
                        }
                    }
                }
                val shown = s.value.filter { (query.isBlank() || it.name.contains(query, ignoreCase = true)) && (role.isBlank() || role in it.roles) }
                if (shown.isEmpty()) item { Text("Nobody matches.", style = MaterialTheme.typography.bodyMedium) }
                val displayed = shown.take(visibleLimit)
                // Each person card reflects the website's role tint gradient & clean card framing; speaker talk details stay inside the popup on tap.
                items(displayed, key = { it.id }) { person ->
                    val primaryRole = ROLE_ORDER.firstOrNull { it in person.roles }
                    val (cardBg, cardBorder) = roleCardColors(primaryRole, brand)
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clip(Radii.card)
                            .background(cardBg, Radii.card)
                            .border(1.dp, cardBorder, Radii.card)
                            .clickable(role = Role.Button, onClickLabel = "View ${person.name} details") { inspected = person }
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(Modifier.size(44.dp).clip(CircleShape).background(brand.peach).border(2.dp, brand.peach, CircleShape), contentAlignment = Alignment.Center) {
                            RemoteImage(person.avatarUrl, Modifier.size(44.dp)) { Image(painterResource(Res.drawable.art_avatar), contentDescription = null, modifier = Modifier.size(44.dp)) }
                        }
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            Text(person.name, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold))
                            if (person.links.isNotEmpty()) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 2.dp)) {
                                    person.links.take(4).forEach { link ->
                                        Box(
                                            Modifier.size(28.dp).background(brand.peach, CircleShape).clickable(role = Role.Button, onClickLabel = link.type ?: "Link") { env.deps.openUrl(link.url) },
                                            contentAlignment = Alignment.Center,
                                        ) {
                                            if (link.type == "linkedin") Text("in", style = MaterialTheme.typography.labelLarge.copy(color = brand.ink, fontWeight = FontWeight.ExtraBold))
                                            else if (link.type == "twitter" || link.type == "x") Text("𝕏", style = MaterialTheme.typography.labelLarge.copy(color = brand.ink, fontWeight = FontWeight.ExtraBold))
                                            else LineIcon("globe", brand.ink, size = 14.dp)
                                        }
                                    }
                                }
                            }
                            if (person.openToMeet) {
                                Row(
                                    Modifier.background(Color(0x1A049395), RoundedCornerShape(50)).padding(horizontal = 8.dp, vertical = 2.dp),
                                    horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    LineIcon("hand", Color(0xFF03676A), size = 14.dp)
                                    Text("Open to meet", style = MaterialTheme.typography.labelMedium.copy(color = Color(0xFF03676A)))
                                }
                            }
                            val badges = ROLE_ORDER.filter { it in person.roles } + if (person.campCard != null && person.campCard !is kotlinx.serialization.json.JsonNull) listOf("camp_card") else emptyList()
                            if (badges.isNotEmpty()) {
                                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    badges.forEach { r -> RoleBadge(r) }
                                }
                            }
                        }
                        MeetButton(person, slug)
                    }
                }
                if (shown.size > visibleLimit) {
                    item {
                        QuietButton(
                            "Load more (${displayed.size} of ${shown.size} shown)",
                            onClick = { visibleLimit += 50 },
                            modifier = Modifier.fillMaxWidth().padding(top = 4.dp)
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SponsorList(slug: String) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    val loader = rememberLoader("sponsors:$slug") { env.repository.sponsors(slug) }
    val state by loader.state

    LazyColumn(Modifier.fillMaxSize(), contentPadding = pagePadding(), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        when (val st = state) {
            LoadState.Loading -> item { Loading() }
            is LoadState.Failed -> item { ErrorState(st.message, loader.reload) }
            is LoadState.Ready -> {
                if (st.fromCache) item { OfflineNote() }
                item { Text("Sponsors help keep tickets cheap. Stop by their booths and say hi. You don't have to buy anything, and many have swag, demos or open jobs.", style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted)) }
                if (st.value.isEmpty()) item { Text("No sponsors listed yet.", style = MaterialTheme.typography.bodyMedium) }
                // Grouped by tier, in the order the website lists them.
                val tiers = st.value.groupBy { it.tierNames.firstOrNull().orEmpty() }
                tiers.forEach { (tier, list) ->
                    item(key = "tier-$tier") {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (tier.isNotBlank()) Text(tier.uppercase(), style = MaterialTheme.typography.labelMedium.copy(color = brand.primaryText, letterSpacing = 0.72.sp))
                            val rows = list.chunked(2)
                            rows.forEach { pair ->
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                    pair.forEach { sponsor ->
                                        val key = tier.lowercase()
                                        val (bg, border) = when {
                                            "platinum" in key -> Color(0xFFFFFBEB) to brand.accent
                                            "gold" in key -> Color(0xFFFFFBEB) to brand.accent
                                            "silver" in key -> Color.White to Color(0xFFCBD5E1)
                                            "bronze" in key -> Color.White to Color(0xFFFED7AA)
                                            else -> Color.White to brand.line
                                        }
                                        val host = sponsor.website?.removePrefix("https://")?.removePrefix("http://")?.trimEnd('/')?.substringBefore('/')
                                        Box(
                                            Modifier.weight(1f).heightIn(min = if (pair.size == 1) 76.dp else 72.dp).clip(RoundedCornerShape(16.dp)).background(bg, RoundedCornerShape(16.dp)).border(1.dp, border, RoundedCornerShape(16.dp))
                                                .semantics(mergeDescendants = true) { contentDescription = sponsor.name }
                                                .let { m -> (sponsor.link ?: sponsor.website)?.let { u -> m.clickable(role = Role.Button) { (env.deps.openInApp ?: env.deps.openUrl)(u) } } ?: m }.padding(horizontal = 12.dp, vertical = 12.dp),
                                            contentAlignment = Alignment.Center,
                                        ) {
                                            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                                if (!sponsor.logoUrl.isNullOrBlank()) {
                                                    RemoteImage(sponsor.logoUrl, Modifier.fillMaxWidth().height(28.dp)) {
                                                        Box(
                                                            Modifier.size(26.dp).background(brand.peach, CircleShape),
                                                            contentAlignment = Alignment.Center,
                                                        ) {
                                                            Text(
                                                                sponsor.name.take(1).uppercase(),
                                                                style = MaterialTheme.typography.labelSmall.copy(color = brand.primaryText, fontWeight = FontWeight.ExtraBold),
                                                            )
                                                        }
                                                    }
                                                } else {
                                                    Box(
                                                        Modifier.size(26.dp).background(brand.peach, CircleShape),
                                                        contentAlignment = Alignment.Center,
                                                    ) {
                                                        Text(
                                                            sponsor.name.take(1).uppercase(),
                                                            style = MaterialTheme.typography.labelSmall.copy(color = brand.primaryText, fontWeight = FontWeight.ExtraBold),
                                                        )
                                                    }
                                                }
                                                Text(
                                                    sponsor.name,
                                                    style = MaterialTheme.typography.labelLarge.copy(color = brand.ink, fontWeight = FontWeight.Bold, fontSize = 13.sp),
                                                    maxLines = 1,
                                                    overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                                                )
                                                if (!host.isNullOrBlank()) {
                                                    Text(
                                                        host,
                                                        style = MaterialTheme.typography.labelSmall.copy(color = brand.muted, fontSize = 10.sp),
                                                        maxLines = 1,
                                                        overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                                                    )
                                                }
                                            }
                                        }
                                    }
                                    if (pair.size == 1 && list.size > 1) Box(Modifier.weight(1f))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DealList(slug: String) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    val clipboard = LocalClipboardManager.current
    var copied by remember { mutableStateOf<String?>(null) }
    var formFor by remember { mutableStateOf<Deal?>(null) }
    val loader = rememberLoader("deals:$slug") { env.repository.deals(slug) }

    formFor?.let { deal -> LeadDialog(slug, deal, onDone = { formFor = null; deal.url?.let(env.deps.openUrl) }, onCancel = { formFor = null }) }

    Listing("", loader, "No deals right now.", header = {
        Text("Special offers for this WordCamp's attendees, from its sponsors and friends of the community.", style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted))
    }) { deal ->
        var open by remember { mutableStateOf(false) }
        val hasMore = !deal.description.isNullOrBlank() || !deal.terms.isNullOrBlank()
        val cta = (deal.ctaLabel?.takeIf { it.isNotBlank() } ?: "Get the deal")
        val shape = RoundedCornerShape(brand.radius.dp)
        Column(Modifier.fillMaxWidth().background(brand.surface, shape).border(1.dp, brand.line, shape).clip(shape)) {
            Row(Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier.size(48.dp).background(Color.White, Radii.input).border(1.dp, brand.line, Radii.input).padding(1.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    RemoteImage(deal.logo, Modifier.size(44.dp)) { Text((deal.brand.ifBlank { deal.title }).take(1).uppercase(), style = MaterialTheme.typography.titleLarge.copy(color = brand.primaryText)) }
                }
                Column(Modifier.weight(1f)) {
                    Text(deal.brand.ifBlank { deal.title }, style = MaterialTheme.typography.titleMedium)
                    deal.website?.let { Text(it, style = MaterialTheme.typography.bodySmall.copy(fontSize = 12.sp)) }
                }
                deal.highlight?.takeIf { it.isNotBlank() }?.let { tag ->
                    Text(
                        tag.uppercase(), textAlign = TextAlign.Center,
                        style = MaterialTheme.typography.labelMedium.copy(color = brand.primaryText, fontWeight = FontWeight.ExtraBold, letterSpacing = 0.48.sp, lineHeight = 14.sp),
                        modifier = Modifier.widthIn(max = 130.dp).rotate(-3f).background(brand.surface, Radii.input).border(2.dp, brand.primary, Radii.input).padding(horizontal = 7.dp, vertical = 3.dp),
                    )
                }
            }
            Text(deal.title, style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.ExtraBold, lineHeight = 24.3.sp), modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 0.dp))
            // The tear line with the Details pill sitting on it.
            Box(
                Modifier.fillMaxWidth().padding(top = 8.dp).drawBehind {
                    val y = size.height / 2
                    drawLine(brand.line, Offset(8.dp.toPx(), y), Offset(size.width - 8.dp.toPx(), y), 2.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(14f, 10f)))
                    drawCircle(brand.background, 10.dp.toPx(), Offset(0f, y))
                    drawCircle(brand.background, 10.dp.toPx(), Offset(size.width, y))
                },
                contentAlignment = Alignment.Center,
            ) {
                if (hasMore) {
                    val pill = RoundedCornerShape(50)
                    Row(
                        Modifier.heightIn(min = 40.dp).background(brand.surface, pill).border(1.dp, brand.line, pill).clickable(role = Role.Button) { open = !open }.padding(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Details", style = MaterialTheme.typography.labelLarge.copy(color = brand.primaryText))
                        Box(Modifier.rotate(if (open) 180f else 0f)) { LineIcon("chevron-down", brand.primary, size = 16.dp) }
                    }
                } else Box(Modifier.height(24.dp))
            }
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                if (open) {
                    deal.description?.takeIf { it.isNotBlank() }?.let { Text(it.replace("\r\n", "\n"), style = MaterialTheme.typography.bodyMedium) }
                    deal.terms?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodySmall.copy(fontSize = 12.sp)) }
                }
                deal.couponCode?.takeIf { it.isNotBlank() }?.let { code ->
                    val box = RoundedCornerShape(brand.radius.dp)
                    Row(
                        Modifier.fillMaxWidth().background(brand.peach.copy(alpha = 0.5f), box).border(1.dp, brand.line, box).padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Code", style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted))
                        Text(code, style = MaterialTheme.typography.titleLarge.copy(fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold), modifier = Modifier.weight(1f))
                        ActionButton(if (copied == code) "Copied" else "Copy", filled = false) { clipboard.setText(AnnotatedString(code)); copied = code }
                    }
                }
                deal.url?.let { url ->
                    PrimaryButton(cta + " " + (if (deal.captureLeads) "→" else "↗"), { if (deal.captureLeads && deal.leadForm != null) formFor = deal else env.deps.openUrl(url) }, Modifier.fillMaxWidth())
                    if (deal.captureLeads) Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally), verticalAlignment = Alignment.CenterVertically) {
                        LineIcon("clipboard", brand.muted, size = 14.dp)
                        Text("Short form first", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }
}

/** The short form a deal asks for before it opens, built from the deal's own field list. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun LeadDialog(slug: String, deal: Deal, onDone: () -> Unit, onCancel: () -> Unit) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    val scope = rememberCoroutineScope()
    val form = deal.leadForm ?: return
    val values = remember { mutableStateMapOf<String, String>() }
    var picked by remember { mutableStateOf(setOf<String>()) }
    var error by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val shown = listOf("name", "company", "email", "mobile").mapNotNull { key -> form.fields[key]?.takeIf { it.mode != "off" }?.let { key to it } }

    fun submit() {
        for ((key, f) in shown) if (f.mode == "required" && values[key].isNullOrBlank()) { error = "${f.label} is needed."; return }
        val email = values["email"].orEmpty().trim()
        if (email.isEmpty() || !Regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$").matches(email)) { error = "Enter a valid email address."; return }
        form.choices?.let { c -> if (c.mode == "required" && picked.isEmpty()) { error = "Pick at least one: ${c.label}."; return } }
        scope.launch {
            busy = true
            try {
                env.api.sendLead(slug, deal.id, LeadRequest(values["name"]?.trim()?.ifEmpty { null }, values["company"]?.trim()?.ifEmpty { null }, email, values["mobile"]?.trim()?.ifEmpty { null }, picked.toList()))
                onDone()
            } catch (e: club.campbuddy.shared.data.ApiException) { error = e.message } catch (_: Exception) { error = "Couldn't send it. Check your connection and try again." }
            busy = false
        }
    }

    Sheet(
        deal.brand.ifBlank { deal.title }, onClose = onCancel,
        actions = { SheetActions(if (busy) "Sending…" else (deal.ctaLabel ?: "Continue") + " →", { if (!busy) submit() }, "Cancel", onCancel) },
    ) {
        form.intro?.let { Text(it, style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted)) }
        shown.forEach { (key, f) ->
            OutlinedTextField(
                values[key].orEmpty(), { values[key] = it.take(120) }, label = { Text(f.label + if (f.mode == "required") " *" else "") }, singleLine = true,
                supportingText = f.hint?.let { { Text(it) } }, modifier = Modifier.fillMaxWidth(),
                keyboardOptions = KeyboardOptions(keyboardType = when (key) { "email" -> KeyboardType.Email; "mobile" -> KeyboardType.Phone; else -> KeyboardType.Text }),
            )
        }
        form.choices?.takeIf { it.mode != "off" && it.options.isNotEmpty() }?.let { c ->
            Text(c.label + if (c.mode == "required") " *" else "", style = MaterialTheme.typography.titleMedium.copy(fontSize = 14.sp))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                c.options.forEach { o -> ChoicePill(o, o in picked) { picked = if (c.multiple) (if (o in picked) picked - o else picked + o) else setOf(o) } }
            }
        }
        error?.let { Text(it, style = MaterialTheme.typography.bodyMedium.copy(color = brand.danger)) }
        Text("By tapping ${deal.ctaLabel ?: "Continue"} you agree that we pass these details to ${deal.brand.ifBlank { "the sponsor" }}.", style = MaterialTheme.typography.bodySmall.copy(color = brand.muted))
    }
}

@Composable
private fun InfoList(slug: String) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    val clipboard = LocalClipboardManager.current
    var copied by remember { mutableStateOf<String?>(null) }
    val loader = rememberLoader("info:$slug") { env.repository.info(slug) }
    val event = (rememberLoader("event:$slug") { env.repository.event(slug) }.state.value as? LoadState.Ready)?.value
    val state by loader.state

    LazyColumn(Modifier.fillMaxSize(), contentPadding = pagePadding(), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        event?.let { e ->
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(48.dp).background(Color.White, Radii.input).border(1.dp, brand.line, Radii.input).padding(4.dp), contentAlignment = Alignment.Center) {
                        RemoteImage(e.logo ?: e.mark, Modifier.size(40.dp)) { Image(painterResource(Res.drawable.app_icon), null, Modifier.size(36.dp)) }
                    }
                    Column {
                        Text(e.name, style = MaterialTheme.typography.titleMedium)
                        infoDates(e.startsOn, e.endsOn)?.let { Text(it, style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted)) }
                    }
                }
            }
        }
        when (val s = state) {
            LoadState.Loading -> item { Loading() }
            is LoadState.Failed -> item { ErrorState(s.message, loader.reload) }
            is LoadState.Ready -> {
                if (s.fromCache) item { OfflineNote() }
                if (s.value.isEmpty()) item { Text("Event information hasn't been added yet.", style = MaterialTheme.typography.bodyLarge.copy(color = brand.muted)) }
                items(s.value.size) { i ->
                    val group = s.value[i]
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(group.title.uppercase(), style = MaterialTheme.typography.labelMedium.copy(color = brand.muted, letterSpacing = 0.72.sp))
                        Card {
                            Column {
                                group.rows.forEachIndexed { r, row ->
                                    val link = row.action?.takeIf { it.type == "url" && (row.title == "Emergency contact" || row.title == "Code of Conduct") }
                                    val tint = if (row.alert) brand.danger else brand.primary
                                    Row(
                                        Modifier.fillMaxWidth().let { m -> if (link != null) m.clickable(role = Role.Button) { env.deps.openUrl(link.value) } else m }.padding(vertical = 12.dp),
                                        horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.Top,
                                    ) {
                                        Box(Modifier.padding(top = 2.dp).size(24.dp), contentAlignment = Alignment.Center) { LineIcon(row.icon, tint, size = 22.dp) }
                                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                            Text(row.title, style = MaterialTheme.typography.titleMedium)
                                            row.text?.let {
                                                Text(it, style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted).let { st -> if (row.mono) st.copy(fontFamily = FontFamily.Monospace) else st })
                                            }
                                            if (link == null) row.action?.let { action ->
                                                Box(Modifier.padding(top = 8.dp)) {
                                                    val shown = if (action.type == "copy" && copied == action.value) "Copied" else action.label
                                                    ActionButton(if (action.type == "url") "$shown  ↗" else shown, filled = false) {
                                                        if (action.type == "copy") { clipboard.setText(AnnotatedString(action.value)); copied = action.value } else env.deps.openUrl(action.value)
                                                    }
                                                }
                                            }
                                        }
                                        if (link != null) LineIcon(if (row.title == "Code of Conduct") "external" else "chevron-right", brand.muted, size = 18.dp)
                                    }
                                    if (r < group.rows.lastIndex) Box(Modifier.fillMaxWidth().height(1.dp).background(brand.line))
                                }
                            }
                        }
                    }
                }
                item { DataControls(slug) }
                item { NotificationChoicesCard(slug) }
            }
        }
    }
}

/** "Sat 21 – Sun 22 Nov 2026" (the Info header's dates). */
private fun infoDates(starts: String?, ends: String?): String? {
    val a = starts?.let { runCatching { kotlinx.datetime.LocalDate.parse(it) }.getOrNull() } ?: return null
    val b = ends?.let { runCatching { kotlinx.datetime.LocalDate.parse(it) }.getOrNull() }
    fun day(d: kotlinx.datetime.LocalDate) = d.dayOfWeek.name.take(3).lowercase().replaceFirstChar { it.uppercase() } + " " + d.dayOfMonth
    fun month(d: kotlinx.datetime.LocalDate) = d.month.name.take(3).lowercase().replaceFirstChar { it.uppercase() }
    if (b == null || b == a) return day(a) + " " + month(a) + " " + a.year

    return if (a.month == b.month) day(a) + " – " + day(b) + " " + month(b) + " " + b.year else day(a) + " " + month(a) + " – " + day(b) + " " + month(b) + " " + b.year
}

@Composable
private fun StealList(slug: String) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    var openId by remember { mutableStateOf<Long?>(null) }
    val loader = rememberLoader("steals:$slug") { env.repository.freeSteals(slug) }

    Listing("", loader, "Nothing here yet. Check back soon.", header = {
        Text("Deals help you save on paid things. Free Steals are good WordPress plugins and tools that are already free, picked by the CampBuddy team, from big companies and from people in the community.", style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted))
    }) { steal ->
        // A row on the shelf: logo (or a category icon), name, maker, Featured, chevron. Tapping opens its sheet.
        Card(onClick = { openId = steal.id }) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                StealLogo(steal, 48.dp)
                Column(Modifier.weight(1f)) {
                    Text(steal.name, style = MaterialTheme.typography.titleMedium)
                    Text("by ${steal.maker.orEmpty()}", style = MaterialTheme.typography.bodySmall.copy(fontSize = 12.sp))
                }
                if (steal.featured) FeaturedTag()
                LineIcon("chevron-right", brand.muted, size = 18.dp)
            }
        }
        if (openId == steal.id) StealSheet(steal) { openId = null }
    }
}

@Composable
private fun StealLogo(steal: FreeSteal, size: androidx.compose.ui.unit.Dp) {
    val brand = LocalBrand.current
    Box(Modifier.size(size).background(Color.White, Radii.input).border(1.dp, brand.line, Radii.input).padding(1.dp), contentAlignment = Alignment.Center) {
        RemoteImage(steal.logo, Modifier.size(size - 4.dp)) { LineIcon(steal.icon, brand.primary, size = size / 2) }
    }
}

@Composable
private fun FeaturedTag() {
    val brand = LocalBrand.current
    Text(
        "FEATURED", style = MaterialTheme.typography.labelMedium.copy(color = brand.primaryText, fontWeight = FontWeight.ExtraBold, letterSpacing = 0.48.sp),
        modifier = Modifier.rotate(-3f).background(brand.surface, Radii.input).border(2.dp, brand.primary, Radii.input).padding(horizontal = 7.dp, vertical = 3.dp),
    )
}

/** The Free Steal's sheet: what it does, the category, who made it, and one button. */
@Composable
private fun StealSheet(steal: FreeSteal, onClose: () -> Unit) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    Sheet(
        onClose,
        grab = true,
        head = {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                StealLogo(steal, 60.dp)
                Column(Modifier.weight(1f)) {
                    Text(steal.name, style = MaterialTheme.typography.titleMedium)
                    Text("by ${steal.maker.orEmpty()}", style = MaterialTheme.typography.bodySmall.copy(fontSize = 12.sp))
                }
            }
        },
    ) {
        if (steal.featured || steal.madeHere) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                if (steal.featured) FeaturedTag()
                if (steal.madeHere) Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                    LineIcon("map-pin", brand.success, size = 14.dp)
                    Text("Made by someone attending this WordCamp", style = MaterialTheme.typography.bodySmall.copy(color = brand.success, fontWeight = FontWeight.SemiBold))
                }
            }
        }
        steal.description?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodyMedium) }
        steal.category?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.72.sp)) }
        steal.url?.let { url ->
            PrimaryButton((steal.ctaLabel?.takeIf { it.isNotBlank() } ?: "Get it free") + " ↗", { env.deps.openUrl(url) }, Modifier.fillMaxWidth())
            if (steal.host.isNotBlank()) Text("Opens ${steal.host}", style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
        }
    }
}

// ---- Memories ------------------------------------------------------------------------------------------------------

@Composable
fun MemoriesTab(slug: String, onHome: () -> Unit = {}) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    val eventLoader = rememberLoader("event:$slug") { env.repository.event(slug) }
    val event = (eventLoader.state.value as? LoadState.Ready)?.value

    LazyColumn(Modifier.fillMaxSize(), contentPadding = pagePadding(), verticalArrangement = Arrangement.spacedBy(20.dp)) {
        event?.let { e ->
            item {
                val shape = RoundedCornerShape(brand.radius.dp)
                Card(Modifier.clip(shape).patternBackground(Res.drawable.pattern_event, brand.surface)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(104.dp).background(brand.background, shape).border(1.dp, brand.line, shape), contentAlignment = Alignment.Center) {
                            RemoteImage(e.logo, Modifier.size(96.dp)) { Image(painterResource(Res.drawable.app_icon), contentDescription = null, modifier = Modifier.size(72.dp)) }
                        }
                        Column(Modifier.weight(1f)) {
                            Text("MEMORIES", style = MaterialTheme.typography.labelMedium.copy(color = brand.primaryText, letterSpacing = 0.72.sp), modifier = Modifier.padding(bottom = 4.dp))
                            Text(e.name, style = MaterialTheme.typography.titleLarge.copy(fontSize = 20.sp, lineHeight = 23.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.4).sp))
                            heroDates(e.startsOn, e.endsOn)?.let { Text(it, style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted), modifier = Modifier.padding(top = 4.dp)) }
                        }
                    }
                }
            }
        }
        item { MemoriesCard(slug, withHeading = false, emptyNote = true) }
        item { QuietButton("Back to ${event?.name ?: "the event"}", onHome, Modifier.fillMaxWidth()) }
    }
}

/** The photo album and the talks on WordPress.tv, once the organizers added them (the website's memories-card). */
@Composable
fun MemoriesCard(slug: String, withHeading: Boolean, emptyNote: Boolean = false) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    val state = rememberLoader("memories:$slug") { env.repository.memories(slug) }.state.value
    val memories = (state as? LoadState.Ready)?.value
    val links = listOfNotNull(
        memories?.photos?.let { Triple("camera", "Photo album" to "The official photos. Find yourself in them.", it) },
        memories?.videos?.let { Triple("play", "Speaker sessions on WordPress.tv" to "Missed a talk, or want to watch one again? The recordings are here.", it) },
    )
    if (memories == null) return
    if (links.isEmpty()) {
        if (emptyNote) Card {
            Column {
                Text("Nothing here yet", style = MaterialTheme.typography.titleMedium)
                Text("The photo album and the recorded talks show up here once the organizers share them. Talks usually reach WordPress.tv a few weeks after the event.", style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted), modifier = Modifier.padding(top = 4.dp))
            }
        }
        return
    }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (withHeading) Text("Memories", style = MaterialTheme.typography.headlineSmall)
        links.forEach { (icon, copy, url) ->
            Card(onClick = { env.deps.openUrl(url) }) {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    LineIcon(icon, brand.primary, size = 22.dp)
                    Column(Modifier.weight(1f)) {
                        Text(copy.first, style = MaterialTheme.typography.titleMedium)
                        Text(copy.second, style = MaterialTheme.typography.bodyMedium.copy(color = brand.muted), modifier = Modifier.padding(top = 4.dp))
                    }
                    LineIcon("external", brand.muted, size = 18.dp)
                }
            }
        }
    }
}

private val ROLE_ORDER = listOf("organizer", "speaker", "volunteer", "microsponsor", "sponsor", "media_partner", "table_lead")

private val ROLE_LABELS = mapOf(
    "organizer" to "Organizer", "speaker" to "Speaker", "volunteer" to "Volunteer", "microsponsor" to "Microsponsor", "sponsor" to "Sponsor",
    "media_partner" to "Media Partner", "table_lead" to "Table Lead", "camp_card" to "Camp Card",
)

private val ROLE_FILTER_LABELS = mapOf(
    "organizer" to "Organizers", "speaker" to "Speakers", "volunteer" to "Volunteers", "microsponsor" to "Microsponsors", "sponsor" to "Sponsors",
    "media_partner" to "Media Partners", "table_lead" to "Table Leads",
)

/** One role mark in the website's colours (roster-roles / .role-badge--*). */
@Composable
private fun RoleBadge(role: String) {
    val brand = LocalBrand.current
    val (bg, border, ink) = when (role) {
        "organizer" -> Triple(brand.primary, Color.Transparent, Color.White)
        "speaker" -> Triple(brand.accent, Color.Transparent, brand.ink)
        "volunteer" -> Triple(Color(0xFFE3F3E9), Color(0xFF9FD3B2), Color(0xFF14532D))
        "microsponsor" -> Triple(brand.peach, brand.accent, brand.ink)
        "sponsor" -> Triple(Color(0xFFE8F0FB), Color(0xFFA9C2E8), Color(0xFF1D3A66))
        "media_partner" -> Triple(Color(0xFFF3E8FB), Color(0xFFCFA9E8), Color(0xFF4A1D66))
        "table_lead" -> Triple(Color.White, brand.accent, Color(0xFF7A4B00))
        else -> Triple(Color.White, brand.primary, brand.primary)
    }
    Text(
        ROLE_LABELS[role] ?: role,
        style = MaterialTheme.typography.labelMedium.copy(color = ink),
        modifier = Modifier.background(bg, RoundedCornerShape(50)).border(1.dp, border, RoundedCornerShape(50)).padding(horizontal = 8.dp, vertical = 1.dp),
    )
}

private fun roleCardColors(role: String?, brand: Brand): Pair<Color, Color> = when (role) {
    "organizer" -> Color(0xFFFFF6F3) to brand.primary.copy(alpha = 0.25f)
    "speaker" -> Color(0xFFFFFBEB) to brand.accent.copy(alpha = 0.35f)
    "volunteer" -> Color(0xFFF2FBF6) to Color(0xFF9FD3B2)
    "microsponsor" -> brand.peach.copy(alpha = 0.6f) to brand.accent.copy(alpha = 0.35f)
    "sponsor" -> Color(0xFFF4F8FE) to Color(0xFFA9C2E8)
    "media_partner" -> Color(0xFFFAF5FF) to Color(0xFFCFA9E8)
    "table_lead" -> Color(0xFFFFFDF7) to brand.accent.copy(alpha = 0.45f)
    else -> Color.White to brand.line
}

/**
 * Full details popup when tapping a person card in Explore -> People: shows avatar, roles, speaker
 * session titles, shared Camp Card details, social links, and + Meet action.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun PersonDetailSheet(
    person: club.campbuddy.shared.model.RosterEntry,
    slug: String,
    onClose: () -> Unit,
) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    val cc = person.campCard as? kotlinx.serialization.json.JsonObject
    fun ccStr(k: String) = (cc?.get(k) as? kotlinx.serialization.json.JsonPrimitive)?.content?.takeIf { it.isNotBlank() }
    val ccInterests = (cc?.get("interests") as? kotlinx.serialization.json.JsonArray)
        ?.mapNotNull { (it as? kotlinx.serialization.json.JsonPrimitive)?.content?.takeIf { s -> s.isNotBlank() } }
        .orEmpty()
    val ccQrObj = cc?.get("qr") as? kotlinx.serialization.json.JsonObject
    val ccQrUrl = (ccQrObj?.get("url") as? kotlinx.serialization.json.JsonPrimitive)?.content?.takeIf { it.isNotBlank() }

    Sheet(
        onClose = onClose,
        grab = true,
        head = {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(56.dp).clip(CircleShape).background(brand.peach).border(2.dp, brand.peach, CircleShape), contentAlignment = Alignment.Center) {
                    RemoteImage(person.avatarUrl, Modifier.size(56.dp)) { Image(painterResource(Res.drawable.art_avatar), contentDescription = null, modifier = Modifier.size(56.dp)) }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(person.name, style = MaterialTheme.typography.titleLarge)
                    val roleSubtitle = ccStr("role")?.let { r -> ccStr("company")?.let { "$r · $it" } ?: r }
                        ?: ccStr("company")
                    roleSubtitle?.let { Text(it, style = MaterialTheme.typography.bodySmall.copy(color = brand.muted)) }
                }
            }
        },
        actions = {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                MeetButton(person, slug)
                QuietButton("Close", onClose)
            }
        },
    ) {
        val badges = ROLE_ORDER.filter { it in person.roles } + if (cc != null) listOf("camp_card") else emptyList()
        if (badges.isNotEmpty() || person.openToMeet) {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                badges.forEach { r -> RoleBadge(r) }
                if (person.openToMeet) {
                    Row(
                        Modifier.background(Color(0x1A049395), RoundedCornerShape(50)).padding(horizontal = 8.dp, vertical = 2.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically,
                    ) {
                        LineIcon("hand", Color(0xFF03676A), size = 14.dp)
                        Text("Open to meet", style = MaterialTheme.typography.labelMedium.copy(color = Color(0xFF03676A)))
                    }
                }
            }
        }

        if (person.talks.isNotEmpty()) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("SESSIONS & TALKS", style = MaterialTheme.typography.labelSmall.copy(color = brand.primaryText, fontWeight = FontWeight.Bold, letterSpacing = 0.6.sp))
                person.talks.forEach { talk ->
                    Row(
                        Modifier.fillMaxWidth().clip(Radii.row).background(Color.White).border(1.dp, brand.line, Radii.row).padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        LineIcon("mic", brand.primary, size = 18.dp)
                        Text(talk, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), modifier = Modifier.weight(1f))
                    }
                }
            }
        }

        if (cc != null) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("CAMP CARD", style = MaterialTheme.typography.labelSmall.copy(color = brand.primaryText, fontWeight = FontWeight.Bold, letterSpacing = 0.6.sp))
                Column(
                    Modifier.fillMaxWidth().clip(Radii.row).background(Color.White).border(1.dp, brand.line, Radii.row).padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    ccStr("city")?.let { Text("City: $it", style = MaterialTheme.typography.bodySmall.copy(color = brand.muted)) }
                    ccStr("askMeAbout")?.let { Text("Ask me about: $it", style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium)) }
                    if (ccInterests.isNotEmpty()) {
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            ccInterests.forEach { tag ->
                                Text(
                                    tag,
                                    style = MaterialTheme.typography.labelSmall.copy(color = brand.ink, fontWeight = FontWeight.SemiBold),
                                    modifier = Modifier.background(brand.peach, RoundedCornerShape(50)).padding(horizontal = 8.dp, vertical = 3.dp),
                                )
                            }
                        }
                    }
                    ccQrUrl?.let { url ->
                        ActionButton("Open Camp Card link ↗", filled = false) { env.deps.openUrl(url) }
                    }
                }
            }
        }

        if (person.links.isNotEmpty()) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("LINKS", style = MaterialTheme.typography.labelSmall.copy(color = brand.primaryText, fontWeight = FontWeight.Bold, letterSpacing = 0.6.sp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    person.links.forEach { link ->
                        val label = when (link.type?.lowercase()) {
                            "linkedin" -> "LinkedIn ↗"
                            "twitter", "x" -> "X / Twitter ↗"
                            "wordpress", "wordpressorg" -> "WordPress.org ↗"
                            else -> "Website ↗"
                        }
                        ActionButton(label, filled = false) { env.deps.openUrl(link.url) }
                    }
                }
            }
        }
    }
}
