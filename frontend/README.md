# Yesterday Studio frontend

React, TypeScript, Vite, SVG circuit editor and ECharts result charts. The frontend calls the existing Kotlin backend; no quantum algorithms are reimplemented in JavaScript.

## Local development

Start the backend in a separate terminal:

```bash
cd ~/projects/yesterday-studio/backend
java -jar target/yesterday-studio.jar
```

In this directory (Node.js 22+ recommended):

```bash
npm ci
npm run dev
```

Open http://localhost:5173 in a browser. Vite forwards /api to http://127.0.0.1:8080. If the backend uses another endpoint set BACKEND_URL before starting Vite. To inspect the production build, run `npm run build` then `npm run preview`; the preview also proxies /api locally.

## Use

- Pick a gate from the catalog, select its operands and angle, and click Add gate.
- Select an operation on the diagram to edit its operands or choose a replacement gate from the catalog. Apply changes commits the edit. The inspector can move and delete the operation. Cancel, Escape or a click outside the selected operation, gate palette buttons and inspector returns to insertion. Clicking the empty circuit also deselects. Unapplied changes do not modify the circuit; the configured gate can then be added as a new operation.
- Drag a catalog gate onto a wire to insert it; the vertical marker indicates the insertion boundary. The dropped wire is the target of controlled gates, and nearby wires are chosen for the other operands. The inspector lets you adjust the operands/angle afterward.
- Drag an existing operation to change its position in the sequence or move all its operands together vertically. An invalid or outside drop leaves the circuit unchanged. Escape cancels a drag. Drag works with mouse and touch; tap/select remains available, and blank diagram space can be scrolled. Automatic scrolling during long drags is not implemented yet.
- Consecutive independent gates share a visual column. Connected gates reserve their full vertical span to prevent overlapping symbols and lines. The stored ordered operation list is unchanged by layout; only an explicit edit or drag changes it.
- Choose register width or load a predefined example.
- Run simulation for exact probabilities and amplitudes. Switch to Measurements to set the measured qubits, shot count and optional seed, then select Sample. Each shot independently samples the final quantum distribution; it does not repeatedly measure one collapsed state.
- Circuit edits clear previous results and abort pending client requests. Server computations may still finish.
- The probability table can include zeros. Charts show up to 32 outcomes at once. For large distributions, the largest outcomes are shown; the paginated tables retain the full result.

## Circuit JSON files

Export JSON saves the committed circuit (not an unapplied inspector draft) in
the versioned, platform-independent exchange format. Import JSON validates
the whole document against the current gate catalog before offering to replace
the existing circuit. Failed imports leave the circuit and simulation intact.
Raw API circuit objects are also accepted. Results and sampling settings are
not part of the circuit file.

```json
{
  "format": "yesterday-circuit",
  "version": 1,
  "circuit": {
    "qubitCount": 2,
    "operations": [
      {"gate": "H", "qubits": [0]},
      {"gate": "CX", "qubits": [0, 1]}
    ]
  }
}
```

Operand and operation order matter. Angles are in radians, gate IDs are
case-sensitive. Imported documents must use known gates, exact parameters,
distinct in-range operands and respect the configured register/operation
limits. Files over 1 MiB are rejected. Compose passes MAX_QUBITS and
MAX_OPERATIONS to the frontend build; standalone builds can set
VITE_MAX_QUBITS and VITE_MAX_OPERATIONS.

## Structure

- `src/models` wire DTO interfaces and pure editor operations.
- `src/simulation` QuantumSimulator interface and RemoteSimulator HTTP adapter.
- `src/components` reusable circuit renderer, gate palette, inspector, charts and amplitude table.
- `src/App.tsx` workspace state and requests.
- `src/style.css` responsive styles.

For deployment, serve `dist/` through a static server with a same-origin /api reverse proxy. The layout adapts to phone screens. A future Capacitor client can reuse these components and inject another QuantumSimulator implementation. Local Android execution and native bridges are outside this prototype. The backend does not enable cross-origin calls by default.

The editor defaults to 12 qubits to match the backend. Set VITE_MAX_QUBITS before building if the server MAX_QUBITS is changed. The actual service limits are enforced by the backend. A different API base can be provided through VITE_API_BASE, provided the target allows the client's origin.

## Checks

```bash
npm test
npm run build
```

## Android download (future distribution)

The web app is ready to show a download link when an actual APK is available.
When deploying, place a signed APK in the static server download directory and
build the web app with its URL, for example:

```bash
VITE_ANDROID_APK_URL=/downloads/yesterday-studio.apk npm run build
```

Serve the APK at that path (not via the SPA fallback). Without this setting,
the link is hidden. No Android app or APK is bundled with this release.
Use HTTPS for the public site and API. For a future Capacitor package, use
an absolute HTTPS API URL or a native bridge, not the web development proxy.
