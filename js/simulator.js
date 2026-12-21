/**
 * Engine mô phỏng mạch điện DC sử dụng Modified Nodal Analysis (MNA)
 * Giải hệ phương trình tuyến tính A * x = z bằng Gaussian Elimination.
 */
function solveLinearSystem(A, b) {
  const n = A.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(M[k][i]) > Math.abs(M[maxRow][i])) maxRow = k;
    }
    [M[i], M[maxRow]] = [M[maxRow], M[i]];
    if (Math.abs(M[i][i]) < 1e-12) continue;

    for (let k = i + 1; k < n; k++) {
      const factor = M[k][i] / M[i][i];
      for (let j = i; j <= n; j++) M[k][j] -= factor * M[i][j];
    }
  }

  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    if (Math.abs(M[i][i]) < 1e-12) continue;
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) sum -= M[i][j] * x[j];
    x[i] = sum / M[i][i];
  }
  return x;
}

class UnionFind {
  constructor() { this.parent = new Map(); }
  find(x) {
    if (!this.parent.has(x)) this.parent.set(x, x);
    if (this.parent.get(x) !== x) this.parent.set(x, this.find(this.parent.get(x)));
    return this.parent.get(x);
  }
  union(a, b) {
    const ra = this.find(a), rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

function runSimulation(components, wires) {
  const uf = new UnionFind();
  wires.forEach(w => uf.union(`${w.from.compId}:${w.from.pin}`, `${w.to.compId}:${w.to.pin}`));

  // Chọn chân NEG của nguồn điện đầu tiên làm Node 0 (GND)
  const sources = components.filter(c => c.category === "source");
  if (sources.length === 0) {
    return { ok: false, message: "Chưa có Nguồn điện trong mạch.", nodeVoltages: {}, compResults: {} };
  }

  const gndPinKey = `${sources[0].id}:${sources[0].pins[1] || "NEG"}`;
  const gndRoot = uf.find(gndPinKey);

  // Ánh xạ các node khác GND sang chỉ số 0..N-1
  const nodeMap = new Map();
  let nodeCount = 0;
  const getNode = (compId, pin) => {
    const root = uf.find(`${compId}:${pin}`);
    if (root === gndRoot) return -1; // GND
    if (!nodeMap.has(root)) nodeMap.set(root, nodeCount++);
    return nodeMap.get(root);
  };

  // Đảm bảo tất cả chân đều có trong nodeMap
  components.forEach(c => (c.pins || []).forEach(p => getNode(c.id, p)));

  const m = sources.length;
  const size = nodeCount + m;
  const A = Array.from({ length: size }, () => new Array(size).fill(0));
  const z = new Array(size).fill(0);

  // Đặt độ dẫn nhỏ Gmin chống ma trận suy biến (floating node)
  for (let i = 0; i < nodeCount; i++) A[i][i] += 1e-9;

  const stampResistor = (n1, n2, R) => {
    const g = 1 / Math.max(R, 1e-4);
    if (n1 >= 0) A[n1][n1] += g;
    if (n2 >= 0) A[n2][n2] += g;
    if (n1 >= 0 && n2 >= 0) { A[n1][n2] -= g; A[n2][n1] -= g; }
  };

  // Đưa các linh kiện vào ma trận MNA
  components.forEach(c => {
    const n1 = getNode(c.id, c.pins[0]);
    const n2 = getNode(c.id, c.pins[1]);

    if (c.category === "passive" && c.params.subType === "resistor") {
      stampResistor(n1, n2, Number(c.params.value) || 1000);
    } else if (c.category === "switch") {
      stampResistor(n1, n2, c.state?.closed ? 0.05 : 1e9);
    } else if (c.category === "semiconductor" && (c.params.subType === "led" || c.params.subType === "diode")) {
      // Mô hình gần đúng tuyến tính cho LED/Diode
      stampResistor(n1, n2, Number(c.params.rdsOn) || 50);
    }
  });

  // Đưa nguồn áp vào ma trận MNA
  sources.forEach((s, idx) => {
    const nPos = getNode(s.id, s.pins[0] || "POS");
    const nNeg = getNode(s.id, s.pins[1] || "NEG");
    const row = nodeCount + idx;
    if (nPos >= 0) { A[nPos][row] += 1; A[row][nPos] += 1; }
    if (nNeg >= 0) { A[nNeg][row] -= 1; A[row][nNeg] -= 1; }
    z[row] = Number(s.params.voltage) || 5;
  });

  const x = solveLinearSystem(A, z);

  // Thu thập điện áp nút & tính dòng điện / công suất từng linh kiện
  const getV = (compId, pin) => {
    const idx = getNode(compId, pin);
    return idx === -1 ? 0 : x[idx];
  };

  const compResults = {};
  const warnings = [];

  components.forEach(c => {
    const v1 = getV(c.id, c.pins[0]);
    const v2 = getV(c.id, c.pins[1]);
    const vDrop = v1 - v2;
    let current = 0;
    let power = 0;

    if (c.category === "passive" && c.params.subType === "resistor") {
      const R = Number(c.params.value) || 1000;
      current = vDrop / R;
      power = current * current * R;
      if (power > (c.params.powerRating || 0.25)) {
        warnings.push(`${c.name} quá công suất (${power.toFixed(3)}W > ${c.params.powerRating}W)!`);
      }
    } else if (c.category === "semiconductor" && (c.params.subType === "led" || c.params.subType === "diode")) {
      const vf = Number(c.params.vf) || 2.0;
      const rOn = Number(c.params.rdsOn) || 15;
      if (vDrop >= vf * 0.7) {
        current = Math.max(0, (vDrop - vf * 0.5) / rOn);
        c.state = { ...c.state, on: current > 0.001 };
      } else {
        c.state = { ...c.state, on: false };
      }
      power = Math.abs(vDrop * current);
    }

    compResults[c.id] = { v1, v2, vDrop, current, power };
  });

  return { ok: true, compResults, warnings, nodeCount };
}