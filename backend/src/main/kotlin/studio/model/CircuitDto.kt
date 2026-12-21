package studio.model

data class CircuitDto(val qubitCount: Int, val operations: List<GateOperationDto>)
