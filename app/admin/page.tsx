"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

type MemberContact = { id: string; phone: string | null; display_name: string | null; };
type GameMaintenance = { game_key: string; game_name: string; is_open: boolean; maintenance_message: string; updated_at: string | null; };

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

type Withdrawal = {
  id: string; user_id: string; display_name: string | null; bank_name: string;
  account_name: string; account_number: string; amount: number;
  status: "pending" | "approved" | "rejected"; admin_note: string | null; created_at: string;
};

type Treasury = {
  treasury_id: string;
  treasury_name: string;
  coins: number;
  updated_at: string;
};


const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

const LARGE_DEBIT_CONFIRMATION_THRESHOLD = 1000;

const panel: React.CSSProperties = {
  background: "linear-gradient(145deg, rgba(38,25,10,.96), rgba(19,16,13,.98))",
  padding: 20,
  borderRadius: 13,
  border: "1px solid #d4a642",
  boxShadow: "0 0 0 1px rgba(255,196,75,.12), 0 0 18px rgba(212,166,66,.12), inset 0 0 18px rgba(212,166,66,.05)",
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
  const [realDepositTotal, setRealDepositTotal] = useState("0");
  const [realDepositDraft, setRealDepositDraft] = useState("0");
  const [editingRealDepositTotal, setEditingRealDepositTotal] = useState(false);
  const [savingRealDepositTotal, setSavingRealDepositTotal] = useState(false);
  const [displayMemberTotal, setDisplayMemberTotal] = useState("0");
  const [displayMemberDraft, setDisplayMemberDraft] = useState("0");
  const [editingDisplayMemberTotal, setEditingDisplayMemberTotal] = useState(false);
  const [savingDisplayMemberTotal, setSavingDisplayMemberTotal] = useState(false);
  const [selectedUser, setSelectedUser] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberPhone, setNewMemberPhone] = useState("");
  const [newMemberPassword, setNewMemberPassword] = useState("");
  const [creatingMember, setCreatingMember] = useState(false);
  const [memberContacts, setMemberContacts] = useState<Record<string, MemberContact>>({});
  const [contactsLoading, setContactsLoading] = useState(false);
  const [gameConfig, setGameConfig] = useState({ scatter: 4.5, wild: 6, win: 10, m3: 2, m4: 5, m5: 10, m6: 20 });
  const [gameConfigLoading, setGameConfigLoading] = useState(false);
  const [dragonWinRate, setDragonWinRate] = useState(10);
  const [dragonConfigLoading, setDragonConfigLoading] = useState(false);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [withdrawalsLoading, setWithdrawalsLoading] = useState(false);
  const [hiloConfig, setHiloConfig] = useState({ enabled: true, min: 10, max: 1000, winRate: 25 });
  const [hiloLoading, setHiloLoading] = useState(false);
  const [baccaratConfig, setBaccaratConfig] = useState({ min: 1, max: 5000, player: 2, banker: 1.95, tie: 9, winRate: 25 });
  const [baccaratConfigLoading, setBaccaratConfigLoading] = useState(false);
  const [baccaratStats, setBaccaratStats] = useState({ total_rounds: 0, player_rounds: 0, banker_rounds: 0, tie_rounds: 0 });
  const [baccaratStatsLoading, setBaccaratStatsLoading] = useState(false);
  const [gameMaintenance, setGameMaintenance] = useState<GameMaintenance[]>([]);
  const [gameMaintenanceLoading, setGameMaintenanceLoading] = useState(false);
  const [fourLightsWinRate, setFourLightsWinRate] = useState(25);
  const [fourLightsConfigLoading, setFourLightsConfigLoading] = useState(false);


  const menu = [
    "ภาพรวม",
    "บัญชีสมาชิก",
    "สร้างสมาชิก",
    "เพิ่มเครดิต",
    "หักเครดิต",
    "ประวัติรายการ",
    "คำขอถอนเงิน",
    "ปรับอัตราแพ้ชนะ สาวถ้ำ",
    "ปรับอัตราแพ้ชนะ มังกร",
    "ปรับอัตราชนะ ไฮโล",
    "ปรับเกมส์บาคาร่า",
    "ปรับอัตราชนะ 4 ดวงนำโชค",
    "จัดการสถานะเกม",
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
    const { data: metricData } = await supabase.from("c8_admin_dashboard_metrics").select("metric_value").eq("metric_key", "real_deposit_total").maybeSingle();
    if (metricData) {
      const savedTotal = String(metricData.metric_value ?? 0);
      setRealDepositTotal(savedTotal);
      setRealDepositDraft(savedTotal);
    }
    const { data: memberMetricData } = await supabase.from("c8_admin_dashboard_metrics").select("metric_value").eq("metric_key", "display_member_total").maybeSingle();
    const savedMemberTotal = String(memberMetricData?.metric_value ?? (memberResult.data || []).length);
    setDisplayMemberTotal(savedMemberTotal);
    setDisplayMemberDraft(savedMemberTotal);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function saveRealDepositTotal(nextValue: string) {
    const value = Number(nextValue);
    if (!Number.isFinite(value) || value < 0) {
      setError("กรุณากรอกยอดเงินจริงเป็นตัวเลขตั้งแต่ 0 ขึ้นไป");
      setRealDepositDraft(realDepositTotal);
      setEditingRealDepositTotal(false);
      return;
    }
    setSavingRealDepositTotal(true);
    setError("");
    setMessage("");
    const { error: saveError } = await supabase.from("c8_admin_dashboard_metrics").upsert(
      { metric_key: "real_deposit_total", metric_value: value, updated_at: new Date().toISOString() },
      { onConflict: "metric_key" }
    );
    setSavingRealDepositTotal(false);
    if (saveError) {
      setError("บันทึกยอดเติมเงินจริงไม่สำเร็จ: " + saveError.message);
      setRealDepositDraft(realDepositTotal);
      return;
    }
    const savedValue = String(value);
    setRealDepositTotal(savedValue);
    setRealDepositDraft(savedValue);
    setEditingRealDepositTotal(false);
    setMessage("บันทึกยอดเติมเงินจริงแล้ว");
  }

  async function saveDisplayMemberTotal(nextValue: string) {
    const value = Number(nextValue);
    if (!Number.isSafeInteger(value) || value < 0) {
      setError("จำนวนสมาชิกที่แสดงต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
      setDisplayMemberDraft(displayMemberTotal);
      setEditingDisplayMemberTotal(false);
      return;
    }
    setSavingDisplayMemberTotal(true);
    setError("");
    setMessage("");
    const { error: saveError } = await supabase.from("c8_admin_dashboard_metrics").upsert(
      { metric_key: "display_member_total", metric_value: value, updated_at: new Date().toISOString() },
      { onConflict: "metric_key" }
    );
    setSavingDisplayMemberTotal(false);
    if (saveError) {
      setError("บันทึกจำนวนสมาชิกที่แสดงไม่สำเร็จ: " + saveError.message);
      setDisplayMemberDraft(displayMemberTotal);
      return;
    }
    const savedValue = String(value);
    setDisplayMemberTotal(savedValue);
    setDisplayMemberDraft(savedValue);
    setEditingDisplayMemberTotal(false);
    setMessage("บันทึกจำนวนสมาชิกที่แสดงแล้ว (ไม่กระทบบัญชีสมาชิกจริง)");
  }

  async function loadWithdrawals() {
    setWithdrawalsLoading(true);
    const { data, error: rpcError } = await supabase.rpc("c8_admin_list_withdrawals");
    setWithdrawalsLoading(false);
    if (rpcError) { setError("โหลดคำขอถอนเงินไม่สำเร็จ: " + rpcError.message); return; }
    setWithdrawals(Array.isArray(data) ? data as Withdrawal[] : []);
  }

  async function decideWithdrawal(item: Withdrawal, decision: "approved" | "rejected") {
    const label = decision === "approved" ? "อนุมัติคำขอ" : "ปฏิเสธและคืนเครดิต";
    if (!window.confirm(`${label} ${Number(item.amount).toLocaleString()} เครดิต ของ ${item.display_name || item.user_id} ใช่หรือไม่?`)) return;
    setError(""); setMessage(""); setSaving(true);
    const { error: rpcError } = await supabase.rpc("c8_admin_decide_withdrawal", {
      p_request_id: item.id, p_decision: decision, p_admin_note: null
    });
    setSaving(false);
    if (rpcError) { setError("ดำเนินการไม่สำเร็จ: " + rpcError.message); return; }
    setMessage(decision === "approved" ? "อนุมัติคำขอถอนเงินแล้ว" : "ปฏิเสธคำขอและคืนเครดิตแล้ว");
    await loadWithdrawals();
    await loadData();
  }

  async function loadGameConfig() {
    setGameConfigLoading(true);
    const { data, error: rpcError } = await supabase.rpc("c8_admin_get_cave_queen_config");
    setGameConfigLoading(false);
    if (rpcError || !data) {
      setError("โหลดค่าตั้งค่าเกมไม่สำเร็จ: " + (rpcError?.message || "ไม่พบข้อมูล") + " — ตรวจสอบว่าได้รัน SQL migration แล้ว");
      return;
    }
    setGameConfig({
      scatter: Number(data.scatter_probability) * 100,
      wild: Number(data.wild_probability) * 100,
      win: Number(data.win_probability ?? 10) * 100,
      m3: Number(data.mult_3), m4: Number(data.mult_4),
      m5: Number(data.mult_5), m6: Number(data.mult_6),
    });
  }

  async function saveGameConfig() {
    setError(""); setMessage("");
    const values = [gameConfig.scatter, gameConfig.wild, gameConfig.win, gameConfig.m3, gameConfig.m4, gameConfig.m5, gameConfig.m6];
    if (values.some((v) => !Number.isFinite(Number(v))) ||
        gameConfig.scatter < 0 || gameConfig.scatter > 25 ||
        gameConfig.wild < 0 || gameConfig.wild > 25 ||
        gameConfig.scatter + gameConfig.wild > 50 || gameConfig.win < 0 || gameConfig.win > 100 ||
        [gameConfig.m3, gameConfig.m4, gameConfig.m5, gameConfig.m6].some((v) => !Number.isInteger(Number(v)) || v < 0 || v > 1000)) {
      setError("ค่าความน่าจะเป็นต้องอยู่ 0–25% ต่อชนิด และรวมกันไม่เกิน 50%; ตัวคูณต้องเป็นจำนวนเต็ม 0–1000");
      return;
    }
    setSaving(true);
    const { error: rpcError } = await supabase.rpc("c8_admin_set_cave_queen_config", {
      p_scatter_probability: Number(gameConfig.scatter) / 100,
      p_wild_probability: Number(gameConfig.wild) / 100,
      p_win_probability: Number(gameConfig.win) / 100,
      p_mult_3: Number(gameConfig.m3), p_mult_4: Number(gameConfig.m4),
      p_mult_5: Number(gameConfig.m5), p_mult_6: Number(gameConfig.m6),
    });
    setSaving(false);
    if (rpcError) { setError("บันทึกค่าตั้งค่าไม่สำเร็จ: " + rpcError.message); return; }
    setMessage("บันทึกค่าปรับอัตราแพ้ชนะ สาวถ้ำแล้ว มีผลกับรอบถัดไป");
    await loadGameConfig();
  }

  async function loadDragonConfig() {
    setDragonConfigLoading(true);
    const { data, error: rpcError } = await supabase.rpc("c8_admin_get_dragon_mahjong_config");
    setDragonConfigLoading(false);
    if (rpcError || !data) {
      setError("โหลดอัตราชนะมังกรไม่สำเร็จ: " + (rpcError?.message || "ไม่พบข้อมูล") + " — ตรวจสอบว่าได้รัน SQL migration แล้ว");
      return;
    }
    setDragonWinRate(Number(data.win_probability ?? 0.10) * 100);
  }

  async function saveDragonConfig() {
    setError(""); setMessage("");
    if (!Number.isFinite(dragonWinRate) || dragonWinRate < 0 || dragonWinRate > 100) {
      setError("อัตราชนะต้องอยู่ระหว่าง 0–100%");
      return;
    }
    setSaving(true);
    const { error: rpcError } = await supabase.rpc("c8_admin_set_dragon_mahjong_config", {
      p_win_probability: dragonWinRate / 100,
    });
    setSaving(false);
    if (rpcError) { setError("บันทึกอัตราชนะมังกรไม่สำเร็จ: " + rpcError.message); return; }
    setMessage("บันทึกอัตราแพ้ชนะเกมมังกรแล้ว มีผลกับรอบถัดไป");
    await loadDragonConfig();
  }

  async function loadHiloConfig() {
    setHiloLoading(true);
    const { data, error: rpcError } = await supabase.rpc("c8_admin_get_hilo_config");
    setHiloLoading(false);
    if (rpcError || !data) { setError("โหลดค่าไฮโลไม่สำเร็จ: " + (rpcError?.message || "ไม่พบข้อมูล") + " — ตรวจสอบ SQL migration"); return; }
    setHiloConfig({ enabled: Boolean(data.enabled), min: Number(data.min_bet), max: Number(data.max_bet), winRate: Number(data.win_probability ?? 0.25) * 100 });
  }

  async function saveHiloConfig() {
    setError(""); setMessage("");
    if (!Number.isInteger(hiloConfig.min) || !Number.isInteger(hiloConfig.max) || hiloConfig.min < 1 || hiloConfig.max < hiloConfig.min || hiloConfig.max > 100000 || !Number.isFinite(hiloConfig.winRate) || hiloConfig.winRate < 0 || hiloConfig.winRate > 100) { setError("กำหนดช่วงแต้มเกมหรืออัตราชนะไม่ถูกต้อง"); return; }
    setSaving(true);
    const { error: rpcError } = await supabase.rpc("c8_admin_set_hilo_config", { p_enabled: hiloConfig.enabled, p_min_bet: hiloConfig.min, p_max_bet: hiloConfig.max, p_win_probability: hiloConfig.winRate / 100 });
    setSaving(false);
    if (rpcError) { setError("บันทึกค่าไฮโลไม่สำเร็จ: " + rpcError.message); return; }
    setMessage("บันทึกการตั้งค่าไฮโลแล้ว");
    await loadHiloConfig();
  }
  async function loadBaccaratConfig() {
    setBaccaratConfigLoading(true);
    const { data, error: rpcError } = await supabase.rpc("c8_baccarat_admin_get_config");
    setBaccaratConfigLoading(false);
    if (rpcError || !data) { setError("โหลดค่าบาคาราไม่สำเร็จ: " + (rpcError?.message || "ไม่พบข้อมูล")); return; }
    setBaccaratConfig({ min: Number(data.min_bet), max: Number(data.max_bet), player: Number(data.player_payout), banker: Number(data.banker_payout), tie: Number(data.tie_payout), winRate: Number(data.disclosed_win_rate ?? 25) });
    setBaccaratStatsLoading(true);
    const { data: stats, error: statsError } = await supabase.rpc("c8_baccarat_admin_get_stats");
    setBaccaratStatsLoading(false);
    if (!statsError && stats) setBaccaratStats(stats);
  }

  async function saveBaccaratConfig() {
    setError(""); setMessage("");
    const { min, max, player, banker, tie, winRate } = baccaratConfig;
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min || max > 1000000000 || ![player, banker, tie].every(v => Number.isFinite(v) && v > 0 && v <= 100) || !Number.isFinite(winRate) || winRate < 0 || winRate > 100) { setError("กรุณาตรวจสอบวงเงินเดิมพันและอัตราจ่าย"); return; }
    setSaving(true);
    const { error: rpcError } = await supabase.rpc("c8_baccarat_admin_set_config", { p_min_bet: min, p_max_bet: max, p_player_payout: player, p_banker_payout: banker, p_tie_payout: tie });
    setSaving(false);
    if (rpcError) { setError("บันทึกการตั้งค่าบาคาราไม่สำเร็จ: " + rpcError.message); return; }
    const { error: rateError } = await supabase.rpc("c8_baccarat_admin_set_disclosed_win_rate", { p_rate: winRate });
    if (rateError) { setSaving(false); setError("บันทึกอัตราชนะไม่สำเร็จ: " + rateError.message); return; }
    setMessage("บันทึกการตั้งค่าบาคาราและอัตราชนะแล้ว มีผลกับรอบใหม่");
    await loadBaccaratConfig();
  }

  async function loadFourLightsConfig() {
    setFourLightsConfigLoading(true);
    const { data, error: rpcError } = await supabase.rpc("c8_admin_get_four_lights_config");
    setFourLightsConfigLoading(false);
    if (rpcError || !data) { setError("โหลดอัตราชนะ Lucky Four ไม่สำเร็จ: " + (rpcError?.message || "ไม่พบข้อมูล")); return; }
    setFourLightsWinRate(Number(data.win_probability ?? 0.25) * 100);
  }

  async function saveFourLightsConfig() {
    setError(""); setMessage("");
    if (!Number.isFinite(fourLightsWinRate) || fourLightsWinRate < 0 || fourLightsWinRate > 100) { setError("อัตราชนะต้องอยู่ระหว่าง 0–100%"); return; }
    setSaving(true);
    const { error: rpcError } = await supabase.rpc("c8_admin_set_four_lights_config", { p_win_probability: fourLightsWinRate / 100 });
    setSaving(false);
    if (rpcError) { setError("บันทึกอัตราชนะ Lucky Four ไม่สำเร็จ: " + rpcError.message); return; }
    setMessage("บันทึกอัตราชนะ Lucky Four แล้ว มีผลกับรอบถัดไป");
    await loadFourLightsConfig();
  }

  async function loadGameMaintenance() {
    setGameMaintenanceLoading(true);
    const { data, error: rpcError } = await supabase.rpc("c8_game_maintenance_list");
    setGameMaintenanceLoading(false);
    if (rpcError) { setError("โหลดสถานะเกมไม่สำเร็จ: " + rpcError.message); return; }
    setGameMaintenance(Array.isArray(data) ? data as GameMaintenance[] : []);
  }

  async function saveGameMaintenance(game: GameMaintenance, isOpen: boolean) {
    setError(""); setMessage(""); setSaving(true);
    const { error: rpcError } = await supabase.rpc("c8_game_maintenance_set", {
      p_game_key: game.game_key,
      p_is_open: isOpen,
      p_message: game.maintenance_message
    });
    setSaving(false);
    if (rpcError) { setError("บันทึกสถานะเกมไม่สำเร็จ: " + rpcError.message); return; }
    setMessage(isOpen ? "เปิดให้บริการ " + game.game_name + " แล้ว" : "ปิดปรับปรุง " + game.game_name + " แล้ว");
    await loadGameMaintenance();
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
    setError(""); setMessage("");
    if (!newMemberName.trim() || !newMemberPhone.trim() || !newMemberPassword) { setError("กรุณากรอกชื่อ เบอร์โทรศัพท์ และรหัสผ่านให้ครบ"); return; }
    const compactPhone = newMemberPhone.replace(/[\s()-]/g, "");
    if (!(/^(0[0-9]{9}|66[0-9]{9}|\+66[0-9]{9})$/.test(compactPhone))) { setError("เบอร์โทรศัพท์ไทยต้องมี 10 หลัก เช่น 0655538382 (เบอร์ที่กรอกมี " + compactPhone.replace(/\D/g, "").length + " หลัก)"); return; }
    if (newMemberPassword.length < 6 || newMemberPassword.length > 72) { setError("รหัสผ่านต้องมี 6–72 ตัวอักษร"); return; }
    if (!window.confirm("ยืนยันสร้างบัญชีสมาชิก " + newMemberName.trim() + " ใช่หรือไม่?")) return;
    setCreatingMember(true);
    try {
      const response = await fetch("/api/admin/create-member", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ displayName: newMemberName.trim(), phone: newMemberPhone.trim(), password: newMemberPassword }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "สร้างสมาชิกไม่สำเร็จ"); return; }
      setMessage("สร้างสมาชิก " + newMemberName.trim() + " สำเร็จ เบอร์โทร: " + result.user.phone);
      setNewMemberName(""); setNewMemberPhone(""); setNewMemberPassword("");
      await loadData();
    } catch { setError("เชื่อมต่อระบบไม่สำเร็จ กรุณาลองอีกครั้ง"); }
    finally { setCreatingMember(false); }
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

    if (kind === "debit" && value >= LARGE_DEBIT_CONFIRMATION_THRESHOLD) {
      const typedAmount = window.prompt(
        `รายการหักเครดิตจำนวน ${value.toLocaleString()} เครดิต ถือเป็นรายการยอดสูง\nยอดสมาชิกก่อนหัก: ${Number(member.coins).toLocaleString()} เครดิต\nยอดคงเหลือหลังหัก: ${(Number(member.coins) - value).toLocaleString()} เครดิต\n\nเพื่อยืนยัน ให้พิมพ์จำนวน ${value} แล้วกดตกลง`
      );
      if (typedAmount !== String(value)) {
        setError("ยกเลิกรายการ: จำนวนที่ยืนยันไม่ตรงกัน");
        return;
      }
    }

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
      className="admin-scene"
      style={{
        minHeight: "100vh",
        background: "radial-gradient(ellipse at 50% 0%, rgba(133,82,16,.22), transparent 45%), linear-gradient(135deg, #050403 0%, #171006 42%, #211607 72%, #070605 100%)",
        backgroundAttachment: "fixed",
        color: "#fff7ed",
        padding: 20,
        fontFamily: "Arial, sans-serif",
      }}
    >
      <style jsx>{`
        .admin-scene { position: relative; isolation: isolate; overflow: hidden; }
        /* Gold typography is applied to labels and headings only; numeric values keep their existing colors. */
        .admin-scene p, .admin-scene label, .admin-scene h1, .admin-scene h3, .admin-scene h4, .admin-scene th {
          color: #f5c85b !important;
          font-family: Georgia, "Noto Serif Thai", serif;
          text-shadow: 0 0 7px rgba(255,194,64,.38), 0 0 16px rgba(212,166,66,.2);
        }
        .admin-scene h2 { color: #ff2525 !important; text-shadow: 0 0 10px rgba(255,20,20,.18); }
        .admin-scene input, .admin-scene select, .admin-scene textarea { border-color: #bd9138 !important; }
        .admin-scene section, .admin-scene article { border-color: #bd9138 !important; }
        .admin-scene table th { border-color: #bd9138 !important; }
        .admin-scene table td { border-color: rgba(212,166,66,.45) !important; }
        .admin-scene::before, .admin-scene::after { content: ""; position: fixed; inset: 0; pointer-events: none; z-index: 0; }
        .admin-scene::before {
          opacity: .3;
          background-image:
            radial-gradient(ellipse at 50% 5%, rgba(255,190,65,.25), transparent 38%),
            linear-gradient(180deg, transparent 0%, rgba(255,194,71,.05) 34%, rgba(255,215,120,.12) 52%, transparent 78%),
            repeating-linear-gradient(90deg, transparent 0 21px, rgba(255,205,100,.12) 22px, transparent 24px 57px),
            repeating-linear-gradient(90deg, transparent 0 73px, rgba(255,236,177,.10) 74px, transparent 77px 119px),
            radial-gradient(ellipse at 50% 52%, rgba(221,159,43,.18), transparent 65%);
          background-size: 100% 100%, 100% 190%, 100% 240px, 100% 330px, 150% 150%;
          animation: admin-golden-falls 18s linear infinite, admin-gold-glow 9s ease-in-out infinite alternate;
        }
        .admin-scene::after {
          opacity: .16;
          background-image:
            radial-gradient(circle, rgba(255,224,160,.8) 0 1px, transparent 1.8px),
            radial-gradient(circle, rgba(255,190,80,.55) 0 1px, transparent 1.8px);
          background-size: 92px 92px, 137px 137px;
          background-position: 0 0, 42px 61px;
          animation: admin-dust-drift 38s linear infinite;
        }
        .admin-scene > div { position: relative; z-index: 1; }
        @keyframes admin-golden-falls {
          from { background-position: center top, 0 -180px, 0 -240px, 0 -330px, center center; }
          to { background-position: center top, 0 190px, 0 240px, 0 330px, center center; }
        }
        @keyframes admin-gold-glow { from { opacity: .18; } to { opacity: .34; } }
        @keyframes admin-dust-drift { from { transform: translate3d(0,0,0); } to { transform: translate3d(-92px,68px,0); } }
        @media (prefers-reduced-motion: reduce) { .admin-scene::before, .admin-scene::after { animation: none; } }
      

            .casino-title {
              display: inline-flex; align-items: center; justify-content: center; gap: clamp(7px, 2vw, 13px);
              position: relative; isolation: isolate; overflow: hidden;
              margin: 12px 0 18px; padding: 13px clamp(15px, 4vw, 26px);
              border-radius: 22px; border: 1px solid rgba(255,224,153,.95);
              outline: 1px solid rgba(222,190,255,.42); outline-offset: 4px;
              background: linear-gradient(120deg,#17131d 0%,#30202c 32%,#332b1c 68%,#17131d 100%);
              color: #fff2ce; font-size: clamp(27px, 7vw, 39px); font-weight: 900; letter-spacing: clamp(2px, .6vw, 4px);
              text-shadow: 0 0 7px rgba(255,230,177,.7), 0 2px 3px #090909;
              box-shadow: 0 0 0 3px rgba(218,181,111,.13), inset 0 0 0 1px rgba(255,255,255,.12), 0 7px 24px rgba(0,0,0,.55);
              animation: casino-breathe 3.8s ease-in-out infinite;
            }
            .casino-title:before {
              content: ""; position: absolute; z-index: -1; inset: -45% auto -45% -35%; width: 24%;
              transform: rotate(22deg); background: linear-gradient(90deg,transparent,rgba(255,255,255,.22),transparent);
              animation: casino-shimmer 5.5s ease-in-out infinite;
            }
            .casino-word { position: relative; z-index: 1; }
            .casino-flower { color: #f4c6d8; font-size: clamp(15px, 4vw, 21px); text-shadow: 0 0 9px rgba(255,191,218,.8); animation: casino-twinkle 2.8s ease-in-out infinite; }
            .casino-sparkle { color: #f6d98e; font-size: 15px; text-shadow: 0 0 9px #f6d98e; animation: casino-twinkle 2.2s ease-in-out infinite; }
            .casino-sparkle-right { animation-delay: 1.1s; }
            @keyframes casino-shimmer { 0%,35% { left:-35%; opacity:0; } 48% { opacity:1; } 70%,100% { left:125%; opacity:0; } }
            @keyframes casino-twinkle { 0%,100% { opacity:.65; transform:scale(.88) rotate(-8deg); } 50% { opacity:1; transform:scale(1.16) rotate(8deg); } }
            @keyframes casino-breathe { 0%,100% { box-shadow:0 0 0 3px rgba(218,181,111,.12), inset 0 0 0 1px rgba(255,255,255,.12), 0 7px 24px rgba(0,0,0,.55); } 50% { box-shadow:0 0 0 4px rgba(218,181,111,.2), inset 0 0 0 1px rgba(255,255,255,.2), 0 0 25px rgba(225,190,132,.22); } }
            @media (prefers-reduced-motion: reduce) { .casino-title,.casino-title:before,.casino-flower,.casino-sparkle { animation:none; } }
            .admin-label {
              display:flex; align-items:center; justify-content:center; position:relative; isolation:isolate; overflow:hidden;
              width:100%; box-sizing:border-box; margin:22px 0 28px; padding:15px 18px;
              border:1px solid rgba(255,210,130,.9); border-radius:16px;
              background:linear-gradient(110deg,#26070d 0%,#7f101c 28%,#c51e2b 52%,#64101a 78%,#21070c 100%);
              color:#fff4df; font-family:Georgia,"Noto Serif Thai",serif; font-size:clamp(20px,5vw,27px); font-weight:800; letter-spacing:.4px;
              text-shadow:0 2px 3px #250308,0 0 13px rgba(255,220,170,.45);
              box-shadow:0 0 0 3px rgba(210,165,90,.13),inset 0 1px 0 rgba(255,255,255,.24),0 8px 25px rgba(0,0,0,.48);
              animation:admin-label-glow 3.4s ease-in-out infinite;
            }
            .admin-label:after {
              content:""; position:absolute; z-index:-1; top:-60%; bottom:-60%; left:-35%; width:22%; transform:rotate(22deg);
              background:linear-gradient(90deg,transparent,rgba(255,255,255,.38),transparent);
              animation:admin-label-shine 4.6s ease-in-out infinite;
            }
            .admin-menu-button {
              position:relative; isolation:isolate; overflow:hidden;
              border:1px solid rgba(255,215,150,.82)!important;
              background:linear-gradient(145deg,#ff5360 0%,#d7192d 30%,#9d1022 68%,#510914 100%)!important;
              color:#fff8ed!important; font-family:Georgia,"Noto Serif Thai",serif!important; font-weight:750!important;
              font-size:clamp(13px,3.4vw,17px)!important; letter-spacing:.1px;
              text-shadow:0 1px 2px rgba(40,0,5,.8);
              box-shadow:inset 0 1px 0 rgba(255,255,255,.3),inset 0 -8px 18px rgba(35,0,5,.2),0 5px 13px rgba(0,0,0,.35),0 0 10px rgba(190,20,40,.17);
              transition:transform .22s ease,filter .22s ease,box-shadow .22s ease;
            }
            .admin-menu-button:before {
              content:""; position:absolute; z-index:-1; inset:0;
              background:linear-gradient(115deg,transparent 15%,rgba(255,255,255,.18) 48%,transparent 72%);
              transform:translateX(-120%); animation:admin-tile-shine 5.5s ease-in-out infinite;
            }
            .admin-menu-button:hover { transform:translateY(-2px); filter:brightness(1.13); box-shadow:inset 0 1px 0 rgba(255,255,255,.38),0 8px 18px rgba(0,0,0,.4),0 0 17px rgba(240,45,65,.38); }
            .admin-menu-button.is-active {
              background:linear-gradient(145deg,#ffd98a 0%,#e9a83e 28%,#a95a13 72%,#5d2609 100%)!important;
              color:#2b1008!important; border-color:#fff0bd!important; text-shadow:0 1px 0 rgba(255,255,255,.35);
              box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 0 0 2px rgba(255,210,130,.2),0 0 20px rgba(255,174,62,.42);
            }
            @keyframes admin-label-glow { 0%,100% {filter:brightness(.96);box-shadow:0 0 0 3px rgba(210,165,90,.13),inset 0 1px 0 rgba(255,255,255,.24),0 8px 25px rgba(0,0,0,.48)} 50% {filter:brightness(1.13);box-shadow:0 0 0 4px rgba(255,190,110,.2),0 0 24px rgba(220,35,55,.3),0 8px 25px rgba(0,0,0,.48)} }
            @keyframes admin-label-shine { 0%,35% {left:-35%;opacity:0} 48% {opacity:1} 72%,100% {left:125%;opacity:0} }
            @keyframes admin-tile-shine { 0%,55% {transform:translateX(-120%);opacity:0} 66% {opacity:1} 88%,100% {transform:translateX(120%);opacity:0} }
            @media (prefers-reduced-motion: reduce) { .admin-label,.admin-label:after,.admin-menu-button,.admin-menu-button:before {animation:none;transition:none} }
          `}</style>
      <div style={{ maxWidth: 1100, margin: "auto" }}>
        <header>
          <h1 className="casino-title"><span className="casino-sparkle casino-sparkle-left" aria-hidden="true">✦</span><span className="casino-flower" aria-hidden="true">✿</span><span className="casino-word">CASINO888</span><span className="casino-flower" aria-hidden="true">✿</span><span className="casino-sparkle casino-sparkle-right" aria-hidden="true">✦</span></h1>
          
          <p className="admin-label">✦ ระบบผู้ดูแลระบบ ✦</p>
        </header>

        <nav
          aria-label="เมนูผู้ดูแลระบบ"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: 10,
            margin: "25px 0",
            width: "100%",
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
                if (item === "ปรับอัตราแพ้ชนะ สาวถ้ำ") void loadGameConfig();
                if (item === "ปรับอัตราแพ้ชนะ มังกร") void loadDragonConfig();
                if (item === "ปรับอัตราชนะ ไฮโล") void loadHiloConfig();
                if (item === "ปรับเกมส์บาคาร่า") void loadBaccaratConfig();
                if (item === "ปรับอัตราชนะ 4 ดวงนำโชค") void loadFourLightsConfig();
                if (item === "จัดการสถานะเกม") void loadGameMaintenance();
                if (item === "คำขอถอนเงิน") void loadWithdrawals();
              }}
              className={`admin-menu-button${active === item ? " is-active" : ""}`}
              style={{
                ...button,
                width: "100%",
                minHeight: 62,
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                whiteSpace: "normal",
                overflowWrap: "anywhere",
                lineHeight: 1.4,
                padding: "12px 8px",
                borderRadius: 14,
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
                    <p style={{ color: "#94a3b8" }}>ยอดเงินสำรองสำหรับการถอน</p>
                    <h2 style={{ color: "#4ade80" }}>35,799.34 บาท</h2>
                    <p style={{ color: "#64748b", fontSize: 12 }}>
                      วงเงินที่ตั้งไว้สำหรับการถอน
                    </p>
                  </div>

                  <div style={{ ...panel, border: "1px solid #a16207", background: "linear-gradient(135deg,#21170a,#172033)" }}>
                    <p style={{ color: "#fbbf24" }}>ยอดเติมเงินจริง</p>
                    {editingRealDepositTotal ? (
                      <input
                        autoFocus
                        type="number"
                        min="0"
                        step="0.01"
                        aria-label="แก้ไขยอดเติมเงินจริง"
                        value={realDepositDraft}
                        disabled={savingRealDepositTotal}
                        onChange={e => setRealDepositDraft(e.target.value)}
                        onBlur={() => { if (!savingRealDepositTotal) void saveRealDepositTotal(realDepositDraft); }}
                        onKeyDown={e => {
                          if (e.key === "Enter") e.currentTarget.blur();
                          if (e.key === "Escape") {
                            setRealDepositDraft(realDepositTotal);
                            setEditingRealDepositTotal(false);
                          }
                        }}
                        style={{ ...field, color: "#facc15", fontSize: 25, fontWeight: 800, marginTop: 8, marginBottom: 8 }}
                      />
                    ) : (
                      <button
                        type="button"
                        disabled={savingRealDepositTotal}
                        onClick={() => { setRealDepositDraft(realDepositTotal); setEditingRealDepositTotal(true); }}
                        aria-label="แตะเพื่อแก้ไขยอดเติมเงินจริง"
                        title="แตะเพื่อแก้ไขยอด"
                        style={{ display: "block", width: "100%", padding: "8px 0", border: 0, background: "transparent", color: "#facc15", textAlign: "left", fontSize: 30, fontWeight: 800, cursor: "pointer" }}
                      >
                        {Number(realDepositTotal || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท
                      </button>
                    )}
                    <p style={{ color: "#94a3b8", fontSize: 12, margin: "8px 0 0" }}>
                      {savingRealDepositTotal ? "กำลังบันทึก..." : editingRealDepositTotal ? "แก้ไขแล้วแตะนอกช่องหรือกด Enter เพื่อบันทึก" : "แตะยอดเงินเพื่อแก้ไข"}
                    </p>
                  </div>

                  <div style={panel}>
                    <p style={{ color: "#fbbf24" }}>สมาชิกทั้งหมด</p>
                    {editingDisplayMemberTotal ? (
                      <input
                        autoFocus
                        type="number"
                        min="0"
                        step="1"
                        aria-label="แก้ไขจำนวนสมาชิกที่แสดง"
                        value={displayMemberDraft}
                        disabled={savingDisplayMemberTotal}
                        onChange={e => setDisplayMemberDraft(e.target.value)}
                        onBlur={() => { if (!savingDisplayMemberTotal) void saveDisplayMemberTotal(displayMemberDraft); }}
                        onKeyDown={e => {
                          if (e.key === "Enter") e.currentTarget.blur();
                          if (e.key === "Escape") {
                            setDisplayMemberDraft(displayMemberTotal);
                            setEditingDisplayMemberTotal(false);
                          }
                        }}
                        style={{ ...field, color: "#ff2525", fontSize: 30, fontWeight: 900, marginTop: 8, marginBottom: 8 }}
                      />
                    ) : (
                      <button
                        type="button"
                        disabled={savingDisplayMemberTotal}
                        onClick={() => { setDisplayMemberDraft(displayMemberTotal); setEditingDisplayMemberTotal(true); }}
                        aria-label="แตะเพื่อแก้ไขจำนวนสมาชิกที่แสดง"
                        title="แตะเพื่อแก้ไขจำนวนสมาชิกที่แสดง"
                        style={{ display: "block", width: "100%", padding: "8px 0", border: 0, background: "transparent", color: "#ff2525", textAlign: "left", fontSize: 30, fontWeight: 900, cursor: "pointer" }}
                      >
                        {Number(displayMemberTotal || 0).toLocaleString("th-TH")}
                      </button>
                    )}
                    <p style={{ color: "#94a3b8", fontSize: 12, margin: "8px 0 0" }}>
                      {savingDisplayMemberTotal ? "กำลังบันทึก..." : editingDisplayMemberTotal ? "แตะนอกช่องหรือกด Enter เพื่อบันทึก" : "แตะตัวเลขเพื่อแก้ไขตัวเลขที่แสดง"}
                    </p>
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

            {active === "สร้างสมาชิก" && (
              <section style={{ ...panel, maxWidth: 520 }}>
                <h3>สร้างบัญชีสมาชิกใหม่</h3>
                <p style={{ color: "#94a3b8" }}>แอดมินสร้างบัญชีด้วยเบอร์โทรศัพท์และกำหนดรหัสผ่านให้สมาชิกได้จากหน้านี้ บัญชีใหม่เริ่มต้น 0 เครดิต</p>
                <label>ชื่อที่แสดง</label>
                <input maxLength={40} value={newMemberName} onChange={event => setNewMemberName(event.target.value)} placeholder="ชื่อสมาชิก" style={field} />
                <label>เบอร์โทรศัพท์</label>
                <input type="tel" inputMode="tel" autoComplete="tel" value={newMemberPhone} onChange={event => setNewMemberPhone(event.target.value)} placeholder="0655538382" style={field} />
                <p style={{ color: "#94a3b8", fontSize: 12, marginTop: -10 }}>กรอกเบอร์มือถือไทย 10 หลัก ไม่ต้องใส่รหัสประเทศ เช่น 0655538382</p>
                <label>รหัสผ่าน (6–72 ตัวอักษร)</label>
                <input type="password" autoComplete="new-password" value={newMemberPassword} onChange={event => setNewMemberPassword(event.target.value)} placeholder="กำหนดรหัสผ่านให้สมาชิก" style={field} />
                <button disabled={creatingMember} onClick={createMember} style={{ ...button, width: "100%", background: "#15803d", opacity: creatingMember ? 0.6 : 1 }}>{creatingMember ? "กำลังสร้างบัญชี..." : "สร้างบัญชีสมาชิก"}</button>
                <p style={{ color: "#94a3b8", fontSize: 12, marginTop: 12 }}>บัญชีใหม่เริ่มต้น 0 เครดิต</p>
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

            {active === "ปรับอัตราแพ้ชนะ สาวถ้ำ" && (
              <section style={{ ...panel, maxWidth: 650 }}>
                <h3>ตั้งค่าเกม CAVE QUEEN – สาวถ้ำมหาสมบัติ</h3>
                <p style={{ color: "#94a3b8" }}>กำหนดโอกาสได้ผลรอบที่มีรางวัล ใช้กับสมาชิกทุกบัญชี รวมฟรีสปิน และแสดงอัตรานี้ในหน้าเกม ค่าจะมีผลกับรอบใหม่หลังบันทึก</p>
                {gameConfigLoading ? <p>กำลังโหลดค่าปัจจุบัน...</p> : <>
                  <label>โอกาสออกผลรอบที่จ่ายรางวัล (%)</label>
                  <input type="number" min="0" max="100" step="0.1" value={gameConfig.win} onChange={e => setGameConfig(v => ({ ...v, win: Number(e.target.value) }))} style={field} />
                  <p style={{ color: "#fbbf24", fontSize: 13 }}>ค่าเดิม 5% · ปรับได้ตั้งแต่ 0% ถึง 100% · บันทึกผ่านระบบผู้ดูแลและมีผลกับรอบใหม่</p>
                  <button type="button" disabled={saving || gameConfigLoading} onClick={() => void saveGameConfig()} style={{ ...button, width: "100%", background: "#15803d", opacity: saving ? 0.6 : 1 }}>{saving ? "กำลังบันทึก..." : "บันทึกอัตราแพ้ชนะเกมสาวถ้ำ"}</button>
                  <p style={{ color: "#94a3b8", fontSize: 12 }}>อัตรานี้ใช้กับทุกบัญชี รวมถึงฟรีสปิน และแสดงในหน้าเกมสมาชิก</p>
                </>}
              </section>
            )}

            {active === "ปรับอัตราแพ้ชนะ มังกร" && (
              <section style={{ ...panel, maxWidth: 650 }}>
                <h3>ตั้งค่าเกม DRAGON MAHJONG 1024</h3>
                <p style={{ color: "#94a3b8" }}>กำหนดโอกาสได้ผลรอบที่มีรางวัล ใช้กับสมาชิกทุกบัญชี รวมฟรีสปิน และแสดงอัตรานี้ในหน้าเกม ค่าจะมีผลกับรอบใหม่หลังบันทึก</p>
                {dragonConfigLoading ? <p>กำลังโหลดค่าปัจจุบัน...</p> : <>
                  <label>โอกาสออกผลรอบที่จ่ายรางวัล (%)</label>
                  <input type="number" min="0" max="100" step="0.1" value={dragonWinRate} onChange={e => setDragonWinRate(Number(e.target.value))} style={field} />
                  <p style={{ color: "#fbbf24", fontSize: 13 }}>ค่าเริ่มต้น 10% · ปรับได้ตั้งแต่ 0% ถึง 100% · บันทึกผ่านระบบผู้ดูแลและมีผลกับรอบใหม่</p>
                  <button type="button" disabled={saving} onClick={() => void saveDragonConfig()} style={{ ...button, width: "100%", background: "#15803d", opacity: saving ? 0.6 : 1 }}>{saving ? "กำลังบันทึก..." : "บันทึกอัตราแพ้ชนะเกมมังกร"}</button>
                </>}
              </section>
            )}

            {active === "ปรับอัตราชนะ ไฮโล" && (
              <section style={{ ...panel, maxWidth: 650 }}>
                <h3>ROYAL HILO – IMPERIAL DICE</h3>
                <p style={{ color: "#94a3b8" }}>ตั้งค่าการเปิดโต๊ะ ช่วงเดิมพัน และอัตราชนะของแต้มเกม ซึ่งแยกจากเครดิตบัญชีหลัก ไม่มีมูลค่าเงินสดและถอนไม่ได้</p>
                {hiloLoading ? <p>กำลังโหลดค่าปัจจุบัน...</p> : <>
                  <label>สถานะโต๊ะไฮโล</label>
                  <select value={hiloConfig.enabled ? "on" : "off"} onChange={e => setHiloConfig(v => ({ ...v, enabled: e.target.value === "on" }))} style={field}>
                    <option value="on">เปิดให้เล่น</option><option value="off">ปิดปรับปรุง</option>
                  </select>
                  <label>เดิมพันขั้นต่ำ (แต้มเกม)</label>
                  <input type="number" min="1" max="100000" step="1" value={hiloConfig.min} onChange={e => setHiloConfig(v => ({ ...v, min: Number(e.target.value) }))} style={field} />
                  <label>เดิมพันสูงสุด (แต้มเกม)</label>
                  <input type="number" min="1" max="100000" step="1" value={hiloConfig.max} onChange={e => setHiloConfig(v => ({ ...v, max: Number(e.target.value) }))} style={field} />
                  <label>อัตราชนะ (%)</label>
                  <input type="number" min="0" max="100" step="0.1" value={hiloConfig.winRate} onChange={e => setHiloConfig(v => ({ ...v, winRate: Number(e.target.value) }))} style={field} />
                  <p style={{ color: "#fbbf24", fontSize: 13 }}>ปรับได้ 0–100% มีผลกับรอบใหม่ และแสดงเป็นโหมดแต้มเกม</p>
                  <button type="button" disabled={saving || hiloLoading} onClick={() => void saveHiloConfig()} style={{ ...button, width: "100%", background: "#15803d", opacity: saving ? 0.6 : 1 }}>{saving ? "กำลังบันทึก..." : "บันทึกการตั้งค่าไฮโล"}</button>
                </>}
              </section>
            )}
            {active === "ปรับเกมส์บาคาร่า" && (
              <section style={{ ...panel, maxWidth: 650 }}>
                <h3>ปรับเกมส์บาคาร่า · วงเงินและอัตราจ่าย</h3>
                {baccaratConfigLoading ? <p>กำลังโหลดค่าปัจจุบัน...</p> : <>
                  <label>เดิมพันต่ำสุด</label>
                  <input type="number" min="1" max="1000000000" step="1" value={baccaratConfig.min} onChange={e => setBaccaratConfig(v => ({ ...v, min: Number(e.target.value) }))} style={field} />
                  <label>เดิมพันสูงสุด</label>
                  <input type="number" min="1" max="1000000000" step="1" value={baccaratConfig.max} onChange={e => setBaccaratConfig(v => ({ ...v, max: Number(e.target.value) }))} style={field} />
                  <h3 style={{marginTop:22}}>อัตราชนะเดิมพันของสมาชิก</h3>
                  <label>โอกาสที่สมาชิกชนะเดิมพันสุทธิ (%)</label>
                  <input type="number" min="0" max="100" step="0.1" value={baccaratConfig.winRate} onChange={e => setBaccaratConfig(v => ({ ...v, winRate: Number(e.target.value) }))} style={field} />
                  <p style={{color:"#fbbf24",lineHeight:1.7}}>กำหนดได้ 0–100% · ตั้ง 1% หมายถึงโอกาสชนะ 1% และโอกาสไม่ชนะ 99% · แสดงอัตรานี้ให้สมาชิกทราบก่อนเดิมพัน</p>
                  <label>PLAYER เท่า</label>
                  <input type="number" min="0.01" max="100" step="0.01" value={baccaratConfig.player} onChange={e => setBaccaratConfig(v => ({ ...v, player: Number(e.target.value) }))} style={field} />
                  <label>BANKER เท่า</label>
                  <input type="number" min="0.01" max="100" step="0.01" value={baccaratConfig.banker} onChange={e => setBaccaratConfig(v => ({ ...v, banker: Number(e.target.value) }))} style={field} />
                  <label>TIE เท่า</label>
                  <input type="number" min="0.01" max="100" step="0.01" value={baccaratConfig.tie} onChange={e => setBaccaratConfig(v => ({ ...v, tie: Number(e.target.value) }))} style={field} />
                  <button type="button" disabled={saving || baccaratConfigLoading} onClick={() => void saveBaccaratConfig()} style={{ ...button, width: "100%", marginTop: 12, background: "#15803d", opacity: saving ? 0.6 : 1 }}>{saving ? "กำลังบันทึก..." : "บันทึกการตั้งค่าบาคารา"}</button>
                <div style={{ marginTop: 22, padding: 16, borderRadius: 12, border: "1px solid #475569", background: "#111827" }}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                    <h3 style={{margin:0}}>ภาพรวมผลเกมบาคาร่า</h3>
                    <button type="button" onClick={() => void loadBaccaratConfig()} disabled={baccaratStatsLoading} style={{...button,background:"#334155"}}>{baccaratStatsLoading ? "กำลังโหลด..." : "รีเฟรชสถิติ"}</button>
                  </div>
                  {baccaratStatsLoading ? <p>กำลังโหลดสถิติ...</p> : <>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:10,marginTop:14}}>
                      <div style={{padding:12,background:"#0b1120",borderRadius:10}}><small>จำนวนรอบทั้งหมด</small><h2 style={{margin:"6px 0"}}>{Number(baccaratStats.total_rounds).toLocaleString()}</h2></div>
                      <div style={{padding:12,background:"#0b1120",borderRadius:10}}><small>PLAYER ชนะ</small><h2 style={{margin:"6px 0",color:"#86efac"}}>{Number(baccaratStats.player_rounds).toLocaleString()}</h2></div>
                      <div style={{padding:12,background:"#0b1120",borderRadius:10}}><small>BANKER ชนะ</small><h2 style={{margin:"6px 0",color:"#fca5a5"}}>{Number(baccaratStats.banker_rounds).toLocaleString()}</h2></div>
                      <div style={{padding:12,background:"#0b1120",borderRadius:10}}><small>TIE</small><h2 style={{margin:"6px 0",color:"#fde68a"}}>{Number(baccaratStats.tie_rounds).toLocaleString()}</h2></div>
                    </div>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:10,marginTop:12}}>
                      <div style={{padding:12,background:"#0b1120",borderRadius:10}}><small>PLAYER · สัดส่วนผล</small><h3 style={{margin:"6px 0",color:"#86efac"}}>{baccaratStats.total_rounds ? (Number(baccaratStats.player_rounds) / Number(baccaratStats.total_rounds) * 100).toFixed(2) : "0.00"}%</h3></div>
                      <div style={{padding:12,background:"#0b1120",borderRadius:10}}><small>BANKER · สัดส่วนผล</small><h3 style={{margin:"6px 0",color:"#fca5a5"}}>{baccaratStats.total_rounds ? (Number(baccaratStats.banker_rounds) / Number(baccaratStats.total_rounds) * 100).toFixed(2) : "0.00"}%</h3></div>
                      <div style={{padding:12,background:"#0b1120",borderRadius:10}}><small>TIE · สัดส่วนผล</small><h3 style={{margin:"6px 0",color:"#fde68a"}}>{baccaratStats.total_rounds ? (Number(baccaratStats.tie_rounds) / Number(baccaratStats.total_rounds) * 100).toFixed(2) : "0.00"}%</h3></div>
                    </div>
                    <p style={{marginBottom:0,color:"#94a3b8",fontSize:12}}>แสดงสัดส่วนจากผลที่เกิดขึ้นจริงในประวัติ ไม่ใช่การกำหนดผลล่วงหน้า · อัตราจ่ายและกติกาเป็นไปตามค่าที่ประกาศให้ผู้เล่นทราบ</p>
                  </>}
                </div>
                </>}
              </section>
            )}
            {active === "ปรับอัตราชนะ 4 ดวงนำโชค" && (
              <section style={{ ...panel, maxWidth: 650 }}>
                <h3>ตั้งค่าเกม LUCKY FOUR • 4 ดวงนำโชค</h3>
                <p style={{ color: "#94a3b8" }}>กำหนดโอกาสที่รอบหนึ่งจะมีอย่างน้อยหนึ่งดวงตรงกับสัญลักษณ์ที่สมาชิกเลือก ค่าแสดงในหน้าเกมสมาชิก และมีผลกับรอบใหม่หลังบันทึก</p>
                {fourLightsConfigLoading ? <p>กำลังโหลดค่าปัจจุบัน...</p> : <>
                  <label>โอกาสชนะต่อรอบ (%)</label>
                  <input type="number" min="0" max="100" step="1" value={fourLightsWinRate} onChange={e => setFourLightsWinRate(Number(e.target.value))} style={field} />
                  <p style={{ color: "#fbbf24", fontSize: 13 }}>ปรับได้ตั้งแต่ 0–100% · ค่าเริ่มต้น 25% · 0% คือไม่มีสัญลักษณ์ตรง และ 100% คือมีอย่างน้อยหนึ่งดวงตรงทุกครั้ง</p>
                  <button type="button" disabled={saving || fourLightsConfigLoading} onClick={() => void saveFourLightsConfig()} style={{ ...button, width: "100%", background: "#15803d", opacity: saving ? 0.6 : 1 }}>{saving ? "กำลังบันทึก..." : "บันทึกอัตราชนะ Lucky Four"}</button>
                </>}
              </section>
            )}

            {active === "จัดการสถานะเกม" && (
              <section style={{ ...panel, maxWidth: 900 }}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
                  <div>
                    <h3 style={{marginBottom:6}}>จัดการเปิด–ปิดปรับปรุงเกม</h3>
                    <p style={{color:"#94a3b8",marginTop:0}}>แต่ละเกมควบคุมแยกกัน เกมใหม่ที่เพิ่ม RPC ตามรูปแบบ c8_[ชื่อเกม]_play จะปรากฏในรายการอัตโนมัติ</p>
                  </div>
                  <button type="button" onClick={() => void loadGameMaintenance()} disabled={gameMaintenanceLoading} style={{...button,background:"#334155"}}>{gameMaintenanceLoading ? "กำลังโหลด..." : "รีเฟรชรายการเกม"}</button>
                </div>
                {gameMaintenanceLoading ? <p>กำลังโหลดสถานะเกม...</p> : gameMaintenance.length === 0 ? <p style={{color:"#94a3b8"}}>ยังไม่พบเกมที่ลงทะเบียน</p> : (
                  <div style={{display:"grid",gap:12}}>
                    {gameMaintenance.map(game => (
                      <div key={game.game_key} style={{background:"#0b1120",border:"1px solid #334155",borderRadius:12,padding:16}}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}>
                          <strong>{game.game_name}</strong>
                          <span style={{color:game.is_open?"#86efac":"#fca5a5",fontWeight:800}}>{game.is_open ? "● เปิดให้บริการ" : "● ปิดปรับปรุง"}</span>
                        </div>
                        <label style={{display:"block",marginTop:12}}>ข้อความแจ้งสมาชิกเมื่อปิดเกม</label>
                        <textarea value={game.maintenance_message} onChange={e => setGameMaintenance(current => current.map(item => item.game_key === game.game_key ? {...item,maintenance_message:e.target.value} : item))} rows={2} style={{...field,resize:"vertical",marginBottom:10}} />
                        <button type="button" disabled={saving} onClick={() => void saveGameMaintenance(game,!game.is_open)} style={{...button,width:"100%",background:game.is_open?"#b91c1c":"#15803d",opacity:saving?0.6:1}}>
                          {saving ? "กำลังบันทึก..." : game.is_open ? "ปิดปรับปรุงเกมนี้" : "เปิดให้บริการเกมนี้"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <p style={{color:"#94a3b8",fontSize:12,marginTop:14}}>เมื่อปิดเกม ระบบจะปฏิเสธคำสั่งเล่นจากฐานข้อมูลด้วย ไม่ใช่แค่ซ่อนปุ่มบนหน้าเว็บ</p>
              </section>
            )}

            {active === "คำขอถอนเงิน" && (
              <section style={panel}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}>
                  <h3>คำขอถอนเงินจากสมาชิก ({withdrawals.length})</h3>
                  <button type="button" onClick={() => void loadWithdrawals()} disabled={withdrawalsLoading} style={button}>{withdrawalsLoading ? "กำลังโหลด..." : "รีเฟรชคำขอ"}</button>
                </div>
                {withdrawalsLoading ? <p>กำลังโหลดคำขอถอนเงิน...</p> : withdrawals.length === 0 ? <p style={{color:"#94a3b8"}}>ยังไม่มีคำขอถอนเงิน</p> : (
                  <div style={{overflowX:"auto"}}>
                    <table style={{...tableStyle,minWidth:900}}>
                      <thead><tr>
                        <th style={thStyle}>วันเวลา</th><th style={thStyle}>สมาชิก</th>
                        <th style={thStyle}>ธนาคาร</th><th style={thStyle}>ชื่อบัญชี</th>
                        <th style={thStyle}>เลขบัญชี</th><th style={thStyle}>จำนวน</th>
                        <th style={thStyle}>สถานะ</th><th style={thStyle}>จัดการ</th>
                      </tr></thead>
                      <tbody>{withdrawals.map(item => (
                        <tr key={item.id}>
                          <td style={tdStyle}>{new Date(item.created_at).toLocaleString("th-TH")}</td>
                          <td style={tdStyle}>{item.display_name || item.user_id}</td>
                          <td style={tdStyle}>{item.bank_name}</td>
                          <td style={tdStyle}>{item.account_name}</td>
                          <td style={tdStyle}>{item.account_number}</td>
                          <td style={tdStyle}>{Number(item.amount).toLocaleString()}</td>
                          <td style={{...tdStyle,color:item.status==="pending"?"#fbbf24":item.status==="approved"?"#86efac":"#fca5a5"}}>{item.status==="pending"?"รอตรวจสอบ":item.status==="approved"?"อนุมัติแล้ว":"ปฏิเสธ"}</td>
                          <td style={tdStyle}>{item.status==="pending" ? <div style={{display:"flex",gap:6}}><button disabled={saving} onClick={() => void decideWithdrawal(item,"approved")} style={{...button,background:"#15803d",padding:"8px 10px"}}>อนุมัติ</button><button disabled={saving} onClick={() => void decideWithdrawal(item,"rejected")} style={{...button,background:"#b91c1c",padding:"8px 10px"}}>ปฏิเสธ</button></div> : (item.admin_note || "-")}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                )}
                <p style={{color:"#94a3b8",fontSize:12,marginTop:12}}>เมื่อปฏิเสธ ระบบคืนเครดิตเข้ายอดสมาชิกโดยอัตโนมัติ การอนุมัติเป็นการเปลี่ยนสถานะคำขอในระบบเท่านั้น</p>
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
                        <th style={thStyle}>ผู้ดำเนินการ (Admin ID)</th>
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
                          <td style={tdStyle}>{item.actor_id || "ไม่ระบุ"}</td>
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