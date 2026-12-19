
"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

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
  const [selectedUser, setSelectedUser] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const menu = [
    "ภาพรวม",
    "บัญชีสมาชิก",
    "เพิ่มเครดิต",
    "หักเครดิต",
    "ประวัติรายการ",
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

    const [memberResult, historyResult] = await Promise.all([
      supabase.rpc("c8_admin_list_slot_members"),
      supabase.rpc("c8_admin_list_slot_adjustments"),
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

    setMembers((memberResult.data || []) as Member[]);
    setHistory((historyResult.data || []) as History[]);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function adjustBalance(kind: "credit" | "debit") {
    setError("");
    setMessage("");

    const value = Number(amount);

    if (!selectedUser) {
      setError("กรุณาเลือกสมาชิก");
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
      setError("ไม่พบสมาชิก");
      return;
    }

    if (kind === "debit" && value > Number(member.coins)) {
      setError("เครดิตของสมาชิกไม่เพียงพอ");
      return;
    }

    const confirmed = window.confirm(
      `${kind === "credit" ? "เพิ่ม" : "หัก"} ${value.toLocaleString()} เครดิต ให้ ${member.display_name || member.user_id} ใช่หรือไม่?`
    );

    if (!confirmed) return;

    setSaving(true);

    const { error: rpcError } = await supabase.rpc(
      "c8_admin_adjust_slot_balance",
      {
        p_user_id: selectedUser,
        p_kind: kind,
        p_amount: value,
        p_note: note.trim() || null,
      }
    );

    setSaving(false);

    if (rpcError) {
      setError("ทำรายการไม่สำเร็จ: " + rpcError.message);
      return;
    }

    setMessage("บันทึกรายการสำเร็จ");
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
              onClick={() => setActive(item)}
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
                    <p style={{ color: "#94a3b8" }}>สมาชิกทั้งหมด</p>
                    <h2>{members.length.toLocaleString()}</h2>
                  </div>

                  <div style={panel}>
                    <p style={{ color: "#94a3b8" }}>ยอดเครดิตรวม</p>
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
                    จัดการเครดิตและตรวจสอบประวัติสมาชิก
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
                        <th style={thStyle}>ชื่อสมาชิก</th>
                        <th style={thStyle}>ยอดเครดิต</th>
                        <th style={thStyle}>รายการเติมเดิม</th>
                        <th style={thStyle}>จำนวนเกม</th>
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((member) => (
                        <tr key={member.user_id}>
                          <td style={tdStyle}>
                            {member.display_name || "ไม่ระบุชื่อ"}
                          </td>
                          <td style={tdStyle}>
                            {Number(member.coins).toLocaleString()}
                          </td>
                          <td style={tdStyle}>{member.topup_count}</td>
                          <td style={tdStyle}>{member.spin_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {members.length === 0 && <p>ยังไม่มีสมาชิก</p>}
              </section>
            )}

            {(active === "เพิ่มเครดิต" || active === "หักเครดิต") && (
              <section style={{ ...panel, maxWidth: 500 }}>
                <h3>{active}</h3>

                <label>เลือกสมาชิก</label>
                <select
                  value={selectedUser}
                  onChange={(event) =>
                    setSelectedUser(event.target.value)
                  }
                  style={field}
                >
                  <option value="">-- เลือกสมาชิก --</option>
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
                      ? "ยืนยันเพิ่มเครดิต"
                      : "ยืนยันหักเครดิต"}
                </button>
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
                        <th style={thStyle}>สมาชิก</th>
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
