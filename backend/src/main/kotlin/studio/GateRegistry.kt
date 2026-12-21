package studio

import studio.model.GateInfo
import studio.model.GateOperationDto
import to.north.yesterday.gate.*

class GateRegistry {
    private data class Entry(val info: GateInfo, val create: (GateOperationDto) -> Gate)

    private val entries = buildList {
        fun fixed(id: String, gate: Gate, vararg roles: String) {
            add(Entry(GateInfo(id, gate.name, gate.symbol, gate.qubitCount, gate.qubitCount, roles.toList())) { gate })
        }
        fun angle(id: String, name: String, create: (Double) -> Gate) {
            add(Entry(GateInfo(id, name, id, 1, 1, listOf("target"), listOf("angle"))) {
                create(it.parameters.getValue("angle"))
            })
        }
        fun controlled(id: String, name: String, create: (Int) -> Gate) {
            add(Entry(GateInfo(id, name, id, 1, null, listOf("controls...", "target"))) {
                create(it.qubits.size)
            })
        }

        fixed("H", HadamardGate, "target")
        fixed("X", PauliXGate, "target")
        fixed("Y", PauliYGate, "target")
        fixed("Z", PauliZGate, "target")
        fixed("S", SGate, "target")
        fixed("SDG", SdgGate, "target")
        fixed("T", TGate, "target")
        fixed("TDG", TdgGate, "target")
        angle("P", "Phase", ::PhaseGate)
        angle("RX", "Rotation X", ::RotationXGate)
        angle("RY", "Rotation Y", ::RotationYGate)
        angle("RZ", "Rotation Z", ::RotationZGate)
        fixed("CX", ControlledXGate, "control", "target")
        fixed("CY", ControlledYGate, "control", "target")
        fixed("CZ", ControlledZGate, "control", "target")
        fixed("CH", ControlledHGate, "control", "target")
        fixed("SWAP", SwapGate, "first", "second")
        fixed("CCX", ToffoliGate, "control", "control", "target")
        fixed("CSWAP", FredkinGate, "control", "first", "second")
        controlled("MCX", "Multi-controlled X", ::MultiControlledXGate)
        controlled("MCZ", "Multi-controlled Z", ::MultiControlledZGate)
    }.associateBy { it.info.id }

    fun catalog(): List<GateInfo> = entries.values.map { it.info }

    fun create(operation: GateOperationDto): Gate {
        val entry = requireNotNull(entries[operation.gate]) { "Unknown gate: ${operation.gate}" }
        val count = operation.qubits.size
        val info = entry.info
        require(count >= info.minQubits && (info.maxQubits == null || count <= info.maxQubits)) {
            "Invalid operand count for ${info.id}"
        }
        require(operation.parameters.keys == info.parameters.toSet()) {
            "Expected parameters for ${info.id}: ${info.parameters}"
        }
        require(operation.parameters.values.all { it.isFinite() }) { "Parameters must be finite" }
        return entry.create(operation)
    }
}
