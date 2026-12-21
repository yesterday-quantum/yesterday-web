package studio.model

data class GateInfo(val id: String, val name: String, val symbol: String, val minQubits: Int, val maxQubits: Int?, val roles: List<String>, val parameters: List<String> = emptyList())
