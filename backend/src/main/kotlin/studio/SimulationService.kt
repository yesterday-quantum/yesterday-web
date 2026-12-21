package studio

import kotlin.random.Random
import studio.model.*
import to.north.yesterday.simulator.StateVectorSimulator

class SimulationService(private val mapper: CircuitMapper, private val limits: StudioLimits) {
    private val simulator = StateVectorSimulator()

    fun simulate(circuit: CircuitDto): SimulationDto {
        val result = simulator.run(mapper.map(circuit))
        return SimulationDto(result.qubitCount, result.states().map {
            BasisStateDto(it.index, it.bits, ComplexDto(it.amplitude.real, it.amplitude.imaginary), it.probability)
        })
    }

    fun sample(request: SampleRequest): SampleDto {
        require(request.shots in 1..limits.maxShots) { "shots must be between 1 and ${limits.maxShots}" }
        val circuit = mapper.map(request.circuit)
        val qubits = request.qubits ?: (0 until circuit.qubitCount).toList()
        require(qubits.isNotEmpty() && qubits.distinct().size == qubits.size &&
            qubits.all { it in 0 until circuit.qubitCount }) { "Invalid measurement qubits" }
        val seed = request.seed ?: Random.nextInt()
        val result = simulator.run(circuit)
        return SampleDto(circuit.qubitCount, qubits, request.shots, seed,
            result.sample(request.shots, seed.toLong(), qubits))
    }
}
