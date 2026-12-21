package studio

import studio.model.*

object Examples {
    private fun op(gate: String, vararg qubits: Int) = GateOperationDto(gate, qubits.toList())

    val all = listOf(
        ExampleDto("bell", "Bell state", CircuitDto(2, listOf(op("H", 0), op("CX", 0, 1)))),
        ExampleDto("ghz", "GHZ state", CircuitDto(3, listOf(op("H", 0), op("CX", 0, 1), op("CX", 1, 2)))),
        ExampleDto("grover", "Grover search (11)", CircuitDto(2, listOf(
            op("H", 0), op("H", 1), op("CZ", 0, 1),
            op("H", 0), op("H", 1), op("X", 0), op("X", 1),
            op("CZ", 0, 1), op("X", 0), op("X", 1), op("H", 0), op("H", 1)
        )))
    )
}
