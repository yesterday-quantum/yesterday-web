# Yesterday Studio

First backend prototype for a web and future Android circuit editor. The only quantum execution engine is the published Maven dependency `io.github.yesterday-quantum:yesterday:1.0.0`. Kotlin/JVM 2.1.21, JDK 21, Ktor 3.1.3 and Maven.

## Run from the backend directory

```bash
./mvnw clean verify
java -jar target/yesterday-studio.jar
```

The server listens on 127.0.0.1:8080 by default. From another terminal:

```bash
curl -s http://localhost:8080/api/gates
curl -s http://localhost:8080/api/examples
curl -s http://localhost:8080/api/simulate \
  -H 'Content-Type: application/json' \
  -d '{"qubitCount":2,"operations":[{"gate":"H","qubits":[0]},{"gate":"CX","qubits":[0,1]}]}'
curl -s http://localhost:8080/api/sample \
  -H 'Content-Type: application/json' \
  -d '{"circuit":{"qubitCount":2,"operations":[{"gate":"H","qubits":[0]},{"gate":"CX","qubits":[0,1]}]},"shots":1000,"seed":42}'
```

Use `mvnw.cmd` on Windows. The server requires no database or account. The frontend is in the sibling frontend directory. For local browser development, configure Vite to proxy /api to the backend; in deployment use a same-origin reverse proxy. No CORS wildcard is enabled.

## API

| Method | Path | Input | Output |
|---|---|---|---|
| GET | /api/gates | — | Array of gate descriptors |
| GET | /api/examples | — | Array of {id, name, circuit} |
| POST | /api/simulate | Circuit | {qubitCount, states} |
| POST | /api/sample | {circuit, shots?, seed?, qubits?} | {qubitCount, qubits, shots, seed, counts} |

A circuit has `qubitCount` and an ordered `operations` array. Each operation has a case-sensitive gate ID from the catalog, an ordered array of zero-based qubit indices and an optional `parameters` object. Parameterized gates require exactly `{"angle": number}` in radians. Phase has ID P. For MCX/MCZ, the last operand is the target; the preceding operands are controls. The catalog describes fixed or variable arity with minQubits, maxQubits (null for variable), roles and parameters. The client can generate its controls from this metadata.

Each simulation state contains index, bits, amplitude {real, imaginary}, probability. All states including zeros are returned, ordered by index. For a full register q0 is the rightmost bit. Example Bell output has probabilities 0.5 at 00 and 11. Sampling does not collapse the state. If supplied, qubits is a nonempty distinct ordered selection, with the first selected qubit as the rightmost output bit. shots defaults to 1000. seed is a signed 32-bit integer so JavaScript can preserve it exactly; omitted seeds are generated and returned. counts maps observed bit strings to integers.

Errors have the shape `{"error":"message"}` for invalid input (400), body size (413), wrong content type (415), and a busy compute service (503).

## Implementation

- `studio.model` contains transport data classes, independent of Yesterday classes.
- GateRegistry provides the metadata catalog and maps gate IDs and parameters to the library.
- CircuitMapper builds a validated Yesterday Circuit.
- SimulationService runs Yesterday and maps structured numeric results.
- Main configures Ktor routes, JSON and request limits.
- Examples provides Bell, GHZ and two-qubit Grover examples.

All computations are stateless across HTTP calls. Sample requests re-run the supplied circuit. Extending a gate requires a registry entry and tests; no changes to the quantum library or routes.

## Service settings

| Environment | Default |
|---|---:|
| HOST | 127.0.0.1 |
| PORT | 8080 |
| MAX_QUBITS | 12 |
| MAX_OPERATIONS | 1000 |
| MAX_SHOTS | 100000 |
| MAX_REQUEST_BYTES | 262144 |
| MAX_CONCURRENT_SIMULATIONS | 2 |

These are configurable web-service limits. The default qubit count caps the cost of serializing every basis state and does not change the Yesterday library. Increasing limits requires estimating available heap, response size and runtime. This is a local development prototype, not a hardened public service.
