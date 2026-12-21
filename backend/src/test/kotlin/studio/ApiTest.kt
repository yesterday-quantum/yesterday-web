package studio

import com.fasterxml.jackson.databind.ObjectMapper
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import io.ktor.server.testing.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test
import studio.model.*
import kotlin.math.PI

class ApiTest {
    private val json = ObjectMapper()
    private val bell = """{"qubitCount":2,"operations":[{"gate":"H","qubits":[0]},{"gate":"CX","qubits":[0,1]}]}"""

    @Test
    fun catalogAndExamples() = testApplication {
        application { studioModule() }
        val gates = client.get("/api/gates")
        assertEquals(HttpStatusCode.OK, gates.status)
        val catalog = json.readTree(gates.bodyAsText())
        assertEquals(21, catalog.size())
        assertEquals("angle", catalog.first { it["id"].asText() == "RX" }["parameters"][0].asText())
        val examples = client.get("/api/examples")
        assertEquals(HttpStatusCode.OK, examples.status)
        assertEquals(3, json.readTree(examples.bodyAsText()).size())
    }

    @Test
    fun bellSimulation() = testApplication {
        application { studioModule() }
        val response = client.post("/api/simulate") {
            contentType(ContentType.Application.Json)
            setBody(bell)
        }
        assertEquals(HttpStatusCode.OK, response.status)
        val states = json.readTree(response.bodyAsText())["states"]
        assertEquals(4, states.size())
        assertEquals(0.5, states[0]["probability"].asDouble(), 1e-12)
        assertEquals(0.5, states[3]["probability"].asDouble(), 1e-12)
        assertEquals("11", states[3]["bits"].asText())
        assertEquals(0.0, states[1]["probability"].asDouble(), 1e-12)
    }

    @Test
    fun samplesAreReproducible() = testApplication {
        application { studioModule() }
        val body = """{"circuit":$bell,"shots":1000,"seed":42}"""
        suspend fun draw() = client.post("/api/sample") {
            contentType(ContentType.Application.Json)
            setBody(body)
        }
        val a = draw()
        val b = draw()
        assertEquals(HttpStatusCode.OK, a.status)
        assertEquals(a.bodyAsText(), b.bodyAsText())
        val counts = json.readTree(a.bodyAsText())["counts"]
        assertEquals(1000, counts.sumOf { it.asInt() })
        assertTrue(counts.fieldNames().asSequence().all { it in setOf("00", "11") })
    }

    @Test
    fun sampleSelectedQubits() = testApplication {
        application { studioModule() }
        val response = client.post("/api/sample") {
            contentType(ContentType.Application.Json)
            setBody("""{"circuit":{"qubitCount":3,"operations":[{"gate":"X","qubits":[0]}]},"shots":10,"seed":1,"qubits":[2,0]}""")
        }
        assertEquals(HttpStatusCode.OK, response.status)
        assertEquals(10, json.readTree(response.bodyAsText())["counts"]["10"].asInt())
    }

    @Test
    fun rejectsInvalidInputs() = testApplication {
        application { studioModule(StudioLimits(maxQubits = 4, maxOperations = 2)) }
        val invalid = listOf(
            """{"qubitCount":5,"operations":[]}""",
            """{"qubitCount":2,"operations":[{"gate":"unknown","qubits":[0]}]}""",
            """{"qubitCount":2,"operations":[{"gate":"CX","qubits":[0,0]}]}""",
            """{"qubitCount":2,"operations":[{"gate":"H","qubits":[2]}]}""",
            """{"qubitCount":2,"operations":[{"gate":"RX","qubits":[0]}]}""",
            """{"qubitCount":2,"operations":[{"gate":"X","qubits":[0,1]}]}""",
            """{"qubitCount":2,"operations":[{"gate":"X","qubits":[null]}]}""",
            """{"qubitCount":2,"operations":[null]}""",
            """{"qubitCount":null,"operations":[]}""",
            """{"qubitCount":2,"operations":[]} {}""",
            "{"
        )
        for (body in invalid) {
            val response = client.post("/api/simulate") {
                contentType(ContentType.Application.Json)
                setBody(body)
            }
            assertEquals(HttpStatusCode.BadRequest, response.status, body)
        }
    }

    @Test
    fun requestLimitAndContentType() = testApplication {
        application { studioModule(StudioLimits(maxRequestBytes = 32)) }
        val big = client.post("/api/simulate") {
            contentType(ContentType.Application.Json)
            setBody(bell)
        }
        assertEquals(HttpStatusCode.PayloadTooLarge, big.status)
        val text = client.post("/api/simulate") { setBody("text") }
        assertEquals(HttpStatusCode.UnsupportedMediaType, text.status)
    }

    @Test
    fun everyGateAndExampleRuns() {
        val registry = GateRegistry()
        val limits = StudioLimits()
        val service = SimulationService(CircuitMapper(registry, limits), limits)
        for (gate in registry.catalog()) {
            val result = service.simulate(CircuitDto(3, listOf(GateOperationDto(
                gate.id, (0 until gate.minQubits).toList(), gate.parameters.associateWith { PI / 2 }
            ))))
            assertEquals(1.0, result.states.sumOf { it.probability }, 1e-12, gate.id)
        }
        val grover = service.simulate(Examples.all.single { it.id == "grover" }.circuit)
        assertEquals(1.0, grover.states.single { it.bits == "11" }.probability, 1e-12)
    }
}
