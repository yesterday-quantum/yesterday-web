package studio.model

data class SampleDto(val qubitCount: Int, val qubits: List<Int>, val shots: Int, val seed: Int, val counts: Map<String, Int>)
