"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

type MemberContact = { id: string; phone: string | null; display_name: string | null; };

type Member = {
  user_id: string;
  display_name: string | null;
  coins: number;
  created_at: string;
  updated_at: string | null;
  topup_count: number;
  spin_count: number;
};

type History = {
  adjustment_id: string;
  member_id: string;
  display_name: string | null;
  actor_id: string;
  kind: string;
  amount: number;
  balance_before: number;
  balance_after: number;
  note: string | null;
  created_at: string;
};

type Treasury = {
  treasury_id: string;
  treasury_name: string;
  coins: number;
  updated_at: string;
};

type SpinSettings = {
  payout_multiplier: number; scatter_chance: number;
  rabbit_1_chance: number; rabbit_2_chance: number; rabbit_3_chance: number; rabbit_4_chance: number;
  rabbit_5_chance: number; rabbit_6_chance: number; rabbit_7_chance: number; rabbit_8_chance: number;
};

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

const panel: React.CSSProperties = {
  background: "#172033",
  padding: 20,
  borderRadius: 13,
  border: "1px solid #334155",
};

const field: React.CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: 12,
  marginTop: 8,
  marginBottom: 16,
  borderRadius: 8,
  border: "1px solid #475569",
  background: "#0b1120",
  color: "white",
  fontSize: 16,
};

const button: React.CSSProperties = {
  padding: "12px 16px",
  border: 0,
  borderRadius: 9,
  background: "#0284c7",
  color: "white",
  cursor: "pointer",
  fontSize: 15,
};

export default function AdminPage() {
  const [active, setActive] = useState("ภาพรวม");
  const [members, setMembers] = useState<Member[]>([]);
  const [history, setHistory] = useState<History[]>([]);
  const [treasury, setTreasury] = useState<Treasury | null>(null);
  const [selectedUser, setSelectedUser] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [spinMultiplier, setSpinMultiplier] = useState("2");
  const [rabbitChances, setRabbitChances] = useState<string[]>(Array(8).fill("9.375"));
  const [scatterChance, setScatterChance] = useState("25");
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [raceChances, setRaceChances] = useState<string[]>(Array(8).fill("12.5"));
  const [raceLoading, setRaceLoading] = useState(false);
  const [raceSaving, setRaceSaving] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberPhone, setNewMemberPhone] = useState("");
  const [newMemberPassword, setNewMemberPassword] = useState("");
  const [creatingMember, setCreatingMember] = useState(false);
  const [memberContacts, setMemberContacts] = useState<Record<string, MemberContact>>({});
  const [contactsLoading, setContactsLoading] = useState(false);

  const menu = [
    "ภาพรวม",
    "บัญชีสมาชิก",
    "สร้างสมาชิก",
    "เพิ่มเครดิต",
    "หักเครดิต",
    "ประวัติรายการ",
    "ตั้งค่าเกมสล็อตกระต่าย",
    "ตั้งค่าเกมแข่งกระต่าย",
  ];

  async function loadData() {
    setLoading(true);
    setError("");

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData.user) {
      setError("กรุณาเข้าสู่ระบบก่อน");
      setLoading(false);
      return;
    }

    const { data: admin, error: adminError } =
      await supabase.rpc("c8_is_admin");

    if (adminError || admin !== true) {
      setError("บัญชีนี้ไม่มีสิทธิ์ผู้ดูแลระบบ");
      setLoading(false);
      return;
    }

    const [memberResult, historyResult, treasuryResult] =
      await Promise.all([
        supabase.rpc("c8_admin_list_slot_members"),
        supabase.rpc("c8_admin_list_slot_adjustments"),
        supabase.rpc("c8_admin_get_treasury_balance"),
      ]);

    if (memberResult.error) {
      setError("โหลดสมาชิกไม่สำเร็จ: " + memberResult.error.message);
      setLoading(false);
      return;
    }

    if (historyResult.error) {
      setError("โหลดประวัติไม่สำเร็จ: " + historyResult.error.message);
      setLoading(false);
      return;
    }

    if (treasuryResult.error) {
      setError("โหลดกองกลางไม่สำเร็จ: " + treasuryResult.error.message);
      setLoading(false);
      return;
    }

    const treasuryData = Array.isArray(treasuryResult.data)
      ? treasuryResult.data[0]
      : treasuryResult.data;

    setMembers((memberResult.data || []) as Member[]);
    setHistory((historyResult.data || []) as History[]);
    setTreasury((treasuryData || null) as Treasury | null);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function loadRaceOdds() {
    setRaceLoading(true);
    setError("");
    const { data, error: oddsError } = await supabase.from("c8_race_rabbit_odds").select("rabbit_id,win_chance").order("rabbit_id");
    setRaceLoading(false);
    if (oddsError) {
      setError("โหลดอัตราชนะเกมแข่งไม่สำเร็จ: " + oddsError.message);
      return;
    }
    if (data?.length === 8) setRaceChances(data.map((row: { rabbit_id: number; win_chance: number }) => String(row.win_chance)));
    else setError("ไม่พบข้อมูลอัตราชนะครบทั้ง 8 ตัวในฐานข้อมูล");
  }

  async function saveRaceOdds() {
    const values = raceChances.map(Number);
    if (values.some((v) => !Number.isFinite(v) || v < 0 || v > 100)) {
      setError("อัตราชนะทุกตัวต้องอยู่ระหว่าง 0 ถึง 100%");
      return;
    }
    const total = values.reduce((sum, v) => sum + v, 0);
    if (Math.abs(total - 100) > 0.001) {
      setError("อัตราชนะกระต่ายทั้ง 8 ตัวต้องรวมกันเท่ากับ 100% (ตอนนี้ " + total.toFixed(3) + "%)");
      return;
    }
    setRaceSaving(true); setError(""); setMessage("");
    const p_odds = values.map((win_chance, index) => ({ rabbit_id: index + 1, win_chance }));
    const { error: saveError } = await supabase.rpc("c8_race_admin_set_odds", { p_odds });
    setRaceSaving(false);
    if (saveError) setError("บันทึกอัตราชนะไม่สำเร็จ: " + saveError.message);
    else setMessage("บันทึกอัตราชนะเกมแข่งกระต่ายทั้ง 8 ตัวเรียบร้อย");
  }

  async function loadSpinSettings() {
    setSettingsLoading(true);
    setError("");
    const { data, error: settingsError } = await supabase.rpc("c8_admin_get_spin_settings");
    setSettingsLoading(false);
    if (settingsError) {
      setError("โหลดค่าตั้งค่าเกมไม่สำเร็จ: " + settingsError.message + " (ต้องติดตั้ง SQL ตั้งค่าเกมก่อน)");
      return;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (row && typeof row === "object" && "payout_multiplier" in row) {
      const settings = row as SpinSettings;
      setSpinMultiplier(String(settings.payout_multiplier));
      setScatterChance(String(settings.scatter_chance));
      setRabbitChances([settings.rabbit_1_chance, settings.rabbit_2_chance, settings.rabbit_3_chance, settings.rabbit_4_chance, settings.rabbit_5_chance, settings.rabbit_6_chance, settings.rabbit_7_chance, settings.rabbit_8_chance].map(String));
    }
  }

  async function saveSpinMultiplier() {
    setError("");
    setMessage("");
    const value = Number(spinMultiplier);
    if (!Number.isFinite(value) || value < 1 || value > 100) {
      setError("ตัวคูณต้องอยู่ระหว่าง 1x ถึง 100x");
      return;
    }
    setSettingsSaving(true);
    const { data, error: saveError } = await supabase.rpc("c8_admin_set_spin_multiplier", {
      p_multiplier: value,
    });
    setSettingsSaving(false);
    if (saveError) {
      setError("บันทึกตัวคูณไม่สำเร็จ: " + saveError.message);
      return;
    }
    const saved = Array.isArray(data) ? data[0] : data;
    if (saved && typeof saved === "object" && "payout_multiplier" in saved) {
      setSpinMultiplier(String((saved as SpinSettings).payout_multiplier));
    }
    setMessage("บันทึกตัวคูณเกมกระต่ายเรียบร้อย");
  }

  async function saveRabbitChances() {
    setError(""); setMessage("");
    const values = rabbitChances.map(Number); const scatter = Number(scatterChance);
    if (!Number.isFinite(scatter) || scatter < 0 || scatter > 100 || values.some((v) => !Number.isFinite(v) || v < 0 || v > 100)) { setError("เปอร์เซ็นต์ต้องอยู่ระหว่าง 0 ถึง 100"); return; }
    const total = values.reduce((a, b) => a + b, 0) + scatter;
    if (Math.abs(total - 100) > 0.001) { setError("เปอร์เซ็นต์กระต่ายทั้ง 8 ตัวรวมกับ Scatter ต้องเท่ากับ 100% (ตอนนี้ " + total.toFixed(3) + "%)"); return; }
    setSettingsSaving(true);
    const args: Record<string, number> = {};
    values.forEach((v, i) => { args["p_rabbit_" + (i + 1) + "_chance"] = v; });
    args.p_scatter_chance = scatter;
    const { error: saveError } = await supabase.rpc("c8_admin_set_rabbit_chances", args);
    setSettingsSaving(false);
    if (saveError) { setError("บันทึกอัตราออกไม่สำเร็จ: " + saveError.message); return; }
    setMessage("บันทึกอัตราออกกระต่ายทั้ง 8 ตัวเรียบร้อย");
  }

  async function loadMemberContacts() {
    setContactsLoading(true);
    try {
      const response = await fetch("/api/admin/create-member");
      const result = await response.json();
      if (!response.ok) { setError(result.error || "โหลดเบอร์โทรสมาชิกไม่สำเร็จ"); return; }
      const mapped: Record<string, MemberContact> = {};
      for (const user of result.users || []) mapped[user.id] = user;
      setMemberContacts(mapped);
    } catch { setError("เชื่อมต่อระบบเพื่อโหลดเบอร์โทรไม่สำเร็จ"); }
    finally { setContactsLoading(false); }
  }

  async function resetMemberPassword(member: Member) {
    const password = window.prompt("กำหนดรหัสผ่านใหม่ให้ " + (member.display_name || member.user_id) + " (อย่างน้อย 6 ตัวอักษร)");
    if (password === null) return;
    if (password.length < 6 || password.length > 72) { setError("รหัสผ่านใหม่ต้องมี 6–72 ตัวอักษร"); return; }
    if (!window.confirm("ยืนยันตั้งรหัสผ่านใหม่ให้สมาชิกคนนี้หรือไม่?")) return;
    setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/create-member", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: member.user_id, password }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "ตั้งรหัสผ่านใหม่ไม่สำเร็จ"); return; }
      setMessage("ตั้งรหัสผ่านใหม่ให้ " + (member.display_name || member.user_id) + " เรียบร้อยแล้ว");
    } catch { setError("เชื่อมต่อระบบไม่สำเร็จ กรุณาลองอีกครั้ง"); }
  }

  async function assignMemberPhone(member: Member) {
    const phone = window.prompt("กำหนดเบอร์โทรศัพท์ให้ " + (member.display_name || member.user_id) + " (เช่น 0812345678)");
    if (phone === null) return;
    if (!phone.trim()) { setError("กรุณากรอกเบอร์โทรศัพท์"); return; }
    if (!window.confirm("ยืนยันกำหนดเบอร์ " + phone.trim() + " ให้สมาชิกคนนี้หรือไม่?")) return;
    setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/create-member", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: member.user_id, phone: phone.trim() }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "กำหนดเบอร์โทรไม่สำเร็จ"); return; }
      setMemberContacts((current) => ({ ...current, [member.user_id]: { id: member.user_id, phone: result.user.phone, display_name: member.display_name } }));
      setMessage("กำหนดเบอร์โทรให้ " + (member.display_name || member.user_id) + " เรียบร้อยแล้ว สมาชิกใช้เบอร์นี้เข้าสู่ระบบได้");
    } catch { setError("เชื่อมต่อระบบไม่สำเร็จ กรุณาลองอีกครั้ง"); }
  }

  async function createMember() {
    setError("");
    setMessage("");
    if (!newMemberName.trim() || !newMemberPhone.trim() || !newMemberPassword) {
      setError("กรุณากรอกชื่อ เบอร์โทรศัพท์ และรหัสผ่านให้ครบ");
      return;
    }
    if (newMemberPassword.length < 6) {
      setError("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (!window.confirm("ยืนยันสร้างบัญชีสมาชิก " + newMemberName.trim() + " ใช่หรือไม่?")) return;
    setCreatingMember(true);
    try {
      const response = await fetch("/api/admin/create-member", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: newMemberName.trim(), phone: newMemberPhone.trim(), password: newMemberPassword }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "สร้างสมาชิกไม่สำเร็จ");
        return;
      }
      setMessage("สร้างสมาชิก " + newMemberName.trim() + " สำเร็จ เบอร์โทร: " + result.user.phone);
      setNewMemberName("");
      setNewMemberPhone("");
      setNewMemberPassword("");
      await loadData();
    } catch {
      setError("เชื่อมต่อระบบไม่สำเร็จ กรุณาลองอีกครั้ง");
    } finally {
      setCreatingMember(false);
    }
  }

  async function adjustBalance(kind: "credit" | "debit") {
    setError("");
    setMessage("");

    const value = Number(amount);

    if (!selectedUser) {
      setError("กรุณาเลือกบัญชีผู้รับ");
      return;
    }

    if (!Number.isSafeInteger(value) || value <= 0) {
      setError("กรุณากรอกเครดิตเป็นจำนวนเต็มมากกว่า 0");
      return;
    }

    const member = members.find(
      (item) => item.user_id === selectedUser
    );

    if (!member) {
      setError("ไม่พบบัญชีที่เลือก");
      return;
    }

    if (kind === "credit" && Number(treasury?.coins || 0) < value) {
      setError("เครดิตในกองกลางไม่เพียงพอ");
      return;
    }

    if (kind === "debit" && value > Number(member.coins)) {
      setError("เครดิตของบัญชีนี้ไม่เพียงพอ");
      return;
    }

    const actionText =
      kind === "credit"
        ? "จ่ายเครดิตจากกองกลางให้"
        : "หักเครดิตคืนกองกลางจาก";

    const confirmed = window.confirm(
      `${actionText} ${member.display_name || member.user_id} จำนวน ${value.toLocaleString()} เครดิต ใช่หรือไม่?`
    );

    if (!confirmed) return;

    setSaving(true);

    const rpcName =
      kind === "credit"
        ? "c8_admin_pay_from_treasury"
        : "c8_admin_collect_from_member_to_treasury";

    const { error: rpcError } = await supabase.rpc(rpcName, {
      p_user_id: selectedUser,
      p_amount: value,
      p_note: note.trim() || null,
    });

    setSaving(false);

    if (rpcError) {
      setError("ทำรายการไม่สำเร็จ: " + rpcError.message);
      return;
    }

    setMessage(
      kind === "credit"
        ? "จ่ายเครดิตจากกองกลางสำเร็จ"
        : "หักเครดิตคืนกองกลางสำเร็จ"
    );

    setAmount("");
    setNote("");
    await loadData();
  }

  const totalCoins = members.reduce(
    (total, member) => total + Number(member.coins || 0),
    0
  );

  const selectedMember = members.find(
    (member) => member.user_id === selectedUser
  );

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#0b1120",
        color: "#f8fafc",
        padding: 20,
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: 1100, margin: "auto" }}>
        <header>
          <h1 style={{ color: "#38bdf8" }}>CASINO888</h1>
          <p style={{ color: "#94a3b8" }}>ระบบผู้ดูแลระบบ</p>
        </header>

        <nav
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            margin: "25px 0",
          }}
        >
          {menu.map((item) => (
            <button
              key={item}
              onClick={() => {
                setActive(item);
                setError("");
                setMessage("");
                if (item === "บัญชีสมาชิก") void loadMemberContacts();
                if (item === "ตั้งค่าเกมสล็อตกระต่าย") void loadSpinSettings();
                if (item === "ตั้งค่าเกมแข่งกระต่าย") void loadRaceOdds();
              }}
              style={{
                ...button,
                background:
                  active === item ? "#0284c7" : "#172033",
                border: "1px solid #334155",
              }}
            >
              {item}
            </button>
          ))}
        </nav>

        {error && (
          <div style={{ ...panel, color: "#fca5a5", marginBottom: 15 }}>
            {error}
          </div>
        )}

        {message && (
          <div style={{ ...panel, color: "#86efac", marginBottom: 15 }}>
            {message}
          </div>
        )}

        {loading ? (
          <section style={panel}>กำลังโหลดข้อมูล...</section>
        ) : (
          <>
            <h2>{active}</h2>

            {active === "ภาพรวม" && (
              <>
                <section
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit,minmax(200px,1fr))",
                    gap: 15,
                  }}
                >
                  <div style={panel}>
                    <p style={{ color: "#94a3b8" }}>เงินหมุนเวียน</p>
                    <h2 style={{ color: "#4ade80" }}>
                      {Number(treasury?.coins || 0).toLocaleString()}
                    </h2>
                    <p style={{ color: "#64748b", fontSize: 12 }}>
                      {treasury?.treasury_name || "CASINO888 Main Treasury"}
                    </p>
                  </div>

                  <div style={panel}>
                    <p style={{ color: "#94a3b8" }}>สมาชิกทั้งหมด</p>
                    <h2>{members.length.toLocaleString()}</h2>
                  </div>

                  <div style={panel}>
                    <p style={{ color: "#94a3b8" }}>
                      เครดิตรวมในบัญชีสมาชิก
                    </p>
                    <h2>{totalCoins.toLocaleString()}</h2>
                  </div>

                  <div style={panel}>
                    <p style={{ color: "#94a3b8" }}>ประวัติปรับเครดิต</p>
                    <h2>{history.length.toLocaleString()}</h2>
                  </div>
                </section>

                <section style={{ ...panel, marginTop: 18 }}>
                  <h3>ยินดีต้อนรับผู้ดูแลระบบ</h3>
                  <p style={{ color: "#94a3b8" }}>
                    กองกลางเป็นผู้จ่ายเครดิตให้บัญชีสมาชิกทุกบัญชี
                    รวมถึงบัญชีเฮียบุ๊ค (@มิน) ด้วย
                  </p>
                  <button onClick={loadData} style={button}>
                    รีเฟรชข้อมูล
                  </button>
                </section>
              </>
            )}

            {active === "บัญชีสมาชิก" && (
              <section style={panel}>
                <h3>บัญชีสมาชิก ({members.length})</h3>
                <div style={{ overflowX: "auto" }}>
                  <table style={tableStyle}>
                    <thead>
                      <tr>
                        <th style={thStyle}>ชื่อบัญชี</th>
                        <th style={thStyle}>ยอดเครดิต</th>
                        <th style={thStyle}>รายการเติมเดิม</th>
                        <th style={thStyle}>จำนวนเกม</th>
                        <th style={thStyle}>เบอร์โทร</th>
                        <th style={thStyle}>จัดการบัญชี</th>
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((member) => (
                        <tr key={member.user_id}>
                          <td style={tdStyle}>
                            {member.display_name || "ไม่ระบุชื่อ"}
                            {member.display_name === "เฮียบุ๊ค" && (
                              <span style={{ color: "#38bdf8" }}>
                                {" "}(@มิน)
                              </span>
                            )}
                          </td>
                          <td style={tdStyle}>
                            {Number(member.coins).toLocaleString()}
                          </td>
                          <td style={tdStyle}>{member.topup_count}</td>
                          <td style={tdStyle}>{member.spin_count}</td>
                          <td style={tdStyle}>{contactsLoading ? "กำลังโหลด..." : (memberContacts[member.user_id]?.phone || "ไม่มีเบอร์ใน Auth")}</td>
                          <td style={tdStyle}><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><button type="button" onClick={() => void assignMemberPhone(member)} style={{ ...button, padding: "7px 10px", background: "#0369a1" }}>กำหนดเบอร์โทร</button><button type="button" onClick={() => void resetMemberPassword(member)} style={{ ...button, padding: "7px 10px", background: "#b45309" }}>ตั้งรหัสผ่านใหม่</button></div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {members.length === 0 && <p>ยังไม่มีสมาชิก</p>}
                <button type="button" onClick={() => void loadMemberContacts()} disabled={contactsLoading} style={{ ...button, marginTop: 12, background: "#334155" }}>{contactsLoading ? "กำลังโหลดเบอร์โทร..." : "รีเฟรชเบอร์โทรสมาชิก"}</button>
              </section>
            )}

            {(active === "เพิ่มเครดิต" || active === "หักเครดิต") && (
              <section style={{ ...panel, maxWidth: 500 }}>
                <h3>{active}</h3>

                <div
                  style={{
                    background: "#0b1120",
                    border: "1px solid #334155",
                    borderRadius: 9,
                    padding: 13,
                    marginBottom: 18,
                  }}
                >
                  <p style={{ color: "#94a3b8", margin: 0 }}>
                    เครดิตคงเหลือในกองกลาง
                  </p>
                  <h2 style={{ color: "#4ade80", marginBottom: 0 }}>
                    {Number(treasury?.coins || 0).toLocaleString()}
                  </h2>
                </div>

                <label>เลือกบัญชีผู้รับ / บัญชีสมาชิก</label>
                <select
                  value={selectedUser}
                  onChange={(event) =>
                    setSelectedUser(event.target.value)
                  }
                  style={field}
                >
                  <option value="">-- เลือกบัญชี --</option>
                  {members.map((member) => (
                    <option
                      key={member.user_id}
                      value={member.user_id}
                    >
                      {member.display_name || member.user_id} —{" "}
                      {Number(member.coins).toLocaleString()} เครดิต
                    </option>
                  ))}
                </select>

                {selectedMember && (
                  <p style={{ color: "#38bdf8" }}>
                    ยอดเครดิตปัจจุบัน:{" "}
                    {Number(selectedMember.coins).toLocaleString()}
                  </p>
                )}

                <label>จำนวนเครดิต</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="กรอกจำนวนเครดิต"
                  style={field}
                />

                <label>หมายเหตุ</label>
                <input
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="หมายเหตุ (ไม่บังคับ)"
                  style={field}
                />

                <button
                  disabled={saving || members.length === 0}
                  onClick={() =>
                    adjustBalance(
                      active === "เพิ่มเครดิต" ? "credit" : "debit"
                    )
                  }
                  style={{
                    ...button,
                    width: "100%",
                    background:
                      active === "เพิ่มเครดิต" ? "#15803d" : "#b91c1c",
                    opacity: saving ? 0.6 : 1,
                  }}
                >
                  {saving
                    ? "กำลังบันทึก..."
                    : active === "เพิ่มเครดิต"
                      ? "ยืนยันจ่ายเครดิตจากกองกลาง"
                      : "ยืนยันหักเครดิตคืนกองกลาง"}
                </button>
              </section>
            )}

            {active === "สร้างสมาชิก" && (
              <section style={{ ...panel, maxWidth: 520 }}>
                <h3>สร้างบัญชีสมาชิกใหม่</h3>
                <p style={{ color: "#94a3b8" }}>แอดมินสร้างบัญชีด้วยเบอร์โทรศัพท์และกำหนดรหัสผ่านให้สมาชิกได้จากหน้านี้ บัญชีใหม่เริ่มต้น 0 เครดิต</p>
                <label>ชื่อที่แสดง</label>
                <input maxLength={40} value={newMemberName} onChange={event => setNewMemberName(event.target.value)} placeholder="ชื่อสมาชิก" style={field} />
                <label>เบอร์โทรศัพท์</label>
                <input type="tel" inputMode="tel" autoComplete="tel" value={newMemberPhone} onChange={event => setNewMemberPhone(event.target.value)} placeholder="08XXXXXXXX" style={field} />
                <label>รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)</label>
                <input type="password" autoComplete="new-password" value={newMemberPassword} onChange={event => setNewMemberPassword(event.target.value)} placeholder="กำหนดรหัสผ่านให้สมาชิก" style={field} />
                <button disabled={creatingMember} onClick={createMember} style={{ ...button, width: "100%", background: "#15803d", opacity: creatingMember ? 0.6 : 1 }}>
                  {creatingMember ? "กำลังสร้างบัญชี..." : "สร้างบัญชีสมาชิก"}
                </button>
                <p style={{ color: "#94a3b8", fontSize: 12, marginTop: 12 }}>หมายเหตุ: บัญชีจะยืนยันเบอร์โทรโดยแอดมิน ไม่ต้องส่ง OTP SMS ขณะสร้าง</p>
              </section>
            )}

            {active === "ตั้งค่าเกมสล็อตกระต่าย" && (
              <section style={{ ...panel, maxWidth: 520 }}>
                <h3>ตั้งค่าเกมสล็อตกระต่าย</h3>
                <p style={{ color: "#94a3b8" }}>ตั้งค่าตัวคูณรางวัลและอัตราออกของสัญลักษณ์ในเกมสล็อต</p>
                {settingsLoading ? <p>กำลังโหลดค่าตั้งค่าเกม...</p> : (
                  <>
                    <label htmlFor="spin-multiplier">ตัวคูณรางวัล (1x–100x)</label>
                    <input id="spin-multiplier" type="number" min="1" max="100" step="0.01" value={spinMultiplier} onChange={(event) => setSpinMultiplier(event.target.value)} style={field} />
                    <button disabled={settingsSaving} onClick={saveSpinMultiplier} style={{ ...button, width: "100%" }}>{settingsSaving ? "กำลังบันทึก..." : "บันทึกตัวคูณ"}</button>
                    <hr style={{ borderColor: "#334155", margin: "22px 0" }} />
                    <h3>อัตราออกของสัญลักษณ์</h3>
                    <label>Scatter (%)</label>
                    <input type="number" min="0" max="100" step="0.001" value={scatterChance} onChange={(event) => setScatterChance(event.target.value)} style={field} />
                    {rabbitChances.map((value, index) => (
                      <div key={index}>
                        <label>กระต่ายตัวที่ {index + 1} (%)</label>
                        <input type="number" min="0" max="100" step="0.001" value={value} onChange={(event) => setRabbitChances((old) => old.map((v, i) => i === index ? event.target.value : v))} style={field} />
                      </div>
                    ))}
                    <p style={{ color: "#94a3b8" }}>รวมปัจจุบัน: {(rabbitChances.reduce((sum, value) => sum + (Number(value) || 0), Number(scatterChance) || 0)).toFixed(3)}%</p>
                    <button disabled={settingsSaving} onClick={saveRabbitChances} style={{ ...button, width: "100%", background: "#15803d" }}>{settingsSaving ? "กำลังบันทึก..." : "บันทึกอัตราชนะ"}</button>
                  </>
                )}
                <button onClick={loadSpinSettings} disabled={settingsLoading} style={{ ...button, marginTop: 12, background: "#334155" }}>โหลดค่าปัจจุบันอีกครั้ง</button>
              </section>
            )}

            {active === "ตั้งค่าเกมแข่งกระต่าย" && (
              <section style={{ ...panel, maxWidth: 650 }}>
                <div style={{ marginBottom: 18, padding: 14, borderRadius: 10, background: "#0b1120", border: "1px solid #0ea5e9" }}>
                  <h3 style={{ marginTop: 0 }}>จัดการรอบการแข่งขัน</h3>
                  <p style={{ color: "#94a3b8" }}>สร้างรอบใหม่ เปิดรับเดิมพัน เริ่มการแข่งขัน และปิดรอบเพื่อจ่ายรางวัล</p>
                  <a href="/admin/race" style={{ ...button, display: "inline-block", textDecoration: "none", background: "#15803d", fontWeight: 700 }}>ไปหน้าจัดการรอบ / เปิดรับเดิมพัน →</a>
                </div>
                <h3>กำหนดอัตราชนะเกมแข่งกระต่าย 8 ตัว</h3>
                <p style={{ color: "#94a3b8" }}>ปรับโอกาสชนะของกระต่ายแต่ละตัวได้โดยตรงจากฐานข้อมูล อัตรารวมทั้ง 8 ตัวต้องเท่ากับ 100% (ไม่มี Scatter)</p>
                {raceLoading ? <p>กำลังโหลดอัตราชนะ...</p> : (
                  <>
                    {raceChances.map((value, index) => (
                      <div key={index}>
                        <label>🐰 กระต่ายตัวที่ {index + 1} (%)</label>
                        <input type="number" min="0" max="100" step="0.01" value={value} onChange={(event) => setRaceChances((old) => old.map((v, i) => i === index ? event.target.value : v))} style={field} />
                      </div>
                    ))}
                    <p style={{ color: Math.abs(raceChances.reduce((sum, value) => sum + (Number(value) || 0), 0) - 100) < 0.001 ? "#86efac" : "#fbbf24" }}>รวมปัจจุบัน: {raceChances.reduce((sum, value) => sum + (Number(value) || 0), 0).toFixed(3)}%</p>
                    <button disabled={raceSaving || raceLoading} onClick={saveRaceOdds} style={{ ...button, width: "100%", background: "#15803d" }}>{raceSaving ? "กำลังบันทึก..." : "บันทึกอัตราชนะเกมแข่ง"}</button>
                  </>
                )}
                <button onClick={loadRaceOdds} disabled={raceLoading || raceSaving} style={{ ...button, marginTop: 12, background: "#334155" }}>โหลดอัตราชนะปัจจุบันอีกครั้ง</button>
              </section>
            )}

            {active === "ประวัติรายการ" && (
              <section style={panel}>
                <h3>ประวัติปรับเครดิต (ล่าสุดไม่เกิน 200 รายการ)</h3>
                <div style={{ overflowX: "auto" }}>
                  <table style={tableStyle}>
                    <thead>
                      <tr>
                        <th style={thStyle}>วันเวลา</th>
                        <th style={thStyle}>บัญชี</th>
                        <th style={thStyle}>ประเภท</th>
                        <th style={thStyle}>จำนวน</th>
                        <th style={thStyle}>ก่อนทำรายการ</th>
                        <th style={thStyle}>หลังทำรายการ</th>
                        <th style={thStyle}>หมายเหตุ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((item) => (
                        <tr key={item.adjustment_id}>
                          <td style={tdStyle}>
                            {new Date(item.created_at).toLocaleString("th-TH")}
                          </td>
                          <td style={tdStyle}>
                            {item.display_name || item.member_id}
                          </td>
                          <td style={tdStyle}>
                            {item.kind === "credit" ? "เพิ่มเครดิต" : "หักเครดิต"}
                          </td>
                          <td style={tdStyle}>
                            {Number(item.amount).toLocaleString()}
                          </td>
                          <td style={tdStyle}>
                            {Number(item.balance_before).toLocaleString()}
                          </td>
                          <td style={tdStyle}>
                            {Number(item.balance_after).toLocaleString()}
                          </td>
                          <td style={tdStyle}>{item.note || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {history.length === 0 && (
                  <p>ยังไม่มีประวัติการปรับเครดิต</p>
                )}
              </section>
            )}
          </>
        )}

        <p
          style={{
            color: "#64748b",
            fontSize: 12,
            marginTop: 30,
            textAlign: "center",
          }}
        >
          เครดิตเป็นหน่วยเสมือนภายในระบบ ไม่มีมูลค่าเงินสด
        </p>
      </div>
    </main>
  );
}

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  minWidth: 650,
};

const thStyle: React.CSSProperties = {
  textAlign: "left",
  padding: 12,
  borderBottom: "1px solid #475569",
  color: "#38bdf8",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: 12,
  borderBottom: "1px solid #263449",
  whiteSpace: "nowrap",
};
