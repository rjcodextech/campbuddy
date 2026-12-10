package club.campbuddy.shared.ui

import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import kotlinx.datetime.TimeZone
import androidx.compose.runtime.saveable.rememberSaveable
import org.jetbrains.compose.resources.painterResource
import kotlinx.coroutines.launch
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.StartOffset
import androidx.compose.animation.core.StartOffsetType
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.offset
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import kotlinx.coroutines.delay
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import campbuddy_native.shared.generated.resources.wordmark
import campbuddy_native.shared.generated.resources.app_icon
import campbuddy_native.shared.generated.resources.Res
import androidx.compose.ui.unit.sp
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.Alignment
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.clickable
import androidx.compose.foundation.border
import androidx.compose.foundation.Image
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.background
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import club.campbuddy.shared.data.Repository
import club.campbuddy.shared.domain.EventClock
import club.campbuddy.shared.model.BannerConfig
import club.campbuddy.shared.model.EventCard
import kotlinx.datetime.LocalDate

@OptIn(ExperimentalLayoutApi::class)
/** The WordCamp picker: what the app is for, the events, and (if switched on) organizer sign-in. */
@Composable
fun PickerScreen(
    repository: Repository,
    banner: BannerConfig?,
    language: String,
    organizerEnabled: Boolean,
    onBanner: (BannerConfig) -> Unit,
    onOpen: (EventCard) -> Unit,
    onFirstTimer: (EventCard) -> Unit,
    onOrganizer: () -> Unit,
) {
    val words = LocalWords.current
    val brand = LocalBrand.current
    val env = LocalEnv.current
    var showOnboarding by remember { mutableStateOf(!env.user.onboardingDone && words.config.onboarding.enabled) }
    val loader = rememberLoader("events") { repository.events() }
    val state by loader.state
    val events = (state as? LoadState.Ready)?.value.orEmpty()
    var picked by rememberSaveable { mutableStateOf<String?>(null) }
    var shownCount by rememberSaveable { mutableStateOf(5) }
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    val staffToken = repository.organizerToken()
    val staffRole = repository.organizerRole() ?: "manager"
    val staffName = repository.organizerName()
    val isStaff = staffToken != null
    val isAdmin = staffRole == "admin"

    Column(Modifier.fillMaxSize().background(brand.background).statusBarsPadding().navigationBarsPadding()) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = pageSide(), vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Image(painterResource(Res.drawable.wordmark), contentDescription = "CampBuddy", modifier = Modifier.height(34.dp))
            if (isStaff) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(50))
                        .background(brand.peach)
                        .border(1.dp, brand.primary.copy(alpha = 0.30f), RoundedCornerShape(50))
                        .clickable(role = Role.Button, onClickLabel = "Staff Area", onClick = onOrganizer)
                        .padding(horizontal = 12.dp, vertical = 7.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    LineIcon(if (isAdmin) "crown" else "briefcase", brand.primary, size = 15.dp)
                    Text(
                        if (isAdmin) "Super Admin" else "Event Manager",
                        style = MaterialTheme.typography.labelMedium.copy(
                            fontWeight = FontWeight.Bold,
                            color = brand.primaryText,
                        ),
                    )
                }
            } else if (organizerEnabled) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(50))
                        .background(brand.peach)
                        .clickable(role = Role.Button, onClickLabel = "Staff Login", onClick = onOrganizer)
                        .padding(horizontal = 12.dp, vertical = 7.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    LineIcon("crown", brand.primary, size = 14.dp)
                    Text(
                        "Staff Sign In",
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold, color = brand.primaryText),
                    )
                }
            }
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(brand.line))

        LazyColumn(
            Modifier.fillMaxSize(), state = listState,
            contentPadding = pagePadding(),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            if (banner != null && !env.user.isBannerDismissed(banner.dismissKey)) {
                item {
                    BannerCard(
                        banner = banner,
                        language = language,
                        onAction = { onBanner(banner) },
                        onDismiss = { env.user.dismissBanner(banner.dismissKey) },
                    )
                }
            }

            if (isStaff) {
                item {
                    val name = staffName?.takeIf { it.isNotBlank() } ?: (if (isAdmin) "Administrator" else "Event Manager")
                    Card {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Box(Modifier.size(38.dp).background(brand.peach, CircleShape), contentAlignment = Alignment.Center) {
                                        LineIcon(if (isAdmin) "crown" else "briefcase", brand.primary, size = 20.dp)
                                    }
                                    Column {
                                        Text(
                                            if (isAdmin) "Super Admin Console" else "Event Manager Hub",
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                        )
                                        Text("Signed in as $name", style = MaterialTheme.typography.bodySmall.copy(color = brand.muted))
                                    }
                                }
                            }
                            Text(
                                if (isAdmin) "Full platform access: manage schedules, announcements, reports, and volunteer roles across all WordCamps."
                                else "Manager access: push real-time schedule delays, moderate attendee reports, and configure venue details for your assigned WordCamps.",
                                style = MaterialTheme.typography.bodyMedium,
                            )
                            PrimaryButton(
                                if (isAdmin) "Open Admin Console →" else "Open Event Manager Hub →",
                                onClick = onOrganizer,
                                modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                            )
                        }
                    }
                }
            }

            val directoryItemIndex = (if (banner != null && !env.user.isBannerDismissed(banner.dismissKey)) 1 else 0) + (if (isStaff) 1 else 0) + 2

            item {
                val leadEvent = (state as? LoadState.Ready)?.value?.firstOrNull()
                val rawTitle = words("picker.title")
                val markRange = remember(rawTitle) {
                    val target = "this WordCamp"
                    val i = rawTitle.indexOf(target, ignoreCase = true)
                    if (i >= 0) i to (i + target.length) else null
                }
                val heroTitle = remember(rawTitle, brand.ink, brand.primaryText) {
                    val mostIdx = rawTitle.indexOf("most", ignoreCase = true)
                    val mostEnd = if (mostIdx >= 0) mostIdx + 4 else -1
                    buildAnnotatedString {
                        append(rawTitle)
                        if (mostIdx >= 0) {
                            addStyle(SpanStyle(background = Color(0xFFFEF3C7), color = brand.ink), mostIdx, mostEnd)
                        }
                        if (markRange != null) {
                            addStyle(SpanStyle(color = brand.primaryText), markRange.first, markRange.second)
                        } else {
                            val splitAt = listOf(". ", "। ").firstNotNullOfOrNull { sep ->
                                val i = rawTitle.indexOf(sep)
                                if (i > 0 && i + sep.length < rawTitle.length) i + sep.length else null
                            }
                            if (splitAt != null) {
                                addStyle(SpanStyle(color = brand.primaryText), splitAt, rawTitle.length)
                            }
                        }
                    }
                }
                var heroLayout by remember { mutableStateOf<TextLayoutResult?>(null) }
                // The stage, as on the website's / (layout/_surfaces.scss .page-stage): one padded panel holding
                // the page head (title, lead, creative subtitle pills) and, docked under it, the Midnight Hall board.
                Column(
                    Modifier
                        .fillMaxWidth()
                        .shadow(2.dp, Radii.sheet, clip = false)
                        .clip(Radii.sheet)
                        .background(Color.White)
                        .brandGlow(brand.primary, brand.accent)
                        .border(1.dp, brand.line, Radii.sheet)
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(
                            heroTitle,
                            onTextLayout = { heroLayout = it },
                            style = MaterialTheme.typography.headlineSmall.copy(
                                fontSize = 24.sp,
                                lineHeight = 30.sp,
                                fontWeight = FontWeight.ExtraBold,
                                letterSpacing = (-0.5).sp,
                                color = brand.ink,
                            ),
                            maxLines = 3,
                            modifier = Modifier.drawBehind {
                                val layout = heroLayout ?: return@drawBehind
                                val range = markRange ?: return@drawBehind
                                if (range.second <= rawTitle.length && range.first < range.second) {
                                    val firstBox = layout.getBoundingBox(range.first)
                                    val lastBox = layout.getBoundingBox(range.second - 1)
                                    val lineStart = layout.getLineForOffset(range.first)
                                    val lineEnd = layout.getLineForOffset(range.second - 1)
                                    if (lineStart == lineEnd) {
                                        val h = 3.5.dp.toPx()
                                        val y = lastBox.bottom - 1.dp.toPx()
                                        drawRoundRect(
                                            brush = Brush.horizontalGradient(listOf(brand.primary, brand.accent)),
                                            topLeft = Offset(firstBox.left, y),
                                            size = Size((lastBox.right - firstBox.left).coerceAtLeast(12f), h),
                                            cornerRadius = CornerRadius(h / 2f, h / 2f),
                                        )
                                    }
                                }
                            },
                        )
                        Text(
                            words("picker.lead"),
                            style = MaterialTheme.typography.bodyMedium.copy(
                                color = brand.muted,
                                lineHeight = 20.sp,
                            ),
                        )
                        // Creative subtitle pills matching website `.page-head__chip`.
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            listOf(
                                "users" to words("picker.free"),
                                "tag" to words("picker.no_signup"),
                                "calendar" to words("picker.works_offline"),
                                "qr-code" to words("picker.pill_camp_card"),
                            ).forEachIndexed { idx, (icon, label) ->
                                CreativeSubtitlePill(icon = icon, label = label, accentIndex = idx)
                            }
                        }
                    }

                    // Midnight Hall Live Dispatch Card (syncs 1:1 with web dispatch-board)
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(brand.navy)
                            .border(1.dp, Color(0xFF2B384E), RoundedCornerShape(16.dp))
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                modifier = Modifier.weight(1f),
                            ) {
                                Box(Modifier.size(8.dp).background(brand.success, CircleShape))
                                Text(
                                    "FEATURED WORDCAMP",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        color = Color(0xFFFBBF24),
                                        fontWeight = FontWeight.Bold,
                                        letterSpacing = 0.8.sp,
                                    ),
                                    maxLines = 1,
                                )
                            }
                            Text(
                                "Works offline",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    color = Color(0xFF6EE7B7),
                                    fontWeight = FontWeight.Bold,
                                ),
                            )
                        }

                        if (leadEvent != null) {
                            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    leadEvent.name,
                                    style = MaterialTheme.typography.titleLarge.copy(
                                        color = Color.White,
                                        fontWeight = FontWeight.ExtraBold,
                                        fontSize = 18.sp,
                                        lineHeight = 22.sp,
                                    ),
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                datesText(leadEvent.startsOn, leadEvent.endsOn)?.let { d ->
                                    Text(d, style = MaterialTheme.typography.bodySmall.copy(color = Color(0xFFCBD5E1)))
                                }
                            }
                        }

                        // Digital Camp Card (QR) stub matching welcome.blade.php
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .clip(Radii.row)
                                .background(Color(0xFF0F172A))
                                .border(1.dp, Color(0xFF334155), Radii.row)
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(
                                Modifier.size(34.dp).clip(Radii.input).background(Color(0xFF1E293B)),
                                contentAlignment = Alignment.Center,
                            ) {
                                LineIcon("qr-code", Color(0xFFFBBF24), size = 18.dp)
                            }
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    "Digital Camp Card (QR)",
                                    style = MaterialTheme.typography.labelLarge.copy(color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp),
                                    maxLines = 1,
                                )
                                Text(
                                    "Meet & swap LinkedIn, site & contacts in one scan",
                                    style = MaterialTheme.typography.bodySmall.copy(color = Color(0xFFCBD5E1), fontSize = 11.5.sp, lineHeight = 15.sp),
                                    maxLines = 2,
                                )
                            }
                            Box(
                                Modifier
                                    .clip(Radii.chip)
                                    .background(Color(0xFF064E3B))
                                    .border(1.dp, Color(0xFF059669), Radii.chip)
                                    .padding(horizontal = 6.dp, vertical = 3.dp),
                            ) {
                                Text(
                                    "100% Free",
                                    style = MaterialTheme.typography.labelSmall.copy(color = Color(0xFF6EE7B7), fontWeight = FontWeight.Bold, fontSize = 10.5.sp),
                                )
                            }
                        }

                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            listOf("picker.pill_people", "picker.pill_reminders", "picker.pill_talks").forEach { pillKey ->
                                Box(
                                    Modifier
                                        .clip(RoundedCornerShape(4.dp))
                                        .background(Color(0xFF0F172A))
                                        .border(1.dp, Color(0xFF334155), RoundedCornerShape(4.dp))
                                        .padding(horizontal = 10.dp, vertical = 5.dp),
                                ) {
                                    Text(
                                        words(pillKey),
                                        style = MaterialTheme.typography.labelSmall.copy(
                                            color = Color(0xFFE2E8F0),
                                            fontWeight = FontWeight.SemiBold,
                                        ),
                                    )
                                }
                            }
                        }

                        if (leadEvent != null) {
                            PrimaryButton(
                                "Open ${leadEvent.shortName?.takeIf { it.isNotBlank() } ?: leadEvent.name} →",
                                { onOpen(leadEvent) },
                                Modifier.fillMaxWidth().heightIn(min = 48.dp),
                            )
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                QuietButton(
                                    "Pick WordCamp ↓",
                                    { scope.launch { listState.animateScrollToItem(directoryItemIndex) } },
                                    Modifier.weight(1f).heightIn(min = 44.dp),
                                )
                                QuietButton(
                                    "First-Timer Guide",
                                    { onFirstTimer(leadEvent) },
                                    Modifier.weight(1f).heightIn(min = 44.dp),
                                )
                            }
                        } else {
                            PrimaryButton(
                                words("picker.choose"),
                                { scope.launch { listState.animateScrollToItem(directoryItemIndex) } },
                                Modifier.fillMaxWidth().heightIn(min = 48.dp),
                            )
                        }
                    }
                }
            }

            item { DesktopSyncCard(events, onOpen) }

            item {
                SignHead(title = "Pick your WordCamp", icon = "map", modifier = Modifier.padding(top = 12.dp), desc = words("picker.subtitle"))
            }

            when (val s = state) {
                LoadState.Loading -> item { Loading() }
                is LoadState.Failed -> item { ErrorState(s.message, loader.reload) }
                is LoadState.Ready -> {
                    if (s.fromCache) item { OfflineNote() }
                    if (s.value.isEmpty()) item { Text(words("picker.empty"), style = MaterialTheme.typography.bodyMedium) }
                    val countries = s.value.mapNotNull { it.country }.distinct().sortedBy { countryName(it) }
                    // Start on the phone's own country when a WordCamp is there (found from the time zone), else on everything.
                    val mine = s.value.firstOrNull { it.country != null && it.timezone == TimeZone.currentSystemDefault().id }?.country
                    val chosen = picked ?: mine ?: "all"
                    val inCountry = if (chosen == "all") s.value else s.value.filter { it.country == chosen }
                    if (countries.size > 1) {
                        item { CountryFilter(countries, s.value, chosen, mine, onPick = { picked = it; shownCount = 5 }) }
                        item {
                            Text(
                                if (chosen == "all") "Showing ${minOf(shownCount, inCountry.size)} of ${inCountry.size} WordCamps"
                                else "Showing ${minOf(shownCount, inCountry.size)} of ${inCountry.size} WordCamps in ${countryName(chosen)}",
                                style = MaterialTheme.typography.bodySmall,
                            )
                        }
                    }
                    items(inCountry.take(shownCount), key = { it.slug }) { event ->
                        EventRow(
                            event = event,
                            openLabel = words("picker.open_event"),
                            featured = event.slug == inCountry.firstOrNull()?.slug,
                            onFirstTimer = { onFirstTimer(event) },
                            onClick = { onOpen(event) },
                        )
                    }
                    if (inCountry.size > shownCount) {
                        item { QuietButton("Load ${minOf(5, inCountry.size - shownCount)} more", { shownCount += 5 }, Modifier.fillMaxWidth()) }
                    }
                }
            }

            if (showOnboarding) {
                item { OnboardingCard(onDone = { showOnboarding = false }) }
            }

            item { InsideCampBuddySection() }

            item { WpsPartnershipCard() }

            item { PickerFaqSection() }

            if (organizerEnabled) {
                item {
                    if (isStaff) {
                        val name = staffName?.takeIf { it.isNotBlank() } ?: (if (isAdmin) "Admin" else "Manager")
                        val roleTitle = if (isAdmin) "Super Admin" else "Event Manager"
                        QuietButton("Signed in: $name ($roleTitle) · Open Staff Hub", onOrganizer, Modifier.fillMaxWidth().padding(top = 8.dp))
                    } else {
                        QuietButton("Event staff: sign in", onOrganizer, Modifier.fillMaxWidth().padding(top = 8.dp))
                    }
                }
            }
            item { PrivacyLinks(Modifier.padding(top = 4.dp), centered = true) }
        }
    }
}

@Composable
private fun EventRow(event: EventCard, openLabel: String, featured: Boolean = false, onFirstTimer: (() -> Unit)? = null, onClick: () -> Unit) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    val shape = RoundedCornerShape(brand.radius.dp)
    val isCached = env.deps.store.get("event:${event.slug}") != null || env.deps.store.get("warm:${event.slug}") != null
    val done = event.completed
    val fill = when {
        isCached && !done -> Color(0xFFECFDF5)
        done -> Color(0xFFFAF9F5)
        else -> Color.White
    }
    val stubBg = when {
        isCached && !done -> Color(0xFFD1FAE5)
        done -> Color(0xFFF1EEE6)
        else -> brand.peach
    }
    val edge = when {
        isCached && !done -> Color(0xFF6EE7B7)
        done -> brand.ink.copy(alpha = 0.08f)
        else -> brand.line
    }
    val divider = if (done) brand.ink.copy(alpha = 0.06f) else brand.line
    val cta = brand.primary
    val photos = event.memories?.photos?.takeIf { it.isNotBlank() }
    val videos = event.memories?.videos?.takeIf { it.isNotBlank() }
    val stubParts = stubDateParts(event.startsOn, event.endsOn)
    val countryLabel = event.country?.let { countryName(it) }

    Column(
        Modifier.fillMaxWidth().clip(shape).background(fill, shape).border(1.dp, edge, shape)
            .clickable(role = Role.Button, onClick = onClick),
    ) {
        // Departure-ticket upper body: date stub on the left, vertical dashed perforation + notches, event info on the right.
        Row(
            Modifier.fillMaxWidth().height(IntrinsicSize.Min)
                .verticalTicketPerforation(atX = 82.dp, line = divider, ground = brand.background),
        ) {
            Column(
                Modifier.width(82.dp).fillMaxHeight().background(stubBg).padding(horizontal = 6.dp, vertical = 14.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically),
            ) {
                if (stubParts != null) {
                    Text(
                        stubParts.month.uppercase(),
                        style = MaterialTheme.typography.labelSmall.copy(
                            color = if (done) brand.muted else brand.primaryText,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.8.sp,
                        ),
                    )
                    Text(
                        stubParts.days,
                        style = MaterialTheme.typography.titleLarge.copy(
                            color = if (done) brand.muted else brand.ink,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 20.sp,
                            lineHeight = 22.sp,
                        ),
                        textAlign = TextAlign.Center,
                    )
                    Text(
                        stubParts.year,
                        style = MaterialTheme.typography.labelSmall.copy(color = brand.muted, fontSize = 10.sp),
                    )
                } else {
                    LineIcon("calendar", if (done) brand.muted else brand.primary, size = 20.dp)
                    Text("TBA", style = MaterialTheme.typography.labelSmall.copy(color = brand.muted, fontWeight = FontWeight.Bold))
                }
                countryLabel?.let { place ->
                    Text(
                        place,
                        style = MaterialTheme.typography.labelSmall.copy(color = brand.muted, fontSize = 10.sp, fontWeight = FontWeight.SemiBold),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 4.dp),
                    )
                }
            }

            Column(
                Modifier.weight(1f).padding(start = 16.dp, end = 14.dp, top = 14.dp, bottom = 14.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(40.dp).background(Color.White, RoundedCornerShape(10.dp)).border(1.dp, brand.line, RoundedCornerShape(10.dp)), contentAlignment = Alignment.Center) {
                        RemoteImage(event.mark ?: event.logo, Modifier.size(32.dp).clip(CircleShape)) {
                            Image(painterResource(Res.drawable.app_icon), contentDescription = null, modifier = Modifier.size(28.dp))
                        }
                    }
                    Text(
                        event.name,
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        modifier = Modifier.weight(1f),
                    )
                }
                event.venue?.takeIf { it.isNotBlank() }?.let { venue ->
                    Row(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
                        LineIcon("map-pin", brand.muted, size = 13.dp)
                        Text(
                            venue,
                            style = MaterialTheme.typography.bodySmall.copy(color = brand.muted),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
                if (done) {
                    Row(
                        Modifier.padding(top = 2.dp).background(brand.ink.copy(alpha = 0.05f), RoundedCornerShape(50))
                            .border(1.dp, brand.ink.copy(alpha = 0.07f), RoundedCornerShape(50)).padding(horizontal = 10.dp, vertical = 3.dp),
                        horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically,
                    ) {
                        LineIcon("party", brand.primary, size = 13.dp)
                        Text("Completed", style = MaterialTheme.typography.labelMedium.copy(color = brand.muted, fontWeight = FontWeight.SemiBold))
                    }
                }
            }
        }
        // Horizontal tear line before the ticket's action stub.
        Box(Modifier.fillMaxWidth().height(1.dp).ticketPerforation(atY = 0.5.dp, line = divider, ground = brand.background))
        if (featured && onFirstTimer != null && !done) {
            Row(Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier.weight(1f).heightIn(min = 40.dp).clip(RoundedCornerShape(50)).background(Color.White)
                        .border(1.dp, brand.accent.copy(alpha = 0.45f), RoundedCornerShape(50))
                        .clickable(role = Role.Button, onClick = onFirstTimer).padding(horizontal = 10.dp, vertical = 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text("First-Timer Guide", style = MaterialTheme.typography.labelLarge.copy(color = brand.primaryText, fontSize = 12.sp), maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Box(
                    Modifier.weight(1f).heightIn(min = 40.dp).clip(RoundedCornerShape(50)).background(brand.primary)
                        .clickable(role = Role.Button, onClick = onClick).padding(horizontal = 10.dp, vertical = 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text("Open Event →", style = MaterialTheme.typography.labelLarge.copy(color = Color.White, fontSize = 12.sp), maxLines = 1)
                }
            }
        } else {
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(openLabel, style = MaterialTheme.typography.labelLarge.copy(color = cta))
                Text("Explore →", style = MaterialTheme.typography.labelMedium.copy(color = brand.ink, fontWeight = FontWeight.Bold))
            }
        }

        // Photos and recorded talks on WordPress.tv (EventMemories)
        if (photos != null || videos != null) {
            Box(Modifier.fillMaxWidth().height(1.dp).background(divider))
            Row(
                Modifier.fillMaxWidth().background(Color(0xD9F8FAFC)),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (photos != null) {
                    Row(
                        Modifier.weight(1f).heightIn(min = 44.dp).clickable(role = Role.Button) { env.deps.openUrl(photos) }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        LineIcon("camera", cta, size = 16.dp)
                        Text("  Photos", style = MaterialTheme.typography.labelLarge.copy(color = cta, fontWeight = FontWeight.Bold))
                    }
                }
                if (photos != null && videos != null) {
                    Box(Modifier.width(1.dp).height(24.dp).background(divider))
                }
                if (videos != null) {
                    Row(
                        Modifier.weight(1f).heightIn(min = 44.dp).clickable(role = Role.Button) { env.deps.openUrl(videos) }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        LineIcon("play", cta, size = 16.dp)
                        Text("  Talks on WordPress.tv", style = MaterialTheme.typography.labelLarge.copy(color = cta, fontWeight = FontWeight.Bold))
                    }
                }
            }
        }

        if (done) {
            val scope = androidx.compose.runtime.rememberCoroutineScope()
            var busy by remember { mutableStateOf(false) }
            var said by remember { mutableStateOf<String?>(null) }
            Row(
                Modifier.fillMaxWidth().background(cta).clickable(role = Role.Button) {
                    if (!busy) scope.launch { busy = true; said = saveMyDay(env, event.slug); busy = false }
                }.padding(horizontal = 16.dp, vertical = 14.dp),
                horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
            ) {
                LineIcon("download", Color.White, size = 16.dp)
                Text(if (busy) "  Making your PDF…" else "  Save your WordCamp Data", style = MaterialTheme.typography.labelLarge.copy(color = Color.White, fontWeight = FontWeight.Bold))
            }
            said?.let { Text(it, style = MaterialTheme.typography.bodySmall.copy(color = cta), modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) }
        }
    }
}

private data class StubDateParts(val month: String, val days: String, val year: String)

private fun stubDateParts(starts: String?, ends: String?): StubDateParts? {
    val a = starts?.let { runCatching { LocalDate.parse(it) }.getOrNull() } ?: return null
    val b = ends?.let { runCatching { LocalDate.parse(it) }.getOrNull() } ?: a
    val monthA = a.month.name.take(3)
    val monthB = b.month.name.take(3)
    val month = if (a.month == b.month) monthA else "$monthA–$monthB"
    val days = if (a == b) "${a.dayOfMonth}" else "${a.dayOfMonth}–${b.dayOfMonth}"
    val year = if (a.year == b.year) "${a.year}" else "${a.year}–${b.year.toString().takeLast(2)}"
    return StubDateParts(month, days, year)
}

internal fun datesText(starts: String?, ends: String?): String? {
    val a = starts?.let { runCatching { LocalDate.parse(it) }.getOrNull() } ?: return null
    val b = ends?.let { runCatching { LocalDate.parse(it) }.getOrNull() }

    return if (b == null || b == a) EventClock.dayLabel(a) + " " + a.year else EventClock.dayLabel(a) + " – " + EventClock.dayLabel(b) + " " + b.year
}

/**
 * Active country tab on the left + WordCamp country filter dropdown on the right, properly aligned
 * left and right in one bar.
 */
@Composable
private fun CountryFilter(
    countries: List<String>,
    events: List<EventCard>,
    chosen: String,
    detectedCountry: String?,
    onPick: (String) -> Unit,
) {
    val brand = LocalBrand.current
    val pill = RoundedCornerShape(50)
    var dropdownOpen by remember { mutableStateOf(false) }

    val tabCountry = if (chosen != "all") chosen else detectedCountry ?: countries.firstOrNull()
    val tabSelected = tabCountry != null && chosen == tabCountry

    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // Left side: Active Country Tab
        Row(
            Modifier.weight(1f).padding(end = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (tabCountry != null) {
                val count = events.count { it.country == tabCountry }
                Row(
                    Modifier
                        .heightIn(min = 40.dp)
                        .clip(pill)
                        .background(if (tabSelected) brand.ink else Color.White, pill)
                        .border(1.dp, if (tabSelected) brand.ink else brand.line, pill)
                        .clickable(role = Role.Tab) { onPick(if (tabSelected) "all" else tabCountry) }
                        .padding(horizontal = 12.dp, vertical = 7.dp),
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    LineIcon("map-pin", if (tabSelected) Color.White else brand.primaryText, size = 14.dp)
                    Text(
                        "${countryName(tabCountry)} ($count)",
                        style = MaterialTheme.typography.labelMedium.copy(
                            color = if (tabSelected) Color.White else brand.ink,
                            fontWeight = FontWeight.Bold,
                        ),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            if (chosen == "all" || tabCountry == null) {
                val allOn = chosen == "all"
                Row(
                    Modifier
                        .heightIn(min = 40.dp)
                        .clip(pill)
                        .background(if (allOn) brand.ink else Color.White, pill)
                        .border(1.dp, if (allOn) brand.ink else brand.line, pill)
                        .clickable(role = Role.Tab) { onPick("all") }
                        .padding(horizontal = 12.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        "All (${events.size})",
                        style = MaterialTheme.typography.labelMedium.copy(
                            color = if (allOn) Color.White else brand.ink,
                            fontWeight = FontWeight.Bold,
                        ),
                        maxLines = 1,
                    )
                }
            }
        }

        // Right side: WordCamp country filter dropdown
        Box {
            val dropLabel = if (chosen == "all") "All countries" else countryName(chosen)
            Row(
                Modifier
                    .heightIn(min = 40.dp)
                    .clip(Radii.input)
                    .background(Color.White, Radii.input)
                    .border(1.5.dp, if (chosen != "all") brand.primary else brand.line, Radii.input)
                    .clickable(role = Role.DropdownList) { dropdownOpen = true }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                LineIcon("filter", if (chosen != "all") brand.primary else brand.muted, size = 14.dp)
                Text(
                    dropLabel,
                    style = MaterialTheme.typography.labelMedium.copy(color = brand.ink, fontWeight = FontWeight.Bold),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                LineIcon("chevron", brand.muted, size = 14.dp)
            }
            DropdownMenu(
                expanded = dropdownOpen,
                onDismissRequest = { dropdownOpen = false },
                modifier = Modifier.background(Color.White),
            ) {
                DropdownMenuItem(
                    text = {
                        Text(
                            "All WordCamps (${events.size})",
                            style = MaterialTheme.typography.bodyMedium.copy(
                                fontWeight = if (chosen == "all") FontWeight.Bold else FontWeight.Normal,
                                color = if (chosen == "all") brand.primaryText else brand.ink,
                            ),
                        )
                    },
                    onClick = { onPick("all"); dropdownOpen = false },
                )
                countries.forEach { c ->
                    val count = events.count { it.country == c }
                    val isSelected = chosen == c
                    DropdownMenuItem(
                        text = {
                            Text(
                                "${countryName(c)} ($count)",
                                style = MaterialTheme.typography.bodyMedium.copy(
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                    color = if (isSelected) brand.primaryText else brand.ink,
                                ),
                            )
                        },
                        onClick = { onPick(c); dropdownOpen = false },
                    )
                }
            }
        }
    }
}

@Composable
private fun DesktopSyncCard(events: List<EventCard>, onOpenEvent: (EventCard) -> Unit) {
    val env = LocalEnv.current
    val brand = LocalBrand.current
    var isExpanded by rememberSaveable { mutableStateOf(false) }
    var eventMenuOpen by remember { mutableStateOf(false) }
    var selectedSlug by rememberSaveable(events.firstOrNull()?.slug) { mutableStateOf(events.firstOrNull()?.slug.orEmpty()) }
    var search by rememberSaveable(selectedSlug) { mutableStateOf("") }
    var roster by remember(selectedSlug) { mutableStateOf<List<club.campbuddy.shared.model.RosterEntry>>(emptyList()) }
    var linkedRosterIds by remember(selectedSlug) { mutableStateOf<Set<Long>>(emptySet()) }
    var loadingRoster by remember(selectedSlug) { mutableStateOf(false) }
    var loadError by remember(selectedSlug) { mutableStateOf<String?>(null) }
    var transferTarget by remember { mutableStateOf<club.campbuddy.shared.model.RosterEntry?>(null) }
    var movedNote by remember { mutableStateOf<String?>(null) }

    val selectedEvent = events.firstOrNull { it.slug == selectedSlug } ?: events.firstOrNull()

    LaunchedEffect(isExpanded, selectedEvent?.slug) {
        val ev = selectedEvent ?: return@LaunchedEffect
        if (!isExpanded) return@LaunchedEffect
        loadingRoster = true
        loadError = null
        runCatching {
            val r = env.repository.roster(ev.slug).value
            val d = env.repository.discovery(ev.slug).value
            roster = r
            linkedRosterIds = d.mapNotNull { it.rosterId }.toSet()
        }.onFailure {
            loadError = "Couldn't load the attendee list right now. Check your connection."
        }
        loadingRoster = false
    }

    transferTarget?.let { target ->
        val ev = selectedEvent
        if (ev != null) {
            DeviceTransferRequestSheet(
                slug = ev.slug,
                eventId = ev.id,
                eventName = ev.name,
                entry = target,
                onMoved = {
                    transferTarget = null
                    isExpanded = false
                    movedNote = "Everything for ${ev.name} moved to this phone ✓"
                },
                onClose = { transferTarget = null },
            )
        }
    }

    Card {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        Modifier.size(38.dp).background(brand.peach, RoundedCornerShape(12.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        LineIcon("refresh", brand.primary, size = 18.dp)
                    }
                    Column {
                        Text(
                            "Move plan from desktop?",
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold, fontSize = 14.sp),
                        )
                        Text(
                            "Bring your schedule, Camp Card & matches here",
                            style = MaterialTheme.typography.bodySmall.copy(color = brand.muted, fontSize = 12.sp),
                        )
                    }
                }
                Box(
                    Modifier
                        .clip(RoundedCornerShape(50))
                        .background(if (isExpanded) brand.peach else brand.ink)
                        .clickable(role = Role.Button) { isExpanded = !isExpanded }
                        .padding(horizontal = 16.dp, vertical = 8.dp),
                ) {
                    Text(
                        if (isExpanded) "Close" else "Move",
                        style = MaterialTheme.typography.labelMedium.copy(color = if (isExpanded) brand.primaryText else Color.White, fontWeight = FontWeight.Bold),
                    )
                }
            }

            movedNote?.let { msg ->
                Text(msg, style = MaterialTheme.typography.bodySmall.copy(color = brand.success, fontWeight = FontWeight.SemiBold))
                selectedEvent?.let { ev ->
                    PrimaryButton("Open ${ev.shortName ?: ev.name} →", { onOpenEvent(ev) }, Modifier.fillMaxWidth())
                }
            }

            if (isExpanded) {
                Text(
                    "Set up CampBuddy on your laptop or another phone? Pick your WordCamp and your linked name below to get a 6-digit code, then enter it on your other device.",
                    style = MaterialTheme.typography.bodySmall.copy(color = brand.muted),
                )

                if (events.isNotEmpty()) {
                    Box {
                        Row(
                            Modifier.fillMaxWidth().clip(Radii.input).background(Color.White).border(1.dp, brand.line, Radii.input)
                                .clickable(role = Role.DropdownList) { eventMenuOpen = true }.padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                selectedEvent?.name ?: "Select WordCamp",
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f),
                            )
                            LineIcon("chevron", brand.muted, size = 16.dp)
                        }
                        DropdownMenu(expanded = eventMenuOpen, onDismissRequest = { eventMenuOpen = false }, modifier = Modifier.background(Color.White)) {
                            events.forEach { ev ->
                                DropdownMenuItem(
                                    text = { Text(ev.name, style = MaterialTheme.typography.bodyMedium) },
                                    onClick = { selectedSlug = ev.slug; search = ""; eventMenuOpen = false },
                                )
                            }
                        }
                    }

                    SearchField(search, "Search your name on the attendee list…") { search = it }

                    when {
                        loadingRoster -> Loading()
                        loadError != null -> Text(loadError!!, style = MaterialTheme.typography.bodySmall.copy(color = brand.danger))
                        else -> {
                            val linkedPeople = roster.filter { it.id in linkedRosterIds }
                            val matches = (if (search.isBlank()) linkedPeople else roster.filter { it.name.contains(search, ignoreCase = true) })
                                .sortedByDescending { it.id in linkedRosterIds }
                                .take(5)
                            if (matches.isEmpty()) {
                                Text(
                                    if (search.isBlank()) "No profile is linked on another device yet for this event, or search your name above."
                                    else "No matching name found. Check your spelling or open the WordCamp directly.",
                                    style = MaterialTheme.typography.bodySmall.copy(color = brand.muted),
                                )
                            } else {
                                matches.forEach { person ->
                                    val isLinked = person.id in linkedRosterIds
                                    Row(
                                        Modifier.fillMaxWidth().clip(Radii.row).background(brand.surface).border(1.dp, brand.line, Radii.row)
                                            .clickable(enabled = isLinked, role = Role.Button) { transferTarget = person }
                                            .padding(horizontal = 12.dp, vertical = 10.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Column(Modifier.weight(1f)) {
                                            Text(person.name, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold))
                                            Text(
                                                if (isLinked) "Linked on another device" else "Not linked yet (join inside event)",
                                                style = MaterialTheme.typography.bodySmall.copy(color = if (isLinked) brand.primaryText else brand.muted, fontSize = 11.sp),
                                            )
                                        }
                                        if (isLinked) {
                                            Text("Bring here →", style = MaterialTheme.typography.labelMedium.copy(color = brand.primaryText, fontWeight = FontWeight.Bold))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

private data class PickerTool(val station: String, val icon: String, val title: String, val hook: String, val desc: String)

private val PICKER_TOOLS = listOf(
    PickerTool("Guide", "book-open", "First-Timer Guide", "First WordCamp? Walk in feeling like a regular.", "Pick up WordCamp lingo, easy hallway icebreakers, and student tips in a 5-minute read."),
    PickerTool("Schedule", "calendar", "Personal Day Plan", "Catch every talk you care about without clock-watching.", "Star sessions across parallel rooms, see what is live right now, and get a 10-minute alert."),
    PickerTool("People", "users", "Meet New People", "Meet people you actually want to talk to.", "Find attendees who share your goals or skills and send a private wave — connect only when both say yes."),
    PickerTool("Camp Card", "camera", "Digital Camp Card", "Swap contacts in one scan — never run out of cards.", "Share your LinkedIn, WordPress.org profile, and website straight from your screen with seven card styles."),
    PickerTool("Contribute", "wrench", "Contributor Day", "Make your first WordPress contribution — no coding needed.", "Answer two quick prompts to find the right table for your skills, from design and docs to testing."),
    PickerTool("Offline", "zap", "Works Without Wi-Fi", "Crowded hall Wi-Fi drops? Your day keeps moving.", "Open your event once and keep your schedule, guide, and Camp Card ready with zero login."),
    PickerTool("Memories", "download", "Post-Event Keepsake", "Keep the talks, people, and photos long after camp ends.", "Save your attended sessions, swapped contacts, and notes as a single PDF alongside photos and videos."),
    PickerTool("Deals & Info", "heart", "Talks, Deals & Perks", "Everything you need — straight from the official WordCamp.", "Grab attendee-only sponsor deals, curated free WordPress tools, and fresh speaker and room info."),
    PickerTool("Live Alerts", "clock", "Live Schedule Updates", "Hall running 20 minutes behind? Know before you walk over.", "When organizers shift a session time or post an urgent notice, your day plan updates on your phone."),
)

@Composable
private fun InsideCampBuddySection() {
    val brand = LocalBrand.current
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        SignHead(
            title = "Inside CampBuddy",
            icon = "compass",
            modifier = Modifier.padding(top = 8.dp),
            desc = "Everything to help you meet people, catch the right talks, grab deals, and enjoy WordCamp — free, offline-ready.",
        )
        LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp), contentPadding = PaddingValues(horizontal = 2.dp)) {
            items(PICKER_TOOLS) { tool ->
                Column(
                    Modifier
                        .width(260.dp)
                        .clip(Radii.card)
                        .background(Color.White, Radii.card)
                        .border(1.dp, brand.line, Radii.card)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            Modifier.size(32.dp).clip(Radii.input).background(brand.peach),
                            contentAlignment = Alignment.Center,
                        ) {
                            LineIcon(tool.icon, brand.primaryText, size = 16.dp)
                        }
                        Text(
                            tool.station.uppercase(),
                            style = MaterialTheme.typography.labelSmall.copy(color = brand.primaryText, fontWeight = FontWeight.Bold, letterSpacing = 0.6.sp),
                        )
                    }
                    Text(tool.title, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.ExtraBold))
                    Text(tool.hook, style = MaterialTheme.typography.bodySmall.copy(color = brand.ink, fontWeight = FontWeight.SemiBold))
                    Text(tool.desc, style = MaterialTheme.typography.bodySmall.copy(color = brand.muted))
                }
            }
        }
    }
}

@Composable
private fun WpsPartnershipCard() {
    val brand = LocalBrand.current
    val env = LocalEnv.current
    Column(
        Modifier
            .fillMaxWidth()
            .clip(Radii.card)
            .background(brand.navy, Radii.card)
            .border(1.dp, Color(0xFF2B384E), Radii.card)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(8.dp).background(brand.success, CircleShape))
            Text("FREE COMMUNITY PROJECT", style = MaterialTheme.typography.labelSmall.copy(color = Color(0xFF6EE7B7), fontWeight = FontWeight.Bold, letterSpacing = 0.7.sp))
        }
        Text(
            "CampBuddy × WPSimplified",
            style = MaterialTheme.typography.titleLarge.copy(color = Color.White, fontWeight = FontWeight.ExtraBold),
        )
        Text(
            "Built so every WordCamp attendee — first-timer or regular — gets more out of the day without sign-ups, ads, or shaky hall Wi-Fi.",
            style = MaterialTheme.typography.bodySmall.copy(color = Color(0xFFCBD5E1)),
        )
        Row(
            Modifier.clickable(role = Role.Button) { env.deps.openUrl("https://wpsimplified.in") },
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("wpsimplified.in →", style = MaterialTheme.typography.labelMedium.copy(color = Color(0xFFFBBF24), fontWeight = FontWeight.Bold))
        }
    }
}

private val PICKER_FAQ = listOf(
    "What is CampBuddy?" to "A free companion app that helps you make the most out of WordCamp — meet people who share your interests, grab sponsor deals and free tools, plan your talks, and swap contacts with a QR Camp Card.",
    "Is it free?" to "Yes. No ads, nothing to pay for.",
    "Where does the schedule come from?" to "From each WordCamp's own website, refreshed through the day. The WordCamp website always has the final word.",
    "I'm a student. Is this for me?" to "Yes. Pick \"Student\" when you set up, and read the student tips in the First-Timer Guide.",
    "What happens to what I type in?" to "It stays on your phone. Only what you choose to share in attendee discovery is shown to other attendees, and you can leave any time.",
    "Does it work with bad wifi?" to "Yes. Pages and events you've opened keep working offline.",
)

@Composable
private fun PickerFaqSection() {
    val brand = LocalBrand.current
    var openIndex by rememberSaveable { mutableStateOf<Int?>(null) }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        SignHead(
            title = "Quick answers",
            icon = "help-circle",
            modifier = Modifier.padding(top = 8.dp),
            desc = "Everything you might want to know before opening your WordCamp.",
        )
        PICKER_FAQ.forEachIndexed { idx, (q, a) ->
            val open = openIndex == idx
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(Radii.row)
                    .background(Color.White, Radii.row)
                    .border(1.dp, brand.line, Radii.row)
                    .clickable(role = Role.Button) { openIndex = if (open) null else idx }
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text(q, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold, color = brand.ink), modifier = Modifier.weight(1f).padding(end = 8.dp))
                    Text(if (open) "−" else "+", style = MaterialTheme.typography.titleMedium.copy(color = brand.primaryText, fontWeight = FontWeight.Bold))
                }
                if (open) {
                    Text(a, style = MaterialTheme.typography.bodySmall.copy(color = brand.muted))
                }
            }
        }
    }
}

private val COUNTRY_NAMES = mapOf(
    "IN" to "India", "US" to "United States", "GB" to "United Kingdom", "CA" to "Canada", "DE" to "Germany", "FR" to "France", "NL" to "Netherlands",
    "ZA" to "South Africa", "PK" to "Pakistan", "BG" to "Bulgaria", "AU" to "Australia", "SG" to "Singapore", "JP" to "Japan", "AE" to "United Arab Emirates",
    "ES" to "Spain", "IT" to "Italy", "BR" to "Brazil", "MX" to "Mexico", "NG" to "Nigeria", "KE" to "Kenya", "ID" to "Indonesia", "PH" to "Philippines",
    "MY" to "Malaysia", "TH" to "Thailand", "LK" to "Sri Lanka", "NP" to "Nepal", "BD" to "Bangladesh", "PT" to "Portugal", "PL" to "Poland", "CH" to "Switzerland",
    "SE" to "Sweden", "NO" to "Norway", "DK" to "Denmark", "FI" to "Finland", "IE" to "Ireland", "AT" to "Austria", "BE" to "Belgium", "GR" to "Greece",
    "TR" to "Turkey", "EG" to "Egypt", "NZ" to "New Zealand", "KR" to "South Korea", "CN" to "China", "HK" to "Hong Kong", "AR" to "Argentina", "CO" to "Colombia", "CL" to "Chile",
)

private fun countryName(code: String): String = COUNTRY_NAMES[code] ?: code
