package club.campbuddy.shared.ui

import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.max

/**
 * How wide the screen is, in three steps:
 *  - Compact: small phones (under 360dp, or a normal phone with very large display size);
 *  - Medium: everyday phones (360–599dp);
 *  - Expanded: tablets, foldables opened up and phones on their side (600dp and up).
 */
enum class WidthClass { Compact, Medium, Expanded }

/** The width of the screen the app is drawn in (set once at the top, in [ProvideWindowWidth]). */
val LocalWindowWidth = compositionLocalOf { 400.dp }

/**
 * The page measures, like the website's container: on a phone the content runs edge to edge inside a gutter;
 * on a tablet or a phone on its side it stays a readable column in the middle instead of stretching across.
 */
object Page {
    /** The widest a page's column gets (cards, forms, lists). */
    val MaxContent = 720.dp

    /** The widest one Camp Card is drawn (its 3:5 face would otherwise fill a tablet from top to bottom). */
    val MaxCampCard = 400.dp

    fun widthClass(width: Dp): WidthClass = when {
        width < 360.dp -> WidthClass.Compact
        width < 600.dp -> WidthClass.Medium
        else -> WidthClass.Expanded
    }

    /** The space on each side of a page: tighter on a small phone, roomier on a tablet. */
    fun gutter(width: Dp): Dp = when (widthClass(width)) {
        WidthClass.Compact -> 12.dp
        WidthClass.Medium -> 16.dp
        WidthClass.Expanded -> 24.dp
    }

    /** The side padding that keeps the content inside [MaxContent] and centred, never less than the gutter. */
    fun side(width: Dp): Dp = max(gutter(width), (width - MaxContent) / 2)
}

/** Measures the screen once and hands its width to every screen below (dialogs and sheets included). */
@Composable
fun ProvideWindowWidth(content: @Composable () -> Unit) {
    BoxWithConstraints(Modifier.fillMaxSize()) {
        CompositionLocalProvider(LocalWindowWidth provides maxWidth) { content() }
    }
}

@Composable
fun widthClass(): WidthClass = Page.widthClass(LocalWindowWidth.current)

/** This screen's gutter (12 / 16 / 24dp). */
@Composable
fun pageGutter(): Dp = Page.gutter(LocalWindowWidth.current)

/** The side space of a page here: the gutter on a phone, more on a wide screen so the content stays a centred column. */
@Composable
fun pageSide(): Dp = Page.side(LocalWindowWidth.current)

/** A scrolling page's padding: the gutter on a phone, a centred column of [Page.MaxContent] on a wide screen. */
@Composable
fun pagePadding(top: Dp = 16.dp, bottom: Dp = 16.dp): PaddingValues {
    val side = Page.side(LocalWindowWidth.current)

    return PaddingValues(start = side, end = side, top = top, bottom = bottom)
}

/** A non-scrolling block (a header, a bar's row) kept to the page column and centred on a wide screen. */
fun Modifier.pageColumn(extra: Dp = 0.dp): Modifier =
    this.fillMaxWidth().wrapContentWidth(Alignment.CenterHorizontally).widthIn(max = Page.MaxContent + extra)
