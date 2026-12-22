/**
 * Module đồng bộ riêng (js/library-sync.js)
 * Không chỉnh sửa schema.js hay thư viện gốc DEFAULT_LIBRARY.
 */
const KemSync = (() => {
  const API_URL = "https://kem-circuit-lab-backend.onrender.com"; // Đổi đúng URL Render của Kem
  const CUSTOM_LIB_KEY = "kcl_custom_library";

  // Mỗi tab/phiên người dùng có 1 Session ID riêng
  function getSessionId() {
    let sid = sessionStorage.getItem("kcl_session_id");
    if (!sid) {
      sid = `SES_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      sessionStorage.setItem("kcl_session_id", sid);
    }
    return sid;
  }

  // Lấy toàn bộ thư viện = Thư viện gốc (chỉ đọc) + Thư viện tùy chỉnh
  function getMergedLibrary() {
    const base = typeof DEFAULT_LIBRARY !== "undefined" ? DEFAULT_LIBRARY : [];
    const custom = JSON.parse(localStorage.getItem(CUSTOM_LIB_KEY) || "[]");
    return [...base, ...custom];
  }

  // Kéo thư viện tùy chỉnh từ Google Sheets về máy
  async function pullCustomLibrary() {
    try {
      const res = await fetch(`${API_URL}/api/components`);
      const data = await res.json();
      if (data.ok && Array.isArray(data.items)) {
        localStorage.setItem(CUSTOM_LIB_KEY, JSON.stringify(data.items));
        return data.items;
      }
    } catch (err) {
      console.warn("Không đồng bộ được thư viện từ server, dùng bản lưu máy:", err.message);
    }
    return JSON.parse(localStorage.getItem(CUSTOM_LIB_KEY) || "[]");
  }

  // Đẩy 1 linh kiện mới lên Google Sheets + lưu vào kho riêng
  async function pushCustomComponent(comp) {
    const custom = JSON.parse(localStorage.getItem(CUSTOM_LIB_KEY) || "[]");
    custom.push(comp);
    localStorage.setItem(CUSTOM_LIB_KEY, JSON.stringify(custom));

    const res = await fetch(`${API_URL}/api/components/add`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(comp)
    });
    return res.json();
  }

  // Gom nhóm BOM chuẩn để vừa tải CSV vừa gửi lên Sheets
  function buildBOM(components) {
    const grouped = {};
    for (const c of components) {
      const key = `${c.category}|${c.name}`;
      if (!grouped[key]) {
        grouped[key] = {
          category: c.category,
          name: c.name,
          specs: JSON.stringify(c.params || {}),
          qty: 0
        };
      }
      grouped[key].qty += 1;
    }
    return Object.values(grouped);
  }

  // PHẦN 1: Xuất file CSV tải trực tiếp về máy User
  function downloadBOMForUser(projectName, components) {
    const bom = buildBOM(components);
    const sid = getSessionId();
    const header = ["Session ID", "Ten du an", "Loai linh kien", "Ten linh kien", "Thong so", "So luong"];
    const rows = bom.map(item => [
      sid,
      projectName,
      item.category,
      item.name,
      item.specs.replace(/"/g, '""'),
      item.qty
    ]);

    const csv = [header, ...rows]
      .map(r => r.map(v => `"${String(v)}"`).join(","))
      .join("\n");

    // Thêm BOM UTF-8 (\uFEFF) để mở bằng Excel không lỗi tiếng Việt
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `BOM_${projectName}_${sid}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // PHẦN 2: Gửi lên Google Sheets (ghi vào tab Log_YYYY-MM-DD theo Session ID)
  async function syncBOMToSheet(projectName, components, userName = "User") {
    const res = await fetch(`${API_URL}/api/projects/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectName,
        sessionId: getSessionId(),
        userName,
        components
      })
    });
    return res.json();
  }

  return {
    getSessionId,
    getMergedLibrary,
    pullCustomLibrary,
    pushCustomComponent,
    downloadBOMForUser,
    syncBOMToSheet
  };
})();
