import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bell,
  Building2,
  Calculator,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  FileCheck2,
  FileText,
  Info,
  KeyRound,
  LayoutDashboard,
  ListOrdered,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Siren,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMediConnect } from '../context/MediConnectContext.tsx';
import type {
  Appointment,
  CustomRiskFactor,
  Doctor,
  Hospital,
  Patient,
  Prediction,
  SimulationResult,
} from '../types.ts';
import { DoctorAvatar, HospitalLocationModal, MediConnectLogo } from './SharedUI.tsx';

const PRESET_RISK_FACTORS: Array<{
  factor: string;
  direction: 'increases_risk' | 'reduces_risk';
  impactPercent: number;
}> = [
  { factor: 'Long rural travel distance (> 25 km)', direction: 'increases_risk', impactPercent: 15 },
  { factor: 'Caregiver / transport escort required', direction: 'increases_risk', impactPercent: 12 },
  { factor: 'Work or harvest shift conflict reported', direction: 'increases_risk', impactPercent: 18 },
  { factor: 'Unreachable on reminder follow-up call', direction: 'increases_risk', impactPercent: 20 },
  { factor: 'Monsoon / local transit disruption risk', direction: 'increases_risk', impactPercent: 14 },
  { factor: 'Family transport & attendance confirmed', direction: 'reduces_risk', impactPercent: 15 },
];

type AdminSection =
  | 'dashboard'
  | 'doctors'
  | 'patients'
  | 'hospitals'
  | 'appointments'
  | 'predictions'
  | 'simulator'
  | 'reports'
  | 'settings';

export const AdminPortal: React.FC = () => {
  const {
    adminData,
    adminUser,
    adminWorkspaces,
    adminUnlocked,
    fetchAdminWorkspaces,
    claimAdminAccount,
    registerAdminAccount,
    loginAdminAccount,
    logoutAdmin,
    updateDoctor,
    createHospital,
    updateHospital,
    deactivateHospital,
    updatePatient,
    updateAppointment,
    updateAppointmentRiskFactors,
    dispatchFollowUpReminder,
    updateArrivalStatus,
    sendAppointmentOutreach,
    reallocateAppointmentSlot,
    callEmergencyAttender,
    sendStaffWaitNotice,
    updateEmergencyStatus,
    updateSettings,
    resetDemoData,
    runSimulation,
    markNotificationRead,
    logoutPortal,
    notify,
  } = useMediConnect();

  // Admin auth gate state
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [claimingAdminId, setClaimingAdminId] = useState<string | null>(null);
  const [claimPassword, setClaimPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRegion, setRegRegion] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);

  // Doctor management filters & modals
  const [docSearch, setDocSearch] = useState('');
  const [docSpecFilter, setDocSpecFilter] = useState('All');
  const [docStateFilter, setDocStateFilter] = useState('All');
  const [docDistrictFilter, setDocDistrictFilter] = useState('All');
  const [docTownFilter, setDocTownFilter] = useState('All');
  const [inspectDoctor, setInspectDoctor] = useState<Doctor | null>(null);
  const [verifyExpYears, setVerifyExpYears] = useState<string>('');
  const [verifyNotes, setVerifyNotes] = useState<string>('');

  // Patient management
  const [patientSearch, setPatientSearch] = useState('');
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [patientHistoryTarget, setPatientHistoryTarget] = useState<Patient | null>(null);

  // Hospital management
  const [showHospitalForm, setShowHospitalForm] = useState(false);
  const [editingHospital, setEditingHospital] = useState<Hospital | null>(null);
  const [hospForm, setHospForm] = useState({
    hospitalName: '',
    hospitalType: 'Multi-Specialty Hospital' as Hospital['hospitalType'],
    state: 'Andhra Pradesh',
    district: 'Kurnool',
    town: 'Kurnool',
    village: '',
    fullAddress: '',
    postalCode: '518001',
    latitude: '',
    longitude: '',
    mapsUrl: '',
    attenderName: '',
    attenderPhone: '',
  });
  const [mapPreviewHospital, setMapPreviewHospital] = useState<Hospital | null>(null);

  // Appointment management
  const [apptSearch, setApptSearch] = useState('');
  const [apptDateFilter, setApptDateFilter] = useState('');
  const [apptHospitalFilter, setApptHospitalFilter] = useState('All');
  const [apptSortOrder, setApptSortOrder] = useState<'date_desc' | 'date_asc' | 'risk_desc' | 'risk_asc'>('risk_desc');

  // Late Outreach & High-Risk Slot Reallocation Modal
  const [outreachModalApptId, setOutreachModalApptId] = useState<string | null>(null);
  const [outreachSmsText, setOutreachSmsText] = useState('');
  const [reallocTargetApptId, setReallocTargetApptId] = useState('');
  const [reallocTargetPatientId, setReallocTargetPatientId] = useState('');
  const [reallocSubmitting, setReallocSubmitting] = useState(false);

  // Ordered Risk Factor Editor Modal
  const [riskEditorAppt, setRiskEditorAppt] = useState<Appointment | null>(null);
  const [riskDraftFactors, setRiskDraftFactors] = useState<CustomRiskFactor[]>([]);
  const [newRiskText, setNewRiskText] = useState('');
  const [newRiskDirection, setNewRiskDirection] = useState<'increases_risk' | 'reduces_risk'>('increases_risk');
  const [newRiskImpact, setNewRiskImpact] = useState<number>(15);
  const [applyToPatientUpcoming, setApplyToPatientUpcoming] = useState<boolean>(false);
  const [savingRiskFactors, setSavingRiskFactors] = useState<boolean>(false);

  // Prediction inspection
  const [selectedPrediction, setSelectedPrediction] = useState<Prediction | null>(null);
  const [inspectedPredictionId, setInspectedPredictionId] = useState<string>('');
  const [showFormulaGuide, setShowFormulaGuide] = useState<boolean>(true);

  // Smart Scheduling Simulator state
  const todayStr = new Date().toISOString().slice(0, 10);
  const [simDoctorId, setSimDoctorId] = useState<string>('DR-101');
  const [simDate, setSimDate] = useState<string>(todayStr);
  const [simDuration, setSimDuration] = useState<number>(25);
  const [simOverbook, setSimOverbook] = useState<boolean>(true);
  const [simOverbookCap, setSimOverbookCap] = useState<number>(2);
  const [simMaxWait, setSimMaxWait] = useState<number>(25);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  // Settings form
  const [settingsForm, setSettingsForm] = useState({
    highRiskThreshold: adminData?.settings.highRiskThreshold ?? 70,
    mediumRiskThreshold: adminData?.settings.mediumRiskThreshold ?? 40,
    defaultOverbookCap: adminData?.settings.defaultOverbookCap ?? 2,
    maxWaitMinutesThreshold: adminData?.settings.maxWaitMinutesThreshold ?? 25,
    appointmentGraceMinutes: adminData?.settings.appointmentGraceMinutes ?? 15,
  });

  useEffect(() => {
    if (!adminUnlocked) {
      fetchAdminWorkspaces();
    }
  }, [adminUnlocked, fetchAdminWorkspaces]);

  useEffect(() => {
    if (adminData?.settings) {
      setSettingsForm({
        ...adminData.settings,
        appointmentGraceMinutes: adminData.settings.appointmentGraceMinutes ?? 15,
      });
    }
  }, [adminData?.settings]);

  useEffect(() => {
    setSimResult(null);
    setSelectedPrediction(null);
    setInspectedPredictionId('');
    setRiskEditorAppt(null);
    setInspectDoctor(null);
    setPatientHistoryTarget(null);
    setEditingPatient(null);
  }, [adminUser?.adminId]);

  const adminNotifs = useMemo(
    () => (adminData?.notifications || []).filter((n) => n.targetRole === 'admin'),
    [adminData?.notifications]
  );

  // Strict Authenticated Multi-Admin Isolation Gate
  if (!adminUnlocked || !adminUser || !adminData) {
    return (
      <div className="min-h-screen bg-[#F0F7FF] text-[#0F2942] flex flex-col">
        <header className="bg-white border-b border-[#D4E4F4] px-4 sm:px-8 h-18 flex items-center justify-between">
          <button type="button" onClick={logoutPortal} className="cursor-pointer">
            <MediConnectLogo />
          </button>
          <button
            type="button"
            onClick={logoutPortal}
            className="px-4 py-2 rounded-xl border border-[#BFD9F2] text-sm font-semibold cursor-pointer"
          >
            Back to Home
          </button>
        </header>
        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="max-w-4xl w-full grid lg:grid-cols-12 gap-6 items-start">
            {/* Left: Sign In / Create Account */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-[#D4E4F4] shadow-sm p-6 sm:p-8 space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#0F2942] text-white flex items-center justify-center shrink-0">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#0284C7]">
                    Isolated Multi-Admin Access Control
                  </p>
                  <h1 className="font-display font-extrabold text-2xl text-[#0F2942]">
                    Admin Workspace Sign In
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                    Each administrator only sees and manages data owned by their own account. Data
                    from other administrators is strictly blocked on the server.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F0F7FF] border border-[#D4E4F4]">
                <button
                  type="button"
                  onClick={() => setAuthTab('login')}
                  className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-[#0F2942] text-white'
                      : 'text-slate-600 hover:text-[#0F2942]'
                  }`}
                >
                  Sign In to My Admin
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('register')}
                  className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-[#0F2942] text-white'
                      : 'text-slate-600 hover:text-[#0F2942]'
                  }`}
                >
                  Create New Admin
                </button>
              </div>

              {authTab === 'login' ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setAuthSubmitting(true);
                    await loginAdminAccount(loginEmail, loginPassword);
                    setAuthSubmitting(false);
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-bold mb-1">Admin Email</label>
                    <input
                      required
                      type="email"
                      placeholder="admin.rayalaseema@demo.mediconnect"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Password</label>
                    <input
                      required
                      type="password"
                      placeholder="Enter your workspace password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full py-3.5 rounded-2xl bg-[#0F2942] hover:bg-[#1E3A5F] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {authSubmitting ? 'Verifying...' : 'Sign In to Isolated Dashboard'}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setAuthSubmitting(true);
                    const ok = await registerAdminAccount({
                      fullName: regName,
                      email: regEmail,
                      region: regRegion,
                      password: regPassword,
                    });
                    setAuthSubmitting(false);
                    if (ok) {
                      setRegName('');
                      setRegEmail('');
                      setRegRegion('');
                      setRegPassword('');
                    }
                  }}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="block text-xs font-bold mb-1">Admin Full Name *</label>
                    <input
                      required
                      type="text"
                      placeholder="e.g., Visakhapatnam Zone Admin"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1">Admin Email *</label>
                      <input
                        required
                        type="email"
                        placeholder="vizag.admin@demo.mediconnect"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Region / Facility Group</label>
                      <input
                        type="text"
                        placeholder="Visakhapatnam Clinics"
                        value={regRegion}
                        onChange={(e) => setRegRegion(e.target.value)}
                        className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Create Password (min 6 characters) *
                    </label>
                    <input
                      required
                      minLength={6}
                      type="password"
                      placeholder="Choose a private password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full py-3.5 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <UserPlus className="w-4 h-4" />
                    {authSubmitting ? 'Creating Workspace...' : 'Create New Isolated Admin Workspace'}
                  </button>
                </form>
              )}
            </div>

            {/* Right: Regional Admin Workspaces (Claim or Quick-Select) */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-[#D4E4F4] shadow-sm p-6 space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#0D9488]">
                  Available Admin Workspaces
                </p>
                <h2 className="font-display font-bold text-lg text-[#0F2942] mt-0.5">
                  First-Time Setup & Sign In
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Claim an unclaimed workspace by setting your password once, or click Use Email to
                  sign into a claimed workspace.
                </p>
              </div>

              <div className="space-y-3">
                {adminWorkspaces.map((ws) => (
                  <div
                    key={ws.adminId}
                    className="rounded-2xl border border-[#D4E4F4] bg-[#F8FBFF] p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono-tabular text-[11px] font-bold text-[#0284C7]">
                          {ws.adminId} · {ws.region}
                        </p>
                        <p className="font-display font-bold text-sm text-[#0F2942]">
                          {ws.fullName}
                        </p>
                        <p className="text-xs text-slate-500">{ws.email}</p>
                      </div>
                      <span
                        className={`text-[11px] font-bold ${
                          ws.claimed ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {ws.claimed ? 'Claimed' : 'Unclaimed'}
                      </span>
                    </div>

                    {!ws.claimed ? (
                      claimingAdminId === ws.adminId ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            setAuthSubmitting(true);
                            const ok = await claimAdminAccount(ws.adminId, claimPassword);
                            setAuthSubmitting(false);
                            if (ok) {
                              setClaimingAdminId(null);
                              setClaimPassword('');
                            }
                          }}
                          className="flex gap-2 pt-1"
                        >
                          <input
                            required
                            minLength={6}
                            type="password"
                            placeholder="Set password (min 6 chars)"
                            value={claimPassword}
                            onChange={(e) => setClaimPassword(e.target.value)}
                            className="flex-1 rounded-xl border border-[#BFD9F2] bg-white px-3 py-2 text-xs"
                          />
                          <button
                            type="submit"
                            disabled={authSubmitting}
                            className="px-3.5 py-2 rounded-xl bg-[#0284C7] text-white text-xs font-bold cursor-pointer shrink-0"
                          >
                            Claim & Enter
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setClaimingAdminId(ws.adminId);
                            setClaimPassword('');
                          }}
                          className="w-full py-2 rounded-xl bg-[#E4F0FC] hover:bg-[#D4E4F4] text-[#0F2942] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Claim & Set Password
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthTab('login');
                          setLoginEmail(ws.email);
                        }}
                        className="w-full py-2 rounded-xl border border-[#BFD9F2] bg-white hover:bg-[#E4F0FC] text-[#0F2942] text-xs font-semibold cursor-pointer"
                      >
                        Fill Email in Sign-In Form
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const doctors = adminData.doctors || [];
  const patients = adminData.patients || [];
  const hospitals = adminData.hospitals || [];
  const appointments = adminData.appointments || [];
  const predictions = adminData.predictions || [];
  const slots = adminData.slots || [];
  const followUpReminders = adminData.followUpReminders || [];
  const pendingFollowUpsCount = followUpReminders.filter(
    (r) => r.status === 'requested_by_doctor'
  ).length;
  const activeEmergencies = (adminData.emergencyCases || [])
    .filter((e) => e.status !== 'resolved')
    .sort(
      (a, b) =>
        b.emergencyRiskScore - a.emergencyRiskScore || a.createdAt.localeCompare(b.createdAt)
    );
  const defaultGraceMinutes = adminData.settings.appointmentGraceMinutes ?? 15;
  const safeTel = (phone?: string): string => (phone || '').replace(/[^\d+]/g, '');
  const addMinutesToTime = (hhmm: string, mins: number): string => {
    const [hStr, mStr] = (hhmm || '09:00').split(':');
    const total = (Number(hStr) || 9) * 60 + (Number(mStr) || 0) + mins;
    const h = Math.floor(total / 60) % 24;
    const m = total % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  const todayAppointmentsCount = appointments.filter((a) => a.appointmentDate === todayStr).length;
  const completedCount = appointments.filter((a) => a.attendanceStatus === 'attended').length;
  const cancelledCount = appointments.filter(
    (a) => a.attendanceStatus === 'cancelled' || a.bookingStatus === 'cancelled'
  ).length;
  const highRiskCount = appointments.filter(
    (a) => a.attendanceStatus === 'upcoming' && a.riskCategory === 'high'
  ).length;
  const pendingDocsCount = doctors.filter((d) => d.profileStatus === 'pending').length;

  // Filtered Doctors
  const filteredDoctors = doctors.filter((doc) => {
    const hosp = hospitals.find((h) => h.hospitalId === doc.hospitalId);
    if (
      docSearch &&
      !doc.fullName.toLowerCase().includes(docSearch.toLowerCase()) &&
      !doc.medicalRegistrationNumber.toLowerCase().includes(docSearch.toLowerCase())
    ) {
      return false;
    }
    if (docSpecFilter !== 'All' && doc.specialization !== docSpecFilter) return false;
    if (docStateFilter !== 'All' && hosp?.state !== docStateFilter) return false;
    if (docDistrictFilter !== 'All' && hosp?.district !== docDistrictFilter) return false;
    if (docTownFilter !== 'All' && hosp?.town !== docTownFilter) return false;
    return true;
  });

  // Filtered Patients
  const filteredPatients = patients.filter((p) => {
    if (!patientSearch) return true;
    const q = patientSearch.toLowerCase();
    return (
      p.fullName.toLowerCase().includes(q) ||
      p.patientId.toLowerCase().includes(q) ||
      p.phone.toLowerCase().includes(q)
    );
  });

  // Filtered & Ordered Appointments
  const filteredAppointments = appointments
    .filter((a) => {
      const doc = doctors.find((d) => d.doctorId === a.doctorId);
      const pat = patients.find((p) => p.patientId === a.patientId);
      if (apptDateFilter && a.appointmentDate !== apptDateFilter) return false;
      if (apptHospitalFilter !== 'All' && a.hospitalId !== apptHospitalFilter) return false;
      if (apptSearch) {
        const q = apptSearch.toLowerCase();
        const hay = `${a.appointmentId} ${a.patientId} ${doc?.fullName || ''} ${pat?.fullName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (apptSortOrder === 'risk_desc') return b.noShowProbability - a.noShowProbability;
      if (apptSortOrder === 'risk_asc') return a.noShowProbability - b.noShowProbability;
      if (apptSortOrder === 'date_asc') {
        return `${a.appointmentDate} ${a.appointmentTime}`.localeCompare(
          `${b.appointmentDate} ${b.appointmentTime}`
        );
      }
      return `${b.appointmentDate} ${b.appointmentTime}`.localeCompare(
        `${a.appointmentDate} ${a.appointmentTime}`
      );
    });

  const openRiskFactorEditor = (appt: Appointment) => {
    setRiskEditorAppt(appt);
    setRiskDraftFactors([...(appt.customRiskFactors || [])]);
    setNewRiskText('');
    setNewRiskDirection('increases_risk');
    setNewRiskImpact(15);
    setApplyToPatientUpcoming(false);
  };

  const addDraftRiskFactor = (
    factorText: string,
    direction: 'increases_risk' | 'reduces_risk',
    impactPercent: number
  ) => {
    const trimmed = factorText.trim();
    if (!trimmed) {
      notify('warning', 'Factor Required', 'Please enter a descriptive risk factor before adding.');
      return;
    }
    const clamped = Math.max(1, Math.min(50, Math.round(Math.abs(Number(impactPercent) || 10))));
    setRiskDraftFactors((prev) => [
      ...prev,
      {
        id: `RF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        factor: trimmed,
        direction,
        impactPercent: clamped,
      },
    ]);
    setNewRiskText('');
  };

  const moveDraftRiskFactor = (index: number, delta: -1 | 1) => {
    setRiskDraftFactors((prev) => {
      const targetIndex = index + delta;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const removeDraftRiskFactor = (id: string) => {
    setRiskDraftFactors((prev) => prev.filter((item) => item.id !== id));
  };

  // Analytics Chart Series
  const riskPieData = [
    {
      name: 'Low Risk',
      value: predictions.filter((p) => p.riskCategory === 'low').length,
      color: '#16A34A',
    },
    {
      name: 'Medium Risk',
      value: predictions.filter((p) => p.riskCategory === 'medium').length,
      color: '#D97706',
    },
    {
      name: 'High Risk',
      value: predictions.filter((p) => p.riskCategory === 'high').length,
      color: '#DC2626',
    },
  ];

  const attendanceTrendData = [
    { period: 'Aug', AttendanceRate: 78, NoShowRate: 14, Utilisation: 72 },
    { period: 'Sep', AttendanceRate: 81, NoShowRate: 12, Utilisation: 75 },
    { period: 'Oct', AttendanceRate: 84, NoShowRate: 10, Utilisation: 79 },
    { period: 'Nov', AttendanceRate: 86, NoShowRate: 9, Utilisation: 82 },
    { period: 'Dec', AttendanceRate: 88, NoShowRate: 8, Utilisation: 85 },
  ];

  const hospitalUtilData = hospitals.map((h) => {
    const hSlots = slots.filter((s) => s.hospitalId === h.hospitalId);
    const booked = hSlots.filter((s) => s.availabilityStatus === 'booked').length;
    const util = hSlots.length > 0 ? Math.round((booked / hSlots.length) * 100) : 0;
    return {
      name: h.town,
      Booked: booked,
      TotalSlots: hSlots.length,
      UtilisationPct: util,
    };
  });

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'doctors', label: 'Doctor Management', icon: Stethoscope },
    { id: 'patients', label: 'Patient Management', icon: Users },
    { id: 'hospitals', label: 'Hospital Management', icon: Building2 },
    { id: 'appointments', label: 'Appointment Management', icon: Calendar },
    { id: 'predictions', label: 'No-Show Prediction', icon: Activity },
    { id: 'simulator', label: 'Smart Scheduling', icon: CalendarClock },
    { id: 'reports', label: 'Reports and Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F0F7FF] text-[#0F2942] flex">
      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-68 bg-[#0F2942] text-white flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <MediConnectLogo size="sm" light />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'bg-[#0284C7] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'doctors' && pendingDocsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-400 text-[#0F2942] text-[11px] font-bold">
                    {pendingDocsCount}
                  </span>
                )}
                {item.id === 'appointments' && pendingFollowUpsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-[#99F6E4] text-[#0F2942] text-[11px] font-bold">
                    {pendingFollowUpsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <div className="px-3 py-2 rounded-xl bg-white/10 text-xs">
            <p className="font-bold truncate">{adminUser.fullName}</p>
            <p className="text-[11px] text-sky-200 font-mono-tabular truncate">
              {adminUser.adminId} · {adminUser.region}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logoutAdmin()}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            Switch Admin Account
          </button>
          <button
            type="button"
            onClick={logoutPortal}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout to Home
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white border-b border-[#D4E4F4] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#D4E4F4]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="font-display font-bold text-base sm:text-lg truncate">
                Admin Portal / {navItems.find((i) => i.id === section)?.label}
              </p>
              <p className="text-[11px] text-[#0284C7] font-semibold truncate">
                Isolated Workspace: {adminUser.fullName} ({adminUser.adminId})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifs((v) => !v)}
                className="relative p-2 rounded-xl border border-[#D4E4F4] hover:bg-[#F8FBFF] cursor-pointer"
                aria-label="Admin Notifications"
              >
                <Bell className="w-5 h-5" />
                {adminNotifs.filter((n) => !n.read).length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#0284C7] text-white text-[10px] font-bold flex items-center justify-center">
                    {adminNotifs.filter((n) => !n.read).length}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-[#D4E4F4] shadow-xl p-4 z-50 space-y-2">
                  <p className="font-display font-bold text-sm">My Workspace Alerts</p>
                  {adminNotifs.length === 0 ? (
                    <p className="text-xs text-slate-500">No pending alerts in your workspace.</p>
                  ) : (
                    adminNotifs.slice(0, 6).map((n) => (
                      <div
                        key={n.id}
                        className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#E4F0FC] text-xs space-y-1"
                      >
                        <p className="font-semibold">{n.title}</p>
                        <p className="text-slate-600">{n.message}</p>
                        {!n.read && (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className="text-[#0284C7] font-semibold"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => void logoutAdmin()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#BFD9F2] text-xs font-semibold hover:bg-[#F0F7FF] cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-[#0284C7]" />
              Switch Admin
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {/* 1. DASHBOARD OVERVIEW (8 KPI Cards + Charts) */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total Registered Doctors', value: doctors.length },
                  { label: 'Total Registered Patients', value: patients.length },
                  { label: 'Total Hospitals & Clinics', value: hospitals.length },
                  { label: 'Total Appointments', value: appointments.length },
                  { label: "Today's Appointments", value: todayAppointmentsCount },
                  { label: 'Completed Appointments', value: completedCount },
                  { label: 'Cancelled Appointments', value: cancelledCount },
                  { label: 'Predicted High-Risk No-Shows', value: highRiskCount },
                ].map((card) => (
                  <div
                    key={card.label}
                    className="bg-white rounded-2xl border border-[#D4E4F4] p-5"
                  >
                    <p className="text-xs font-medium text-slate-500">{card.label}</p>
                    <p className="font-display font-extrabold text-3xl text-[#0F2942] mt-1 tabular-nums">
                      {card.value}
                    </p>
                  </div>
                ))}
              </div>

              {pendingDocsCount > 0 && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-900">
                  <span>
                    <strong>{pendingDocsCount} Doctor Registration(s)</strong> awaiting credential &
                    experience verification.
                  </span>
                  <button
                    type="button"
                    onClick={() => setSection('doctors')}
                    className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Review Registrations
                  </button>
                </div>
              )}

              {activeEmergencies.length > 0 && (
                <div className="rounded-3xl border-2 border-rose-300 bg-rose-50/80 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase text-rose-700">
                      <Siren className="w-4 h-4 animate-pulse" />
                      Active Hospital Emergencies ({activeEmergencies.length}) — Sorted Highest Risk First
                    </div>
                    <span className="text-xs font-semibold text-rose-900">
                      Coordinate staff wait alerts, attender calls &amp; backup doctors
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {activeEmergencies.map((em, idx) => {
                      const attenderTel = safeTel(em.attenderPhone);
                      const emDoc = doctors.find((d) => d.doctorId === em.doctorId);
                      const emHosp = hospitals.find((h) => h.hospitalId === em.hospitalId);
                      const freeBackupCount = (em.notifiedBackupDoctors || []).filter(
                        (b) => b.isFreeNow
                      ).length;
                      const waitingPausedCount = appointments.filter(
                        (a) => a.doctorId === em.doctorId && a.arrivalStatus === 'emergency_delayed'
                      ).length;
                      return (
                        <div
                          key={em.emergencyId}
                          className="rounded-2xl border border-rose-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-extrabold px-2.5 py-0.5 rounded-lg bg-rose-600 text-white">
                                #{idx + 1} TREAT FIRST · Risk {em.emergencyRiskScore}/100
                              </span>
                              <span className="font-bold px-2 py-0.5 rounded-lg bg-[#E4F0FC] text-[#0F2942]">
                                {em.isRegistered ? 'Registered' : 'Unregistered Walk-In'}
                              </span>
                              <span className="font-semibold text-slate-500">
                                {emDoc?.fullName || em.doctorId} ({emDoc?.specialization || 'Emergency'}) ·{' '}
                                {emHosp?.hospitalName || em.hospitalId}
                              </span>
                            </div>
                            <p className="font-bold text-sm text-[#0F2942]">
                              {em.patientName} — <span className="font-normal text-slate-700">{em.symptoms}</span>
                            </p>
                            <p className="text-slate-500">
                              Attender: {em.attenderName || 'Ward Attender'} ({em.attenderPhone || 'On duty'}) ·{' '}
                              {freeBackupCount} free same-specialty doctor(s) notified ·{' '}
                              {waitingPausedCount} waiting appointment(s) paused
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {attenderTel ? (
                              <a
                                href={`tel:${attenderTel}`}
                                onClick={() => void callEmergencyAttender(em.emergencyId)}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0F2942] text-white font-bold"
                              >
                                <PhoneCall className="w-3.5 h-3.5" />
                                Call Attender
                              </a>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => void sendStaffWaitNotice(em.emergencyId)}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#0284C7] text-[#0284C7] font-bold cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              Send Staff Wait Notice
                            </button>
                            <button
                              type="button"
                              onClick={() => void updateEmergencyStatus(em.emergencyId, 'resolved')}
                              className="px-3 py-2 rounded-xl bg-[#0D9488] text-white font-bold cursor-pointer"
                            >
                              Resolve
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {pendingFollowUpsCount > 0 && (
                <div className="rounded-2xl border border-[#99F6E4] bg-[#F0FDFA] p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#0F2942]">
                  <span>
                    <strong>{pendingFollowUpsCount} Doctor Next-Visit Reminder(s)</strong> for
                    regular checkup patients are queued and ready to send to patients.
                  </span>
                  <button
                    type="button"
                    onClick={() => setSection('appointments')}
                    className="px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-bold cursor-pointer"
                  >
                    Review &amp; Send Reminders
                  </button>
                </div>
              )}

              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-3xl border border-[#D4E4F4] p-6">
                  <h2 className="font-display font-bold text-lg mb-4">
                    Attendance & Utilisation Trends (Simulated Demo Series)
                  </h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={attendanceTrendData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E4F0FC" />
                        <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="AttendanceRate"
                          name="Attendance %"
                          stroke="#0D9488"
                          strokeWidth={2.5}
                        />
                        <Line
                          type="monotone"
                          dataKey="NoShowRate"
                          name="No-Show %"
                          stroke="#DC2626"
                          strokeWidth={2.5}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-3xl border border-[#D4E4F4] p-6">
                  <h2 className="font-display font-bold text-lg mb-4">
                    Simulated No-Show Risk Breakdown
                  </h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={riskPieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          label
                        >
                          {riskPieData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. DOCTOR MANAGEMENT */}
          {section === 'doctors' && (
            <div className="space-y-5">
              <div className="bg-white rounded-3xl border border-[#D4E4F4] p-5 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search name or reg no..."
                    value={docSearch}
                    onChange={(e) => setDocSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] text-sm"
                  />
                </div>
                <select
                  value={docSpecFilter}
                  onChange={(e) => setDocSpecFilter(e.target.value)}
                  className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                >
                  <option value="All">All Specializations</option>
                  {Array.from(new Set(doctors.map((d) => d.specialization))).map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
                <select
                  value={docStateFilter}
                  onChange={(e) => setDocStateFilter(e.target.value)}
                  className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                >
                  <option value="All">All States</option>
                  {Array.from(new Set(hospitals.map((h) => h.state))).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <select
                  value={docDistrictFilter}
                  onChange={(e) => setDocDistrictFilter(e.target.value)}
                  className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                >
                  <option value="All">All Districts</option>
                  {Array.from(new Set(hospitals.map((h) => h.district))).map((dt) => (
                    <option key={dt} value={dt}>
                      {dt}
                    </option>
                  ))}
                </select>
                <select
                  value={docTownFilter}
                  onChange={(e) => setDocTownFilter(e.target.value)}
                  className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                >
                  <option value="All">All Towns</option>
                  {Array.from(new Set(hospitals.map((h) => h.town))).map((tw) => (
                    <option key={tw} value={tw}>
                      {tw}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white rounded-3xl border border-[#D4E4F4] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F8FBFF] border-b border-[#E4F0FC] text-xs text-slate-600">
                      <tr>
                        <th className="px-5 py-3.5">Doctor</th>
                        <th className="px-5 py-3.5">Reg. & Hospital</th>
                        <th className="px-5 py-3.5">Experience Audit</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4F0FC]">
                      {filteredDoctors.map((doc) => {
                        const hosp = hospitals.find((h) => h.hospitalId === doc.hospitalId);
                        return (
                          <tr key={doc.doctorId} className="hover:bg-[#F8FBFF]">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <DoctorAvatar doctor={doc} size="sm" />
                                <div>
                                  <p className="font-bold text-[#0F2942]">{doc.fullName}</p>
                                  <p className="text-xs text-[#0284C7]">{doc.specialization}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-xs">
                              <p className="font-mono-tabular font-semibold">
                                {doc.medicalRegistrationNumber}
                              </p>
                              <p className="text-slate-600">{hosp?.hospitalName}</p>
                              {doc.pendingHospitalChange && (
                                <p className="text-amber-700 font-semibold mt-0.5">
                                  Workplace update pending: {doc.pendingHospitalChange.hospitalName}
                                </p>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-xs">
                              <p>
                                Declared: {doc.declaredExperience} yrs · Calc:{' '}
                                {doc.calculatedExperience} yrs
                              </p>
                              <p
                                className={`font-bold ${
                                  doc.verificationStatus === 'verified'
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {doc.verificationStatus === 'verified'
                                  ? `Verified (${doc.verifiedExperience} yrs)`
                                  : `Verification: ${doc.verificationStatus}`}
                              </p>
                            </td>
                            <td className="px-5 py-3.5 capitalize font-bold text-xs">
                              {doc.profileStatus}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInspectDoctor(doc);
                                    setVerifyExpYears(
                                      String(
                                        doc.verifiedExperience ??
                                          Math.min(doc.declaredExperience, doc.calculatedExperience)
                                      )
                                    );
                                    setVerifyNotes(doc.verificationNotes || '');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#E4F0FC] text-[#0F2942] text-xs font-semibold cursor-pointer"
                                >
                                  Review / Edit
                                </button>
                                {doc.profileStatus !== 'approved' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateDoctor(doc.doctorId, {
                                        profileStatus: 'approved',
                                        verificationStatus: 'verified',
                                        verifiedExperience: Math.min(
                                          doc.declaredExperience,
                                          doc.calculatedExperience
                                        ),
                                      })
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Approve & Verify
                                  </button>
                                )}
                                {doc.profileStatus === 'approved' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateDoctor(doc.doctorId, { profileStatus: 'suspended' })
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                                  >
                                    Suspend
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 3. PATIENT MANAGEMENT */}
          {section === 'patients' && (
            <div className="space-y-5">
              <div className="bg-white rounded-3xl border border-[#D4E4F4] p-5 flex items-center gap-3">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search patient by name, ID, or phone..."
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  className="flex-1 text-sm focus:outline-none"
                />
              </div>

              <div className="bg-white rounded-3xl border border-[#D4E4F4] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F8FBFF] border-b border-[#E4F0FC] text-xs text-slate-600">
                      <tr>
                        <th className="px-5 py-3">Patient ID</th>
                        <th className="px-5 py-3">Name & Contact</th>
                        <th className="px-5 py-3">Language</th>
                        <th className="px-5 py-3">Completed / Cancelled / No-Show</th>
                        <th className="px-5 py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4F0FC]">
                      {filteredPatients.map((p) => {
                        const patAppts = appointments.filter((a) => a.patientId === p.patientId);
                        const comp = patAppts.filter((a) => a.attendanceStatus === 'attended').length;
                        const canc = patAppts.filter((a) => a.attendanceStatus === 'cancelled').length;
                        const repCount = patAppts.filter((a) => Boolean(a.visitReport)).length;
                        const isRegular =
                          repCount > 0 ||
                          patAppts.some((a) => a.visitType === 'regular') ||
                          patAppts.filter((a) => a.attendanceStatus !== 'cancelled').length >= 2;
                        return (
                          <tr key={p.patientId} className="hover:bg-[#F8FBFF]">
                            <td className="px-5 py-3.5 font-mono-tabular font-bold">
                              {p.patientId}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-semibold">{p.fullName}</p>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                    isRegular
                                      ? 'bg-[#CCFBF1] text-[#0F766E]'
                                      : 'bg-[#E4F0FC] text-[#0F2942]'
                                  }`}
                                >
                                  {isRegular ? `Regular (${repCount} reports)` : 'New Patient'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500">
                                {p.phone} {p.age ? `· Age ${p.age}` : ''}
                              </p>
                            </td>
                            <td className="px-5 py-3.5 uppercase font-mono-tabular text-xs">
                              {p.preferredLanguage}
                            </td>
                            <td className="px-5 py-3.5 font-mono-tabular text-xs">
                              {comp} completed · {canc} cancelled · {p.priorNoShowCount} prior no-show
                            </td>
                            <td className="px-5 py-3.5 flex gap-2">
                              <button
                                type="button"
                                onClick={() => setPatientHistoryTarget(p)}
                                className="px-3 py-1.5 rounded-lg bg-[#E4F0FC] text-xs font-semibold cursor-pointer"
                              >
                                History &amp; Reports ({patAppts.length})
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPatient(p)}
                                className="px-3 py-1.5 rounded-lg border border-[#BFD9F2] text-xs font-semibold cursor-pointer"
                              >
                                Edit
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 4. HOSPITAL MANAGEMENT */}
          {section === 'hospitals' && (
            <div className="space-y-5">
              <div className="flex justify-between items-center bg-white rounded-3xl border border-[#D4E4F4] p-5">
                <div>
                  <h2 className="font-display font-bold text-lg">
                    Hospitals & Clinics ({hospitals.length})
                  </h2>
                  <p className="text-xs text-slate-600">
                    Manage active facilities, coordinates, Google Maps links, and linked doctors.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingHospital(null);
                    setHospForm({
                      hospitalName: '',
                      hospitalType: 'Multi-Specialty Hospital',
                      state: 'Andhra Pradesh',
                      district: 'Kurnool',
                      town: 'Kurnool',
                      village: '',
                      fullAddress: '',
                      postalCode: '518001',
                      latitude: '',
                      longitude: '',
                      mapsUrl: '',
                      attenderName: '',
                      attenderPhone: '',
                    });
                    setShowHospitalForm(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0284C7] text-white text-sm font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Hospital
                </button>
              </div>

              {showHospitalForm && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const payload = {
                      ...hospForm,
                      latitude: hospForm.latitude ? Number(hospForm.latitude) : undefined,
                      longitude: hospForm.longitude ? Number(hospForm.longitude) : undefined,
                    };
                    if (editingHospital) {
                      await updateHospital(editingHospital.hospitalId, payload);
                    } else {
                      await createHospital(payload);
                    }
                    setShowHospitalForm(false);
                  }}
                  className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-4"
                >
                  <div className="flex justify-between items-center">
                    <h3 className="font-display font-bold text-lg">
                      {editingHospital ? `Edit ${editingHospital.hospitalName}` : 'Add New Hospital'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowHospitalForm(false)}
                      className="text-slate-500"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <input
                      required
                      type="text"
                      placeholder="Hospital / Clinic Name *"
                      value={hospForm.hospitalName}
                      onChange={(e) => setHospForm({ ...hospForm, hospitalName: e.target.value })}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm sm:col-span-2"
                    />
                    <select
                      value={hospForm.hospitalType}
                      onChange={(e) =>
                        setHospForm({
                          ...hospForm,
                          hospitalType: e.target.value as Hospital['hospitalType'],
                        })
                      }
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    >
                      <option value="Multi-Specialty Hospital">Multi-Specialty Hospital</option>
                      <option value="Community Clinic">Community Clinic</option>
                      <option value="Specialty Center">Specialty Center</option>
                      <option value="Primary Health Center">Primary Health Center</option>
                    </select>
                    <input
                      required
                      type="text"
                      placeholder="State *"
                      value={hospForm.state}
                      onChange={(e) => setHospForm({ ...hospForm, state: e.target.value })}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                    <input
                      required
                      type="text"
                      placeholder="District *"
                      value={hospForm.district}
                      onChange={(e) => setHospForm({ ...hospForm, district: e.target.value })}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                    <input
                      required
                      type="text"
                      placeholder="Town *"
                      value={hospForm.town}
                      onChange={(e) => setHospForm({ ...hospForm, town: e.target.value })}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Village (Optional)"
                      value={hospForm.village}
                      onChange={(e) => setHospForm({ ...hospForm, village: e.target.value })}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Postal Code"
                      value={hospForm.postalCode}
                      onChange={(e) => setHospForm({ ...hospForm, postalCode: e.target.value })}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Google Maps Link"
                      value={hospForm.mapsUrl}
                      onChange={(e) => setHospForm({ ...hospForm, mapsUrl: e.target.value })}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Full Address"
                      value={hospForm.fullAddress}
                      onChange={(e) => setHospForm({ ...hospForm, fullAddress: e.target.value })}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm sm:col-span-3"
                    />
                    <input
                      type="text"
                      placeholder="Emergency Ward Attender Name (e.g., Srinivas Rao)"
                      value={hospForm.attenderName}
                      onChange={(e) => setHospForm({ ...hospForm, attenderName: e.target.value })}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm sm:col-span-2"
                    />
                    <input
                      type="text"
                      placeholder="Attender Mobile Phone (+91 ...)"
                      value={hospForm.attenderPhone}
                      onChange={(e) => setHospForm({ ...hospForm, attenderPhone: e.target.value })}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-[#0D9488] text-white font-bold text-sm cursor-pointer"
                  >
                    Save Hospital
                  </button>
                </form>
              )}

              <div className="grid md:grid-cols-2 gap-4">
                {hospitals.map((h) => {
                  const linkedDocs = doctors.filter((d) => d.hospitalId === h.hospitalId);
                  return (
                    <div
                      key={h.hospitalId}
                      className="bg-white rounded-3xl border border-[#D4E4F4] p-5 space-y-3"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[#0D9488]">
                            {h.hospitalId} · {h.hospitalType}
                          </p>
                          <h3 className="font-display font-bold text-lg">{h.hospitalName}</h3>
                        </div>
                        <span
                          className={`text-xs font-bold capitalize ${
                            h.status === 'active' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {h.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{h.fullAddress}</p>
                      <p className="text-xs text-slate-500">
                        {h.state} · {h.district} · {h.town}
                        {h.village ? ` · ${h.village}` : ''} · Connected Doctors: {linkedDocs.length}
                      </p>
                      <p className="text-xs text-[#0F2942] font-medium">
                        Emergency Attender: {h.attenderName || 'Not assigned'}{' '}
                        {h.attenderPhone ? `(${h.attenderPhone})` : ''}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setMapPreviewHospital(h)}
                          className="px-3 py-1.5 rounded-lg bg-[#E4F0FC] text-[#0F2942] text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Map
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHospital(h);
                            setHospForm({
                              hospitalName: h.hospitalName,
                              hospitalType: h.hospitalType,
                              state: h.state,
                              district: h.district,
                              town: h.town,
                              village: h.village,
                              fullAddress: h.fullAddress,
                              postalCode: h.postalCode,
                              latitude: h.latitude ? String(h.latitude) : '',
                              longitude: h.longitude ? String(h.longitude) : '',
                              mapsUrl: h.mapsUrl,
                              attenderName: h.attenderName || '',
                              attenderPhone: h.attenderPhone || '',
                            });
                            setShowHospitalForm(true);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#BFD9F2] text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        {h.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => deactivateHospital(h.hospitalId)}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => updateHospital(h.hospitalId, { status: 'active' })}
                            className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold cursor-pointer"
                          >
                            Reactivate
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. APPOINTMENT MANAGEMENT */}
          {section === 'appointments' && (
            <div className="space-y-5">
              <div className="bg-white rounded-3xl border border-[#D4E4F4] p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  placeholder="Search doctor, patient, or ID..."
                  value={apptSearch}
                  onChange={(e) => setApptSearch(e.target.value)}
                  className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                />
                <input
                  type="date"
                  value={apptDateFilter}
                  onChange={(e) => setApptDateFilter(e.target.value)}
                  className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                />
                <select
                  value={apptHospitalFilter}
                  onChange={(e) => setApptHospitalFilter(e.target.value)}
                  className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                >
                  <option value="All">All Hospitals</option>
                  {hospitals.map((h) => (
                    <option key={h.hospitalId} value={h.hospitalId}>
                      {h.hospitalName}
                    </option>
                  ))}
                </select>
                <select
                  value={apptSortOrder}
                  onChange={(e) =>
                    setApptSortOrder(
                      e.target.value as 'date_desc' | 'date_asc' | 'risk_desc' | 'risk_asc'
                    )
                  }
                  aria-label="Sort collected appointments"
                  className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm font-medium"
                >
                  <option value="risk_desc">Order: Highest Risk First</option>
                  <option value="risk_asc">Order: Lowest Risk First</option>
                  <option value="date_desc">Order: Latest Date First</option>
                  <option value="date_asc">Order: Earliest Date First</option>
                </select>
              </div>

              {/* Doctor-Queued Next-Visit Follow-Up Reminders (Dispatch to Patient Portal) */}
              {followUpReminders.length > 0 && (
                <div className="bg-white rounded-3xl border border-[#BFD9F2] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-base text-[#0F2942]">
                        Doctor Next-Visit Reminders for Regular Patients ({pendingFollowUpsCount}{' '}
                        pending dispatch)
                      </h3>
                      <p className="text-xs text-slate-600">
                        Reminders submitted from the Doctor Portal based on visit reports. Dispatch
                        from here so they deliver to the Patient Portal.
                      </p>
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-3">
                    {followUpReminders.map((rem) => {
                      const pat = patients.find((p) => p.patientId === rem.patientId);
                      const doc = doctors.find((d) => d.doctorId === rem.doctorId);
                      const hosp = hospitals.find((h) => h.hospitalId === rem.hospitalId);
                      const isPending = rem.status === 'requested_by_doctor';
                      return (
                        <div
                          key={rem.reminderId}
                          className={`rounded-2xl border p-4 space-y-2 text-xs ${
                            isPending
                              ? 'border-amber-300 bg-amber-50/40'
                              : 'border-[#D4E4F4] bg-[#F8FBFF]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-bold text-sm text-[#0F2942]">
                                {pat?.fullName || rem.patientId}{' '}
                                <span className="font-mono-tabular text-xs text-slate-500">
                                  ({rem.patientId})
                                </span>
                              </p>
                              <p className="text-slate-600">
                                Requested by {doc?.fullName || rem.doctorId} ·{' '}
                                {hosp?.hospitalName || rem.hospitalId}
                              </p>
                            </div>
                            <span className="font-mono-tabular font-bold px-2.5 py-1 rounded-lg bg-white border border-[#D4E4F4] text-[#0F2942]">
                              Next Visit: {rem.suggestedNextDate}
                            </span>
                          </div>
                          <p className="text-slate-700 leading-relaxed">{rem.message}</p>
                          {rem.reportSummary && (
                            <p className="rounded-xl bg-white border border-[#E4F0FC] px-3 py-2 text-[11px] text-slate-600">
                              <strong className="text-[#0F2942]">Linked Report:</strong>{' '}
                              {rem.reportSummary}
                            </p>
                          )}
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="font-mono-tabular text-[11px] text-slate-500">
                              {rem.reminderId}
                            </span>
                            {isPending ? (
                              <button
                                type="button"
                                onClick={() => dispatchFollowUpReminder(rem.reminderId)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" />
                                Send Reminder to Patient
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Sent to Patient
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-3xl border border-[#D4E4F4] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F8FBFF] border-b border-[#E4F0FC] text-xs text-slate-600">
                      <tr>
                        <th className="px-5 py-3">Appt ID</th>
                        <th className="px-5 py-3">Patient</th>
                        <th className="px-5 py-3">Doctor & Hospital</th>
                        <th className="px-5 py-3">Date & Time</th>
                        <th className="px-5 py-3">Status &amp; Report</th>
                        <th className="px-5 py-3">Ordered Risk Factors</th>
                        <th className="px-5 py-3">Admin Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4F0FC]">
                      {filteredAppointments.map((a) => {
                        const doc = doctors.find((d) => d.doctorId === a.doctorId);
                        const pat = patients.find((p) => p.patientId === a.patientId);
                        const hosp = hospitals.find((h) => h.hospitalId === a.hospitalId);
                        const customFactors = a.customRiskFactors || [];
                        return (
                          <tr key={a.appointmentId} className="hover:bg-[#F8FBFF]">
                            <td className="px-5 py-3.5 font-mono-tabular font-bold">
                              {a.appointmentId}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="font-semibold">{pat?.fullName || a.patientId}</p>
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                    a.visitType === 'regular'
                                      ? 'bg-[#CCFBF1] text-[#0F766E]'
                                      : 'bg-[#E4F0FC] text-[#0F2942]'
                                  }`}
                                >
                                  {a.visitType === 'regular' ? 'Regular' : 'New'}
                                </span>
                              </div>
                              <p className="text-xs font-mono-tabular text-slate-500">{a.patientId}</p>
                            </td>
                            <td className="px-5 py-3.5 text-xs">
                              <p className="font-semibold">{doc?.fullName}</p>
                              <p className="text-slate-500">{hosp?.hospitalName}</p>
                            </td>
                            <td className="px-5 py-3.5 font-mono-tabular text-xs whitespace-nowrap">
                              <p>
                                {a.appointmentDate} · {a.appointmentTime}
                              </p>
                              <p className="text-[11px] text-[#0284C7] font-semibold mt-0.5">
                                Time Limit:{' '}
                                {addMinutesToTime(
                                  a.appointmentTime,
                                  a.checkInGraceMinutes ?? defaultGraceMinutes
                                )}{' '}
                                ({a.checkInGraceMinutes ?? defaultGraceMinutes}m)
                              </p>
                            </td>
                            <td className="px-5 py-3.5 text-xs">
                              <p className="capitalize font-bold">
                                {a.bookingStatus} / {a.attendanceStatus.replace('_', ' ')}
                              </p>
                              <span
                                className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  a.arrivalStatus === 'arrived'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : a.arrivalStatus === 'emergency_delayed'
                                      ? 'bg-rose-100 text-rose-800'
                                      : a.arrivalStatus === 'no_response_reallocated'
                                        ? 'bg-slate-200 text-slate-700'
                                        : a.arrivalStatus === 'late_pending_outreach'
                                          ? 'bg-amber-100 text-amber-800'
                                          : a.arrivalStatus === 'on_my_way'
                                            ? 'bg-sky-100 text-sky-800'
                                            : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                Arrival: {(a.arrivalStatus || 'pending').replace(/_/g, ' ')}
                              </span>
                              {(a.outreachAttempts || []).length > 0 && (
                                <p className="text-[10px] text-amber-800 font-semibold mt-0.5">
                                  {(a.outreachAttempts || []).length} SMS/Call outreach logged
                                </p>
                              )}
                              {a.reallocatedReason && (
                                <p className="text-[10px] text-[#0D9488] font-semibold mt-0.5 max-w-44 truncate">
                                  {a.reallocatedReason}
                                </p>
                              )}
                              {a.visitReport && (
                                <p className="text-[11px] text-[#0284C7] font-semibold mt-0.5 flex items-center gap-1">
                                  <FileText className="w-3 h-3 shrink-0" />
                                  <span className="truncate max-w-44">{a.visitReport.reportTitle}</span>
                                </p>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-xs max-w-xs">
                              <p
                                className={`font-mono-tabular font-bold ${
                                  a.riskCategory === 'high'
                                    ? 'text-rose-700'
                                    : a.riskCategory === 'medium'
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {a.noShowProbability}% · {a.riskCategory.toUpperCase()}
                              </p>
                              {customFactors.length > 0 ? (
                                <ol className="mt-1 space-y-0.5 text-slate-700">
                                  {customFactors.map((cf, idx) => (
                                    <li key={cf.id} className="truncate">
                                      <span className="font-mono-tabular font-bold text-[#0284C7]">
                                        #{idx + 1}
                                      </span>{' '}
                                      {cf.factor}{' '}
                                      <span
                                        className={`font-mono-tabular font-semibold ${
                                          cf.direction === 'increases_risk'
                                            ? 'text-rose-700'
                                            : 'text-emerald-700'
                                        }`}
                                      >
                                        ({cf.direction === 'increases_risk' ? '+' : '-'}
                                        {cf.impactPercent}%)
                                      </span>
                                    </li>
                                  ))}
                                </ol>
                              ) : (
                                <p className="text-slate-400 mt-0.5">No custom factors added</p>
                              )}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openRiskFactorEditor(a)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F2942] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                                >
                                  <ListOrdered className="w-3.5 h-3.5" />
                                  Risk Factors ({customFactors.length})
                                </button>
                                {(() => {
                                  const matchedPred = predictions.find(
                                    (p) => p.appointmentId === a.appointmentId
                                  );
                                  if (!matchedPred) return null;
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setInspectedPredictionId(matchedPred.predictionId);
                                        setSelectedPrediction(matchedPred);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F0F7FF] border border-[#BFD9F2] text-[#0284C7] text-xs font-semibold cursor-pointer whitespace-nowrap"
                                    >
                                      <Calculator className="w-3.5 h-3.5" />
                                      View Math
                                    </button>
                                  );
                                })()}
                                {a.attendanceStatus === 'upcoming' && (
                                  <>
                                    {a.arrivalStatus !== 'arrived' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void updateArrivalStatus(a.appointmentId, 'arrived')
                                        }
                                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold cursor-pointer"
                                      >
                                        Arrived
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOutreachModalApptId(a.appointmentId);
                                        setOutreachSmsText(
                                          `MediConnect Alert: Your checkup slot with ${doc?.fullName || 'Doctor'} at ${a.appointmentTime} has exceeded the arrival time limit. Please confirm or call immediately, otherwise the slot may be given to a high-risk patient.`
                                        );
                                        setReallocTargetApptId('');
                                        setReallocTargetPatientId('');
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer whitespace-nowrap"
                                    >
                                      <PhoneCall className="w-3.5 h-3.5" />
                                      Late Outreach / Reallocate
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateAppointment(a.appointmentId, {
                                          triggerInAppReminder: true,
                                        })
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-[#E4F0FC] text-[#0F2942] text-xs font-semibold cursor-pointer"
                                    >
                                      Remind
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateAppointment(a.appointmentId, {
                                          bookingStatus: 'cancelled',
                                          attendanceStatus: 'cancelled',
                                        })
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 6. NO-SHOW PREDICTION DASHBOARD (PS-15) */}
          {section === 'predictions' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#BFD9F2] bg-white p-4 text-xs sm:text-sm text-slate-700 flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>
                  <strong>Transparent Risk Detection Engine:</strong> Scores start at an{' '}
                  <strong className="font-mono-tabular">18%</strong> baseline and combine{' '}
                  <strong>Patient Attendance History</strong>,{' '}
                  <strong>Booking &amp; Reminder Timing</strong>,{' '}
                  <strong>Patient Portal Travel/Support Inputs</strong>,{' '}
                  <strong>Regular Visit Reports</strong>, and{' '}
                  <strong>Admin Ordered Factors</strong>. Protected attributes (caste, religion,
                  etc.) are never used, and care is never refused.
                </span>
              </div>

              {/* How Risk Detection & Calculation Works — Easy Formula Guide */}
              <div className="bg-white rounded-3xl border border-[#D4E4F4] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowFormulaGuide((v) => !v)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 bg-[#F8FBFF] border-b border-[#E4F0FC] text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Calculator className="w-5 h-5 text-[#0284C7] shrink-0" />
                    <div>
                      <h3 className="font-display font-bold text-base text-[#0F2942]">
                        How Risk Factor Calculation Works (Step-by-Step Formula)
                      </h3>
                      <p className="text-xs text-slate-600">
                        Exact additive equation showing how patient data, visit reports &amp; portal
                        inputs produce each risk score
                      </p>
                    </div>
                  </div>
                  {showFormulaGuide ? (
                    <ChevronUp className="w-5 h-5 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-500 shrink-0" />
                  )}
                </button>

                {showFormulaGuide && (
                  <div className="p-6 space-y-5">
                    {/* Equation Flow */}
                    <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
                      <div className="rounded-2xl bg-[#F0F7FF] border border-[#BFD9F2] p-3.5">
                        <p className="font-bold text-[#0284C7]">1. Base Rate</p>
                        <p className="font-display font-extrabold text-xl font-mono-tabular text-[#0F2942] mt-1">
                          18%
                        </p>
                        <p className="text-slate-600 mt-0.5">Population starting baseline</p>
                      </div>
                      <div className="rounded-2xl bg-[#F8FBFF] border border-[#D4E4F4] p-3.5">
                        <p className="font-bold text-[#0F2942]">+ 2. Patient History</p>
                        <p className="font-mono-tabular font-bold text-sm text-[#0F2942] mt-1">
                          -10% to +48%
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          Prior missed, cancelled &amp; attended counts
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#F8FBFF] border border-[#D4E4F4] p-3.5">
                        <p className="font-bold text-[#0F2942]">+ 3. Booking Signals</p>
                        <p className="font-mono-tabular font-bold text-sm text-[#0F2942] mt-1">
                          -25% to +50%
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          Lead days, reminder status, slot hour &amp; day
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#E4F0FC]/60 border border-[#BFD9F2] p-3.5">
                        <p className="font-bold text-[#0284C7]">+ 4. Patient Portal</p>
                        <p className="font-mono-tabular font-bold text-sm text-[#0F2942] mt-1">
                          -10% to +53%
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          Distance, transport help, shift clash &amp; signal
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#F0FDFA] border border-[#99F6E4] p-3.5">
                        <p className="font-bold text-[#0F766E]">+ 5. Visit Reports</p>
                        <p className="font-mono-tabular font-bold text-sm text-[#0F2942] mt-1">
                          -14% to +18%
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          Regular checkup continuity &amp; latest doctor report
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#0F2942] text-white p-3.5">
                        <p className="font-bold text-[#99F6E4]">= 6. Final Score</p>
                        <p className="font-mono-tabular font-bold text-sm mt-1">
                          + Admin Factors → Clamped 5%–95%
                        </p>
                        <p className="text-slate-200 mt-0.5">
                          High &ge; {adminData.settings.highRiskThreshold}% · Med &ge;{' '}
                          {adminData.settings.mediumRiskThreshold}%
                        </p>
                      </div>
                    </div>

                    {/* Exact Scoring Rules Grid */}
                    <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                      <div className="rounded-2xl border border-[#E4F0FC] bg-[#F8FBFF] p-4 space-y-1.5">
                        <p className="font-bold text-[#0F2942]">Patient History Signals</p>
                        <p className="flex justify-between">
                          <span>&ge; 2 prior missed visits</span>
                          <span className="font-mono-tabular font-bold text-rose-700">+34%</span>
                        </p>
                        <p className="flex justify-between">
                          <span>1 prior missed visit</span>
                          <span className="font-mono-tabular font-bold text-rose-700">+18%</span>
                        </p>
                        <p className="flex justify-between">
                          <span>&ge; 2 prior cancellations</span>
                          <span className="font-mono-tabular font-bold text-rose-700">+14%</span>
                        </p>
                        <p className="flex justify-between">
                          <span>0 missed &amp; &ge; 2 attended</span>
                          <span className="font-mono-tabular font-bold text-emerald-700">-10%</span>
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#E4F0FC] bg-[#F8FBFF] p-4 space-y-1.5">
                        <p className="font-bold text-[#0F2942]">Booking &amp; Reminder Signals</p>
                        <p className="flex justify-between">
                          <span>Reminder pending / sent</span>
                          <span className="font-mono-tabular font-bold text-rose-700">
                            +18% / +6%
                          </span>
                        </p>
                        <p className="flex justify-between">
                          <span>Patient confirmed reminder</span>
                          <span className="font-mono-tabular font-bold text-emerald-700">-15%</span>
                        </p>
                        <p className="flex justify-between">
                          <span>Booked &ge; 7d ahead / &le; 1d</span>
                          <span className="font-mono-tabular font-bold text-[#0F2942]">
                            +16% / -6%
                          </span>
                        </p>
                        <p className="flex justify-between">
                          <span>Evening (&ge;16:00) / Morning / Mon-Sat</span>
                          <span className="font-mono-tabular font-bold text-[#0F2942]">
                            +10% / -4% / +6%
                          </span>
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#BFD9F2] bg-[#F0F7FF] p-4 space-y-1.5">
                        <p className="font-bold text-[#0284C7]">
                          Patient Portal Check-In Inputs
                        </p>
                        <p className="flex justify-between">
                          <span>Rural travel &gt; 25 km / 10–25 km</span>
                          <span className="font-mono-tabular font-bold text-rose-700">
                            +15% / +6%
                          </span>
                        </p>
                        <p className="flex justify-between">
                          <span>Needs escort / Family ready</span>
                          <span className="font-mono-tabular font-bold text-[#0F2942]">
                            +12% / -10%
                          </span>
                        </p>
                        <p className="flex justify-between">
                          <span>Work or farm shift clash</span>
                          <span className="font-mono-tabular font-bold text-rose-700">+14%</span>
                        </p>
                        <p className="flex justify-between">
                          <span>Weak mobile signal</span>
                          <span className="font-mono-tabular font-bold text-rose-700">+12%</span>
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#99F6E4] bg-[#F0FDFA] p-4 space-y-1.5">
                        <p className="font-bold text-[#0F766E]">
                          Visit Reports &amp; Continuity
                        </p>
                        <p className="flex justify-between">
                          <span>Stable &amp; adherent report</span>
                          <span className="font-mono-tabular font-bold text-emerald-700">-8%</span>
                        </p>
                        <p className="flex justify-between">
                          <span>Regular checkup continuity</span>
                          <span className="font-mono-tabular font-bold text-emerald-700">-6%</span>
                        </p>
                        <p className="flex justify-between">
                          <span>Needs monitoring</span>
                          <span className="font-mono-tabular font-bold text-rose-700">+8%</span>
                        </p>
                        <p className="flex justify-between">
                          <span>Missed meds / follow-up</span>
                          <span className="font-mono-tabular font-bold text-rose-700">+14%</span>
                        </p>
                        <p className="flex justify-between">
                          <span>Missed lab / unstable</span>
                          <span className="font-mono-tabular font-bold text-rose-700">+18%</span>
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Live Patient Risk Calculation Inspector (Visual Step-by-Step) */}
              {predictions.length > 0 && (() => {
                const sortedPreds = [...predictions].sort((a, b) => b.probability - a.probability);
                const activePred =
                  sortedPreds.find((p) => p.predictionId === inspectedPredictionId) ||
                  sortedPreds[0];
                if (!activePred) return null;
                const activeAppt = appointments.find(
                  (a) => a.appointmentId === activePred.appointmentId
                );
                const activePat = patients.find((p) => p.patientId === activeAppt?.patientId);
                const activeDoc = doctors.find((d) => d.doctorId === activeAppt?.doctorId);
                const bd = activePred.calculationBreakdown;
                const formatSigned = (n: number) => (n >= 0 ? `+${n}%` : `${n}%`);
                const sourceLabel = (src?: string, isCustom?: boolean) => {
                  if (isCustom || src === 'admin_ordered') return 'Admin Ordered';
                  if (src === 'patient_reported') return 'From Patient Portal';
                  if (src === 'visit_report') return 'Visit Report';
                  if (src === 'patient_history') return 'Patient History';
                  if (src === 'booking_signal') return 'Booking & Slot';
                  return 'System Signal';
                };
                const medCutoff = bd?.mediumRiskThreshold ?? adminData.settings.mediumRiskThreshold;
                const highCutoff = bd?.highRiskThreshold ?? adminData.settings.highRiskThreshold;

                return (
                  <div className="bg-white rounded-3xl border border-[#BFD9F2] shadow-sm p-6 space-y-5">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E4F0FC] pb-4">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-[#0284C7]">
                          Live Appointment Risk Calculation Inspector
                        </p>
                        <h3 className="font-display font-bold text-xl text-[#0F2942] mt-0.5">
                          {activePat?.fullName || activeAppt?.patientId || 'Patient'} ·{' '}
                          <span className="font-mono-tabular text-[#0284C7]">
                            {activePred.appointmentId}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {activeDoc?.fullName || 'Doctor'} · {activeAppt?.appointmentDate}{' '}
                          {activeAppt?.appointmentTime}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div>
                          <label
                            htmlFor="inspect-pred-select"
                            className="block text-[11px] font-bold text-slate-500 mb-1"
                          >
                            Switch Appointment to Inspect
                          </label>
                          <select
                            id="inspect-pred-select"
                            value={activePred.predictionId}
                            onChange={(e) => setInspectedPredictionId(e.target.value)}
                            className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-xs font-semibold text-[#0F2942]"
                          >
                            {sortedPreds.map((p) => {
                              const a = appointments.find(
                                (ap) => ap.appointmentId === p.appointmentId
                              );
                              const pat = patients.find((pt) => pt.patientId === a?.patientId);
                              return (
                                <option key={p.predictionId} value={p.predictionId}>
                                  {p.appointmentId} — {pat?.fullName || a?.patientId || 'Patient'} (
                                  {p.probability}% {p.riskCategory.toUpperCase()})
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        <div
                          className={`px-4 py-2 rounded-2xl text-center border ${
                            activePred.riskCategory === 'high'
                              ? 'bg-rose-50 border-rose-200 text-rose-800'
                              : activePred.riskCategory === 'medium'
                              ? 'bg-amber-50 border-amber-200 text-amber-800'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          }`}
                        >
                          <p className="text-[11px] font-bold uppercase">
                            {activePred.riskCategory} Risk
                          </p>
                          <p className="font-display font-extrabold text-2xl font-mono-tabular">
                            {activePred.probability}%
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Visual Threshold Scale Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                        <span>Low Risk (&lt; {medCutoff}%)</span>
                        <span>
                          Medium ({medCutoff}%–{highCutoff - 1}%) · High (&ge; {highCutoff}%)
                        </span>
                      </div>
                      <div className="relative h-4 rounded-full bg-slate-100 overflow-hidden border border-[#D4E4F4] flex">
                        <div
                          style={{ width: `${medCutoff}%` }}
                          className="h-full bg-emerald-200/80"
                        />
                        <div
                          style={{ width: `${Math.max(0, highCutoff - medCutoff)}%` }}
                          className="h-full bg-amber-200/85"
                        />
                        <div
                          style={{ width: `${Math.max(0, 100 - highCutoff)}%` }}
                          className="h-full bg-rose-200/85"
                        />
                        <div
                          style={{ left: `calc(${Math.min(97, Math.max(3, activePred.probability))}% - 3px)` }}
                          className="absolute top-0 bottom-0 w-1.5 bg-[#0F2942] rounded-full shadow"
                          title={`Calculated probability: ${activePred.probability}%`}
                        />
                      </div>
                    </div>

                    {/* 6-Step Live Additive Equation */}
                    {bd && (
                      <div className="rounded-2xl bg-[#F0F7FF] border border-[#BFD9F2] p-4 space-y-3">
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs font-mono-tabular">
                          <div className="rounded-xl bg-white p-3 border border-[#D4E4F4]">
                            <span className="font-sans text-[11px] text-slate-500 block">
                              1. Base Rate
                            </span>
                            <strong className="text-base text-[#0F2942]">{bd.baseRate}%</strong>
                          </div>
                          <div className="rounded-xl bg-white p-3 border border-[#D4E4F4]">
                            <span className="font-sans text-[11px] text-slate-500 block">
                              2. Past History
                            </span>
                            <strong
                              className={`text-base ${
                                bd.patientHistoryDelta > 0
                                  ? 'text-rose-700'
                                  : bd.patientHistoryDelta < 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatSigned(bd.patientHistoryDelta)}
                            </strong>
                          </div>
                          <div className="rounded-xl bg-white p-3 border border-[#D4E4F4]">
                            <span className="font-sans text-[11px] text-slate-500 block">
                              3. Booking &amp; Time
                            </span>
                            <strong
                              className={`text-base ${
                                bd.bookingSignalDelta > 0
                                  ? 'text-rose-700'
                                  : bd.bookingSignalDelta < 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatSigned(bd.bookingSignalDelta)}
                            </strong>
                          </div>
                          <div className="rounded-xl bg-white p-3 border border-[#BFD9F2]">
                            <span className="font-sans text-[11px] text-[#0284C7] font-semibold block">
                              4. Patient Input
                            </span>
                            <strong
                              className={`text-base ${
                                bd.patientReportedDelta > 0
                                  ? 'text-rose-700'
                                  : bd.patientReportedDelta < 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatSigned(bd.patientReportedDelta)}
                            </strong>
                          </div>
                          <div className="rounded-xl bg-white p-3 border border-[#99F6E4]">
                            <span className="font-sans text-[11px] text-[#0F766E] font-semibold block">
                              5. Visit Reports
                            </span>
                            <strong
                              className={`text-base ${
                                (bd.reportRiskDelta ?? 0) > 0
                                  ? 'text-rose-700'
                                  : (bd.reportRiskDelta ?? 0) < 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatSigned(bd.reportRiskDelta ?? 0)}
                            </strong>
                          </div>
                          <div className="rounded-xl bg-white p-3 border border-[#D4E4F4]">
                            <span className="font-sans text-[11px] text-slate-500 block">
                              6. Admin Factors
                            </span>
                            <strong
                              className={`text-base ${
                                bd.adminOrderedDelta > 0
                                  ? 'text-rose-700'
                                  : bd.adminOrderedDelta < 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatSigned(bd.adminOrderedDelta)}
                            </strong>
                          </div>
                          <div className="rounded-xl bg-[#0F2942] text-white p-3 col-span-2 sm:col-span-2 lg:col-span-1">
                            <span className="font-sans text-[11px] text-[#99F6E4] block">
                              Final (5%–95%)
                            </span>
                            <strong className="text-base">{bd.clampedScore}%</strong>
                            <span className="block text-[10px] text-slate-300">
                              Raw: {bd.rawScore}%
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Detailed Reasons + Evaluated Facts */}
                    <div className="grid lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-7 space-y-2">
                        <p className="text-xs font-bold text-[#0F2942]">
                          Why This Score Was Computed ({activePred.contributingFactors.length}{' '}
                          Active Factors)
                        </p>
                        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                          {activePred.contributingFactors.map((f, idx) => (
                            <div
                              key={f.id || idx}
                              className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#E4F0FC] flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-mono-tabular font-bold text-[#0284C7] mr-1.5">
                                  #{f.order ?? idx + 1}
                                </span>
                                <span className="font-medium text-[#0F2942]">{f.factor}</span>
                                <span className="ml-2 text-[11px] font-semibold text-slate-500">
                                  ({sourceLabel(f.source, f.isCustom)})
                                </span>
                              </div>
                              <span
                                className={`font-mono-tabular font-bold shrink-0 ${
                                  f.direction === 'increases_risk'
                                    ? 'text-rose-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {f.impact}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {bd && (
                        <div className="lg:col-span-5 rounded-2xl border border-[#E4F0FC] bg-[#F8FBFF] p-4 space-y-3 text-xs">
                          <p className="font-bold text-[#0F2942]">
                            Evaluated Patient &amp; Booking Data
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="bg-white rounded-xl border border-[#E4F0FC] p-2.5">
                              <span className="text-slate-500 block">Prior Visits</span>
                              <strong className="font-mono-tabular text-[#0F2942]">
                                {bd.signalsEvaluated.priorAttendedCount} ok ·{' '}
                                {bd.signalsEvaluated.priorNoShowCount} missed ·{' '}
                                {bd.signalsEvaluated.priorCancelledCount} cancel
                              </strong>
                            </div>
                            <div className="bg-white rounded-xl border border-[#E4F0FC] p-2.5">
                              <span className="text-slate-500 block">Slot &amp; Lead</span>
                              <strong className="font-mono-tabular text-[#0F2942]">
                                {bd.signalsEvaluated.leadDays}d ahead ·{' '}
                                {bd.signalsEvaluated.appointmentTime}
                              </strong>
                            </div>
                            <div className="bg-white rounded-xl border border-[#E4F0FC] p-2.5">
                              <span className="text-slate-500 block">Reminder</span>
                              <strong className="capitalize text-[#0F2942]">
                                {bd.signalsEvaluated.reminderStatus.replace(/_/g, ' ')}
                              </strong>
                            </div>
                            <div className="bg-white rounded-xl border border-[#E4F0FC] p-2.5">
                              <span className="text-slate-500 block">Travel &amp; Support</span>
                              <strong className="capitalize text-[#0F2942]">
                                {bd.signalsEvaluated.travelDistanceBand.replace('_', ' ')} ·{' '}
                                {bd.signalsEvaluated.transportSupport.replace('_', ' ')}
                              </strong>
                            </div>
                            <div className="bg-white rounded-xl border border-[#99F6E4] p-2.5 col-span-2">
                              <span className="text-[#0F766E] font-semibold block">
                                Visit Type &amp; Previous Reports
                              </span>
                              <strong className="capitalize text-[#0F2942]">
                                {bd.signalsEvaluated.visitType === 'regular'
                                  ? 'Regular Checkup'
                                  : 'New Visit'}{' '}
                                · {bd.signalsEvaluated.priorVisitReportsCount ?? 0} report(s)
                                {bd.signalsEvaluated.latestReportRiskSignal
                                  ? ` · Signal: ${bd.signalsEvaluated.latestReportRiskSignal.replace(/_/g, ' ')}`
                                  : ''}
                              </strong>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {activeAppt && (
                              <button
                                type="button"
                                onClick={() => openRiskFactorEditor(activeAppt)}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0F2942] text-white text-xs font-semibold cursor-pointer"
                              >
                                <ListOrdered className="w-3.5 h-3.5" />
                                Edit Ordered Factors
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedPrediction(activePred)}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-[#BFD9F2] text-[#0F2942] text-xs font-semibold cursor-pointer"
                            >
                              <Calculator className="w-3.5 h-3.5 text-[#0284C7]" />
                              Open Full Math Sheet
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-[#D4E4F4] p-5">
                  <p className="text-xs text-slate-500">Total Predictions</p>
                  <p className="font-display font-bold text-3xl mt-1 tabular-nums">
                    {predictions.length}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-emerald-200 p-5">
                  <p className="text-xs text-emerald-700">Low Risk</p>
                  <p className="font-display font-bold text-3xl text-emerald-700 mt-1 tabular-nums">
                    {predictions.filter((p) => p.riskCategory === 'low').length}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-amber-200 p-5">
                  <p className="text-xs text-amber-700">Medium Risk</p>
                  <p className="font-display font-bold text-3xl text-amber-700 mt-1 tabular-nums">
                    {predictions.filter((p) => p.riskCategory === 'medium').length}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-rose-200 p-5">
                  <p className="text-xs text-rose-700">High Risk</p>
                  <p className="font-display font-bold text-3xl text-rose-700 mt-1 tabular-nums">
                    {predictions.filter((p) => p.riskCategory === 'high').length}
                  </p>
                </div>
              </div>

              {/* Reminder Priority Table */}
              <div className="bg-white rounded-3xl border border-[#D4E4F4] overflow-hidden">
                <div className="p-5 border-b border-[#E4F0FC] flex flex-wrap justify-between items-center gap-2">
                  <h2 className="font-display font-bold text-lg">
                    PS-15 Simulated No-Show & Reminder Priority Queue
                  </h2>
                  <span className="text-xs font-mono-tabular text-slate-500">
                    Model: simulated-baseline-v1.0
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F8FBFF] border-b border-[#E4F0FC] text-xs text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Patient</th>
                        <th className="px-4 py-3">Appointment ID</th>
                        <th className="px-4 py-3">Doctor & Date</th>
                        <th className="px-4 py-3">Probability</th>
                        <th className="px-4 py-3">Risk & Priority</th>
                        <th className="px-4 py-3">Ordered Risk Factors</th>
                        <th className="px-4 py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4F0FC]">
                      {[...predictions]
                        .sort((a, b) => b.probability - a.probability)
                        .map((pred) => {
                          const appt = appointments.find(
                            (a) => a.appointmentId === pred.appointmentId
                          );
                          const pat = patients.find((p) => p.patientId === appt?.patientId);
                          const doc = doctors.find((d) => d.doctorId === appt?.doctorId);
                          const customFactors = appt?.customRiskFactors || [];
                          return (
                            <tr key={pred.predictionId} className="hover:bg-[#F8FBFF]">
                              <td className="px-4 py-3">
                                <p className="font-semibold text-xs">{pat?.fullName || '—'}</p>
                                <p className="font-mono-tabular text-xs text-slate-500">
                                  {appt?.patientId || '—'}
                                </p>
                              </td>
                              <td className="px-4 py-3 font-mono-tabular font-bold text-[#0284C7]">
                                {pred.appointmentId}
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <p className="font-semibold">{doc?.fullName || '—'}</p>
                                <p className="font-mono-tabular text-slate-500">
                                  {appt?.appointmentDate} {appt?.appointmentTime}
                                </p>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <p className="font-mono-tabular font-bold">{pred.probability}%</p>
                                {pred.calculationBreakdown && (
                                  <p className="text-[11px] font-mono-tabular text-slate-500">
                                    18 base
                                    {pred.calculationBreakdown.patientHistoryDelta !== 0 &&
                                      ` ${pred.calculationBreakdown.patientHistoryDelta >= 0 ? '+' : ''}${pred.calculationBreakdown.patientHistoryDelta} hist`}
                                    {pred.calculationBreakdown.patientReportedDelta !== 0 &&
                                      ` ${pred.calculationBreakdown.patientReportedDelta >= 0 ? '+' : ''}${pred.calculationBreakdown.patientReportedDelta} pat`}
                                    {(pred.calculationBreakdown.reportRiskDelta ?? 0) !== 0 &&
                                      ` ${(pred.calculationBreakdown.reportRiskDelta ?? 0) >= 0 ? '+' : ''}${pred.calculationBreakdown.reportRiskDelta} rep`}
                                    {pred.calculationBreakdown.adminOrderedDelta !== 0 &&
                                      ` ${pred.calculationBreakdown.adminOrderedDelta >= 0 ? '+' : ''}${pred.calculationBreakdown.adminOrderedDelta} adm`}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <p
                                  className={`capitalize font-bold ${
                                    pred.riskCategory === 'high'
                                      ? 'text-rose-700'
                                      : pred.riskCategory === 'medium'
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  {pred.riskCategory} Risk
                                </p>
                                <p className="font-semibold text-slate-600">
                                  {pred.reminderPriority}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-xs max-w-xs">
                                {customFactors.length > 0 ? (
                                  <ol className="space-y-0.5 text-slate-700">
                                    {customFactors.map((cf, idx) => (
                                      <li key={cf.id} className="truncate">
                                        <span className="font-mono-tabular font-bold text-[#0284C7]">
                                          #{idx + 1}
                                        </span>{' '}
                                        {cf.factor}{' '}
                                        <span className="font-mono-tabular font-semibold">
                                          ({cf.direction === 'increases_risk' ? '+' : '-'}
                                          {cf.impactPercent}%)
                                        </span>
                                      </li>
                                    ))}
                                  </ol>
                                ) : (
                                  <span className="text-slate-500">
                                    {pred.contributingFactors.filter((f) => f.source === 'patient_reported').length > 0
                                      ? `${pred.contributingFactors.filter((f) => f.source === 'patient_reported').length} patient input(s) · `
                                      : ''}
                                    {pred.contributingFactors.length} signals detected
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-1.5">
                                  {appt && (
                                    <button
                                      type="button"
                                      onClick={() => openRiskFactorEditor(appt)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F2942] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                                    >
                                      <ListOrdered className="w-3.5 h-3.5" />
                                      Order Factors
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setSelectedPrediction(pred)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E4F0FC] text-[#0F2942] text-xs font-semibold cursor-pointer whitespace-nowrap"
                                  >
                                    <Calculator className="w-3.5 h-3.5 text-[#0284C7]" />
                                    View Math
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      appt &&
                                      updateAppointment(appt.appointmentId, {
                                        triggerInAppReminder: true,
                                      })
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-[#0D9488] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                                  >
                                    Send Reminder
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ML Architecture Upgrade Note */}
              <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-2">
                <h3 className="font-display font-bold text-base">
                  Production Machine Learning Upgrade Architecture (PS-15)
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Future ML pipeline target: Kaggle Medical Appointment No Shows benchmark dataset ·
                  Python, Pandas, Scikit-learn, LightGBM, SHAP explainability, and SimPy discrete-event
                  scheduling simulation. Target held-out evaluation benchmark: ROC-AUC &gt;= 0.70,
                  reporting Precision, Recall, F1-score, Confusion Matrix, Calibration, Fairness
                  audits, and strict leakage prevention (excluding post-appointment signals).
                </p>
              </div>
            </div>
          )}

          {/* 7. SMART SCHEDULING SIMULATOR */}
          {section === 'simulator' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-5">
                <div>
                  <h2 className="font-display font-bold text-xl">
                    Smart Scheduling & Waiting-Time Simulator
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Compare a doctor’s current daily slot layout against proposed durations and
                    safety-capped overbooking simulations. Real appointments are never overbooked
                    automatically.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-bold mb-1">Select Doctor</label>
                    <select
                      value={
                        doctors.some((d) => d.doctorId === simDoctorId && d.profileStatus === 'approved')
                          ? simDoctorId
                          : doctors.find((d) => d.profileStatus === 'approved')?.doctorId || ''
                      }
                      onChange={(e) => setSimDoctorId(e.target.value)}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    >
                      {doctors.filter((d) => d.profileStatus === 'approved').length === 0 ? (
                        <option value="">No approved doctors in your workspace</option>
                      ) : (
                        doctors
                          .filter((d) => d.profileStatus === 'approved')
                          .map((d) => (
                            <option key={d.doctorId} value={d.doctorId}>
                              {d.fullName}
                            </option>
                          ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Appointment Date</label>
                    <input
                      type="date"
                      value={simDate}
                      onChange={(e) => setSimDate(e.target.value)}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Proposed Slot Duration (min)
                    </label>
                    <input
                      type="number"
                      min={15}
                      max={60}
                      value={simDuration}
                      onChange={(e) => setSimDuration(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Overbooking Safety Cap
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={4}
                      value={simOverbookCap}
                      onChange={(e) => setSimOverbookCap(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Wait Time Ceiling (min)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={60}
                      value={simMaxWait}
                      onChange={(e) => setSimMaxWait(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={simOverbook}
                      onChange={(e) => setSimOverbook(e.target.checked)}
                      className="w-4 h-4 accent-[#0284C7]"
                    />
                    Include Controlled Overbooking Simulation (offsets high-risk no-shows)
                  </label>

                  <button
                    type="button"
                    disabled={
                      simLoading ||
                      doctors.filter((d) => d.profileStatus === 'approved').length === 0
                    }
                    onClick={async () => {
                      const targetDocId = doctors.some(
                        (d) => d.doctorId === simDoctorId && d.profileStatus === 'approved'
                      )
                        ? simDoctorId
                        : doctors.find((d) => d.profileStatus === 'approved')?.doctorId || '';
                      if (!targetDocId) return;
                      setSimLoading(true);
                      try {
                        const res = await runSimulation({
                          doctorId: targetDocId,
                          date: simDate,
                          proposedDurationMinutes: simDuration,
                          enableOverbookingSimulation: simOverbook,
                          maxOverbookSlots: simOverbookCap,
                          maxWaitLimitMinutes: simMaxWait,
                        });
                        setSimResult(res);
                      } catch (err) {
                        notify('error', 'Simulation Error', String(err));
                      } finally {
                        setSimLoading(false);
                      }
                    }}
                    className="px-6 py-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-sm cursor-pointer disabled:opacity-50"
                  >
                    {simLoading ? 'Running Simulation...' : 'Run Scheduling Simulation'}
                  </button>
                </div>
              </div>

              {simResult && (
                <div className="space-y-6">
                  {simResult.safetyWarning && (
                    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 flex items-start gap-2.5">
                      <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                      <span>{simResult.safetyWarning}</span>
                    </div>
                  )}

                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6">
                      <h3 className="font-display font-bold text-lg mb-4">
                        Original vs. Proposed Schedule Comparison
                      </h3>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={simResult.comparisonSeries}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E4F0FC" />
                            <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 12 }} />
                            <Tooltip />
                            <Legend />
                            <Bar dataKey="Original" fill="#64748B" radius={[6, 6, 0, 0]} />
                            <Bar dataKey="Proposed" fill="#0284C7" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-4">
                      <h3 className="font-display font-bold text-lg">
                        Impact Summary ({simResult.doctorName})
                      </h3>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="p-3.5 rounded-2xl bg-[#F8FBFF] border border-[#E4F0FC]">
                          <p className="text-xs text-slate-500">Original Utilisation</p>
                          <p className="font-display font-bold text-2xl tabular-nums">
                            {simResult.original.utilisationPct}%
                          </p>
                          <p className="text-xs text-slate-500">
                            Wait: {simResult.original.estimatedWaitMinutes} min
                          </p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-[#F0FDFA] border border-[#99F6E4]">
                          <p className="text-xs text-[#0D9488]">Proposed Utilisation</p>
                          <p className="font-display font-bold text-2xl text-[#0D9488] tabular-nums">
                            {simResult.proposed.utilisationPct}%
                          </p>
                          <p className="text-xs text-slate-600">
                            Wait: {simResult.proposed.estimatedWaitMinutes} min
                          </p>
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-bold mb-2">Proposed Slot Layout</p>
                        <div className="grid grid-cols-3 gap-2">
                          {simResult.proposed.slots.map((s, idx) => (
                            <div
                              key={idx}
                              className={`px-2.5 py-2 rounded-xl border text-[11px] font-mono-tabular ${
                                s.status === 'simulated_overbook'
                                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                                  : s.status === 'occupied'
                                  ? 'bg-[#E4F0FC] border-[#0284C7]'
                                  : 'bg-[#F8FBFF] border-[#D4E4F4]'
                              }`}
                            >
                              <div className="font-bold">{s.time}</div>
                              <div className="truncate font-sans">{s.label}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 8. REPORTS AND ANALYTICS */}
          {section === 'reports' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6">
                <h2 className="font-display font-bold text-xl mb-4">
                  Hospital Slot Utilisation Across Andhra Pradesh Demo Hubs
                </h2>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={hospitalUtilData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4F0FC" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="Booked" name="Booked Slots" fill="#0284C7" radius={[6, 6, 0, 0]} />
                      <Bar
                        dataKey="TotalSlots"
                        name="Published Slots"
                        fill="#CBD5E1"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* 9. SETTINGS */}
          {section === 'settings' && (
            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 sm:p-8 max-w-2xl space-y-6">
              <h2 className="font-display font-bold text-xl">Platform & Prediction Settings</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">High-Risk Threshold (%)</label>
                  <input
                    type="number"
                    value={settingsForm.highRiskThreshold}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        highRiskThreshold: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Medium-Risk Threshold (%)</label>
                  <input
                    type="number"
                    value={settingsForm.mediumRiskThreshold}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        mediumRiskThreshold: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">
                    Appointment Arrival Time Limit / Grace Period (minutes, 5–60)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={settingsForm.appointmentGraceMinutes}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        appointmentGraceMinutes: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Patients arriving past scheduled time + grace minutes trigger Admin SMS/call
                    outreach and slot reallocation eligibility for High-Risk patients.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => updateSettings(settingsForm)}
                  className="px-5 py-3 rounded-xl bg-[#0284C7] text-white font-bold text-sm cursor-pointer"
                >
                  Save & Recalculate Predictions
                </button>
                <button
                  type="button"
                  onClick={() => resetDemoData()}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-bold text-sm cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Reset Demo Seed Data
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Inspect / Verify / Edit Doctor Modal */}
      {inspectDoctor && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2942]/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-[#D4E4F4] shadow-xl max-w-2xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display font-bold text-xl">{inspectDoctor.fullName}</h3>
                <p className="text-sm text-slate-600">
                  {inspectDoctor.specialization} · {inspectDoctor.medicalRegistrationNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectDoctor(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs bg-[#F8FBFF] p-4 rounded-2xl border border-[#E4F0FC]">
              <p>
                <strong>College:</strong> {inspectDoctor.college} ({inspectDoctor.graduationYear})
              </p>
              <p>
                <strong>Reg. Year:</strong> {inspectDoctor.registrationYear}
              </p>
              <p>
                <strong>Declared Experience:</strong> {inspectDoctor.declaredExperience} yrs
              </p>
              <p>
                <strong>Calculated Post-Reg:</strong> {inspectDoctor.calculatedExperience} yrs
              </p>
              <p className="sm:col-span-2">
                <strong>Supporting Docs:</strong> {inspectDoctor.supportingDocuments.join(', ')}
              </p>
            </div>

            {inspectDoctor.pendingHospitalChange && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2 text-xs">
                <p className="font-bold text-amber-900">
                  Pending Hospital Change: {inspectDoctor.pendingHospitalChange.hospitalName} (
                  {inspectDoctor.pendingHospitalChange.district},{' '}
                  {inspectDoctor.pendingHospitalChange.town})
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateDoctor(inspectDoctor.doctorId, { approveHospitalChange: true });
                      setInspectDoctor(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    Approve Hospital Change
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateDoctor(inspectDoctor.doctorId, { rejectHospitalChange: true });
                      setInspectDoctor(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                  >
                    Reject Change
                  </button>
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  Admin Verified Experience (Years)
                </label>
                <input
                  type="number"
                  min={0}
                  value={verifyExpYears}
                  onChange={(e) => setVerifyExpYears(e.target.value)}
                  className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Verification Notes</label>
                <input
                  type="text"
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={async () => {
                  await updateDoctor(inspectDoctor.doctorId, {
                    profileStatus: 'rejected',
                    verificationStatus: 'rejected',
                    verificationNotes: verifyNotes,
                  });
                  setInspectDoctor(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
              >
                Reject Registration
              </button>
              <button
                type="button"
                onClick={async () => {
                  await updateDoctor(inspectDoctor.doctorId, {
                    profileStatus: 'approved',
                    verificationStatus: 'verified',
                    verifiedExperience: Number(verifyExpYears) || 0,
                    verificationNotes: verifyNotes,
                  });
                  setInspectDoctor(null);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0D9488] text-white text-xs font-bold cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4" />
                Approve & Verify Experience
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Prediction Step-by-Step Risk Calculation & Explainability Modal */}
      {selectedPrediction && (() => {
        const predAppt = appointments.find(
          (a) => a.appointmentId === selectedPrediction.appointmentId
        );
        const predPatient = patients.find((p) => p.patientId === predAppt?.patientId);
        const bd = selectedPrediction.calculationBreakdown;
        const formatSigned = (n: number) => (n >= 0 ? `+${n}%` : `${n}%`);
        const sourceLabel = (src?: string, isCustom?: boolean) => {
          if (isCustom || src === 'admin_ordered') return 'Admin Ordered';
          if (src === 'patient_reported') return 'From Patient Portal';
          if (src === 'visit_report') return 'Visit Report';
          if (src === 'patient_history') return 'Patient History';
          if (src === 'booking_signal') return 'Booking & Slot';
          return 'System Signal';
        };
        return (
          <div
            className="fixed inset-0 z-50 bg-[#0F2942]/50 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white rounded-3xl border border-[#D4E4F4] shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-[#E4F0FC] flex justify-between items-start gap-4">
                <div>
                  <p className="text-xs font-bold text-[#0284C7]">
                    Step-by-Step Risk Calculation Breakdown
                  </p>
                  <h3 className="font-display font-bold text-lg text-[#0F2942]">
                    {predPatient?.fullName || predAppt?.patientId || 'Patient'} ·{' '}
                    {selectedPrediction.appointmentId}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPrediction(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
                {/* Raw Patient Data Inspected */}
                {bd && (
                  <div className="rounded-2xl border border-[#D4E4F4] bg-[#F8FBFF] p-4 space-y-2.5">
                    <p className="text-xs font-bold text-[#0F2942] flex items-center gap-1.5">
                      <Info className="w-4 h-4 text-[#0284C7]" />
                      Patient Data &amp; Booking Signals Evaluated
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                      <div className="rounded-xl bg-white border border-[#E4F0FC] p-2.5">
                        <span className="text-slate-500 block">Prior Visits</span>
                        <strong className="font-mono-tabular text-[#0F2942]">
                          {bd.signalsEvaluated.priorAttendedCount} ok ·{' '}
                          {bd.signalsEvaluated.priorNoShowCount} missed ·{' '}
                          {bd.signalsEvaluated.priorCancelledCount} cancel
                        </strong>
                      </div>
                      <div className="rounded-xl bg-white border border-[#E4F0FC] p-2.5">
                        <span className="text-slate-500 block">Booking Timing</span>
                        <strong className="font-mono-tabular text-[#0F2942]">
                          {bd.signalsEvaluated.leadDays}d lead · {bd.signalsEvaluated.appointmentTime}{' '}
                          ({bd.signalsEvaluated.dayOfWeekLabel.slice(0, 3)})
                        </strong>
                      </div>
                      <div className="rounded-xl bg-white border border-[#E4F0FC] p-2.5">
                        <span className="text-slate-500 block">Reminder Status</span>
                        <strong className="capitalize text-[#0F2942]">
                          {bd.signalsEvaluated.reminderStatus.replace(/_/g, ' ')}
                        </strong>
                      </div>
                      <div className="rounded-xl bg-white border border-[#BFD9F2] p-2.5">
                        <span className="text-[#0284C7] font-semibold block">
                          Patient Portal Check
                        </span>
                        <strong className="capitalize text-[#0F2942]">
                          {bd.signalsEvaluated.travelDistanceBand.replace('_', ' ')} ·{' '}
                          {bd.signalsEvaluated.transportSupport.replace('_', ' ')}
                        </strong>
                      </div>
                      <div className="rounded-xl bg-white border border-[#99F6E4] p-2.5 col-span-2 sm:col-span-1">
                        <span className="text-[#0F766E] font-semibold block">
                          Visit Reports
                        </span>
                        <strong className="capitalize text-[#0F2942]">
                          {bd.signalsEvaluated.visitType === 'regular' ? 'Regular' : 'New'} ·{' '}
                          {bd.signalsEvaluated.priorVisitReportsCount ?? 0} rep
                        </strong>
                      </div>
                    </div>
                  </div>
                )}

                {/* Exact Additive Math Ledger */}
                {bd && (
                  <div className="rounded-2xl border border-[#BFD9F2] bg-[#F0F7FF] p-4 space-y-3">
                    <p className="text-xs font-bold text-[#0F2942] flex items-center gap-1.5">
                      <Calculator className="w-4 h-4 text-[#0284C7]" />
                      Exact Calculation Ledger
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs font-mono-tabular">
                      <div className="rounded-xl bg-white p-2.5 border border-[#D4E4F4]">
                        <span className="font-sans text-[11px] text-slate-500 block">Base</span>
                        <strong className="text-sm text-[#0F2942]">{bd.baseRate}%</strong>
                      </div>
                      <div className="rounded-xl bg-white p-2.5 border border-[#D4E4F4]">
                        <span className="font-sans text-[11px] text-slate-500 block">History</span>
                        <strong
                          className={`text-sm ${
                            bd.patientHistoryDelta > 0
                              ? 'text-rose-700'
                              : bd.patientHistoryDelta < 0
                              ? 'text-emerald-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {formatSigned(bd.patientHistoryDelta)}
                        </strong>
                      </div>
                      <div className="rounded-xl bg-white p-2.5 border border-[#D4E4F4]">
                        <span className="font-sans text-[11px] text-slate-500 block">Booking</span>
                        <strong
                          className={`text-sm ${
                            bd.bookingSignalDelta > 0
                              ? 'text-rose-700'
                              : bd.bookingSignalDelta < 0
                              ? 'text-emerald-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {formatSigned(bd.bookingSignalDelta)}
                        </strong>
                      </div>
                      <div className="rounded-xl bg-white p-2.5 border border-[#D4E4F4]">
                        <span className="font-sans text-[11px] text-[#0284C7] block">
                          Patient Input
                        </span>
                        <strong
                          className={`text-sm ${
                            bd.patientReportedDelta > 0
                              ? 'text-rose-700'
                              : bd.patientReportedDelta < 0
                              ? 'text-emerald-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {formatSigned(bd.patientReportedDelta)}
                        </strong>
                      </div>
                      <div className="rounded-xl bg-white p-2.5 border border-[#99F6E4]">
                        <span className="font-sans text-[11px] text-[#0F766E] block">Reports</span>
                        <strong
                          className={`text-sm ${
                            (bd.reportRiskDelta ?? 0) > 0
                              ? 'text-rose-700'
                              : (bd.reportRiskDelta ?? 0) < 0
                              ? 'text-emerald-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {formatSigned(bd.reportRiskDelta ?? 0)}
                        </strong>
                      </div>
                      <div className="rounded-xl bg-white p-2.5 border border-[#D4E4F4]">
                        <span className="font-sans text-[11px] text-slate-500 block">Admin</span>
                        <strong
                          className={`text-sm ${
                            bd.adminOrderedDelta > 0
                              ? 'text-rose-700'
                              : bd.adminOrderedDelta < 0
                              ? 'text-emerald-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {formatSigned(bd.adminOrderedDelta)}
                        </strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#BFD9F2] text-xs">
                      <span className="font-mono-tabular text-[#0F2942]">
                        Formula: <strong>{bd.baseRate}</strong>{' '}
                        {formatSigned(bd.patientHistoryDelta)} {formatSigned(bd.bookingSignalDelta)}{' '}
                        {formatSigned(bd.patientReportedDelta)}{' '}
                        {formatSigned(bd.reportRiskDelta ?? 0)}{' '}
                        {formatSigned(bd.adminOrderedDelta)}{' '}
                        = <strong>{bd.rawScore}% raw</strong> → Clamped [5%–95%] ={' '}
                        <strong className="text-sm text-[#0284C7]">{bd.clampedScore}%</strong>
                      </span>
                      <span className="font-bold text-[#0F2942]">
                        {selectedPrediction.riskCategory.toUpperCase()} (High &ge;{' '}
                        {bd.highRiskThreshold}%, Med &ge; {bd.mediumRiskThreshold}%)
                      </span>
                    </div>
                  </div>
                )}

                {/* Individual Contributing Factors */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#0F2942]">
                    All Detected Factors ({selectedPrediction.contributingFactors.length})
                  </p>
                  {selectedPrediction.contributingFactors.map((f, idx) => (
                    <div
                      key={f.id || idx}
                      className="p-3 rounded-xl bg-[#F8FBFF] border border-[#E4F0FC] flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono-tabular font-bold text-[#0284C7] mr-1.5">
                          #{f.order ?? idx + 1}
                        </span>
                        <span className="font-medium text-[#0F2942]">{f.factor}</span>
                        <span className="ml-2 text-[11px] font-semibold text-slate-500">
                          · {sourceLabel(f.source, f.isCustom)}
                        </span>
                      </div>
                      <span
                        className={`font-mono-tabular font-bold shrink-0 ${
                          f.direction === 'increases_risk' ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {f.impact}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5 border-t border-[#E4F0FC] bg-[#F8FBFF] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPrediction(null)}
                  className="px-4 py-2 rounded-xl border border-[#BFD9F2] bg-white text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetAppt = appointments.find(
                      (a) => a.appointmentId === selectedPrediction.appointmentId
                    );
                    setSelectedPrediction(null);
                    if (targetAppt) openRiskFactorEditor(targetAppt);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2942] text-white text-xs font-bold cursor-pointer"
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                  Add / Reorder Patient Risk Factors
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Edit Patient Modal */}
      {editingPatient && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2942]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updatePatient(editingPatient.patientId, {
                fullName: editingPatient.fullName,
                phone: editingPatient.phone,
                age: editingPatient.age,
              });
              setEditingPatient(null);
            }}
            className="bg-white rounded-3xl border border-[#D4E4F4] p-6 max-w-md w-full space-y-4"
          >
            <h3 className="font-display font-bold text-lg">
              Edit Patient ({editingPatient.patientId})
            </h3>
            <input
              type="text"
              value={editingPatient.fullName}
              onChange={(e) =>
                setEditingPatient({ ...editingPatient, fullName: e.target.value })
              }
              className="w-full rounded-xl border border-[#BFD9F2] px-3 py-2 text-sm"
            />
            <input
              type="tel"
              value={editingPatient.phone}
              onChange={(e) => setEditingPatient({ ...editingPatient, phone: e.target.value })}
              className="w-full rounded-xl border border-[#BFD9F2] px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPatient(null)}
                className="px-4 py-2 rounded-xl border text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#0284C7] text-white text-xs font-bold cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Patient History Modal */}
      {patientHistoryTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2942]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 max-w-2xl w-full space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-display font-bold text-lg">
                  Collected Appointments — {patientHistoryTarget.fullName}
                </h3>
                <p className="text-xs text-slate-500 font-mono-tabular">
                  {patientHistoryTarget.patientId} · {patientHistoryTarget.phone}
                </p>
              </div>
              <button type="button" onClick={() => setPatientHistoryTarget(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {appointments.filter((a) => a.patientId === patientHistoryTarget.patientId).length ===
              0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No collected appointments for this patient yet.
                </p>
              ) : (
                appointments
                  .filter((a) => a.patientId === patientHistoryTarget.patientId)
                  .map((a) => {
                    const doc = doctors.find((d) => d.doctorId === a.doctorId);
                    const customFactors = a.customRiskFactors || [];
                    return (
                      <div
                        key={a.appointmentId}
                        className="p-3.5 rounded-2xl bg-[#F8FBFF] border border-[#E4F0FC] text-xs space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-tabular font-bold text-[#0284C7]">
                              {a.appointmentId}
                            </span>{' '}
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                a.visitType === 'regular'
                                  ? 'bg-[#CCFBF1] text-[#0F766E]'
                                  : 'bg-[#E4F0FC] text-[#0F2942]'
                              }`}
                            >
                              {a.visitType === 'regular' ? 'Regular Checkup' : 'New Visit'}
                            </span>
                            · <span className="font-semibold">{doc?.fullName || a.doctorId}</span> ·{' '}
                            <span className="font-mono-tabular">
                              {a.appointmentDate} · {a.appointmentTime}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono-tabular font-bold ${
                                a.riskCategory === 'high'
                                  ? 'text-rose-700'
                                  : a.riskCategory === 'medium'
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {a.noShowProbability}% ({a.riskCategory})
                            </span>
                            <span className="capitalize font-bold text-slate-700">
                              · {a.attendanceStatus.replace('_', ' ')}
                            </span>
                          </div>
                        </div>

                        {a.visitReport && (
                          <div className="rounded-xl border border-[#BFD9F2] bg-white p-3 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-[#0F2942] flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5 text-[#0284C7]" />
                                {a.visitReport.reportTitle}
                              </span>
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#F0F7FF] text-[#0284C7] capitalize">
                                {a.visitReport.reportRiskSignal.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <p className="text-slate-600">
                              <strong>Vitals:</strong> {a.visitReport.vitalsSummary}
                            </p>
                            <p className="text-slate-700">
                              <strong>Findings:</strong> {a.visitReport.findings}
                            </p>
                            {a.visitReport.recommendedNextVisitDate && (
                              <p className="font-mono-tabular text-[11px] text-[#0D9488] font-bold">
                                Recommended Next Visit: {a.visitReport.recommendedNextVisitDate}
                              </p>
                            )}
                          </div>
                        )}

                        {customFactors.length > 0 && (
                          <ol className="space-y-1 pl-1 text-slate-700">
                            {customFactors.map((cf, idx) => (
                              <li key={cf.id}>
                                <span className="font-mono-tabular font-bold text-[#0284C7]">
                                  #{idx + 1}
                                </span>{' '}
                                {cf.factor}{' '}
                                <span
                                  className={`font-mono-tabular font-semibold ${
                                    cf.direction === 'increases_risk'
                                      ? 'text-rose-700'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  ({cf.direction === 'increases_risk' ? '+' : '-'}
                                  {cf.impactPercent}%)
                                </span>
                              </li>
                            ))}
                          </ol>
                        )}

                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => openRiskFactorEditor(a)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2942] text-white text-xs font-semibold cursor-pointer"
                          >
                            <ListOrdered className="w-3.5 h-3.5" />
                            Manage Ordered Risk Factors ({customFactors.length})
                          </button>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Ordered Risk Factors Manager Modal */}
      {riskEditorAppt && (() => {
        const editorPatient = patients.find((p) => p.patientId === riskEditorAppt.patientId);
        const editorDoctor = doctors.find((d) => d.doctorId === riskEditorAppt.doctorId);
        const editorPred = predictions.find((p) => p.appointmentId === riskEditorAppt.appointmentId);
        const systemFactors = (editorPred?.contributingFactors || []).filter((f) => !f.isCustom);
        const draftNetDelta = riskDraftFactors.reduce(
          (sum, f) => sum + (f.direction === 'increases_risk' ? f.impactPercent : -f.impactPercent),
          0
        );
        const bd = editorPred?.calculationBreakdown;
        const savedCustomDelta = (riskEditorAppt.customRiskFactors || []).reduce(
          (sum, f) => sum + (f.direction === 'increases_risk' ? f.impactPercent : -f.impactPercent),
          0
        );
        const rawPreAdminScore = bd
          ? bd.rawScore - bd.adminOrderedDelta
          : riskEditorAppt.noShowProbability - savedCustomDelta;
        const previewProbability = Math.max(
          5,
          Math.min(95, Math.round(rawPreAdminScore + draftNetDelta))
        );

        return (
          <div
            className="fixed inset-0 z-50 bg-[#0F2942]/55 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white rounded-3xl border border-[#D4E4F4] shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-[#E4F0FC] flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#0284C7]">
                    Collected Appointment Risk Order · {riskEditorAppt.appointmentId}
                  </p>
                  <h3 className="font-display font-bold text-xl text-[#0F2942] mt-0.5">
                    {editorPatient?.fullName || riskEditorAppt.patientId}{' '}
                    <span className="font-mono-tabular text-sm font-semibold text-slate-500">
                      ({riskEditorAppt.patientId})
                    </span>
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    {editorDoctor?.fullName || riskEditorAppt.doctorId} ·{' '}
                    <span className="font-mono-tabular">
                      {riskEditorAppt.appointmentDate} {riskEditorAppt.appointmentTime}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRiskEditorAppt(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
                {/* Simulated Score Preview */}
                <div className="rounded-2xl bg-[#F0F7FF] border border-[#BFD9F2] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs space-y-0.5">
                    <p className="font-semibold text-[#0F2942]">
                      Live Risk Calculation Preview
                    </p>
                    <p className="text-slate-600 font-mono-tabular">
                      Pre-admin score: <strong>{rawPreAdminScore}%</strong> (18% base + history +
                      booking + patient check){' '}
                      {draftNetDelta >= 0 ? `+ ${draftNetDelta}%` : `- ${Math.abs(draftNetDelta)}%`}{' '}
                      admin
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Projected Score (5%–95%)</p>
                    <p className="font-display font-extrabold text-2xl font-mono-tabular text-[#0F2942]">
                      {previewProbability}%
                    </p>
                  </div>
                </div>

                {/* Ordered List of Admin Risk Factors */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display font-bold text-sm text-[#0F2942]">
                      Ordered Risk Factors for Patient ({riskDraftFactors.length})
                    </h4>
                    <span className="text-xs text-slate-500">
                      Use arrows to set #1, #2, #3 priority order
                    </span>
                  </div>

                  {riskDraftFactors.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#BFD9F2] bg-[#F8FBFF] p-5 text-center text-xs text-slate-500">
                      No custom risk factors added yet. Add from presets or enter a custom factor
                      below.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {riskDraftFactors.map((rf, idx) => (
                        <div
                          key={rf.id}
                          className="rounded-2xl border border-[#D4E4F4] bg-white p-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-8 h-8 rounded-xl bg-[#0F2942] text-white font-mono-tabular font-bold text-xs flex items-center justify-center shrink-0">
                              #{idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0F2942] truncate">
                                {rf.factor}
                              </p>
                              <p
                                className={`text-xs font-mono-tabular font-bold ${
                                  rf.direction === 'increases_risk'
                                    ? 'text-rose-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {rf.direction === 'increases_risk'
                                  ? `Increases no-show risk (+${rf.impactPercent}%)`
                                  : `Reduces no-show risk (-${rf.impactPercent}%)`}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveDraftRiskFactor(idx, -1)}
                              disabled={idx === 0}
                              aria-label="Move factor up"
                              className="p-1.5 rounded-lg border border-[#D4E4F4] hover:bg-[#F0F7FF] disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveDraftRiskFactor(idx, 1)}
                              disabled={idx === riskDraftFactors.length - 1}
                              aria-label="Move factor down"
                              className="p-1.5 rounded-lg border border-[#D4E4F4] hover:bg-[#F0F7FF] disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeDraftRiskFactor(rf.id)}
                              aria-label="Remove factor"
                              className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Add Custom Risk Factor Form */}
                <div className="rounded-2xl border border-[#D4E4F4] bg-[#F8FBFF] p-4 space-y-3">
                  <p className="font-display font-bold text-xs text-[#0F2942]">
                    Add New Risk Factor
                  </p>
                  <div className="grid sm:grid-cols-12 gap-2.5">
                    <input
                      type="text"
                      placeholder="e.g., Needs wheelchair transport or morning work clash"
                      value={newRiskText}
                      onChange={(e) => setNewRiskText(e.target.value)}
                      className="sm:col-span-6 rounded-xl border border-[#BFD9F2] bg-white px-3 py-2 text-xs"
                    />
                    <select
                      value={newRiskDirection}
                      onChange={(e) =>
                        setNewRiskDirection(
                          e.target.value as 'increases_risk' | 'reduces_risk'
                        )
                      }
                      className="sm:col-span-3 rounded-xl border border-[#BFD9F2] bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="increases_risk">Increases Risk (+)</option>
                      <option value="reduces_risk">Reduces Risk (-)</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={newRiskImpact}
                      onChange={(e) => setNewRiskImpact(Number(e.target.value) || 10)}
                      aria-label="Impact percentage"
                      className="sm:col-span-1 rounded-xl border border-[#BFD9F2] bg-white px-2 py-2 text-xs font-mono-tabular text-center"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        addDraftRiskFactor(newRiskText, newRiskDirection, newRiskImpact)
                      }
                      className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl bg-[#0284C7] text-white text-xs font-bold py-2 px-3 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>

                  {/* Quick-Add Presets */}
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Quick-Add Scheduling & Attendance Factors:
                    </p>
                    <div className="grid sm:grid-cols-2 gap-1.5">
                      {PRESET_RISK_FACTORS.map((preset) => (
                        <button
                          key={preset.factor}
                          type="button"
                          onClick={() =>
                            addDraftRiskFactor(
                              preset.factor,
                              preset.direction,
                              preset.impactPercent
                            )
                          }
                          className="text-left px-3 py-2 rounded-xl border border-[#D4E4F4] bg-white hover:bg-[#E4F0FC] text-xs flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="truncate font-medium">{preset.factor}</span>
                          <span
                            className={`font-mono-tabular font-bold shrink-0 ${
                              preset.direction === 'increases_risk'
                                ? 'text-rose-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {preset.direction === 'increases_risk' ? '+' : '-'}
                            {preset.impactPercent}%
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* System Baseline Signals Reference */}
                {systemFactors.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-500">
                      Automatic System Baseline Signals (Read-only reference):
                    </p>
                    <div className="grid sm:grid-cols-2 gap-1.5">
                      {systemFactors.map((sf, idx) => (
                        <div
                          key={idx}
                          className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2"
                        >
                          <span className="truncate text-slate-600">{sf.factor}</span>
                          <span className="font-mono-tabular font-semibold text-slate-700 shrink-0">
                            {sf.impact}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={applyToPatientUpcoming}
                    onChange={(e) => setApplyToPatientUpcoming(e.target.checked)}
                    className="rounded border-[#BFD9F2]"
                  />
                  <span>
                    Also apply this ordered risk factor list to all other upcoming collected
                    appointments for <strong>{editorPatient?.fullName || riskEditorAppt.patientId}</strong>
                  </span>
                </label>
              </div>

              <div className="p-5 border-t border-[#E4F0FC] bg-[#F8FBFF] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRiskEditorAppt(null)}
                  className="px-4 py-2.5 rounded-xl border border-[#BFD9F2] bg-white text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingRiskFactors}
                  onClick={async () => {
                    setSavingRiskFactors(true);
                    const ok = await updateAppointmentRiskFactors(
                      riskEditorAppt.appointmentId,
                      riskDraftFactors,
                      applyToPatientUpcoming
                    );
                    setSavingRiskFactors(false);
                    if (ok) setRiskEditorAppt(null);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingRiskFactors ? 'Saving...' : 'Save Ordered Risk Factors'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Late Outreach (SMS + Mobile Call) & High-Risk Slot Reallocation Modal */}
      {outreachModalApptId && (() => {
        const targetAppt = appointments.find((a) => a.appointmentId === outreachModalApptId);
        if (!targetAppt) return null;
        const targetPat = patients.find((p) => p.patientId === targetAppt.patientId);
        const targetDoc = doctors.find((d) => d.doctorId === targetAppt.doctorId);
        const patTel = safeTel(targetPat?.phone);
        const graceMins = targetAppt.checkInGraceMinutes ?? defaultGraceMinutes;
        const deadlineTime = addMinutesToTime(targetAppt.appointmentTime, graceMins);
        const hasNoResponse =
          targetAppt.arrivalStatus === 'no_response_reallocated' ||
          (targetAppt.outreachAttempts || []).some((o) => o.outcome === 'no_response');

        // High-risk candidates in this Admin's workspace (upcoming appointments first, sorted highest risk)
        const highRiskCandidates = appointments
          .filter(
            (a) =>
              a.appointmentId !== targetAppt.appointmentId &&
              a.attendanceStatus === 'upcoming' &&
              a.bookingStatus === 'confirmed'
          )
          .sort((a, b) => b.noShowProbability - a.noShowProbability);

        return (
          <div
            className="fixed inset-0 z-50 bg-[#0F2942]/55 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white rounded-3xl border border-[#D4E4F4] shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase text-amber-700 inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    Appointment Time Limit &amp; Late Outreach Console
                  </p>
                  <h3 className="font-display font-bold text-xl text-[#0F2942]">
                    {targetPat?.fullName || targetAppt.patientId} ({targetAppt.appointmentId})
                  </h3>
                  <p className="text-xs text-slate-600">
                    {targetDoc?.fullName} · Scheduled {targetAppt.appointmentDate} at{' '}
                    {targetAppt.appointmentTime} · Arrival Deadline:{' '}
                    <strong>{deadlineTime}</strong> ({graceMins} min grace)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOutreachModalApptId(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Mobile Phone Contact & Direct SMS / Call Actions */}
              <div className="rounded-2xl border border-[#BFD9F2] bg-[#F8FBFF] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#0F2942]">
                      Patient Mobile Number:{' '}
                      <span className="font-mono-tabular text-[#0284C7]">
                        {targetPat?.phone || 'Not on file'}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Send an SMS alert and/or call the patient&apos;s mobile number when they
                      miss the arrival time limit.
                    </p>
                  </div>
                  {patTel && (
                    <a
                      href={`tel:${patTel}`}
                      onClick={() =>
                        void sendAppointmentOutreach(targetAppt.appointmentId, {
                          channel: 'call',
                          outcome: 'sent',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2942] hover:bg-[#1E3A5F] text-white text-xs font-bold"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      Call Mobile Number
                    </a>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F2942] mb-1">
                    SMS Alert Message to Patient Mobile
                  </label>
                  <textarea
                    rows={2}
                    value={outreachSmsText}
                    onChange={(e) => setOutreachSmsText(e.target.value)}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-white px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void sendAppointmentOutreach(targetAppt.appointmentId, {
                        channel: 'sms',
                        outcome: 'sent',
                        message: outreachSmsText,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Send SMS Alert to Mobile
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void sendAppointmentOutreach(targetAppt.appointmentId, {
                        channel: 'call',
                        outcome: 'answered_coming',
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-xs font-bold cursor-pointer"
                  >
                    Answered — Patient Coming
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void sendAppointmentOutreach(targetAppt.appointmentId, {
                        channel: 'call',
                        outcome: 'no_response',
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Mark No Response
                  </button>
                </div>
              </div>

              {/* Outreach Attempt Log */}
              {(targetAppt.outreachAttempts || []).length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#0F2942]">
                    Logged Outreach History ({(targetAppt.outreachAttempts || []).length})
                  </p>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {(targetAppt.outreachAttempts || []).map((oa) => (
                      <div
                        key={oa.id}
                        className="rounded-xl border border-[#E4F0FC] bg-[#F8FBFF] px-3 py-2 text-[11px] flex flex-wrap justify-between gap-2"
                      >
                        <span className="font-semibold uppercase text-[#0F2942]">
                          {oa.channel} · {oa.outcome.replace(/_/g, ' ')}
                        </span>
                        <span className="text-slate-500">
                          {new Date(oa.timestamp).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 2: Reallocate Freed Slot to High-Risk Patient */}
              <div className="rounded-2xl border-2 border-[#99F6E4] bg-[#F0FDFA] p-4 space-y-3">
                <div>
                  <p className="text-xs font-extrabold uppercase text-[#0F766E]">
                    Reallocate Slot to High-Risk Priority Patient
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {hasNoResponse
                      ? 'No response recorded. Reallocate this freed slot immediately to a High-Risk patient in your workspace.'
                      : 'Tip: Log SMS/call outreach and mark "No Response" if the patient cannot be reached, or reallocate directly below.'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F2942] mb-1">
                    Select High-Risk Patient / Appointment to Receive Freed Slot
                  </label>
                  <select
                    value={reallocTargetApptId}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.startsWith('PAT:')) {
                        setReallocTargetApptId('');
                        setReallocTargetPatientId(val.slice(4));
                      } else {
                        setReallocTargetApptId(val);
                        setReallocTargetPatientId('');
                      }
                    }}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-white px-3 py-2.5 text-xs font-semibold"
                  >
                    <option value="">
                      Auto-Pick Highest-Risk Waiting Patient in Workspace
                    </option>
                    {highRiskCandidates.map((cand) => {
                      const cPat = patients.find((p) => p.patientId === cand.patientId);
                      return (
                        <option key={cand.appointmentId} value={cand.appointmentId}>
                          {cPat?.fullName || cand.patientId} ({cand.noShowProbability}%{' '}
                          {cand.riskCategory.toUpperCase()} risk) — currently {cand.appointmentDate}{' '}
                          {cand.appointmentTime}
                        </option>
                      );
                    })}
                    {patients
                      .filter((p) => p.patientId !== targetAppt.patientId)
                      .map((p) => (
                        <option key={`pat-${p.patientId}`} value={`PAT:${p.patientId}`}>
                          Assign Directly to Patient: {p.fullName} ({p.patientId})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setOutreachModalApptId(null)}
                    className="px-4 py-2 rounded-xl border border-[#BFD9F2] bg-white text-xs font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={reallocSubmitting}
                    onClick={async () => {
                      setReallocSubmitting(true);
                      const ok = await reallocateAppointmentSlot(targetAppt.appointmentId, {
                        targetAppointmentId: reallocTargetApptId || undefined,
                        targetPatientId: reallocTargetPatientId || undefined,
                      });
                      setReallocSubmitting(false);
                      if (ok) setOutreachModalApptId(null);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {reallocSubmitting
                      ? 'Reallocating Slot...'
                      : 'Give Freed Slot to High-Risk Patient'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <HospitalLocationModal
        hospital={mapPreviewHospital}
        doctorsAtHospital={doctors.filter(
          (d) => d.hospitalId === mapPreviewHospital?.hospitalId && d.profileStatus === 'approved'
        )}
        onClose={() => setMapPreviewHospital(null)}
      />
    </div>
  );
};
