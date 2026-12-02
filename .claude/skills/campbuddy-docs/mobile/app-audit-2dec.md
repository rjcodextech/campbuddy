# Native app audit + test cases (2 Dec 2026, branch `Design_Skill`)

Owner ne phone ke 4 screenshots bheje the (My Day, Camp Card, Explore, Camp Card form) aur ye kaam bataye:
1. "Claim My Profile" button kaam nahi karta.
2. Explore se "Quests" hatao, baaki tabs refine karo.
3. Camp Card, discovery join ya kahin bhi details bhari hon to baaki jagah khaali fields apne aap bhar jaayein.
4. Website/PWA se milaan karke app mein jo sudhaar chahiye wo lagao.
5. (baad mein) App ko chhoti, medium aur badi har screen ke liye responsive banao.

Freeze rule: popup se confirm hua (2 Dec): sab badlo, auto-fill **website jaisa** (sirf khaali fields), extra fixes chaaron, release APK banana hai.

## 1. Audit: kya mila, kyon, kya kiya

| # | Screen | Type | Kya galat tha | Jad (root cause) | Fix | File |
|---|---|---|---|---|---|---|
| A1 | Camp Card | Function | "Claim My Profile" dabane par kuch hota nahi dikhta | Button sirf `picking = true` karta tha; name picker screen ke **sabse neeche** wale card mein banta tha, scroll nahi hota tha. Card save na ho to bhi picker khulta tha (share fail hota) | Claim: card save hai → neeche "attendee list" box tak scroll + consent + picker. Save nahi hai → form tak scroll + saaf message; Save ke baad picker apne aap khulta hai | `ui/CampCardScreen.kt` |
| A1b | Camp Card | Function | Naam chunne ke baad bhi card attendee list par nahi aata tha ("Couldn't share it right now") | Share request ek `JsonObject` hai; wo `Map` bhi hai, aur `Any` ki tarah bhejne par Ktor ka JSON plugin Map serializer guess karta hai aur alag-alag values (number, object, boolean) par **phone se nikalne se pehle hi** fail ho jaata tha. Native app mein ye share kabhi chala hi nahi tha (Camp Card update bhi) | `ApiClient.write`: JsonObject ko uske apne type (`typeInfo<JsonObject>()`) ke saath bhejna; `CardShareRequestTest` fix ke bina fail, fix ke saath pass | `data/Api.kt` |
| A2 | Camp Card | Function | Attendee-list switch ON karne par (card save nahi) message upar chhupa rehta tha | Message `note` list ke upar dikhta tha | Switch bhi Claim wala raasta leta hai; picker khula ho to switch dabane se band hota hai | same |
| A3 | Camp Card | Function | Picker khaali search se shuru hota tha; "Sunil Kumar Sharma" se "Sunil Sharma" nahi milta tha | Sirf `contains` match | Search card ke naam (ya discovery wale list naam) se shuru; poora naam pehle, phir shared words (`ProfileSync.findName`) | same + `domain/ProfileSync.kt` |
| A4 | Camp Card | UI/sach | "Verified Attendee" badge | CampBuddy kisi ka naam verify nahi karta | "On the attendee list" + naam + "People who tap your name see your Camp Card" | same |
| A5 | Camp Card | UI | Banner 20dp corners, hard-coded rang, jargon copy ("peer discovery waves") | Platform Signs se bahar | Card tier (16), row-tier marker, brand tokens, saaf copy | same |
| A6 | Camp Card | Sach | QR sheet kehti thi "camera se scan karo" | App mein scanner hai hi nahi, sirf link paste | Copy: "phone ke camera app se scan karo, ya link paste karo"; title "Open a shared Camp Card" | same |
| A7 | My Day | UI | "0 Confl / icts" toot raha tha, "1h 50m planned" badge ke neeche ghus raha tha | Left column par `weight` nahi tha, badge text wrap ho raha tha | Left side `weight(1f)`, badge `maxLines = 1` | `ui/MyDay.kt` |
| A8 | My Day | Copy | "1 Conflicts", "bookmarked" | Plural nahi | "1 conflict / 2 conflicts", "4 saved · 1h 50m planned" (website jaisa) | same |
| A9 | My Day | Function/copy | Reminders ON hone par "Change" wahi "Remind me?" sheet kholta tha | Sheet state nahi dekhti thi | ON: "Reminders are on… Turn them off?" (Keep them on / Turn off). OFF: purana sawaal | same |
| A10 | Explore | Function | 6 tiles (Quests bhi), website par 5 | Quests alag bottom tab bhi hai | Quests tile hataya; purane `explore?tab=quests` links Quest tab kholte hain | `ui/MoreTabs.kt`, `ui/EventScreens.kt` |
| A11 | Explore | UI | Tiles 16dp, hard-coded orange border, Deals ka gift icon | Website `.tab-strip--icons` se alag | Row tier (12), selected = peach + 1.5dp brand border, Deals = `tag` icon, `selected` semantics | `ui/MoreTabs.kt` |
| A12 | People | UI | "People you may want to meet" aur "Who's attending" alag size, bina marker | Plain `Text` | Dono `SignHead` (station marker): "Your best matches", "Who's attending" | `ui/People.kt` |
| A13 | People | UI | Join card hard-coded slate rang, alag copy | — | `brand.navy`, website ki copy ("Find people who match your interests") | same |
| A14 | Auto-fill | Function | Camp Card sirf role/WordPress.org seed karta tha; discovery join sirf onboarding se; Contribute kuch nahi; onboarding "Not now" purane jawab mita deta | Website ka `profile-sync.js` app mein aadha tha | `domain/ProfileSync.kt` (website ke same rules) har form mein laga — neeche section 2 | `domain/ProfileSync.kt` + 4 screens |
| A15 | Har screen | Responsive | Tablet/landscape par content poori chaudai mein khinch jaata; Camp Card ~1100dp lamba; chhote phone par 16dp gutter | Koi width handling nahi thi | `ui/Responsive.kt`: Compact (<360dp) / Medium / Expanded (≥600dp); page lists beech mein 720dp column; gutter 12/16/24; Camp Card ki set chaudai (row ka 91.5%, max 400dp); tab bar aur top bars page column mein | `ui/Responsive.kt` + 8 screens |
| A16 | Chhota phone + bada font | Responsive | Explore tiles mein shabd toot-te ("Peopl/e"), tab bar labels kat-te ("Contrib…"), "Active" badge pichak kar khaali jagah, linked banner mein "Unlink" aadhi chaudai le leta, help bar 3 line ka | Fixed font size, badge par `weight` nahi | Tiles + tab bar: ek line, zarurat par chhota font (`TextAutoSize`); discovery card title `weight(1f)`; Unlink words ke neeche; Compact par help bar ek line | `MoreTabs.kt`, `EventScreens.kt`, `People.kt`, `CampCardScreen.kt` |

**Screen sizes (emulator par dekha, 2 Dec):** 320dp + 1.3× font, 411dp phone, 800dp tablet: har tab (Picker, Home, My Day, Quest, Contribute, Explore, Camp Card) sahi; koi crash nahi. App portrait-locked hai, isliye landscape mein bhi portrait hi dikhta hai.

**Abhi nahi badla (design debt, aage ke liye):** "ACTIVE SOCIAL CHANNELS IN QR" aur "INCOMING WAVE" jaise uppercase labels, onboarding ka "Optional · 30 seconds" pill, My Day segment ka slate rang `0xFFE2E8F0`, Quest/Plan ke dark slate cards. Picker par abhi bhi "Move plan from desktop? Sync" card hai; website ne ise 1 Dec ko chhote "Move from another device" button mein badal diya tha (`570044f`) — app parity agla kaam. Emulator par dikha "isn't responding" app ki galti nahi thi: ANR trace mein main thread `AccessibilityManager.addAccessibilityInteractionConnection` mein tha, jo test tool (uiautomator) ke accessibility jodne se hota hai.

## 2. Auto-fill ke rules (website ke `profile-sync.js` jaise)

Kuch bhi server ko nahi jaata; public discovery profile sirf tab badalta hai jab user khud Save dabaaye; jo field bhari hai wo kabhi replace nahi hoti.

| Kahan se | Kahan | Kya |
|---|---|---|
| Onboarding ("Make CampBuddy yours") | Camp Card | Role ← profession, WordPress.org ← username (sirf khaali fields; form mein, Save par hi save) |
| Discovery profile (is event ka) | Camp Card | Naam, role ← profession, WordPress.org (onboarding se pehle) |
| Onboarding | Discovery join | Tags, who to meet, profession, WordPress.org |
| Camp Card | Discovery join | Naam (typed name + search), profession ← role, WordPress.org |
| Camp Card ka attendee-list link | Discovery join | "Pick my name" usi naam par pehle se chuna |
| Discovery ka attendee-list naam | Camp Card claim | Picker usi naam se shuru |
| Camp Card Save | Onboarding jawab | Profession ← role, username ← WordPress.org (khaali card field kuch nahi badalta) |
| Discovery Save | Onboarding jawab | Tags, profession, who to meet, username |
| Onboarding tags | Contribute | Sawaal pehle se chune (developer → Writing code, speaker → Explaining things clearly, …) |
| Camp Card + purane jawab | Onboarding | Sawaal pehle se bhare; "Not now" ab kuch nahi mitata |

## 3. Test cases

### Automated
- `ProfileSyncTest` (11 tests, `bash native-app/build-native.sh test`): website ke `profile-sync.test.mjs` jaise saare cases + naam dhoondhna.
- `CardShareRequestTest` (2 tests): Camp Card share/update request sahi JSON ke saath jaati hai (fix ke bina dono fail).
- **Nateeja (2 Dec, debug 0.0.35–0.0.37):** Kotlin 85/85, JS 448/448, `npm run brand` pass, PHP `NativeKotlinSyncTest` + `AppEventApiTest` 21/21. Emulator walk 30/32: dono bache steps (discovery Join → "Shown as Sunil Sharma.") script ke scroll ki wajah se ruke the, haath se poore kiye aur pass hue. Claim → naam chuno → "On the attendee list" asli server par chala.
- Emulator walk (isolated SQLite server, live site nahi): `walk_audit.py` (Claim, auto-fill, Explore, discovery, My Day, Contribute, purana Quests link) aur `walk_sizes.py` (4 screen sizes × 7 screens). Scripts scratchpad mein the; dobara chalane ka tareeka neeche.

### Manual (phone par)
| ID | Kya karo | Kya hona chahiye |
|---|---|---|
| CC-1 | Naya install → Camp Card → "Claim my profile" (card khaali) | Form tak scroll, "First save your Camp Card…" message dikhe |
| CC-2 | Naam + ek link bharo → Save Camp Card | "Now pick your name…", neeche attendee-list box khule, consent tick dikhe |
| CC-3 | Consent tick karo | "Which name on the list is yours?" search aapke naam se bhara, matches dikhen |
| CC-4 | Apna naam chuno | "Shown on the attendee list as …"; upar banner "On the attendee list" + naam + Unlink |
| CC-5 | Unlink | Banner wapas "Claim your attendee profile", switch off |
| CC-6 | Picker khula ho, switch dabao | Picker band |
| CC-7 | Card par camera icon | "Open a shared Camp Card", copy mein "camera app" |
| AF-1 | Onboarding mein profession + WordPress.org do → Camp Card kholo | Role aur WordPress.org bhare, "Some fields are filled in…" line |
| AF-2 | Camp Card mein role badlo, Save → Explore → People → Join | Profession = card ka role, naam = card ka naam, "Pick my name" + card wala list naam chuna |
| AF-3 | Discovery mein profession badal kar Save → naye event ka Camp Card (khaali) | Role = discovery profession |
| AF-4 | Jo field pehle se bhari hai | Kabhi nahi badalti |
| AF-5 | Onboarding mein Developer + Speaker → Contribute | "Writing code" aur "Explaining things clearly" chune hue, copy batati hai kyon |
| EX-1 | Explore | 5 tiles: People, Sponsors, Deals, Steals, Info; Quests nahi |
| EX-2 | `campbuddy://event/<slug>/explore?tab=quests` | Quest tab khule |
| EX-3 | People (joined) | "Your best matches" aur "Who's attending" marker wali headings |
| MD-1 | 2 overlapping sessions save karo | "2 saved · 1h 30m planned", badge "1 conflict" ek line mein |
| MD-2 | Reminders ON → "Change" | "Reminders are on… Turn them off?" |
| MD-3 | Bade font (Settings → Display size/Font size max) par My Day | Badge aur text kahin nahi tootte |
| RS-1 | Chhota phone (~320dp) + bada font | Koi text kat-ta/overlap nahi, tab bar ke labels poore |
| RS-2 | Tablet portrait / landscape | Content beech mein ek column, Camp Card card-size, tab bar beech mein |

### Emulator par dobara chalana
1. Isolated server: scratchpad mein SQLite DB (`DB_CONNECTION=sqlite`, `LARAVEL_STORAGE_PATH`), `php artisan migrate`, seed script (1 event "WordCamp Demo 2026", 8 sessions, 8 attendees), `php -d zend_extension=opcache -S 127.0.0.1:8099 …/server.php`.
2. Emulator **window ya `-gpu host`** ke saath (headless default software graphics hai, app ANR hota hai).
3. `bash native-app/build-native.sh debug`, `adb install -r`, phir walk scripts.
