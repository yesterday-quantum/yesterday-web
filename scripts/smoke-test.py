"""Check the running web service through its public HTTP port; no extra packages."""
import json
import math
import sys
import time
from urllib.request import Request, urlopen

base = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8088").rstrip("/")


def read(path, body=None):
    if body is None:
        request = Request(base + path)
    else:
        request = Request(
            base + path, data=json.dumps(body).encode("utf-8"),
            headers={"Content-Type": "application/json"}, method="POST",
        )
    with urlopen(request, timeout=10) as response:
        return response.read()


for attempt in range(30):
    try:
        gates = json.loads(read("/api/gates"))
        break
    except (OSError, ValueError):
        if attempt == 29:
            raise
        time.sleep(2)

assert b"Yesterday Studio" in read("/")
assert {"H", "CX"} <= {gate["id"] for gate in gates}
assert json.loads(read("/api/examples"))
circuit = {
    "qubitCount": 2,
    "operations": [{"gate": "H", "qubits": [0]}, {"gate": "CX", "qubits": [0, 1]}],
}
result = json.loads(read("/api/simulate", circuit))
assert result["qubitCount"] == 2
states = {state["bits"]: state["probability"] for state in result["states"]}
assert set(states) == {"00", "01", "10", "11"}
for bits, probability in states.items():
    assert math.isclose(probability, 0.5 if bits in {"00", "11"} else 0, abs_tol=1e-12)

sample = {"circuit": circuit, "shots": 1000, "seed": 42}
first = json.loads(read("/api/sample", sample))
second = json.loads(read("/api/sample", sample))
assert first["counts"] == second["counts"]
assert set(first["counts"]) <= {"00", "11"}
assert sum(first["counts"].values()) == 1000
print(f"OK: web page, {len(gates)} gates, examples, Bell state, 1000 reproducible shots.")
