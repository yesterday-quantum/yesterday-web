package studio

import studio.model.CircuitDto
import to.north.yesterday.circuit.Circuit

class CircuitMapper(private val registry: GateRegistry, private val limits: StudioLimits) {
    fun map(dto: CircuitDto): Circuit {
        require(dto.qubitCount in 1..limits.maxQubits) { "qubitCount must be between 1 and ${limits.maxQubits}" }
        require(dto.operations.size <= limits.maxOperations) { "Too many operations (max ${limits.maxOperations})" }
        val circuit = Circuit(dto.qubitCount)
        dto.operations.forEachIndexed { index, operation ->
            try {
                circuit.add(registry.create(operation), *operation.qubits.toIntArray())
            } catch (e: IllegalArgumentException) {
                throw IllegalArgumentException("Operation $index: ${e.message}", e)
            }
        }
        return circuit
    }
}
