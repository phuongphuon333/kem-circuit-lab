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
  }
};

// Dữ liệu linh kiện mặc định khi mở lần đầu
const DEFAULT_LIBRARY = [
  {
    id: "src_5v",
    name: "Nguồn DC 5V",
    category: "source",
    params: { subType: "DC", voltage: 5, maxCurrent: 2 },
    pins: ["POS", "NEG"]
  },
  {
    id: "res_220",
    name: "Điện trở 220Ω",
    category: "passive",
    params: { subType: "resistor", value: 220, powerRating: 0.25 },
    pins: ["P1", "P2"]
  },
  {
    id: "res_1k",
    name: "Điện trở 1kΩ",
    category: "passive",
    params: { subType: "resistor", value: 1000, powerRating: 0.25 },
    pins: ["P1", "P2"]
  },
  {
    id: "led_red",
    name: "LED Đỏ 5mm",
    category: "semiconductor",
    params: { subType: "led", vf: 2.0, rdsOn: 15, maxCurrent: 0.02 },
    pins: ["A", "K"]
  },
  {
    id: "sw_spst",
    name: "Công tắc gạt SPST",
    category: "switch",
    params: { subType: "switch_spst", coilVoltage: 0, maxCurrent: 5 },
    pins: ["P1", "P2"]
  }
];