package club.campbuddy.shared

import club.campbuddy.shared.data.ApiClient
import club.campbuddy.shared.data.AppJson
import io.ktor.client.HttpClient
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.HttpRequestData
import io.ktor.http.HttpMethod
import io.ktor.http.HttpStatusCode
import io.ktor.http.content.OutgoingContent
import io.ktor.http.headersOf
import io.ktor.serialization.kotlinx.json.json
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * "Show my Camp Card on the attendee list" / "Claim my profile" (2 Dec 2026): the share request is a JsonObject
 * with mixed values (a number, an object, a boolean). A JsonObject is also a Map, and sent as a plain value the JSON
 * plugin guessed a Map serializer and threw before anything left the phone, so sharing never worked in the app.
 */
class CardShareRequestTest {
    private fun client(reply: String): Pair<ApiClient, MutableList<HttpRequestData>> {
        val seen = mutableListOf<HttpRequestData>()
        val engine = MockEngine { request ->
            seen += request
            respond(reply, HttpStatusCode.Created, headersOf("Content-Type", "application/json"))
        }
        val http = HttpClient(engine) { install(ContentNegotiation) { json(AppJson) } }
        return ApiClient(baseUrl = "https://campbuddy.test/api/v1", client = http, deviceId = { "0123456789abcdef0123456789abcdef" }) to seen
    }

    private val payload = buildJsonObject {
        put("attendee_roster_id", 12L)
        put("card", buildJsonObject { put("role", "Plugin developer"); put("qr", buildJsonObject { put("type", "website"); put("url", "https://example.com") }) })
        put("consent", true)
    }

    private fun sentBody(request: HttpRequestData): JsonObject {
        val bytes = (request.body as OutgoingContent.ByteArrayContent).bytes()

        return AppJson.parseToJsonElement(bytes.decodeToString()).jsonObject
    }

    @Test
    fun sharingSendsTheCardAndReadsTheSecretBack() = runTest {
        val (api, seen) = client("""{"share_id":"s1","attendee_roster_id":12,"owner_token":"t1"}""")

        val reply = api.shareCard("wc-test", payload)

        assertEquals("s1", reply.shareId)
        assertEquals("t1", reply.ownerToken)
        val request = seen.single()
        assertEquals(HttpMethod.Post, request.method)
        assertEquals("/api/v1/events/wc-test/camp-card-share", request.url.encodedPath)
        assertEquals(payload, sentBody(request))
    }

    @Test
    fun updatingTheSharedCopySendsTheSameShape() = runTest {
        val (api, seen) = client("{}")

        api.updateSharedCard("wc-test", "s1", "t1", payload)

        val request = seen.single()
        assertEquals(HttpMethod.Put, request.method)
        assertEquals("Bearer t1", request.headers["Authorization"])
        assertEquals("Plugin developer", sentBody(request)["card"]!!.jsonObject["role"]!!.jsonPrimitive.content)
    }
}
