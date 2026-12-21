package studio

import com.fasterxml.jackson.core.JsonProcessingException
import com.fasterxml.jackson.databind.DeserializationFeature
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.KotlinFeature
import com.fasterxml.jackson.module.kotlin.KotlinModule
import io.ktor.http.*
import io.ktor.serialization.jackson.*
import io.ktor.server.application.*
import io.ktor.server.engine.*
import io.ktor.server.netty.*
import io.ktor.server.plugins.contentnegotiation.*
import io.ktor.server.plugins.statuspages.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import io.ktor.utils.io.readRemaining
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.withContext
import kotlinx.io.readByteArray
import studio.model.*

fun main() {
    val host = System.getenv("HOST") ?: "127.0.0.1"
    val port = System.getenv("PORT")?.toInt() ?: 8080
    embeddedServer(Netty, host = host, port = port) {
        studioModule(StudioLimits.fromEnvironment())
    }.start(wait = true)
}

private fun ObjectMapper.configureInput() {
    registerModule(KotlinModule.Builder().enable(KotlinFeature.StrictNullChecks).build())
    enable(DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES)
    enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
    disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)
}

fun Application.studioModule(limits: StudioLimits = StudioLimits()) {
    val mapper = ObjectMapper().apply { configureInput() }
    val registry = GateRegistry()
    val service = SimulationService(CircuitMapper(registry, limits), limits)
    val permits = Semaphore(limits.maxConcurrentSimulations)

    install(ContentNegotiation) { jackson { configureInput() } }
    install(StatusPages) {
        exception<IllegalArgumentException> { call, error ->
            call.respond(HttpStatusCode.BadRequest, ErrorDto(error.message ?: "Invalid input"))
        }
        exception<JsonProcessingException> { call, _ ->
            call.respond(HttpStatusCode.BadRequest, ErrorDto("Invalid JSON or field type"))
        }
    }

    routing {
        route("/api") {
            get("/gates") { call.respond(registry.catalog()) }
            get("/examples") { call.respond(Examples.all) }
            post("/simulate") {
                val request = readJson(call, limits, mapper, CircuitDto::class.java) ?: return@post
                compute(call, permits) { service.simulate(request) }
            }
            post("/sample") {
                val request = readJson(call, limits, mapper, SampleRequest::class.java) ?: return@post
                compute(call, permits) { service.sample(request) }
            }
        }
    }
}

private suspend fun <T : Any> readJson(
    call: ApplicationCall, limits: StudioLimits, mapper: ObjectMapper, type: Class<T>
): T? {
    if (!call.request.contentType().match(ContentType.Application.Json)) {
        call.respond(HttpStatusCode.UnsupportedMediaType, ErrorDto("Use application/json"))
        return null
    }
    val bytes = call.receiveChannel().readRemaining(limits.maxRequestBytes.toLong() + 1).readByteArray()
    if (bytes.size > limits.maxRequestBytes) {
        call.respond(HttpStatusCode.PayloadTooLarge, ErrorDto("Request body too large"))
        return null
    }
    return requireNotNull(mapper.readValue(bytes, type)) { "JSON object required" }
}

private suspend inline fun <reified T : Any> compute(
    call: ApplicationCall, permits: Semaphore, crossinline block: () -> T
) {
    if (!permits.tryAcquire()) {
        call.respond(HttpStatusCode.ServiceUnavailable, ErrorDto("Simulator is busy; retry later"))
        return
    }
    try {
        val result = withContext(Dispatchers.Default) { block() }
        call.respond(result)
    } finally {
        permits.release()
    }
}
