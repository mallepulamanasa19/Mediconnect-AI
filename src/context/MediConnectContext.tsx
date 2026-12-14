import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  AdminProfile,
  ArrivalStatus,
  CustomRiskFactor,
  DatabaseSnapshot,
  EmergencyCase,
  EmergencySeverity,
  EmergencyStatus,
  Hospital,
  LanguageCode,
  Patient,
  PatientRiskProfile,
  PublicAdminWorkspace,
  PublicDoctorWorkspace,
  PublicPatientWorkspace,
  ReportRiskSignal,
  SimulationRequest,
  SimulationResult,
  SpecialtyRecommendation,
  VisitType,
} from '../types.ts';

async function safeJson<T = Record<string, any>>(res: Response): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    const trimmed = text.trim();
    if (trimmed.startsWith('<')) return null;
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

export type PortalRoute = 'home' | 'admin' | 'doctor' | 'patient';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message: string;
}

interface MediConnectContextValue {
  data: DatabaseSnapshot | null;
  adminData: DatabaseSnapshot | null;
  adminUser: AdminProfile | null;
  adminWorkspaces: PublicAdminWorkspace[];
  doctorData: DatabaseSnapshot | null;
  doctorUser: PublicDoctorWorkspace | null;
  doctorWorkspaces: PublicDoctorWorkspace[];
  patientData: DatabaseSnapshot | null;
  patientUser: PublicPatientWorkspace | null;
  patientWorkspaces: PublicPatientWorkspace[];
  loading: boolean;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  activePortal: PortalRoute;
  setActivePortal: (portal: PortalRoute) => void;
  adminUnlocked: boolean;
  doctorUnlocked: boolean;
  patientUnlocked: boolean;
  toasts: ToastMessage[];
  notify: (type: ToastMessage['type'], title: string, message: string) => void;
  dismissToast: (id: string) => void;
  refreshState: () => Promise<void>;
  fetchAdminWorkspaces: () => Promise<void>;
  claimAdminAccount: (adminId: string, password: string) => Promise<boolean>;
  registerAdminAccount: (payload: {
    fullName: string;
    email: string;
    region: string;
    password: string;
  }) => Promise<boolean>;
  loginAdminAccount: (email: string, password: string) => Promise<boolean>;
  logoutAdmin: () => Promise<void>;
  fetchDoctorWorkspaces: () => Promise<void>;
  claimDoctorAccount: (doctorId: string, password: string) => Promise<boolean>;
  loginDoctorAccount: (email: string, password: string) => Promise<boolean>;
  logoutDoctor: () => Promise<void>;
  fetchPatientWorkspaces: () => Promise<void>;
  claimPatientAccount: (patientId: string, password: string) => Promise<boolean>;
  registerPatientAccount: (payload: {
    fullName: string;
    phone: string;
    age?: number;
    preferredLanguage: LanguageCode;
    password: string;
  }) => Promise<boolean>;
  loginPatientAccount: (identifier: string, password: string) => Promise<boolean>;
  logoutPatient: () => Promise<void>;
  registerDoctor: (payload: Record<string, unknown>) => Promise<string | null>;
  updateDoctor: (doctorId: string, payload: Record<string, unknown>) => Promise<boolean>;
  submitHospitalChange: (doctorId: string, payload: Record<string, unknown>) => Promise<boolean>;
  createHospital: (payload: Partial<Hospital>) => Promise<boolean>;
  updateHospital: (hospitalId: string, payload: Partial<Hospital>) => Promise<boolean>;
  deactivateHospital: (hospitalId: string) => Promise<boolean>;
  createPatient: (payload: Partial<Patient>) => Promise<string | null>;
  updatePatient: (patientId: string, payload: Partial<Patient>) => Promise<boolean>;
  generateSlots: (payload: {
    doctorId: string;
    date: string;
    startHour: number;
    endHour: number;
    durationMinutes: number;
  }) => Promise<number>;
  toggleSlot: (slotId: string, availabilityStatus: 'available' | 'blocked') => Promise<boolean>;
  bookAppointment: (payload: {
    patientId?: string;
    patientName: string;
    patientPhone: string;
    patientAge?: number;
    preferredLanguage: LanguageCode;
    doctorId: string;
    slotId: string;
    reasonForVisit?: string;
    suggestedSpecialty?: string;
    patientRiskProfile?: PatientRiskProfile;
    visitType?: VisitType;
  }) => Promise<{
    appointmentId: string;
    patientId: string;
    noShowProbability?: number;
    riskCategory?: 'low' | 'medium' | 'high';
  } | null>;
  updateAppointment: (appointmentId: string, payload: Record<string, unknown>) => Promise<boolean>;
  updateAppointmentRiskFactors: (
    appointmentId: string,
    customRiskFactors: CustomRiskFactor[],
    applyToPatientUpcoming?: boolean
  ) => Promise<boolean>;
  saveVisitReport: (
    appointmentId: string,
    payload: {
      reportTitle: string;
      vitalsSummary?: string;
      findings: string;
      reportRiskSignal: ReportRiskSignal;
      recommendedNextVisitDate?: string;
      doctorNotes?: string;
      markAttended?: boolean;
    }
  ) => Promise<boolean>;
  sendDoctorFollowUpReminder: (payload: {
    patientId: string;
    sourceAppointmentId?: string;
    reportSummary?: string;
    suggestedNextDate: string;
    message: string;
  }) => Promise<boolean>;
  dispatchFollowUpReminder: (reminderId: string) => Promise<boolean>;
  updateArrivalStatus: (
    appointmentId: string,
    arrivalStatus: ArrivalStatus
  ) => Promise<boolean>;
  sendAppointmentOutreach: (
    appointmentId: string,
    payload: {
      channel: 'sms' | 'call';
      outcome?: 'sent' | 'no_response' | 'answered_coming';
      message?: string;
    }
  ) => Promise<{ ok: boolean; telHref?: string }>;
  reallocateAppointmentSlot: (
    appointmentId: string,
    payload: {
      targetAppointmentId?: string;
      targetPatientId?: string;
      reason?: string;
    }
  ) => Promise<boolean>;
  triggerEmergencyAlert: (payload: {
    doctorId?: string;
    isRegistered: boolean;
    patientId?: string;
    patientName?: string;
    patientPhone?: string;
    age?: number;
    symptoms: string;
    severity: EmergencySeverity;
    emergencyRiskScore?: number;
  }) => Promise<EmergencyCase | null>;
  callEmergencyAttender: (
    emergencyId: string
  ) => Promise<{ ok: boolean; telHref?: string }>;
  sendStaffWaitNotice: (
    emergencyId: string,
    customMessage?: string
  ) => Promise<boolean>;
  assistEmergencyCase: (emergencyId: string) => Promise<boolean>;
  updateEmergencyStatus: (
    emergencyId: string,
    status: EmergencyStatus
  ) => Promise<boolean>;
  updateSettings: (payload: Partial<DatabaseSnapshot['settings']>) => Promise<boolean>;
  resetDemoData: () => Promise<boolean>;
  markNotificationRead: (id: string) => Promise<void>;
  recommendSpecialty: (description: string, lang: LanguageCode) => Promise<SpecialtyRecommendation>;
  runSimulation: (req: SimulationRequest) => Promise<SimulationResult>;
  logoutPortal: () => void;
}

const MediConnectContext = createContext<MediConnectContextValue | null>(null);

export const MediConnectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<DatabaseSnapshot | null>(null);

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AdminProfile | null>(null);
  const [adminData, setAdminData] = useState<DatabaseSnapshot | null>(null);
  const [adminWorkspaces, setAdminWorkspaces] = useState<PublicAdminWorkspace[]>([]);

  const [doctorToken, setDoctorToken] = useState<string | null>(null);
  const [doctorUser, setDoctorUser] = useState<PublicDoctorWorkspace | null>(null);
  const [doctorData, setDoctorData] = useState<DatabaseSnapshot | null>(null);
  const [doctorWorkspaces, setDoctorWorkspaces] = useState<PublicDoctorWorkspace[]>([]);

  const [patientToken, setPatientToken] = useState<string | null>(null);
  const [patientUser, setPatientUser] = useState<PublicPatientWorkspace | null>(null);
  const [patientData, setPatientData] = useState<DatabaseSnapshot | null>(null);
  const [patientWorkspaces, setPatientWorkspaces] = useState<PublicPatientWorkspace[]>([]);

  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [activePortal, setActivePortal] = useState<PortalRoute>('home');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const adminUnlocked = Boolean(adminToken && adminUser && adminData);
  const doctorUnlocked = Boolean(doctorToken && doctorUser && doctorData);
  const patientUnlocked = Boolean(patientToken && patientUser && patientData);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, message: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ id, type, title, message }, ...prev].slice(0, 4));
      setTimeout(() => {
        dismissToast(id);
      }, 5500);
    },
    [dismissToast]
  );

  const fetchAdminWorkspaces = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/accounts');
      if (res.ok) {
        const list = await safeJson<PublicAdminWorkspace[]>(res);
        if (list) setAdminWorkspaces(list);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchDoctorWorkspaces = useCallback(async () => {
    try {
      const res = await fetch('/api/doctor/accounts');
      if (res.ok) {
        const list = await safeJson<PublicDoctorWorkspace[]>(res);
        if (list) setDoctorWorkspaces(list);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchPatientWorkspaces = useCallback(async () => {
    try {
      const res = await fetch('/api/patient/accounts');
      if (res.ok) {
        const list = await safeJson<PublicPatientWorkspace[]>(res);
        if (list) setPatientWorkspaces(list);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshAdminState = useCallback(async (tokenToUse: string | null) => {
    if (!tokenToUse) return;
    try {
      const res = await fetch('/api/admin/state', {
        headers: { Authorization: `Bearer ${tokenToUse}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAdminUser(null);
        setAdminData(null);
        return;
      }
      if (res.ok) {
        const scoped = await safeJson<DatabaseSnapshot>(res);
        if (scoped) setAdminData(scoped);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshDoctorState = useCallback(async (tokenToUse: string | null) => {
    if (!tokenToUse) return;
    try {
      const res = await fetch('/api/doctor/state', {
        headers: { Authorization: `Bearer ${tokenToUse}` },
      });
      if (res.status === 401) {
        setDoctorToken(null);
        setDoctorUser(null);
        setDoctorData(null);
        return;
      }
      if (res.ok) {
        const scoped = await safeJson<DatabaseSnapshot>(res);
        if (scoped) setDoctorData(scoped);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshPatientState = useCallback(async (tokenToUse: string | null) => {
    if (!tokenToUse) return;
    try {
      const res = await fetch('/api/patient/state', {
        headers: { Authorization: `Bearer ${tokenToUse}` },
      });
      if (res.status === 401) {
        setPatientToken(null);
        setPatientUser(null);
        setPatientData(null);
        return;
      }
      if (res.ok) {
        const scoped = await safeJson<DatabaseSnapshot>(res);
        if (scoped) setPatientData(scoped);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Failed to load platform data.');
      const snapshot = await safeJson<DatabaseSnapshot>(res);
      if (snapshot) setData(snapshot);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshState();
    fetchAdminWorkspaces();
    fetchDoctorWorkspaces();
    fetchPatientWorkspaces();

    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/events');
      es.addEventListener('sync', () => {
        refreshState();
        fetchAdminWorkspaces();
        fetchDoctorWorkspaces();
        fetchPatientWorkspaces();
      });
    } catch {
      // Fallback polling if SSE unavailable
    }

    const pollTimer = setInterval(() => {
      refreshState();
    }, 15000);

    return () => {
      es?.close();
      clearInterval(pollTimer);
    };
  }, [refreshState, fetchAdminWorkspaces, fetchDoctorWorkspaces, fetchPatientWorkspaces]);

  useEffect(() => {
    if (adminToken) refreshAdminState(adminToken);
    if (doctorToken) refreshDoctorState(doctorToken);
    if (patientToken) refreshPatientState(patientToken);
  }, [
    data?.lastUpdated,
    adminToken,
    doctorToken,
    patientToken,
    refreshAdminState,
    refreshDoctorState,
    refreshPatientState,
  ]);

  const resolveActiveRole = useCallback((): 'admin' | 'doctor' | 'patient' | 'public' => {
    if (activePortal === 'admin' && adminToken) return 'admin';
    if (activePortal === 'doctor' && doctorToken) return 'doctor';
    if (activePortal === 'patient' && patientToken) return 'patient';
    if (adminToken) return 'admin';
    if (doctorToken) return 'doctor';
    if (patientToken) return 'patient';
    return 'public';
  }, [activePortal, adminToken, doctorToken, patientToken]);

  const getRoleHeaders = useCallback(
    (role: 'admin' | 'doctor' | 'patient' | 'public'): Record<string, string> => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (role === 'admin' && adminToken) headers.Authorization = `Bearer ${adminToken}`;
      else if (role === 'doctor' && doctorToken) headers.Authorization = `Bearer ${doctorToken}`;
      else if (role === 'patient' && patientToken) headers.Authorization = `Bearer ${patientToken}`;
      return headers;
    },
    [adminToken, doctorToken, patientToken]
  );

  const applyScopedSnapshot = useCallback(
    (snapshot: DatabaseSnapshot, role: 'admin' | 'doctor' | 'patient' | 'public') => {
      if (role === 'admin') {
        setAdminData(snapshot);
        void refreshState();
      } else if (role === 'doctor') {
        setDoctorData(snapshot);
        void refreshState();
      } else if (role === 'patient') {
        setPatientData(snapshot);
        void refreshState();
      } else {
        setData(snapshot);
      }
    },
    [refreshState]
  );

  // --- ADMIN AUTH ---
  const claimAdminAccount = async (adminId: string, password: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminId, password }),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Setup Failed', json?.error || 'Could not claim Admin workspace.');
        return false;
      }
      setAdminToken(json.token);
      setAdminUser(json.admin);
      setAdminData(json.snapshot);
      await fetchAdminWorkspaces();
      notify('success', 'Admin Workspace Claimed', `Signed in to ${json.admin.fullName}.`);
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to reach server.');
      return false;
    }
  };

  const registerAdminAccount = async (payload: {
    fullName: string;
    email: string;
    region: string;
    password: string;
  }): Promise<boolean> => {
    try {
      const res = await fetch('/api/admin/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Registration Failed', json?.error || 'Could not create Admin account.');
        return false;
      }
      setAdminToken(json.token);
      setAdminUser(json.admin);
      setAdminData(json.snapshot);
      await fetchAdminWorkspaces();
      notify(
        'success',
        'Isolated Admin Account Created',
        `Welcome ${json.admin.fullName}. Your workspace is completely isolated from other admins.`
      );
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to reach server.');
      return false;
    }
  };

  const loginAdminAccount = async (email: string, password: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Sign-In Failed', json?.error || 'Invalid credentials.');
        return false;
      }
      setAdminToken(json.token);
      setAdminUser(json.admin);
      setAdminData(json.snapshot);
      notify('success', 'Signed In', `Viewing only ${json.admin.fullName} (${json.admin.adminId}) data.`);
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to reach server.');
      return false;
    }
  };

  const logoutAdmin = async () => {
    const tokenToRevoke = adminToken;
    setAdminToken(null);
    setAdminUser(null);
    setAdminData(null);
    if (tokenToRevoke) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenToRevoke}` },
        });
      } catch {
        // ignore
      }
    }
    await fetchAdminWorkspaces();
  };

  // --- DOCTOR AUTH ---
  const claimDoctorAccount = async (doctorId: string, password: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/doctor/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doctorId, password }),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Doctor Setup Failed', json?.error || 'Could not claim Doctor account.');
        return false;
      }
      setDoctorToken(json.token);
      setDoctorUser(json.doctor);
      setDoctorData(json.snapshot);
      await fetchDoctorWorkspaces();
      notify('success', 'Doctor Account Claimed', `Signed in to ${json.doctor.fullName}.`);
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to reach server.');
      return false;
    }
  };

  const loginDoctorAccount = async (email: string, password: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/doctor/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Doctor Sign-In Failed', json?.error || 'Invalid credentials.');
        return false;
      }
      setDoctorToken(json.token);
      setDoctorUser(json.doctor);
      setDoctorData(json.snapshot);
      notify('success', 'Doctor Signed In', `Viewing private workspace for ${json.doctor.fullName}.`);
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to reach server.');
      return false;
    }
  };

  const logoutDoctor = async () => {
    const tokenToRevoke = doctorToken;
    setDoctorToken(null);
    setDoctorUser(null);
    setDoctorData(null);
    if (tokenToRevoke) {
      try {
        await fetch('/api/doctor/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenToRevoke}` },
        });
      } catch {
        // ignore
      }
    }
    await fetchDoctorWorkspaces();
  };

  // --- PATIENT AUTH ---
  const claimPatientAccount = async (patientId: string, password: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/patient/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId, password }),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Account Setup Failed', json?.error || 'Could not claim Patient account.');
        return false;
      }
      setPatientToken(json.token);
      setPatientUser(json.patient);
      setPatientData(json.snapshot);
      if (json.patient?.preferredLanguage) {
        setLanguage(json.patient.preferredLanguage);
      }
      await fetchPatientWorkspaces();
      notify('success', 'Patient Account Claimed', `Welcome ${json.patient.fullName}.`);
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to reach server.');
      return false;
    }
  };

  const registerPatientAccount = async (payload: {
    fullName: string;
    phone: string;
    age?: number;
    preferredLanguage: LanguageCode;
    password: string;
  }): Promise<boolean> => {
    try {
      const res = await fetch('/api/patient/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Registration Failed', json?.error || 'Could not create Patient account.');
        return false;
      }
      setPatientToken(json.token);
      setPatientUser(json.patient);
      setPatientData(json.snapshot);
      await fetchPatientWorkspaces();
      notify(
        'success',
        'Private Patient Account Created',
        `Welcome ${json.patient.fullName} (${json.patient.patientId}). Your records are private to you.`
      );
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to reach server.');
      return false;
    }
  };

  const loginPatientAccount = async (identifier: string, password: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/patient/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Sign-In Failed', json?.error || 'Invalid credentials.');
        return false;
      }
      setPatientToken(json.token);
      setPatientUser(json.patient);
      setPatientData(json.snapshot);
      if (json.patient?.preferredLanguage) {
        setLanguage(json.patient.preferredLanguage);
      }
      notify('success', 'Signed In', `Viewing private records for ${json.patient.fullName}.`);
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to reach server.');
      return false;
    }
  };

  const logoutPatient = async () => {
    const tokenToRevoke = patientToken;
    setPatientToken(null);
    setPatientUser(null);
    setPatientData(null);
    if (tokenToRevoke) {
      try {
        await fetch('/api/patient/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenToRevoke}` },
        });
      } catch {
        // ignore
      }
    }
    await fetchPatientWorkspaces();
  };

  // --- PORTAL ACTIONS ---
  const registerDoctor = async (payload: Record<string, unknown>): Promise<string | null> => {
    try {
      const res = await fetch('/api/doctors', {
        method: 'POST',
        headers: getRoleHeaders(activePortal === 'admin' && adminToken ? 'admin' : 'public'),
        body: JSON.stringify(payload),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Registration Failed', json?.error || 'Could not submit doctor registration.');
        return null;
      }
      if (json.token && json.doctor) {
        setDoctorToken(json.token);
        setDoctorUser(json.doctor);
        setDoctorData(json.snapshot);
      } else {
        applyScopedSnapshot(json.snapshot, 'admin');
      }
      await fetchDoctorWorkspaces();
      void refreshState();
      notify(
        'success',
        'Registration Submitted',
        'Your profile is pending administrative verification and will appear in patient search once approved.'
      );
      return json.doctorId;
    } catch {
      notify('error', 'Network Error', 'Unable to reach server.');
      return null;
    }
  };

  const updateDoctor = async (doctorId: string, payload: Record<string, unknown>): Promise<boolean> => {
    const role = activePortal === 'admin' && adminToken ? 'admin' : 'doctor';
    try {
      const res = await fetch(`/api/doctors/${doctorId}`, {
        method: 'PATCH',
        headers: getRoleHeaders(role),
        body: JSON.stringify(payload),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Update Failed', json?.error || 'Unable to update doctor record.');
        return false;
      }
      applyScopedSnapshot(json, role);
      notify('success', 'Doctor Record Updated', 'Changes synced across portals.');
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to update doctor.');
      return false;
    }
  };

  const submitHospitalChange = async (
    doctorId: string,
    payload: Record<string, unknown>
  ): Promise<boolean> => {
    const role = activePortal === 'admin' && adminToken ? 'admin' : 'doctor';
    try {
      const res = await fetch(`/api/doctors/${doctorId}/hospital-change`, {
        method: 'POST',
        headers: getRoleHeaders(role),
        body: JSON.stringify(payload),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Request Failed', json?.error || 'Could not submit hospital change.');
        return false;
      }
      applyScopedSnapshot(json, role);
      notify(
        'info',
        'Submitted for Admin Approval',
        'Workplace update submitted. Patient listings will update once Admin approves.'
      );
      return true;
    } catch {
      notify('error', 'Network Error', 'Could not reach server.');
      return false;
    }
  };

  const createHospital = async (payload: Partial<Hospital>): Promise<boolean> => {
    try {
      const res = await fetch('/api/hospitals', {
        method: 'POST',
        headers: getRoleHeaders('admin'),
        body: JSON.stringify(payload),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Hospital Not Added', json?.error || 'Please check required fields.');
        return false;
      }
      applyScopedSnapshot(json.snapshot, 'admin');
      notify('success', 'Hospital Added', `${payload.hospitalName} is now live in your workspace.`);
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to add hospital.');
      return false;
    }
  };

  const updateHospital = async (hospitalId: string, payload: Partial<Hospital>): Promise<boolean> => {
    try {
      const res = await fetch(`/api/hospitals/${hospitalId}`, {
        method: 'PATCH',
        headers: getRoleHeaders('admin'),
        body: JSON.stringify(payload),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Update Failed', json?.error || 'Unable to update hospital.');
        return false;
      }
      applyScopedSnapshot(json, 'admin');
      notify('success', 'Hospital Updated', 'Updated hospital details reflected in Patient search.');
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to update hospital.');
      return false;
    }
  };

  const deactivateHospital = async (hospitalId: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/hospitals/${hospitalId}`, {
        method: 'DELETE',
        headers: getRoleHeaders('admin'),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Action Denied', json?.error || 'Unable to deactivate hospital.');
        return false;
      }
      applyScopedSnapshot(json, 'admin');
      notify('warning', 'Hospital Deactivated', 'Inactive listing hidden from active patient search.');
      return true;
    } catch {
      return false;
    }
  };

  const createPatient = async (payload: Partial<Patient>): Promise<string | null> => {
    try {
      const res = await fetch('/api/patients', {
        method: 'POST',
        headers: getRoleHeaders('admin'),
        body: JSON.stringify(payload),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Registration Failed', json?.error || 'Could not register patient.');
        return null;
      }
      applyScopedSnapshot(json.snapshot, 'admin');
      await fetchPatientWorkspaces();
      notify('success', 'Patient Profile Created', `Registered ${payload.fullName} (${json.patientId}).`);
      return json.patientId;
    } catch {
      notify('error', 'Network Error', 'Unable to create patient profile.');
      return null;
    }
  };

  const updatePatient = async (patientId: string, payload: Partial<Patient>): Promise<boolean> => {
    const role = activePortal === 'admin' && adminToken ? 'admin' : 'patient';
    try {
      const res = await fetch(`/api/patients/${patientId}`, {
        method: 'PATCH',
        headers: getRoleHeaders(role),
        body: JSON.stringify(payload),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Update Failed', json?.error || 'Could not update patient.');
        return false;
      }
      applyScopedSnapshot(json, role);
      notify('success', 'Patient Record Saved', 'Patient profile updated.');
      return true;
    } catch {
      return false;
    }
  };

  const generateSlots = async (payload: {
    doctorId: string;
    date: string;
    startHour: number;
    endHour: number;
    durationMinutes: number;
  }): Promise<number> => {
    const role = activePortal === 'admin' && adminToken ? 'admin' : 'doctor';
    try {
      const res = await fetch('/api/slots/generate', {
        method: 'POST',
        headers: getRoleHeaders(role),
        body: JSON.stringify(payload),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Slot Generation Failed', json?.error || 'Unable to generate slots.');
        return 0;
      }
      applyScopedSnapshot(json.snapshot, role);
      notify(
        'success',
        'Appointment Slots Generated',
        `Added ${json.addedCount} new open slot(s) for ${payload.date}.`
      );
      return json.addedCount;
    } catch {
      return 0;
    }
  };

  const toggleSlot = async (
    slotId: string,
    availabilityStatus: 'available' | 'blocked'
  ): Promise<boolean> => {
    const role = activePortal === 'admin' && adminToken ? 'admin' : 'doctor';
    try {
      const res = await fetch(`/api/slots/${slotId}`, {
        method: 'PATCH',
        headers: getRoleHeaders(role),
        body: JSON.stringify({ availabilityStatus }),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('warning', 'Slot Locked', json?.error || 'Cannot change slot status.');
        return false;
      }
      applyScopedSnapshot(json, role);
      notify(
        'info',
        'Slot Updated',
        availabilityStatus === 'blocked' ? 'Slot marked unavailable.' : 'Slot reopened for patients.'
      );
      return true;
    } catch {
      return false;
    }
  };

  const bookAppointment = async (payload: {
    patientId?: string;
    patientName: string;
    patientPhone: string;
    patientAge?: number;
    preferredLanguage: LanguageCode;
    doctorId: string;
    slotId: string;
    reasonForVisit?: string;
    suggestedSpecialty?: string;
    patientRiskProfile?: PatientRiskProfile;
    visitType?: VisitType;
  }): Promise<{
    appointmentId: string;
    patientId: string;
    noShowProbability?: number;
    riskCategory?: 'low' | 'medium' | 'high';
  } | null> => {
    const role = activePortal === 'admin' && adminToken ? 'admin' : 'patient';
    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: getRoleHeaders(role),
        body: JSON.stringify(payload),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Booking Prevented', json?.error || 'Could not confirm booking.');
        if (patientToken) await refreshPatientState(patientToken);
        await refreshState();
        return null;
      }
      applyScopedSnapshot(json.snapshot, role);
      notify(
        'success',
        'Appointment Confirmed',
        `Booking ${json.appointment.appointmentId} is now visible in Doctor and owning Admin dashboards.`
      );
      return {
        appointmentId: json.appointment.appointmentId,
        patientId: json.patientId,
        noShowProbability: json.appointment.noShowProbability,
        riskCategory: json.appointment.riskCategory,
      };
    } catch {
      notify('error', 'Network Error', 'Unable to confirm appointment.');
      return null;
    }
  };

  const updateAppointment = async (
    appointmentId: string,
    payload: Record<string, unknown>
  ): Promise<boolean> => {
    const role = resolveActiveRole();
    try {
      const res = await fetch(`/api/appointments/${appointmentId}`, {
        method: 'PATCH',
        headers: getRoleHeaders(role),
        body: JSON.stringify(payload),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Action Failed', json?.error || 'Could not update appointment.');
        return false;
      }
      applyScopedSnapshot(json, role);
      notify('success', 'Appointment Updated', `Appointment ${appointmentId} synced across portals.`);
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to update appointment.');
      return false;
    }
  };

  const updateAppointmentRiskFactors = async (
    appointmentId: string,
    customRiskFactors: CustomRiskFactor[],
    applyToPatientUpcoming = false
  ): Promise<boolean> => {
    try {
      const res = await fetch(`/api/appointments/${appointmentId}/risk-factors`, {
        method: 'PATCH',
        headers: getRoleHeaders('admin'),
        body: JSON.stringify({ customRiskFactors, applyToPatientUpcoming }),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Risk Update Failed', json?.error || 'Could not update ordered risk factors.');
        return false;
      }
      applyScopedSnapshot(json, 'admin');
      notify(
        'success',
        'Ordered Risk Factors Saved',
        applyToPatientUpcoming
          ? `Ordered risk factors applied to ${appointmentId} and patient's upcoming appointments in your workspace.`
          : `Ordered risk factors saved for ${appointmentId} and probability recalculated.`
      );
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to save ordered risk factors.');
      return false;
    }
  };

  const saveVisitReport = async (
    appointmentId: string,
    payload: {
      reportTitle: string;
      vitalsSummary?: string;
      findings: string;
      reportRiskSignal: ReportRiskSignal;
      recommendedNextVisitDate?: string;
      doctorNotes?: string;
      markAttended?: boolean;
    }
  ): Promise<boolean> => {
    const role = activePortal === 'admin' && adminToken ? 'admin' : 'doctor';
    try {
      const res = await fetch(`/api/appointments/${appointmentId}/visit-report`, {
        method: 'PUT',
        headers: getRoleHeaders(role),
        body: JSON.stringify(payload),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Report Not Saved', json?.error || 'Could not save visit report.');
        return false;
      }
      applyScopedSnapshot(json, role);
      notify(
        'success',
        'Visit Report Saved & Synced',
        'Report saved and Admin risk calculation updated automatically.'
      );
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to save visit report.');
      return false;
    }
  };

  const sendDoctorFollowUpReminder = async (payload: {
    patientId: string;
    sourceAppointmentId?: string;
    reportSummary?: string;
    suggestedNextDate: string;
    message: string;
  }): Promise<boolean> => {
    try {
      const res = await fetch('/api/doctor/follow-up-reminders', {
        method: 'POST',
        headers: getRoleHeaders('doctor'),
        body: JSON.stringify(payload),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Reminder Not Queued', json?.error || 'Could not queue follow-up reminder.');
        return false;
      }
      applyScopedSnapshot(json.snapshot, 'doctor');
      notify(
        'success',
        'Next-Visit Reminder Queued for Admin',
        'Admin Portal can now review and dispatch this doctor follow-up reminder to the patient.'
      );
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to send follow-up reminder request.');
      return false;
    }
  };

  const dispatchFollowUpReminder = async (reminderId: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/admin/follow-up-reminders/${reminderId}/send`, {
        method: 'POST',
        headers: getRoleHeaders('admin'),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Dispatch Failed', json?.error || 'Could not send reminder to patient.');
        return false;
      }
      applyScopedSnapshot(json, 'admin');
      notify(
        'success',
        'Next-Visit Reminder Sent',
        'Doctor follow-up reminder delivered live to the Patient Portal.'
      );
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to dispatch reminder.');
      return false;
    }
  };

  const updateArrivalStatus = async (
    appointmentId: string,
    arrivalStatus: ArrivalStatus
  ): Promise<boolean> => {
    const role = resolveActiveRole();
    try {
      const res = await fetch(`/api/appointments/${appointmentId}/arrival-status`, {
        method: 'POST',
        headers: getRoleHeaders(role),
        body: JSON.stringify({ arrivalStatus }),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Arrival Update Failed', json?.error || 'Could not update arrival status.');
        return false;
      }
      applyScopedSnapshot(json, role);
      notify(
        'success',
        'Arrival Status Updated',
        arrivalStatus === 'arrived'
          ? 'Patient marked checked in on time.'
          : arrivalStatus === 'on_my_way'
            ? 'Hospital notified that you are on your way.'
            : `Arrival status updated to ${arrivalStatus.replace(/_/g, ' ')}.`
      );
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to update arrival status.');
      return false;
    }
  };

  const sendAppointmentOutreach = async (
    appointmentId: string,
    payload: {
      channel: 'sms' | 'call';
      outcome?: 'sent' | 'no_response' | 'answered_coming';
      message?: string;
    }
  ): Promise<{ ok: boolean; telHref?: string }> => {
    try {
      const res = await fetch(`/api/admin/appointments/${appointmentId}/outreach`, {
        method: 'POST',
        headers: getRoleHeaders('admin'),
        body: JSON.stringify(payload),
      });
      const json = await safeJson<{
        snapshot?: DatabaseSnapshot;
        telHref?: string;
        error?: string;
      }>(res);
      if (!res.ok || !json?.snapshot) {
        notify('error', 'Outreach Failed', json?.error || 'Could not log outreach attempt.');
        return { ok: false };
      }
      applyScopedSnapshot(json.snapshot, 'admin');
      if (payload.outcome === 'no_response') {
        notify(
          'warning',
          'Patient No Response Logged',
          'Slot is now eligible to reallocate to a High-Risk priority patient.'
        );
      } else if (payload.channel === 'sms') {
        notify('success', 'SMS Alert Sent', 'Punctuality SMS alert sent to patient mobile number.');
      } else {
        notify('info', 'Mobile Call Logged', 'Phone call attempt logged for patient punctuality.');
      }
      return { ok: true, telHref: json.telHref };
    } catch {
      notify('error', 'Network Error', 'Unable to contact patient.');
      return { ok: false };
    }
  };

  const reallocateAppointmentSlot = async (
    appointmentId: string,
    payload: {
      targetAppointmentId?: string;
      targetPatientId?: string;
      reason?: string;
    }
  ): Promise<boolean> => {
    try {
      const res = await fetch(`/api/admin/appointments/${appointmentId}/reallocate-slot`, {
        method: 'POST',
        headers: getRoleHeaders('admin'),
        body: JSON.stringify(payload),
      });
      const json = await safeJson<{
        snapshot?: DatabaseSnapshot;
        reassignedToPatientName?: string;
        reassignedToRisk?: number;
        error?: string;
      }>(res);
      if (!res.ok || !json?.snapshot) {
        notify('error', 'Reallocation Failed', json?.error || 'Unable to reallocate slot.');
        return false;
      }
      applyScopedSnapshot(json.snapshot, 'admin');
      notify(
        'success',
        'Slot Reallocated to High-Risk Patient',
        `Assigned freed slot to ${json.reassignedToPatientName || 'priority patient'} (${json.reassignedToRisk ?? 0}% risk).`
      );
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to reallocate appointment slot.');
      return false;
    }
  };

  const triggerEmergencyAlert = async (payload: {
    doctorId?: string;
    isRegistered: boolean;
    patientId?: string;
    patientName?: string;
    patientPhone?: string;
    age?: number;
    symptoms: string;
    severity: EmergencySeverity;
    emergencyRiskScore?: number;
  }): Promise<EmergencyCase | null> => {
    const role = resolveActiveRole() === 'admin' ? 'admin' : 'doctor';
    try {
      const res = await fetch('/api/doctor/emergencies', {
        method: 'POST',
        headers: getRoleHeaders(role),
        body: JSON.stringify(payload),
      });
      const json = await safeJson<{
        emergency?: EmergencyCase;
        snapshot?: DatabaseSnapshot;
        error?: string;
      }>(res);
      if (!res.ok || !json?.snapshot || !json?.emergency) {
        notify('error', 'Emergency Alert Failed', json?.error || 'Could not broadcast emergency.');
        return null;
      }
      applyScopedSnapshot(json.snapshot, role);
      const freeCount = (json.emergency.notifiedBackupDoctors || []).filter((d) => d.isFreeNow).length;
      notify(
        'warning',
        `EMERGENCY ALERT BROADCAST (Risk ${json.emergency.emergencyRiskScore}/100)`,
        `Admin & waiting patients notified. ${freeCount} free same-specialty doctor(s) alerted.`
      );
      return json.emergency;
    } catch {
      notify('error', 'Network Error', 'Unable to broadcast emergency alert.');
      return null;
    }
  };

  const callEmergencyAttender = async (
    emergencyId: string
  ): Promise<{ ok: boolean; telHref?: string }> => {
    const role = resolveActiveRole() === 'admin' ? 'admin' : 'doctor';
    try {
      const res = await fetch(`/api/emergencies/${emergencyId}/call-attender`, {
        method: 'POST',
        headers: getRoleHeaders(role),
      });
      const json = await safeJson<{
        snapshot?: DatabaseSnapshot;
        telHref?: string;
        attenderName?: string;
        error?: string;
      }>(res);
      if (!res.ok || !json?.snapshot) {
        notify('error', 'Attender Call Failed', json?.error || 'Unable to log attender call.');
        return { ok: false };
      }
      applyScopedSnapshot(json.snapshot, role);
      notify(
        'info',
        'Hospital Attender Alerted by Phone',
        `Phone call logged to ${json.attenderName || 'hospital attender'} to rush emergency support.`
      );
      return { ok: true, telHref: json.telHref };
    } catch {
      notify('error', 'Network Error', 'Unable to reach attender endpoint.');
      return { ok: false };
    }
  };

  const sendStaffWaitNotice = async (
    emergencyId: string,
    customMessage?: string
  ): Promise<boolean> => {
    const role = resolveActiveRole() === 'admin' ? 'admin' : 'doctor';
    try {
      const res = await fetch(`/api/emergencies/${emergencyId}/staff-wait-notice`, {
        method: 'POST',
        headers: getRoleHeaders(role),
        body: JSON.stringify({ customMessage }),
      });
      const json = await safeJson<{
        snapshot?: DatabaseSnapshot;
        notifiedCount?: number;
        error?: string;
      }>(res);
      if (!res.ok || !json?.snapshot) {
        notify('error', 'Wait Notice Failed', json?.error || 'Unable to notify waiting patients.');
        return false;
      }
      applyScopedSnapshot(json.snapshot, role);
      notify(
        'success',
        'Staff Wait Notice Sent',
        `Notified ${json.notifiedCount ?? 0} waiting patient(s) to wait while the emergency patient is treated first.`
      );
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to send staff wait notice.');
      return false;
    }
  };

  const assistEmergencyCase = async (emergencyId: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/emergencies/${emergencyId}/assist`, {
        method: 'POST',
        headers: getRoleHeaders('doctor'),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Assist Failed', json?.error || 'Unable to accept emergency assist.');
        return false;
      }
      applyScopedSnapshot(json, 'doctor');
      notify('success', 'Emergency Assist Accepted', 'You are now assigned to assist this emergency case.');
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to accept emergency assist.');
      return false;
    }
  };

  const updateEmergencyStatus = async (
    emergencyId: string,
    status: EmergencyStatus
  ): Promise<boolean> => {
    const role = resolveActiveRole() === 'admin' ? 'admin' : 'doctor';
    try {
      const res = await fetch(`/api/emergencies/${emergencyId}/status`, {
        method: 'PATCH',
        headers: getRoleHeaders(role),
        body: JSON.stringify({ status }),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Status Update Failed', json?.error || 'Unable to update emergency status.');
        return false;
      }
      applyScopedSnapshot(json, role);
      notify(
        'success',
        status === 'resolved' ? 'Emergency Resolved' : 'Emergency Status Updated',
        status === 'resolved'
          ? 'Emergency case closed and delayed appointments restored to waiting queue.'
          : `Emergency marked ${status.replace(/_/g, ' ')}.`
      );
      return true;
    } catch {
      notify('error', 'Network Error', 'Unable to update emergency status.');
      return false;
    }
  };

  const updateSettings = async (
    payload: Partial<DatabaseSnapshot['settings']>
  ): Promise<boolean> => {
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: getRoleHeaders('admin'),
        body: JSON.stringify(payload),
      });
      const json = await safeJson<DatabaseSnapshot & { error?: string }>(res);
      if (!res.ok || !json) {
        notify('error', 'Settings Error', json?.error || 'Unable to save settings.');
        return false;
      }
      applyScopedSnapshot(json, 'admin');
      notify('success', 'Settings Saved', 'Your workspace prediction thresholds and scheduling limits updated.');
      return true;
    } catch {
      return false;
    }
  };

  const resetDemoData = async (): Promise<boolean> => {
    try {
      const res = await fetch('/api/reset-demo', {
        method: 'POST',
        headers: getRoleHeaders('admin'),
      });
      const json = await safeJson(res);
      if (!res.ok || !json) {
        notify('error', 'Reset Failed', json?.error || 'Unable to reset demo data.');
        return false;
      }
      setAdminToken(null);
      setAdminUser(null);
      setAdminData(null);
      setDoctorToken(null);
      setDoctorUser(null);
      setDoctorData(null);
      setPatientToken(null);
      setPatientUser(null);
      setPatientData(null);
      setData(json.snapshot);
      await fetchAdminWorkspaces();
      await fetchDoctorWorkspaces();
      await fetchPatientWorkspaces();
      notify('info', 'Demo Data Restored', 'All demo workspaces reset. Please sign in or claim a workspace.');
      return true;
    } catch {
      return false;
    }
  };

  const markNotificationRead = async (id: string) => {
    const role = resolveActiveRole();
    try {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: 'PATCH',
        headers: getRoleHeaders(role),
      });
      if (res.ok) {
        const json = await safeJson<DatabaseSnapshot>(res);
        if (json) applyScopedSnapshot(json, role);
      }
    } catch {
      // ignore
    }
  };

  const recommendSpecialty = async (
    description: string,
    lang: LanguageCode
  ): Promise<SpecialtyRecommendation> => {
    const res = await fetch('/api/ai/recommend-specialty', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description, language: lang }),
    });
    const json = await safeJson<SpecialtyRecommendation & { error?: string }>(res);
    if (!res.ok || !json) {
      throw new Error(json?.error || 'AI specialty suggestion service unavailable.');
    }
    return json as SpecialtyRecommendation;
  };

  const runSimulation = async (req: SimulationRequest): Promise<SimulationResult> => {
    const res = await fetch('/api/simulations/schedule', {
      method: 'POST',
      headers: getRoleHeaders('admin'),
      body: JSON.stringify(req),
    });
    const json = await safeJson<SimulationResult & { error?: string }>(res);
    if (!res.ok || !json) {
      throw new Error(json?.error || 'Simulation failed.');
    }
    return json as SimulationResult;
  };

  const logoutPortal = () => {
    void logoutAdmin();
    void logoutDoctor();
    void logoutPatient();
    setActivePortal('home');
    notify('info', 'Signed Out', 'Returned to MediConnect AI Portal Home.');
  };

  return (
    <MediConnectContext.Provider
      value={{
        data,
        adminData,
        adminUser,
        adminWorkspaces,
        doctorData,
        doctorUser,
        doctorWorkspaces,
        patientData,
        patientUser,
        patientWorkspaces,
        loading,
        language,
        setLanguage,
        activePortal,
        setActivePortal,
        adminUnlocked,
        doctorUnlocked,
        patientUnlocked,
        toasts,
        notify,
        dismissToast,
        refreshState,
        fetchAdminWorkspaces,
        claimAdminAccount,
        registerAdminAccount,
        loginAdminAccount,
        logoutAdmin,
        fetchDoctorWorkspaces,
        claimDoctorAccount,
        loginDoctorAccount,
        logoutDoctor,
        fetchPatientWorkspaces,
        claimPatientAccount,
        registerPatientAccount,
        loginPatientAccount,
        logoutPatient,
        registerDoctor,
        updateDoctor,
        submitHospitalChange,
        createHospital,
        updateHospital,
        deactivateHospital,
        createPatient,
        updatePatient,
        generateSlots,
        toggleSlot,
        bookAppointment,
        updateAppointment,
        updateAppointmentRiskFactors,
        saveVisitReport,
        sendDoctorFollowUpReminder,
        dispatchFollowUpReminder,
        updateArrivalStatus,
        sendAppointmentOutreach,
        reallocateAppointmentSlot,
        triggerEmergencyAlert,
        callEmergencyAttender,
        sendStaffWaitNotice,
        assistEmergencyCase,
        updateEmergencyStatus,
        updateSettings,
        resetDemoData,
        markNotificationRead,
        recommendSpecialty,
        runSimulation,
        logoutPortal,
      }}
    >
      {children}
    </MediConnectContext.Provider>
  );
};

export function useMediConnect(): MediConnectContextValue {
  const ctx = useContext(MediConnectContext);
  if (!ctx) throw new Error('useMediConnect must be used inside MediConnectProvider');
  return ctx;
}
