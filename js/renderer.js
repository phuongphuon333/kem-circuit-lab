/**
 * Vẽ ký hiệu chuẩn (Schematic SVG Symbol) cho từng loại linh kiện
 * và trả về mảng tọa độ (x, y) tương đối của từng chân pin để vẽ dây nối.
 */
function getComponentVisual(comp) {
  const cat = comp.category;
  const sub = comp.params?.subType || "";
  const pins = comp.pins || ["P1", "P2"];
  const stroke = "#e2e8f0";
  const accent = "#38bdf8";

  // 1. NGUỒN ĐIỆN (DC / AC)
  if (cat === "source") {
    const isAC = sub === "AC";
    const svg = `
      <line x1="0" y1="30" x2="22" y2="30" stroke="${stroke}" stroke-width="2"/>
      <circle cx="45" cy="30" r="23" fill="#0f172a" stroke="${accent}" stroke-width="2"/>
      ${isAC
        ? `<path d="M 33 30 Q 39 18, 45 30 T 57 30" fill="none" stroke="${accent}" stroke-width="2"/>`
        : `<text x="33" y="34" fill="#ef4444" font-size="14" font-weight="bold">+</text>
           <text x="51" y="34" fill="#94a3b8" font-size="14" font-weight="bold">-</text>`}
      <line x1="68" y1="30" x2="90" y2="30" stroke="${stroke}" stroke-width="2"/>
      <text x="45" y="68" text-anchor="middle" fill="#cbd5e1" font-size="11">${comp.params.voltage}V ${sub}</text>
    `;
    return {
      width: 90, height: 74, svg,
      pinCoords: [
        { name: pins[0] || "POS", x: 0, y: 30 },
        { name: pins[1] || "NEG", x: 90, y: 30 }
      ]
    };
  }

  // 2. LINH KIỆN THỤ ĐỘNG (Điện trở / Tụ điện / Cuộn cảm)
  if (cat === "passive") {
    let body = "";
    let unit = "Ω";
    if (sub === "capacitor") {
      unit = "µF";
      body = `
        <line x1="0" y1="25" x2="38" y2="25" stroke="${stroke}" stroke-width="2"/>
        <line x1="38" y1="10" x2="38" y2="40" stroke="${stroke}" stroke-width="2.5"/>
        <line x1="52" y1="10" x2="52" y2="40" stroke="${stroke}" stroke-width="2.5"/>
        <line x1="52" y1="25" x2="90" y2="25" stroke="${stroke}" stroke-width="2"/>
      `;
    } else if (sub === "inductor") {
      unit = "mH";
      body = `
        <line x1="0" y1="25" x2="20" y2="25" stroke="${stroke}" stroke-width="2"/>
        <path d="M 20 25 Q 26 10, 32 25 Q 38 10, 44 25 Q 50 10, 56 25 Q 62 10, 68 25" fill="none" stroke="${stroke}" stroke-width="2"/>
        <line x1="68" y1="25" x2="90" y2="25" stroke="${stroke}" stroke-width="2"/>
      `;
    } else {
      // Ký hiệu Điện trở IEEE zig-zag
      body = `
        <line x1="0" y1="25" x2="18" y2="25" stroke="${stroke}" stroke-width="2"/>
        <polyline points="18,25 24,15 32,35 40,15 48,35 56,15 64,35 72,25" fill="none" stroke="${stroke}" stroke-width="2"/>
        <line x1="72" y1="25" x2="90" y2="25" stroke="${stroke}" stroke-width="2"/>
      `;
    }
    return {
      width: 90, height: 55,
      svg: `${body}<text x="45" y="50" text-anchor="middle" fill="#cbd5e1" font-size="11">${comp.params.value}${unit}</text>`,
      pinCoords: [
        { name: pins[0] || "P1", x: 0, y: 25 },
        { name: pins[1] || "P2", x: 90, y: 25 }
      ]
    };
  }

  // 3. BÁN DẪN (Diode / LED / MOSFET / BJT)
  if (cat === "semiconductor" && (sub === "led" || sub === "diode" || pins.length === 2)) {
    const isLed = sub === "led";
    const isOn = !!comp.state?.on; // <--- Thêm biến kiểm tra trạng thái sáng
    const glow = isOn ? "#f87171" : stroke;
    const svg = `
      <line x1="0" y1="30" x2="32" y2="30" stroke="${stroke}" stroke-width="2"/>
      <polygon points="32,18 32,42 56,30"
               fill="${isOn ? '#ef4444' : 'none'}"
               stroke="${glow}"
               stroke-width="2"
               class="${isLed && isOn ? 'led-glow' : ''}"/> <!-- <--- Thêm hiệu ứng tỏa sáng -->
      <line x1="56" y1="18" x2="56" y2="42" stroke="${glow}" stroke-width="2.5"/>
      <line x1="56" y1="30" x2="90" y2="30" stroke="${stroke}" stroke-width="2"/>
      ${isLed ? `
        <g class="${isOn ? 'led-glow' : ''}"> <!-- <--- Bọc thêm glow cho 2 mũi tên -->
          <path d="M 48 14 L 56 6 M 56 6 L 52 6 M 56 6 L 56 10" stroke="${isOn ? '#fde047' : '#fbbf24'}" stroke-width="1.5" fill="none"/>
          <path d="M 56 18 L 64 10 M 64 10 L 60 10 M 64 10 L 64 14" stroke="${isOn ? '#fde047' : '#fbbf24'}" stroke-width="1.5" fill="none"/>
        </g>
      ` : ""}
      <text x="45" y="56" text-anchor="middle" fill="#cbd5e1" font-size="11">${comp.name}</text>
    `;
    return {
      width: 90, height: 62, svg,
      pinCoords: [
        { name: pins[0] || "A", x: 0, y: 30 },
        { name: pins[1] || "K", x: 90, y: 30 }
      ]
    };
  }

  // 4. CÔNG TẮC SPST (2 chân)
  if (cat === "switch" && sub === "switch_spst" && pins.length === 2) {
    const closed = !!comp.state?.closed;
    const svg = `
      <line x1="0" y1="30" x2="28" y2="30" stroke="${stroke}" stroke-width="2"/>
      <circle cx="28" cy="30" r="3" fill="${accent}"/>
      <line x1="28" y1="30" x2="62" y2="${closed ? '30' : '15'}" stroke="${closed ? '#22c55e' : '#f59e0b'}" stroke-width="2.5"/>
      <circle cx="62" cy="30" r="3" fill="${accent}"/>
      <line x1="62" y1="30" x2="90" y2="30" stroke="${stroke}" stroke-width="2"/>
      <text x="45" y="52" text-anchor="middle" fill="#cbd5e1" font-size="11">${closed ? "ĐÓNG" : "MỞ"}</text>
    `;
    return {
      width: 90, height: 58, svg,
      pinCoords: [
        { name: pins[0] || "P1", x: 0, y: 30 },
        { name: pins[1] || "P2", x: 90, y: 30 }
      ]
    };
  }
  // 4.5. THIẾT BỊ TIÊU THỤ: BÓNG ĐÈN / MOTOR / QUẠT
  if (cat === "load") {
    const isOn = !!comp.state?.on;
    if (sub === "lamp") {
      const svg = `
        <line x1="0" y1="30" x2="25" y2="30" stroke="${stroke}" stroke-width="2"/>
        <circle cx="45" cy="30" r="20" fill="${isOn ? '#fef08a' : '#0f172a'}" stroke="${isOn ? '#facc15' : stroke}" stroke-width="2" class="${isOn ? 'lamp-glow' : ''}"/>
        <line x1="33" y1="18" x2="57" y2="42" stroke="${isOn ? '#ca8a04' : '#64748b'}" stroke-width="2"/>
        <line x1="57" y1="18" x2="33" y2="42" stroke="${isOn ? '#ca8a04' : '#64748b'}" stroke-width="2"/>
        <line x1="65" y1="30" x2="90" y2="30" stroke="${stroke}" stroke-width="2"/>
        <text x="45" y="66" text-anchor="middle" fill="#cbd5e1" font-size="10">${comp.name}</text>
      `;
      return { width: 90, height: 72, svg, pinCoords: [{ name: pins[0] || "P1", x: 0, y: 30 }, { name: pins[1] || "P2", x: 90, y: 30 }] };
    }

    if (sub === "motor" || sub === "fan") {
      const svg = `
        <line x1="0" y1="30" x2="23" y2="30" stroke="${stroke}" stroke-width="2"/>
        <circle cx="45" cy="30" r="22" fill="#0f172a" stroke="${isOn ? '#38bdf8' : stroke}" stroke-width="2"/>
        <g class="${isOn ? 'motor-spinning' : ''}">
          ${sub === "fan" ? `
            <path d="M 45 30 C 45 14, 56 14, 50 24 Z" fill="${isOn ? '#38bdf8' : '#64748b'}"/>
            <path d="M 45 30 C 61 30, 61 41, 51 35 Z" fill="${isOn ? '#38bdf8' : '#64748b'}"/>
            <path d="M 45 30 C 45 46, 34 46, 40 36 Z" fill="${isOn ? '#38bdf8' : '#64748b'}"/>
            <path d="M 45 30 C 29 30, 29 19, 39 25 Z" fill="${isOn ? '#38bdf8' : '#64748b'}"/>
          ` : `
            <text x="45" y="36" text-anchor="middle" fill="${isOn ? '#38bdf8' : '#e2e8f0'}" font-size="16" font-weight="bold">M</text>
          `}
        </g>
        <circle cx="45" cy="30" r="3.5" fill="${isOn ? '#fde047' : '#94a3b8'}"/>
        <line x1="67" y1="30" x2="90" y2="30" stroke="${stroke}" stroke-width="2"/>
        <text x="45" y="68" text-anchor="middle" fill="#cbd5e1" font-size="10">${comp.name}</text>
      `;
      return { width: 90, height: 74, svg, pinCoords: [{ name: pins[0] || "P1", x: 0, y: 30 }, { name: pins[1] || "P2", x: 90, y: 30 }] };
    }
  }
  // 5. KHUNG BLOCK IC / MODULE NHIỀU CHÂN (Tự chia đều trái / phải)
  const leftCount = Math.ceil(pins.length / 2);
  const rightCount = pins.length - leftCount;
  const maxSide = Math.max(leftCount, rightCount, 1);
  const pinGap = 24;
  const height = Math.max(64, maxSide * pinGap + 28);
  const width = 128;

  let pinsSvg = "";
  const pinCoords = [];

  for (let i = 0; i < pins.length; i++) {
    const isLeft = i < leftCount;
    const idx = isLeft ? i : i - leftCount;
    const y = 26 + idx * pinGap;
    const xLineStart = isLeft ? 0 : width - 16;
    const xLineEnd = isLeft ? 16 : width;
    const xPin = isLeft ? 0 : width;
    const xText = isLeft ? 22 : width - 22;
    const anchor = isLeft ? "start" : "end";

    pinsSvg += `
      <line x1="${xLineStart}" y1="${y}" x2="${xLineEnd}" y2="${y}" stroke="${stroke}" stroke-width="2"/>
      <text x="${xText}" y="${y + 4}" text-anchor="${anchor}" fill="#e2e8f0" font-size="10" font-family="monospace">${pins[i]}</text>
    `;
    pinCoords.push({ name: pins[i], x: xPin, y });
  }

  const svg = `
    <rect x="16" y="4" width="${width - 32}" height="${height - 8}" rx="6" fill="#1e293b" stroke="${accent}" stroke-width="2"/>
    <text x="${width / 2}" y="${height - 10}" text-anchor="middle" fill="#94a3b8" font-size="9">${comp.name}</text>
    ${pinsSvg}
  `;

  return { width, height, svg, pinCoords };
}
