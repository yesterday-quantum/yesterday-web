package studio.model

data class SampleRequest(val circuit: CircuitDto, val shots: Int = 1000, val seed: Int? = null, val qubits: List<Int>? = null)
