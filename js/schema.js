/**
 * Định nghĩa Schema cho các loại linh kiện.
 * Khi người dùng chọn Radio ở trang library.html, form sẽ tự động sinh các trường tương ứng.
 */
const COMPONENT_SCHEMAS = {
  source: {
    label: "Nguồn điện (Source)",
    symbolHint: "Vẽ ký hiệu nguồn DC (+/-) hoặc AC (~)",
    defaultPins: ["POS", "NEG"],
    allowCustomPins: false,
    fields: [
      { key: "subType", label: "Loại nguồn", type: "select", options: ["DC", "AC"], default: "DC" },
      { key: "voltage", label: "Điện áp (V)", type: "number", default: 5, step: "0.1" },
      { key: "maxCurrent", label: "Dòng tối đa (A)", type: "number", default: 2, step: "0.1" }
    ]
  },
  passive: {
    label: "Thụ động (Passive)",
    symbolHint: "Vẽ ký hiệu Điện trở / Tụ điện / Cuộn cảm chuẩn",
    defaultPins: ["P1", "P2"],
    allowCustomPins: false,
    fields: [
      { key: "subType", label: "Phân loại", type: "select", options: ["resistor", "capacitor", "inductor"], default: "resistor" },
      { key: "value", label: "Giá trị (Ω / µF / mH)", type: "number", default: 1000, step: "any" },
      { key: "powerRating", label: "Công suất chịu đựng (W)", type: "number", default: 0.25, step: "0.05" }
    ]
  },
  semiconductor: {
    label: "Bán dẫn (Semiconductor)",
    symbolHint: "Vẽ ký hiệu Diode / LED / MOSFET / BJT chuẩn",
    defaultPins: ["A", "K"],
    allowCustomPins: true,
    customPinPlaceholder: "VD: G, D, S (cho MOSFET) hoặc B, C, E (cho BJT)",
    fields: [
      { key: "subType", label: "Phân loại", type: "select", options: ["led", "diode", "nmos", "bjt"], default: "led" },
      { key: "vf", label: "Điện áp rơi Vf / Vgs(th) (V)", type: "number", default: 2.0, step: "0.1" },
      { key: "rdsOn", label: "Nội trở R_on / Rds(on) (Ω)", type: "number", default: 10, step: "0.1" },
      { key: "maxCurrent", label: "Dòng tối đa (A)", type: "number", default: 0.02, step: "0.005" }
    ]
  },
  switch: {
    label: "Công tắc / Relay",
    symbolHint: "Vẽ tiếp điểm hở/đóng hoặc khung Relay",
    defaultPins: ["COM", "NO", "NC", "COIL1", "COIL2"],
    allowCustomPins: true,
    customPinPlaceholder: "VD: P1, P2 (công tắc 2 chân) hoặc COIL1, COIL2, COM, NO, NC",
    fields: [
      { key: "subType", label: "Phân loại", type: "select", options: ["switch_spst", "relay"], default: "switch_spst" },
      { key: "coilVoltage", label: "Điện áp cuộn hút (V) - nếu là Relay", type: "number", default: 5, step: "1" },
      { key: "maxCurrent", label: "Dòng tải tối đa (A)", type: "number", default: 10, step: "0.5" }
    ]
  },
  ic: {
    label: "IC / Vi điều khiển / Module",
    symbolHint: "Khung Block IC tự chia đều chân trái/phải theo danh sách nhập",
    defaultPins: ["VCC", "GND", "IN1", "OUT1"],
    allowCustomPins: true,
    customPinPlaceholder: "Nhập tên chân cách nhau dấu phẩy. VD: 3V3, GND, GPIO23, GPIO22, TX, RX",
    fields: [
      { key: "voltage", label: "Điện áp hoạt động (V)", type: "number", default: 3.3, step: "0.1" },
      { key: "description", label: "Ghi chú chức năng", type: "text", default: "" }
    ]
  },
  // Thêm vào bên trong COMPONENT_SCHEMAS:
  load: {
    label: "Thiết bị tiêu thụ (Đèn / Motor)",
    symbolHint: "Bóng đèn phát sáng, Motor / Quạt quay khi có dòng điện",
    defaultPins: ["P1", "P2"],
    allowCustomPins: false,
    fields: [
      { key: "subType", label: "Loại tải", type: "select", options: ["lamp", "motor", "fan"], default: "lamp" },
      { key: "resistance", label: "Nội trở tương đương (Ω)", type: "number", default: 50, step: "1" },
      { key: "ratedVoltage", label: "Điện áp định mức (V)", type: "number", default: 5, step: "0.5" },
      { key: "maxCurrent", label: "Dòng tối đa (A)", type: "number", default: 1.0, step: "0.1" }
    ]
  },
};

// Dữ liệu linh kiện mặc định khi mở lần đầu
const DEFAULT_LIBRARY = [
  // 1. NGUỒN ĐIỆN
  { id: "src_5v", name: "Nguồn DC 5V", category: "source", params: { subType: "DC", voltage: 5, maxCurrent: 2 }, pins: ["POS", "NEG"] },
  { id: "src_12v", name: "Nguồn DC 12V", category: "source", params: { subType: "DC", voltage: 12, maxCurrent: 5 }, pins: ["POS", "NEG"] },
  { id: "src_ac220", name: "Nguồn AC 220V", category: "source", params: { subType: "AC", voltage: 220, maxCurrent: 16 }, pins: ["L", "N"] },

  // 2. THIẾT BỊ TIÊU THỤ (Đèn, Motor, Quạt)
  { id: "load_lamp", name: "Bóng đèn 5V/12V", category: "load", params: { subType: "lamp", resistance: 40, ratedVoltage: 5, maxCurrent: 0.5 }, pins: ["P1", "P2"] },
  { id: "load_motor", name: "Motor DC", category: "load", params: { subType: "motor", resistance: 25, ratedVoltage: 5, maxCurrent: 1.0 }, pins: ["P1", "P2"] },
  { id: "load_fan", name: "Quạt làm mát DC", category: "load", params: { subType: "fan", resistance: 30, ratedVoltage: 12, maxCurrent: 0.8 }, pins: ["P1", "P2"] },

  // 3. THỤ ĐỘNG (R, C, L)
  { id: "res_220", name: "Điện trở 220Ω", category: "passive", params: { subType: "resistor", value: 220, powerRating: 0.25 }, pins: ["P1", "P2"] },
  { id: "res_1k", name: "Điện trở 1kΩ", category: "passive", params: { subType: "resistor", value: 1000, powerRating: 0.25 }, pins: ["P1", "P2"] },
  { id: "res_10k", name: "Điện trở 10kΩ", category: "passive", params: { subType: "resistor", value: 10000, powerRating: 0.25 }, pins: ["P1", "P2"] },
  { id: "cap_100uf", name: "Tụ điện 100µF", category: "passive", params: { subType: "capacitor", value: 100, powerRating: 1 }, pins: ["P1", "P2"] },
  { id: "ind_10mh", name: "Cuộn cảm 10mH", category: "passive", params: { subType: "inductor", value: 10, powerRating: 1 }, pins: ["P1", "P2"] },

  // 4. BÁN DẪN (LED, Diode, Transistor, MOSFET)
  { id: "led_red", name: "LED Đỏ 5mm", category: "semiconductor", params: { subType: "led", vf: 2.0, rdsOn: 15, maxCurrent: 0.02 }, pins: ["A", "K"] },
  { id: "diode_1n4007", name: "Diode 1N4007", category: "semiconductor", params: { subType: "diode", vf: 0.7, rdsOn: 5, maxCurrent: 1.0 }, pins: ["A", "K"] },
  { id: "bjt_2n2222", name: "Transistor NPN (2N2222)", category: "semiconductor", params: { subType: "bjt", vf: 0.7, rdsOn: 10, maxCurrent: 0.8 }, pins: ["B", "C", "E"] },
  { id: "mos_irlz44n", name: "MOSFET N (IRLZ44N)", category: "semiconductor", params: { subType: "nmos", vf: 1.5, rdsOn: 0.03, maxCurrent: 47 }, pins: ["G", "D", "S"] },

  // 5. CÔNG TẮC & RELAY
  { id: "sw_spst", name: "Công tắc gạt SPST", category: "switch", params: { subType: "switch_spst", maxCurrent: 5 }, pins: ["P1", "P2"] },
  { id: "relay_5v", name: "Relay 5V 1 kênh", category: "switch", params: { subType: "relay", coilVoltage: 5, maxCurrent: 10 }, pins: ["COIL1", "COIL2", "COM", "NO", "NC"] },

  // 6. IC / VI ĐIỀU KHIỂN
  { id: "mcu_esp32", name: "ESP32 DevKit V1", category: "ic", params: { voltage: 3.3, description: "Wi-Fi/BLE MCU" }, pins: ["3V3", "GND", "GPIO23", "GPIO22", "GPIO21", "TX", "RX", "EN"] }
];
