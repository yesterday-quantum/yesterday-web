package studio.model

data class GateOperationDto(val gate: String, val qubits: List<Int>, val parameters: Map<String, Double> = emptyMap())
