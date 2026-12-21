package studio

data class StudioLimits(
    val maxQubits: Int = 12,
    val maxOperations: Int = 1_000,
    val maxShots: Int = 100_000,
    val maxRequestBytes: Int = 256 * 1024,
    val maxConcurrentSimulations: Int = 2
) {
    init {
        require(maxQubits in 1..30)
        require(maxOperations > 0 && maxShots > 0 && maxRequestBytes > 0 && maxConcurrentSimulations > 0)
    }

    companion object {
        fun fromEnvironment(): StudioLimits {
            val defaults = StudioLimits()
            fun limit(name: String, default: Int) = System.getenv(name)?.toInt() ?: default
            return StudioLimits(
                limit("MAX_QUBITS", defaults.maxQubits),
                limit("MAX_OPERATIONS", defaults.maxOperations),
                limit("MAX_SHOTS", defaults.maxShots),
                limit("MAX_REQUEST_BYTES", defaults.maxRequestBytes),
                limit("MAX_CONCURRENT_SIMULATIONS", defaults.maxConcurrentSimulations)
            )
        }
    }
}
