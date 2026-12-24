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

  const sources = components.filter(c => c.category === "source");
  if (sources.length === 0) {
    return { ok: false, message: "Chưa có Nguồn điện trong mạch.", compResults: {}, wireFlows: [], warnings: [] };
  }

  const gndPinKey = `${sources[0].id}:${sources[0].pins[1] || "NEG"}`;
  const gndRoot = uf.find(gndPinKey);

  const nodeMap = new Map();
  let nodeCount = 0;
  const getNode = (compId, pin) => {
    const root = uf.find(`${compId}:${pin}`);
    if (root === gndRoot) return -1;
    if (!nodeMap.has(root)) nodeMap.set(root, nodeCount++);
    return nodeMap.get(root);
  };

  components.forEach(c => (c.pins || []).forEach(p => getNode(c.id, p)));

  const m = sources.length;
  const size = nodeCount + m;

  // Hàm dựng và giải ma trận MNA (tái sử dụng cho cả Lượt 1 và Lượt 2)
  const buildAndSolve = (blockedDiodeIds, useVf = false) => {
    const A = Array.from({ length: size }, () => new Array(size).fill(0));
    const z = new Array(size).fill(0);

    for (let i = 0; i < nodeCount; i++) A[i][i] += 1e-9;

    const stampResistor = (n1, n2, R) => {
      const g = 1 / Math.max(R, 1e-4);
      if (n1 >= 0) A[n1][n1] += g;
      if (n2 >= 0) A[n2][n2] += g;
      if (n1 >= 0 && n2 >= 0) { A[n1][n2] -= g; A[n2][n1] -= g; }
    };

    components.forEach(c => {
      const n1 = getNode(c.id, c.pins[0]);
      const n2 = getNode(c.id, c.pins[1]);

      if (c.category === "passive" && c.params.subType === "resistor") {
        stampResistor(n1, n2, Number(c.params.value) || 1000);
      } else if (c.category === "switch") {
        stampResistor(n1, n2, c.state?.closed ? 0.05 : 1e9);
      } else if (c.category === "semiconductor" && (c.params.subType === "led" || c.params.subType === "diode")) {
        if (blockedDiodeIds.has(c.id)) {
          stampResistor(n1, n2, 1e9); // Ngược cực -> hở mạch
        } else {
          const rOn = Number(c.params.rdsOn) || 15;
          const vf = Number(c.params.vf) || 2.0;
          stampResistor(n1, n2, rOn);
          // Stamp nguồn áp rơi Vf (mô hình Norton I = Vf / rOn đi từ K -> A)
          if (useVf) {
            const iEq = vf / rOn;
            if (n1 >= 0) z[n1] += iEq; // Đổi từ -= thành +=
            if (n2 >= 0) z[n2] -= iEq; // Đổi từ += thành -=
          }
        }
      } else if (c.category === "load") {
        stampResistor(n1, n2, Number(c.params.resistance) || 50);
      }
    });

    sources.forEach((s, idx) => {
      const nPos = getNode(s.id, s.pins[0] || "POS");
      const nNeg = getNode(s.id, s.pins[1] || "NEG");
      const row = nodeCount + idx;
      if (nPos >= 0) { A[nPos][row] += 1; A[row][nPos] += 1; }
      if (nNeg >= 0) { A[nNeg][row] -= 1; A[row][nNeg] -= 1; }
      z[row] = Number(s.params.voltage) || 5;
    });

    return solveLinearSystem(A, z);
  };

  // --- LƯỢT 1: Dò chiều thuận/ngược thuần bằng điện trở (useVf = false) ---
  const blockedDiodeIds = new Set();
  let x = buildAndSolve(blockedDiodeIds, false);
  
  const getV = (compId, pin) => {
    const idx = getNode(compId, pin);
    return idx === -1 ? 0 : x[idx];
  };

  // --- KIỂM TRA PHÂN CỰC NGƯỢC (Reverse Bias) CHO DIODE / LED ---
  components.forEach(c => {
    if (c.category === "semiconductor" && (c.params.subType === "led" || c.params.subType === "diode")) {
      const v1 = getV(c.id, c.pins[0]);
      const v2 = getV(c.id, c.pins[1]);
      if (v1 - v2 < -0.05) {
        blockedDiodeIds.add(c.id);
      }
    }
  });

  // // --- LƯỢT 2: Giải lại nếu có diode/LED bị ngược cực để ngắt dòng thật ---
  // if (blockedDiodeIds.size > 0) {
  //   x = buildAndSolve(blockedDiodeIds);
  // }
  // --- LƯỢT 2: Luôn giải lại với useVf = true để tính đúng sụt áp Vf & dòng thực tế ---
  x = buildAndSolve(blockedDiodeIds, true);
  const compResults = {};
  const warnings = [];
  const nodeHasCurrent = new Map();
  // Lấy điện áp nguồn lớn nhất trong mạch để tính toán gợi ý linh kiện chuẩn xác
  const maxSourceV = Math.max(...sources.map(s => Number(s.params.voltage) || 5), 5);
  
  // --- TÍNH KẾT QUẢ & KIỂM TRA HỎNG TỪNG LINH KIỆN ---
  components.forEach(c => {
    const v1 = getV(c.id, c.pins[0]);
    const v2 = getV(c.id, c.pins[1]);
    const vDrop = v1 - v2;
    let current = 0;
    let power = 0;
    let blown = false;
    let reason = "";
    let suggestion = "";
    let effectiveR = null; // <-- [1] Thêm dòng này để lưu nội trở thực tế

    if (c.category === "source") {
      const sIdx = sources.findIndex(s => s.id === c.id);
      current = sIdx >= 0 ? Math.abs(x[nodeCount + sIdx]) : 0;
      power = Math.abs(vDrop * current);
      const maxI = Number(c.params.maxCurrent) || 999;
      if (current > maxI) {
        blown = true;
        reason = `Quá dòng nguồn (${current.toFixed(2)}A > ${maxI}A)`;
        const rLoadMin = (Math.abs(vDrop) / maxI).toFixed(1);
        suggestion = `Kiểm tra chập mạch (+ nối -). Thêm tải hoặc tăng tổng trở nhánh lên ≥ ${rLoadMin}Ω.`;
        warnings.push(`${c.name}: ${reason}`);
      }
    } else if (c.category === "passive" && c.params.subType === "resistor") {
      const R = Number(c.params.value) || 1000;
      effectiveR = R; // <-- [2a] Gán cho điện trở
      current = vDrop / R;
      power = current * current * R;
      const pMax = Number(c.params.powerRating) || 0.25;
      if (power > pMax) {
        blown = true;
        reason = `Cháy quá công suất (${power.toFixed(3)}W > ${pMax}W)`;
        const rMin = Math.ceil((vDrop * vDrop) / pMax);
        suggestion = `Tăng điện trở lên ≥ ${rMin}Ω hoặc thay trở công suất ≥ ${(power * 1.5).toFixed(2)}W.`;
        warnings.push(`${c.name}: ${reason}`);
      }
    } else if (c.category === "switch") {
      effectiveR = c.state?.closed ? 0.05 : 1e9; // <-- [2b] Gán cho công tắc
      current = c.state?.closed ? vDrop / 0.05 : 0;
      power = Math.abs(vDrop * current);
      const maxI = Number(c.params.maxCurrent) || 10;
      if (Math.abs(current) > maxI) {
        blown = true;
        reason = `Quá tải tiếp điểm (${Math.abs(current).toFixed(2)}A > ${maxI}A)`;
        suggestion = `Thay công tắc chịu dòng > ${Math.ceil(Math.abs(current))}A hoặc giảm dòng tải.`;
        warnings.push(`${c.name}: ${reason}`);
      }
    } 
      else if (c.category === "semiconductor" && (c.params.subType === "led" || c.params.subType === "diode")) {
      const vf = Number(c.params.vf) || 2.0;
      const rOn = Number(c.params.rdsOn) || 15;
      effectiveR = blockedDiodeIds.has(c.id) ? 1e9 : rOn; // <-- [2c] Gán cho LED / Diode
      const maxI = Number(c.params.maxCurrent) || 0.02;
      let statusText = "";

      if (blockedDiodeIds.has(c.id)) {
        // Bị chặn ở Lượt 2 -> dòng = 0 tuyệt đối
        current = 0;
        statusText = "↺ NGƯỢC CỰC";
        reason = "Đấu ngược cực (A-K)";
        suggestion = "Xoay linh kiện 180° (hoặc đảo lại 2 dây nối chân A và K).";
        warnings.push(`${c.name}: ${reason}`);
      } else if (vDrop < 0.05) {
        current = 0;
      } else {
        // Khi đã có nguồn áp rơi Vf trong MNA, dòng thực tế qua LED là (vDrop - vf) / rOn
        current = Math.max(0, (vDrop - vf) / rOn);
        if (vDrop < vf * 0.85) {
          statusText = "⚡ THIẾU ÁP";
          suggestion = `Tăng áp nguồn lên ≥ ${vf}V hoặc giảm giá trị điện trở nối tiếp.`;
        }
      }

      power = Math.abs(vDrop * current);
      if (current > maxI) {
        blown = true;
        statusText = "";
        reason = `Cháy do quá dòng (${(current * 1000).toFixed(1)}mA > ${(maxI * 1000).toFixed(1)}mA)`;
        const safeI = maxI * 0.75; // Mục tiêu an toàn = 75% dòng tối đa
        const rSuggest = Math.ceil((maxSourceV - vf) / safeI);
        suggestion = `Tăng/thêm điện trở hạn dòng nối tiếp ≥ ${rSuggest}Ω (vd: 220Ω, 330Ω) hoặc giảm áp nguồn dưới ${(vf + safeI * rOn).toFixed(1)}V.`;
        warnings.push(`${c.name}: ${reason}`);
      }

      c.state = {
        ...c.state,
        on: !blown && current > 0.001,
        statusText
      };
    } else if (c.category === "load") {
      const R = Number(c.params.resistance) || 50;
      effectiveR = R; // <-- [2d] Gán cho tải (Motor / Bóng đèn)
      current = Math.abs(vDrop / R);
      power = current * current * R;
      const maxI = Number(c.params.maxCurrent) || 1.0;
      if (current > maxI) {
        blown = true;
        reason = `Cháy tải do quá dòng (${current.toFixed(2)}A > ${maxI}A)`;
        const rAdd = Math.max(1, Math.ceil((maxSourceV - maxI * R) / maxI));
        suggestion = `Giảm áp nguồn xuống ≤ ${(maxI * R).toFixed(1)}V hoặc mắc nối tiếp thêm trở ≥ ${rAdd}Ω.`;
        warnings.push(`${c.name}: ${reason}`);
      }
      c.state = { ...c.state, on: !blown && current > 0.005 };
    }

    // Nhớ trả cả suggestion vào state và compResults!
    c.state = { ...c.state, blown, faultReason: reason, suggestion };
    compResults[c.id] = { v1, v2, vDrop, current: Math.abs(current), power, blown, reason, suggestion, effectiveR };

    if (Math.abs(current) > 0.0005) {
      const r1 = uf.find(`${c.id}:${c.pins[0]}`);
      const r2 = uf.find(`${c.id}:${c.pins[1]}`);
      nodeHasCurrent.set(r1, Math.max(nodeHasCurrent.get(r1) || 0, Math.abs(current)));
      nodeHasCurrent.set(r2, Math.max(nodeHasCurrent.get(r2) || 0, Math.abs(current)));
    }
  });

  const wireFlows = wires.map(w => {
    const vFrom = getV(w.from.compId, w.from.pin);
    const vTo = getV(w.to.compId, w.to.pin);
    const root = uf.find(`${w.from.compId}:${w.from.pin}`);
    const iMag = nodeHasCurrent.get(root) || 0;
    const isActive = iMag > 0.0005;
    const direction = vFrom >= vTo ? 1 : -1;
    return { active: isActive, current: iMag, direction };
  });

  return { ok: true, compResults, wireFlows, warnings, nodeCount };
}
