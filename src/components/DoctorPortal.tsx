import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Award,
  Bell,
  Building2,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  FileText,
  History,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PhoneCall,
  Send,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sliders,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMediConnect } from '../context/MediConnectContext.tsx';
import type {
  Appointment,
  Doctor,
  EmergencySeverity,
  ReportRiskSignal,
} from '../types.ts';
import { DoctorAvatar, MediConnectLogo } from './SharedUI.tsx';

type DoctorSection =
  | 'dashboard'
  | 'profile'
  | 'verification'
  | 'hospital'
  | 'schedule'
  | 'appointments'
  | 'patients'
  | 'availability'
  | 'history'
  | 'analytics'
  | 'settings';

const SPECIALTY_OPTIONS = [
  'Cardiologist',
  'Dentist / Dental Specialist',
  'Dermatologist',
  'ENT Specialist',
  'General Physician',
  'Gynecologist',
  'Neurologist',
  'Ophthalmologist',
  'Orthopedist',
  'Pediatrician',
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const DoctorPortal: React.FC = () => {
  const {
    data,
    doctorData,
    doctorUser,
    doctorWorkspaces,
    doctorUnlocked,
    fetchDoctorWorkspaces,
    claimDoctorAccount,
    loginDoctorAccount,
    logoutDoctor,
    registerDoctor,
    updateDoctor,
    submitHospitalChange,
    generateSlots,
    toggleSlot,
    updateAppointment,
    saveVisitReport,
    sendDoctorFollowUpReminder,
    triggerEmergencyAlert,
    callEmergencyAttender,
    sendStaffWaitNotice,
    assistEmergencyCase,
    updateEmergencyStatus,
    markNotificationRead,
    logoutPortal,
    notify,
  } = useMediConnect();

  // Doctor auth gate state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [claimingDoctorId, setClaimingDoctorId] = useState<string | null>(null);
  const [claimPassword, setClaimPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [section, setSection] = useState<DoctorSection>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showRegForm, setShowRegForm] = useState(false);

  // Registration Form State
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    photograph: '',
    medicalRegistrationNumber: '',
    registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
    specialization: 'General Physician',
    qualifications: 'MBBS, MD',
    college: '',
    graduationYear: '2017',
    registrationYear: '2018',
    certifications: '',
    awards: '',
    supportingDocuments: 'Registration_Certificate.pdf, Degree_Certificate.pdf',
    declaredExperience: '6',
    hospitalId: '',
    newHospitalName: '',
    newHospitalState: 'Andhra Pradesh',
    newHospitalDistrict: 'Kurnool',
    newHospitalTown: 'Kurnool',
    newHospitalVillage: '',
    newHospitalAddress: '',
    newHospitalPostal: '518001',
    consultationTimings: '09:00 AM - 01:00 PM',
    appointmentDuration: '30',
    consultationFee: '350',
  });

  // Availability generator state
  const todayStr = new Date().toISOString().slice(0, 10);
  const [slotDate, setSlotDate] = useState(todayStr);
  const [slotStartHour, setSlotStartHour] = useState(9);
  const [slotEndHour, setSlotEndHour] = useState(13);
  const [slotDuration, setSlotDuration] = useState(30);

  // Workplace update form
  const [hospChangeForm, setHospChangeForm] = useState({
    hospitalName: '',
    hospitalType: 'Multi-Specialty Hospital',
    state: 'Andhra Pradesh',
    district: 'Kurnool',
    town: 'Kurnool',
    village: '',
    fullAddress: '',
    postalCode: '',
    latitude: '',
    longitude: '',
    mapsUrl: '',
    workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    consultationTimings: '09:00 AM - 01:00 PM',
    appointmentDuration: 30,
  });

  // Profile edit state
  const [profileEdit, setProfileEdit] = useState<Partial<Doctor>>({});

  // Regular vs New Patients tab & Visit Report / Next-Visit Reminder modals
  const [patientListTab, setPatientListTab] = useState<'regular' | 'new'>('regular');
  const [reportModalAppt, setReportModalAppt] = useState<Appointment | null>(null);
  const [reportForm, setReportForm] = useState({
    reportTitle: '',
    vitalsSummary: '',
    findings: '',
    reportRiskSignal: 'stable_adherent' as ReportRiskSignal,
    recommendedNextVisitDate: '',
    doctorNotes: '',
    markAttended: false,
  });
  const [savingReport, setSavingReport] = useState(false);

  const [reminderTarget, setReminderTarget] = useState<{
    patientId: string;
    patientName: string;
    sourceAppointmentId?: string;
    reportSummary: string;
  } | null>(null);
  const [reminderDate, setReminderDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [reminderMsg, setReminderMsg] = useState('');
  const [sendingReminder, setSendingReminder] = useState(false);

  // Big Entrance Emergency Alert Modal state
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [emIsRegistered, setEmIsRegistered] = useState(false);
  const [emPatientId, setEmPatientId] = useState('');
  const [emPatientName, setEmPatientName] = useState('');
  const [emPatientPhone, setEmPatientPhone] = useState('');
  const [emAge, setEmAge] = useState('');
  const [emSeverity, setEmSeverity] = useState<EmergencySeverity>('critical');
  const [emRiskScore, setEmRiskScore] = useState<number>(92);
  const [emSymptoms, setEmSymptoms] = useState('');
  const [emSubmitting, setEmSubmitting] = useState(false);

  useEffect(() => {
    if (!doctorUnlocked) {
      fetchDoctorWorkspaces();
    }
  }, [doctorUnlocked, fetchDoctorWorkspaces]);

  useEffect(() => {
    setProfileEdit({});
    setSection('dashboard');
    setReportModalAppt(null);
    setReminderTarget(null);
  }, [doctorUser?.doctorId]);

  const activeDoctor = useMemo(
    () =>
      (doctorData?.doctors || []).find((d) => d.doctorId === doctorUser?.doctorId) ||
      doctorData?.doctors?.[0] ||
      null,
    [doctorData?.doctors, doctorUser?.doctorId]
  );

  const doctorHospital = useMemo(
    () => (doctorData?.hospitals || []).find((h) => h.hospitalId === activeDoctor?.hospitalId),
    [doctorData?.hospitals, activeDoctor?.hospitalId]
  );

  const doctorAppointments = useMemo(
    () => (doctorData?.appointments || []).filter((a) => a.doctorId === activeDoctor?.doctorId),
    [doctorData?.appointments, activeDoctor?.doctorId]
  );

  const doctorSlots = useMemo(
    () =>
      (doctorData?.slots || [])
        .filter((s) => s.doctorId === activeDoctor?.doctorId)
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)),
    [doctorData?.slots, activeDoctor?.doctorId]
  );

  const doctorNotifs = useMemo(
    () =>
      (doctorData?.notifications || []).filter(
        (n) => n.targetRole === 'doctor' && n.targetId === activeDoctor?.doctorId
      ),
    [doctorData?.notifications, activeDoctor?.doctorId]
  );

  const doctorFollowUps = useMemo(
    () =>
      (doctorData?.followUpReminders || []).filter(
        (r) => r.doctorId === activeDoctor?.doctorId
      ),
    [doctorData?.followUpReminders, activeDoctor?.doctorId]
  );

  const patientDirectory = useMemo(() => {
    const patients = doctorData?.patients || [];
    const scopedAppts = doctorData?.appointments || [];
    return patients.map((pat) => {
      const visits = scopedAppts
        .filter((a) => a.patientId === pat.patientId)
        .sort(
          (a, b) =>
            b.appointmentDate.localeCompare(a.appointmentDate) ||
            b.appointmentTime.localeCompare(a.appointmentTime)
        );
      const attendedVisits = visits.filter((v) => v.attendanceStatus === 'attended');
      const reportVisits = visits.filter((v) => Boolean(v.visitReport));
      const nonCancelledCount = visits.filter((v) => v.bookingStatus !== 'cancelled').length;
      const isRegular =
        visits.some((v) => v.visitType === 'regular') ||
        attendedVisits.length >= 1 ||
        reportVisits.length >= 1 ||
        nonCancelledCount > 1;
      const ownEditableAppt =
        visits.find((v) => v.doctorId === activeDoctor?.doctorId && v.attendanceStatus === 'upcoming') ||
        visits.find((v) => v.doctorId === activeDoctor?.doctorId);
      const patientFollowUps = doctorFollowUps.filter((r) => r.patientId === pat.patientId);
      return {
        patient: pat,
        visits,
        attendedVisits,
        reportVisits,
        isRegular,
        ownEditableAppt,
        patientFollowUps,
      };
    });
  }, [doctorData?.patients, doctorData?.appointments, activeDoctor?.doctorId, doctorFollowUps]);

  const regularPatientsList = useMemo(
    () => patientDirectory.filter((entry) => entry.isRegular),
    [patientDirectory]
  );
  const newPatientsList = useMemo(
    () => patientDirectory.filter((entry) => !entry.isRegular),
    [patientDirectory]
  );

  const activeEmergencies = useMemo(
    () =>
      (doctorData?.emergencyCases || [])
        .filter((e) => e.status !== 'resolved')
        .sort(
          (a, b) =>
            b.emergencyRiskScore - a.emergencyRiskScore ||
            a.createdAt.localeCompare(b.createdAt)
        ),
    [doctorData?.emergencyCases]
  );

  const colleagueBackupEmergencies = useMemo(
    () =>
      activeEmergencies.filter(
        (e) =>
          e.doctorId !== activeDoctor?.doctorId &&
          !(e.notifiedBackupDoctors || []).some(
            (b) => b.doctorId === activeDoctor?.doctorId && b.acceptedToAssist
          )
      ),
    [activeEmergencies, activeDoctor?.doctorId]
  );

  const safeTel = (phone?: string): string => (phone || '').replace(/[^\d+]/g, '');

  const openReportEditor = (appt: Appointment) => {
    const defaultNext = new Date();
    defaultNext.setDate(defaultNext.getDate() + 3);
    setReportModalAppt(appt);
    setReportForm({
      reportTitle: appt.visitReport?.reportTitle || `${appt.reasonForVisit || 'Checkup'} Report`,
      vitalsSummary: appt.visitReport?.vitalsSummary || '',
      findings: appt.visitReport?.findings || '',
      reportRiskSignal: appt.visitReport?.reportRiskSignal || 'stable_adherent',
      recommendedNextVisitDate:
        appt.visitReport?.recommendedNextVisitDate || defaultNext.toISOString().slice(0, 10),
      doctorNotes: appt.visitReport?.doctorNotes || '',
      markAttended: appt.attendanceStatus === 'upcoming',
    });
  };

  // Strict Authenticated Doctor Workspace Gate
  if (!doctorUnlocked || !doctorUser || !doctorData || !activeDoctor) {
    return (
      <div className="min-h-screen bg-[#F0F7FF] text-[#0F2942] flex flex-col">
        <header className="bg-white border-b border-[#D4E4F4] px-4 sm:px-8 h-18 flex items-center justify-between">
          <button type="button" onClick={logoutPortal} className="cursor-pointer">
            <MediConnectLogo />
          </button>
          <button
            type="button"
            onClick={logoutPortal}
            className="px-4 py-2 rounded-xl border border-[#BFD9F2] text-sm font-semibold hover:bg-[#F8FBFF] cursor-pointer"
          >
            Back to Home
          </button>
        </header>

        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="bg-white rounded-3xl border border-[#D4E4F4] p-7 sm:p-9 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#0D9488] text-white flex items-center justify-center shrink-0">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#0D9488]">
                    Private Doctor Workspace · Password-Protected Access
                  </p>
                  <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F2942] mt-1">
                    Doctor Portal Sign In
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Each doctor only sees their own schedule, slots, and linked patient appointments.
                    Other doctors and unauthorized visitors cannot access your records.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRegForm((v) => !v)}
                className="px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm cursor-pointer"
              >
                {showRegForm ? 'Back to Doctor Sign In' : '+ Register New Doctor'}
              </button>
            </div>
          </div>

          {showRegForm ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const newId = await registerDoctor({
                  ...regForm,
                  newHospital: regForm.hospitalId
                    ? undefined
                    : {
                        hospitalName: regForm.newHospitalName || `${regForm.fullName}'s Clinic`,
                        state: regForm.newHospitalState,
                        district: regForm.newHospitalDistrict,
                        town: regForm.newHospitalTown,
                        village: regForm.newHospitalVillage,
                        fullAddress:
                          regForm.newHospitalAddress ||
                          `${regForm.newHospitalTown}, ${regForm.newHospitalDistrict}, ${regForm.newHospitalState}`,
                        postalCode: regForm.newHospitalPostal,
                      },
                });
                if (newId) {
                  setShowRegForm(false);
                  setSection('verification');
                }
              }}
              className="bg-white rounded-3xl border border-[#D4E4F4] p-7 sm:p-9 space-y-6"
            >
              <h2 className="font-display font-bold text-xl text-[#0F2942]">
                Doctor Registration & Experience Verification Submission
              </h2>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">Full Name *</label>
                  <input
                    required
                    type="text"
                    placeholder="Dr. Kavya Reddy"
                    value={regForm.fullName}
                    onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Email *</label>
                  <input
                    required
                    type="email"
                    placeholder="kavya.r@demo.mediconnect"
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Contact Number *</label>
                  <input
                    required
                    type="tel"
                    placeholder="+91 98480 55512"
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Create Portal Password (min 6 chars) *
                  </label>
                  <input
                    required
                    minLength={6}
                    type="password"
                    placeholder="Set a private password"
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Profile Photo URL (Optional)</label>
                  <input
                    type="text"
                    placeholder="/src/assets/images/doctor_portrait_female_b_1796790501554.jpg"
                    value={regForm.photograph}
                    onChange={(e) => setRegForm({ ...regForm, photograph: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="border-t border-[#E4F0FC] pt-5 grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">Medical Registration No. *</label>
                  <input
                    required
                    type="text"
                    placeholder="APMC-DEMO-44210"
                    value={regForm.medicalRegistrationNumber}
                    onChange={(e) =>
                      setRegForm({ ...regForm, medicalRegistrationNumber: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Registration Authority</label>
                  <input
                    type="text"
                    value={regForm.registrationAuthority}
                    onChange={(e) =>
                      setRegForm({ ...regForm, registrationAuthority: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Specialization *</label>
                  <select
                    value={regForm.specialization}
                    onChange={(e) => setRegForm({ ...regForm, specialization: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  >
                    {SPECIALTY_OPTIONS.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Qualifications (MBBS/MD/MS)</label>
                  <input
                    type="text"
                    value={regForm.qualifications}
                    onChange={(e) => setRegForm({ ...regForm, qualifications: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">College / University</label>
                  <input
                    type="text"
                    placeholder="Kurnool Medical College"
                    value={regForm.college}
                    onChange={(e) => setRegForm({ ...regForm, college: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold mb-1">Grad. Year</label>
                    <input
                      type="number"
                      value={regForm.graduationYear}
                      onChange={(e) => setRegForm({ ...regForm, graduationYear: e.target.value })}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Reg. Year</label>
                    <input
                      type="number"
                      value={regForm.registrationYear}
                      onChange={(e) => setRegForm({ ...regForm, registrationYear: e.target.value })}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Declared Experience (Yrs)</label>
                  <input
                    type="number"
                    min={0}
                    value={regForm.declaredExperience}
                    onChange={(e) =>
                      setRegForm({ ...regForm, declaredExperience: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Supporting Documents</label>
                  <input
                    type="text"
                    value={regForm.supportingDocuments}
                    onChange={(e) =>
                      setRegForm({ ...regForm, supportingDocuments: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Existing Hospital</label>
                  <select
                    value={regForm.hospitalId}
                    onChange={(e) => setRegForm({ ...regForm, hospitalId: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  >
                    <option value="">+ Add New Clinic Below</option>
                    {(data?.hospitals || []).map((h) => (
                      <option key={h.hospitalId} value={h.hospitalId}>
                        {h.hospitalName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!regForm.hospitalId && (
                <div className="grid sm:grid-cols-4 gap-3 bg-[#F8FBFF] p-4 rounded-2xl border border-[#E4F0FC]">
                  <input
                    type="text"
                    placeholder="Hospital / Clinic Name"
                    value={regForm.newHospitalName}
                    onChange={(e) => setRegForm({ ...regForm, newHospitalName: e.target.value })}
                    className="rounded-xl border border-[#BFD9F2] bg-white px-3 py-2 text-sm sm:col-span-2"
                  />
                  <input
                    type="text"
                    placeholder="District"
                    value={regForm.newHospitalDistrict}
                    onChange={(e) =>
                      setRegForm({ ...regForm, newHospitalDistrict: e.target.value })
                    }
                    className="rounded-xl border border-[#BFD9F2] bg-white px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Town / Village"
                    value={regForm.newHospitalTown}
                    onChange={(e) => setRegForm({ ...regForm, newHospitalTown: e.target.value })}
                    className="rounded-xl border border-[#BFD9F2] bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}

              <p className="text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                Experience Verification Policy: Submitting your registration does not grant a
                verified badge automatically. Admin will review your registration year, supporting
                documents, and credentials before approving your listing for patients.
              </p>

              <button
                type="submit"
                className="px-7 py-3.5 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm cursor-pointer"
              >
                Submit Registration for Admin Verification
              </button>
            </form>
          ) : (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Left: Doctor Sign-In */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAuthSubmitting(true);
                  await loginDoctorAccount(loginEmail, loginPassword);
                  setAuthSubmitting(false);
                }}
                className="lg:col-span-6 bg-white rounded-3xl border border-[#D4E4F4] p-7 space-y-5 shadow-sm"
              >
                <div>
                  <p className="text-xs font-semibold text-[#0284C7]">Authenticated Access</p>
                  <h2 className="font-display font-bold text-xl text-[#0F2942] mt-0.5">
                    Sign In to Your Doctor Dashboard
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Enter your registered email or Doctor ID (e.g. DR-101) and password.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Doctor Email or ID *</label>
                  <input
                    required
                    type="text"
                    placeholder="arjun.rao@demo.mediconnect or DR-101"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Password *</label>
                  <input
                    required
                    type="password"
                    placeholder="Enter your doctor password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full py-3.5 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {authSubmitting ? 'Verifying...' : 'Sign In to Private Workspace'}
                </button>
              </form>

              {/* Right: Registered Doctor Accounts (Claim or Quick-Select) */}
              <div className="lg:col-span-6 bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-4 shadow-sm">
                <div>
                  <p className="text-xs font-semibold text-[#0D9488]">Registered Doctor Directory</p>
                  <h2 className="font-display font-bold text-lg text-[#0F2942] mt-0.5">
                    First-Time Setup &amp; Claim Account
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Unclaimed demo doctors require setting a password once before entering.
                  </p>
                </div>

                <div className="space-y-3 max-h-[440px] overflow-y-auto pr-1">
                  {doctorWorkspaces.map((ws) => (
                    <div
                      key={ws.doctorId}
                      className="rounded-2xl border border-[#D4E4F4] bg-[#F8FBFF] p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono-tabular text-[11px] font-bold text-[#0284C7]">
                            {ws.doctorId} · {ws.specialization}
                          </p>
                          <p className="font-display font-bold text-sm text-[#0F2942] truncate">
                            {ws.fullName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">{ws.hospitalName}</p>
                        </div>
                        <span
                          className={`text-[11px] font-bold shrink-0 ${
                            ws.claimed ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {ws.claimed ? 'Claimed' : 'Unclaimed'}
                        </span>
                      </div>

                      {!ws.claimed ? (
                        claimingDoctorId === ws.doctorId ? (
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              setAuthSubmitting(true);
                              const ok = await claimDoctorAccount(ws.doctorId, claimPassword);
                              setAuthSubmitting(false);
                              if (ok) {
                                setClaimingDoctorId(null);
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
                              className="px-3.5 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-bold cursor-pointer shrink-0"
                            >
                              Claim &amp; Enter
                            </button>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setClaimingDoctorId(ws.doctorId);
                              setClaimPassword('');
                            }}
                            className="w-full py-2 rounded-xl bg-[#E4F0FC] hover:bg-[#D4E4F4] text-[#0F2942] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Claim &amp; Set Password
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => setLoginEmail(ws.email || ws.doctorId)}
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
          )}
        </main>
      </div>
    );
  }

  // Dashboard metrics scoped to activeDoctor
  const todayAppts = doctorAppointments.filter((a) => a.appointmentDate === todayStr);
  const upcomingAppts = doctorAppointments.filter((a) => a.attendanceStatus === 'upcoming');
  const completedAppts = doctorAppointments.filter((a) => a.attendanceStatus === 'attended');
  const cancelledAppts = doctorAppointments.filter(
    (a) => a.attendanceStatus === 'cancelled' || a.bookingStatus === 'cancelled'
  );
  const openSlots = doctorSlots.filter((s) => s.availabilityStatus === 'available');

  const monthlyChartData = [
    { month: 'Sep', Attended: 28, Cancelled: 2 },
    { month: 'Oct', Attended: 34, Cancelled: 3 },
    { month: 'Nov', Attended: 39, Cancelled: 2 },
    {
      month: 'Dec',
      Attended: completedAppts.length + 12,
      Cancelled: cancelledAppts.length,
    },
  ];

  const navItems: Array<{ id: DoctorSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: Stethoscope },
    { id: 'verification', label: 'Professional Verification', icon: FileCheck2 },
    { id: 'hospital', label: 'Hospital Details', icon: Building2 },
    { id: 'schedule', label: 'Appointment Schedule', icon: Calendar },
    { id: 'appointments', label: 'Patient Appointments', icon: Users },
    { id: 'patients', label: 'Regular & New Patients', icon: ClipboardList },
    { id: 'availability', label: 'Availability Management', icon: CalendarPlus },
    { id: 'history', label: 'Appointment History', icon: History },
    { id: 'analytics', label: 'No-Show Analytics', icon: Activity },
    { id: 'settings', label: 'Settings', icon: Sliders },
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

        <div className="px-5 py-4 border-b border-white/10 flex items-center gap-3">
          <DoctorAvatar doctor={activeDoctor} size="sm" />
          <div className="min-w-0">
            <p className="font-display font-bold text-sm truncate">{activeDoctor.fullName}</p>
            <p className="text-xs text-[#7DD3FC] truncate">{activeDoctor.specialization}</p>
          </div>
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
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'bg-[#0D9488] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={() => void logoutDoctor()}
            className="w-full px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
          >
            Sign Out / Switch Doctor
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
            <p className="font-display font-bold text-base sm:text-lg text-[#0F2942] truncate">
              Doctor Portal / {navItems.find((i) => i.id === section)?.label}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span
              className={`text-xs font-bold px-3 py-1 rounded-lg capitalize ${
                activeDoctor.profileStatus === 'approved'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              Profile: {activeDoctor.profileStatus}
            </span>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifs((v) => !v)}
                className="relative p-2 rounded-xl border border-[#D4E4F4] hover:bg-[#F8FBFF] cursor-pointer"
                aria-label="Doctor Notifications"
              >
                <Bell className="w-5 h-5" />
                {doctorNotifs.filter((n) => !n.read).length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#0D9488] text-white text-[10px] font-bold flex items-center justify-center">
                    {doctorNotifs.filter((n) => !n.read).length}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-[#D4E4F4] shadow-xl p-4 z-50 space-y-2">
                  <p className="font-display font-bold text-sm">Doctor Alerts</p>
                  {doctorNotifs.length === 0 ? (
                    <p className="text-xs text-slate-500">No notifications.</p>
                  ) : (
                    doctorNotifs.slice(0, 5).map((n) => (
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
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 space-y-6 max-w-6xl w-full mx-auto">
          {/* ENTRANCE EMERGENCY ALERT BUTTON & MULTI-EMERGENCY RISK-SORTED TRIAGE CONSOLE */}
          <section className="rounded-3xl border-2 border-rose-300 bg-gradient-to-r from-rose-50 via-white to-rose-50/70 p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-rose-700">
                  <Siren className="w-4 h-4 animate-pulse" />
                  Immediate Clinical Emergency Entrance Control
                </div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#0F2942]">
                  Serious Emergency Patient Arrived?
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
                  Pressing the Emergency Alert button immediately alerts{' '}
                  <strong>Admin &amp; Hospital Staff</strong>, notifies your waiting patients to
                  wait, lets you <strong>phone call the Hospital Attender</strong>
                  {doctorHospital?.attenderName
                    ? ` (${doctorHospital.attenderName} · ${doctorHospital.attenderPhone || 'On Duty'})`
                    : ''}
                  , checks <strong>FREE same-specialty doctors</strong> in{' '}
                  {doctorHospital?.hospitalName || 'your hospital'}, and treats the{' '}
                  <strong>highest-risk patient first</strong> even if unregistered.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEmIsRegistered(false);
                  setEmPatientId('');
                  setEmPatientName('');
                  setEmPatientPhone('');
                  setEmAge('');
                  setEmSeverity('critical');
                  setEmRiskScore(92);
                  setEmSymptoms('');
                  setShowEmergencyModal(true);
                }}
                className="inline-flex items-center justify-center gap-3 px-7 py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-display font-extrabold text-base sm:text-lg shadow-lg shadow-rose-600/25 transition-all cursor-pointer shrink-0"
              >
                <AlertOctagon className="w-6 h-6 shrink-0" />
                EMERGENCY PATIENT ALERT
              </button>
            </div>

            {/* Same-Specialty Colleague Backup Requests */}
            {colleagueBackupEmergencies.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-rose-200">
                <p className="text-xs font-extrabold uppercase tracking-wide text-rose-800">
                  Same-Specialty Emergency Backup Requested at {doctorHospital?.hospitalName}
                </p>
                <div className="grid md:grid-cols-2 gap-3">
                  {colleagueBackupEmergencies.map((em) => {
                    const myBackupEntry = (em.notifiedBackupDoctors || []).find(
                      (b) => b.doctorId === activeDoctor.doctorId
                    );
                    const leadDoc = (doctorData?.doctors || []).find(
                      (d) => d.doctorId === em.doctorId
                    );
                    return (
                      <div
                        key={em.emergencyId}
                        className="rounded-2xl border border-rose-300 bg-white p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-rose-700">
                              Risk {em.emergencyRiskScore}/100 · {em.severity.toUpperCase()}
                            </span>
                            {myBackupEntry?.isFreeNow && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800">
                                You Are FREE Now
                              </span>
                            )}
                          </div>
                          <p className="font-bold text-sm text-[#0F2942]">
                            {em.patientName}{' '}
                            <span className="text-xs font-normal text-slate-500">
                              ({em.isRegistered ? 'Registered' : 'Unregistered Walk-In'})
                            </span>
                          </p>
                          <p className="text-xs text-slate-600">
                            Lead Doctor: <strong>{leadDoc?.fullName || em.doctorId}</strong> (
                            {leadDoc?.specialization || activeDoctor.specialization}) · {em.symptoms}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void assistEmergencyCase(em.emergencyId)}
                          className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Accept &amp; Assist Emergency Patient
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Multi-Emergency Triage Queue (Ranked Highest Risk First) */}
            {activeEmergencies.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-rose-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-rose-800">
                    Active Emergency Triage Queue ({activeEmergencies.length}) — Automatically
                    Ranked Highest Risk First
                  </p>
                  <span className="text-[11px] font-semibold text-slate-600">
                    Registered &amp; Unregistered Walk-In patients ranked strictly by risk score
                  </span>
                </div>

                <div className="space-y-3">
                  {activeEmergencies.map((em, idx) => {
                    const attenderTel = safeTel(em.attenderPhone);
                    const leadDoc = (doctorData?.doctors || []).find(
                      (d) => d.doctorId === em.doctorId
                    );
                    const emHosp = (doctorData?.hospitals || []).find(
                      (h) => h.hospitalId === em.hospitalId
                    );
                    const backupList = em.notifiedBackupDoctors || [];
                    const isLeadOrAssisting =
                      em.doctorId === activeDoctor.doctorId ||
                      backupList.some(
                        (b) => b.doctorId === activeDoctor.doctorId && b.acceptedToAssist
                      );
                    const delayedWaitingCount = (doctorData?.appointments || []).filter(
                      (a) =>
                        a.doctorId === em.doctorId && a.arrivalStatus === 'emergency_delayed'
                    ).length;
                    return (
                      <div
                        key={em.emergencyId}
                        className={`rounded-2xl border p-4 space-y-3 ${
                          idx === 0
                            ? 'border-rose-400 bg-white shadow-sm'
                            : 'border-rose-200 bg-white/90'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${
                                  idx === 0
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                #{idx + 1} {idx === 0 ? 'TREAT FIRST' : 'QUEUED BY RISK'} · Risk{' '}
                                {em.emergencyRiskScore}/100
                              </span>
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[#E4F0FC] text-[#0F2942] uppercase">
                                {em.isRegistered ? 'Registered Patient' : 'Unregistered Walk-In'}
                              </span>
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 capitalize">
                                Status: {em.status.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <p className="font-display font-bold text-base text-[#0F2942]">
                              {em.patientName}
                              {em.age ? ` · Age ${em.age}` : ''}
                              {em.patientPhone ? ` · ${em.patientPhone}` : ''}
                            </p>
                            <p className="text-xs text-slate-700">
                              <strong>Emergency Symptoms:</strong> {em.symptoms}
                            </p>
                          </div>

                          <div className="text-right text-[11px] text-slate-500">
                            <p>Lead: {leadDoc?.fullName || em.doctorId}</p>
                            <p>{emHosp?.hospitalName || em.hospitalId}</p>
                            <p>{delayedWaitingCount} waiting appointment(s) paused</p>
                          </div>
                        </div>

                        {/* Attender Call & Same-Specialty Backup Row */}
                        <div className="grid md:grid-cols-2 gap-3 text-xs">
                          <div className="rounded-xl bg-[#F8FBFF] border border-[#D4E4F4] p-3 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-bold text-[#0F2942]">
                                Hospital Attender: {em.attenderName || 'On-Duty Ward Attender'}
                              </p>
                              <p className="text-slate-600">
                                Mobile: {em.attenderPhone || 'Desk intercom'} ·{' '}
                                {em.attenderCalledAt
                                  ? `Called at ${new Date(em.attenderCalledAt).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}`
                                  : 'Not yet called'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {attenderTel ? (
                                <a
                                  href={`tel:${attenderTel}`}
                                  onClick={() => void callEmergencyAttender(em.emergencyId)}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F2942] hover:bg-[#1E3A5F] text-white font-bold"
                                >
                                  <PhoneCall className="w-3.5 h-3.5" />
                                  Call Attender
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void callEmergencyAttender(em.emergencyId)}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F2942] text-white font-bold cursor-pointer"
                                >
                                  <PhoneCall className="w-3.5 h-3.5" />
                                  Call Attender
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#F8FBFF] border border-[#D4E4F4] p-3 space-y-1">
                            <p className="font-bold text-[#0F2942]">
                              Same-Specialty Colleagues ({leadDoc?.specialization || activeDoctor.specialization})
                            </p>
                            {backupList.length === 0 ? (
                              <p className="text-slate-500">
                                No other {leadDoc?.specialization || activeDoctor.specialization} colleagues registered at this hospital.
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {backupList.map((bd) => (
                                  <span
                                    key={bd.doctorId}
                                    className={`px-2 py-0.5 rounded-lg font-semibold ${
                                      bd.acceptedToAssist
                                        ? 'bg-emerald-600 text-white'
                                        : bd.isFreeNow
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : 'bg-slate-200 text-slate-700'
                                    }`}
                                  >
                                    {bd.fullName} ·{' '}
                                    {bd.acceptedToAssist
                                      ? 'Assisting'
                                      : bd.isFreeNow
                                        ? 'FREE NOW (Notified)'
                                        : 'In Consultation'}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Emergency Action Buttons */}
                        {isLeadOrAssisting && (
                          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => void sendStaffWaitNotice(em.emergencyId)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#0284C7] bg-white hover:bg-[#F0F7FF] text-[#0284C7] text-xs font-bold cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              Notify Waiting Patients to Wait
                            </button>
                            {em.status === 'waiting_triage' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void updateEmergencyStatus(em.emergencyId, 'in_treatment')
                                }
                                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                              >
                                Mark In Treatment
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void updateEmergencyStatus(em.emergencyId, 'resolved')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Resolve Emergency &amp; Resume Queue
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {activeDoctor.profileStatus !== 'approved' && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-center gap-3 text-sm text-amber-900">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span>
                Your doctor profile status is <strong>{activeDoctor.profileStatus}</strong>. Patients
                can only discover your profile once Admin approves your registration.
              </span>
            </div>
          )}

          {/* 1. DASHBOARD */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: "Today's Appointments", value: todayAppts.length },
                  { label: 'Upcoming', value: upcomingAppts.length },
                  { label: 'Completed', value: completedAppts.length },
                  { label: 'Cancelled', value: cancelledAppts.length },
                  { label: 'Available Slots', value: openSlots.length },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-white rounded-2xl border border-[#D4E4F4] p-5"
                  >
                    <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                    <p className="font-display font-extrabold text-3xl text-[#0F2942] mt-1 tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-3xl border border-[#D4E4F4] p-6">
                  <h2 className="font-display font-bold text-lg mb-4">
                    Monthly Appointment Overview (Attended vs Cancelled)
                  </h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E4F0FC" />
                        <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="Attended" fill="#0D9488" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Cancelled" fill="#DC2626" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-4">
                  <h2 className="font-display font-bold text-lg">Upcoming Patient Queue</h2>
                  {upcomingAppts.length === 0 ? (
                    <p className="text-sm text-slate-500">No upcoming bookings yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {upcomingAppts.slice(0, 4).map((a) => {
                        const pat = doctorData?.patients.find((p) => p.patientId === a.patientId);
                        return (
                          <div
                            key={a.appointmentId}
                            className="p-3.5 rounded-2xl bg-[#F8FBFF] border border-[#E4F0FC] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-sm truncate">
                                {pat?.fullName || a.patientId}
                              </p>
                              <p className="text-xs text-slate-600 font-mono-tabular">
                                {a.appointmentDate} · {a.appointmentTime} · {a.appointmentId}
                              </p>
                            </div>
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-lg capitalize ${
                                a.riskCategory === 'high'
                                  ? 'bg-rose-50 text-rose-700'
                                  : a.riskCategory === 'medium'
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {a.noShowProbability}% risk
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Regular vs New Patient Checkup Continuity Strip */}
              <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#0284C7]">
                    Patient Continuity Directory
                  </p>
                  <h2 className="font-display font-bold text-lg text-[#0F2942]">
                    {regularPatientsList.length} Regular Patients · {newPatientsList.length} New
                    Patients
                  </h2>
                  <p className="text-xs text-slate-600">
                    Review previous visit reports &amp; dates/times, update checkup findings for Admin
                    risk scoring, and queue next-visit reminders via Admin Portal.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSection('patients')}
                  className="px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
                >
                  Open Regular &amp; New Patients
                </button>
              </div>
            </div>
          )}

          {/* 2. MY PROFILE */}
          {section === 'profile' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await updateDoctor(activeDoctor.doctorId, profileEdit);
              }}
              className="bg-white rounded-3xl border border-[#D4E4F4] p-6 sm:p-8 space-y-5"
            >
              <div className="flex items-center gap-4">
                <DoctorAvatar doctor={activeDoctor} size="lg" />
                <div>
                  <h2 className="font-display font-bold text-2xl">{activeDoctor.fullName}</h2>
                  <p className="text-sm text-slate-600">
                    {activeDoctor.doctorId} · {activeDoctor.specialization}
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">Full Name</label>
                  <input
                    type="text"
                    value={profileEdit.fullName ?? activeDoctor.fullName}
                    onChange={(e) => setProfileEdit({ ...profileEdit, fullName: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Email</label>
                  <input
                    type="email"
                    value={profileEdit.email ?? activeDoctor.email}
                    onChange={(e) => setProfileEdit({ ...profileEdit, email: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Phone</label>
                  <input
                    type="tel"
                    value={profileEdit.phone ?? activeDoctor.phone}
                    onChange={(e) => setProfileEdit({ ...profileEdit, phone: e.target.value })}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Consultation Fee (₹)</label>
                  <input
                    type="number"
                    value={profileEdit.consultationFee ?? activeDoctor.consultationFee ?? 350}
                    onChange={(e) =>
                      setProfileEdit({ ...profileEdit, consultationFee: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Qualifications</label>
                  <input
                    type="text"
                    value={profileEdit.qualifications ?? activeDoctor.qualifications}
                    onChange={(e) =>
                      setProfileEdit({ ...profileEdit, qualifications: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-[#0D9488] text-white font-bold text-sm cursor-pointer"
              >
                Save Profile Details
              </button>
            </form>
          )}

          {/* 3. PROFESSIONAL VERIFICATION */}
          {section === 'verification' && (
            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="font-display font-bold text-2xl">
                  Professional & Experience Verification
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Experience badges are issued solely by platform administrators after reviewing
                  registration dates and submitted documents.
                </p>
              </div>

              {/* 4 Required Separate Experience Fields */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-[#F8FBFF] border border-[#E4F0FC]">
                  <p className="text-xs text-slate-500">Declared Experience</p>
                  <p className="font-display font-bold text-2xl text-[#0F2942] mt-1 tabular-nums">
                    {activeDoctor.declaredExperience} yrs
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#F8FBFF] border border-[#E4F0FC]">
                  <p className="text-xs text-slate-500">Calculated Post-Qualification</p>
                  <p className="font-display font-bold text-2xl text-[#0284C7] mt-1 tabular-nums">
                    {activeDoctor.calculatedExperience} yrs
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Since Reg. {activeDoctor.registrationYear}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#F8FBFF] border border-[#E4F0FC]">
                  <p className="text-xs text-slate-500">Verified Experience Status</p>
                  <p
                    className={`font-display font-bold text-lg mt-1 flex items-center gap-1.5 ${
                      activeDoctor.verificationStatus === 'verified'
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    <ShieldCheck className="w-5 h-5" />
                    {activeDoctor.verificationStatus === 'verified'
                      ? `Verified (${activeDoctor.verifiedExperience} yrs)`
                      : activeDoctor.verificationStatus.toUpperCase()}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#F8FBFF] border border-[#E4F0FC]">
                  <p className="text-xs text-slate-500">Verification Date</p>
                  <p className="font-mono-tabular font-bold text-lg text-[#0F2942] mt-1">
                    {activeDoctor.verificationDate || 'Pending Review'}
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-sm border-t border-[#E4F0FC] pt-5">
                <div>
                  <p className="text-xs text-slate-500">Registration Number & Authority</p>
                  <p className="font-mono-tabular font-semibold">
                    {activeDoctor.medicalRegistrationNumber}
                  </p>
                  <p className="text-xs text-slate-600">{activeDoctor.registrationAuthority}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">College & Graduation Year</p>
                  <p className="font-semibold">
                    {activeDoctor.college} ({activeDoctor.graduationYear})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Certifications & Awards</p>
                  <p>{activeDoctor.certifications.join(', ') || 'None'}</p>
                  {activeDoctor.awards && (
                    <p className="text-xs text-[#0D9488] flex items-center gap-1 mt-1">
                      <Award className="w-3.5 h-3.5" />
                      {activeDoctor.awards}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-slate-500">Supporting Documents Submitted</p>
                  <ul className="list-disc pl-4 text-xs text-slate-700 mt-1">
                    {activeDoctor.supportingDocuments.map((doc) => (
                      <li key={doc}>{doc}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* 4. HOSPITAL DETAILS */}
          {section === 'hospital' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-2">
                <p className="text-xs font-bold text-[#0D9488]">Current Approved Workplace</p>
                <h2 className="font-display font-bold text-2xl">{doctorHospital?.hospitalName}</h2>
                <p className="text-sm text-slate-600">{doctorHospital?.fullAddress}</p>
                <p className="text-xs text-slate-500">
                  Timings: {activeDoctor.consultationTimings} · Working Days:{' '}
                  {activeDoctor.workingDays.join(', ')} · Duration:{' '}
                  {activeDoctor.appointmentDuration} mins
                </p>
              </div>

              {activeDoctor.pendingHospitalChange && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                  <strong>Pending Admin Approval:</strong> Workplace update to{' '}
                  {activeDoctor.pendingHospitalChange.hospitalName} (
                  {activeDoctor.pendingHospitalChange.district}) submitted on{' '}
                  {activeDoctor.pendingHospitalChange.requestedAt.slice(0, 10)}. Patient listings
                  update after Admin approves.
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await submitHospitalChange(activeDoctor.doctorId, hospChangeForm);
                }}
                className="bg-white rounded-3xl border border-[#D4E4F4] p-6 sm:p-8 space-y-4"
              >
                <h3 className="font-display font-bold text-lg">
                  Update Current Hospital / Clinic (Requires Admin Approval)
                </h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <input
                    required
                    type="text"
                    placeholder="Hospital or Clinic Name"
                    value={hospChangeForm.hospitalName}
                    onChange={(e) =>
                      setHospChangeForm({ ...hospChangeForm, hospitalName: e.target.value })
                    }
                    className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    required
                    type="text"
                    placeholder="State (e.g. Andhra Pradesh)"
                    value={hospChangeForm.state}
                    onChange={(e) =>
                      setHospChangeForm({ ...hospChangeForm, state: e.target.value })
                    }
                    className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    required
                    type="text"
                    placeholder="District (e.g. Kurnool)"
                    value={hospChangeForm.district}
                    onChange={(e) =>
                      setHospChangeForm({ ...hospChangeForm, district: e.target.value })
                    }
                    className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    required
                    type="text"
                    placeholder="Town or Village"
                    value={hospChangeForm.town}
                    onChange={(e) =>
                      setHospChangeForm({ ...hospChangeForm, town: e.target.value })
                    }
                    className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    required
                    type="text"
                    placeholder="Complete Hospital Address"
                    value={hospChangeForm.fullAddress}
                    onChange={(e) =>
                      setHospChangeForm({ ...hospChangeForm, fullAddress: e.target.value })
                    }
                    className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm sm:col-span-2"
                  />
                  <input
                    type="text"
                    placeholder="Postal Code"
                    value={hospChangeForm.postalCode}
                    onChange={(e) =>
                      setHospChangeForm({ ...hospChangeForm, postalCode: e.target.value })
                    }
                    className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Google Maps URL (Optional)"
                    value={hospChangeForm.mapsUrl}
                    onChange={(e) =>
                      setHospChangeForm({ ...hospChangeForm, mapsUrl: e.target.value })
                    }
                    className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Consultation Timings (e.g. 09:00 AM - 01:00 PM)"
                    value={hospChangeForm.consultationTimings}
                    onChange={(e) =>
                      setHospChangeForm({
                        ...hospChangeForm,
                        consultationTimings: e.target.value,
                      })
                    }
                    className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Appointment Duration (mins)"
                    value={hospChangeForm.appointmentDuration}
                    onChange={(e) =>
                      setHospChangeForm({
                        ...hospChangeForm,
                        appointmentDuration: Number(e.target.value),
                      })
                    }
                    className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 rounded-xl bg-[#0284C7] text-white font-bold text-sm cursor-pointer"
                >
                  Submit Hospital Update for Admin Approval
                </button>
              </form>
            </div>
          )}

          {/* 5. APPOINTMENT SCHEDULE */}
          {section === 'schedule' && (
            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-5">
              <h2 className="font-display font-bold text-xl">Daily Slot Calendar</h2>
              <div className="space-y-4">
                {Array.from(new Set(doctorSlots.map((s) => s.date))).map((date) => {
                  const daySlots = doctorSlots.filter((s) => s.date === date);
                  return (
                    <div key={date} className="space-y-2">
                      <p className="font-mono-tabular font-bold text-sm text-[#0284C7]">{date}</p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                        {daySlots.map((s) => (
                          <div
                            key={s.slotId}
                            className={`p-3 rounded-xl border text-xs font-mono-tabular ${
                              s.availabilityStatus === 'booked'
                                ? 'bg-[#E4F0FC] border-[#0284C7] text-[#0F2942]'
                                : s.availabilityStatus === 'blocked'
                                ? 'bg-slate-100 border-slate-200 text-slate-400'
                                : 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F2942]'
                            }`}
                          >
                            <p className="font-bold">
                              {s.startTime} - {s.endTime}
                            </p>
                            <p className="font-sans capitalize mt-0.5">
                              {s.availabilityStatus === 'booked'
                                ? `Booked (${s.appointmentId})`
                                : s.availabilityStatus}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. PATIENT APPOINTMENTS */}
          {section === 'appointments' && (
            <div className="bg-white rounded-3xl border border-[#D4E4F4] overflow-hidden">
              <div className="p-6 border-b border-[#E4F0FC]">
                <h2 className="font-display font-bold text-xl">
                  Patient Appointments ({doctorAppointments.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F8FBFF] border-b border-[#E4F0FC] text-xs text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Appt ID</th>
                      <th className="px-5 py-3">Patient</th>
                      <th className="px-5 py-3">Date & Time</th>
                      <th className="px-5 py-3">Reason</th>
                      <th className="px-5 py-3">No-Show Est.</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4F0FC]">
                    {doctorAppointments.map((appt) => {
                      const pat = doctorData?.patients.find((p) => p.patientId === appt.patientId);
                      const isRegular =
                        appt.visitType === 'regular' ||
                        regularPatientsList.some((r) => r.patient.patientId === appt.patientId);
                      return (
                        <tr key={appt.appointmentId}>
                          <td className="px-5 py-3.5 font-mono-tabular font-bold">
                            {appt.appointmentId}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-semibold">{pat?.fullName || appt.patientId}</p>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                  isRegular
                                    ? 'bg-[#CCFBF1] text-[#0F766E]'
                                    : 'bg-[#E4F0FC] text-[#0284C7]'
                                }`}
                              >
                                {isRegular ? 'Regular Patient' : 'New Patient'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">{pat?.phone}</p>
                          </td>
                          <td className="px-5 py-3.5 font-mono-tabular">
                            {appt.appointmentDate} · {appt.appointmentTime}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-600 max-w-xs">
                            <p>{appt.reasonForVisit || 'General Consultation'}</p>
                            {appt.visitReport && (
                              <p className="text-[11px] font-semibold text-[#0D9488] mt-0.5">
                                Report: {appt.visitReport.reportTitle}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3.5 font-mono-tabular">
                            {appt.noShowProbability}% ({appt.riskCategory})
                          </td>
                          <td className="px-5 py-3.5 capitalize font-semibold">
                            {appt.attendanceStatus.replace('_', ' ')}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => openReportEditor(appt)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F2942] text-white text-xs font-semibold cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                {appt.visitReport ? 'Edit Report' : 'Add Report'}
                              </button>
                              {appt.attendanceStatus === 'upcoming' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateAppointment(appt.appointmentId, {
                                        attendanceStatus: 'attended',
                                      })
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Attended
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateAppointment(appt.appointmentId, {
                                        attendanceStatus: 'no_show',
                                      })
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                                  >
                                    No-Show
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateAppointment(appt.appointmentId, {
                                        bookingStatus: 'cancelled',
                                        attendanceStatus: 'cancelled',
                                      })
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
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
          )}

          {/* 6B. REGULAR & NEW PATIENTS DIRECTORY WITH REPORTS & NEXT-VISIT REMINDERS */}
          {section === 'patients' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display font-bold text-xl text-[#0F2942]">
                    Regular &amp; New Patients Directory
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Updated automatically when patients visit or book checkups at{' '}
                    <strong>{doctorHospital?.hospitalName || 'your hospital'}</strong>. Reports feed
                    Admin risk calculation, and follow-up reminders are sent through the Admin
                    Portal.
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPatientListTab('regular')}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                      patientListTab === 'regular'
                        ? 'bg-[#0D9488] text-white'
                        : 'bg-[#F0F7FF] text-[#0F2942] border border-[#BFD9F2]'
                    }`}
                  >
                    Regular Patients ({regularPatientsList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPatientListTab('new')}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                      patientListTab === 'new'
                        ? 'bg-[#0284C7] text-white'
                        : 'bg-[#F0F7FF] text-[#0F2942] border border-[#BFD9F2]'
                    }`}
                  >
                    New Patients ({newPatientsList.length})
                  </button>
                </div>
              </div>

              {(patientListTab === 'regular' ? regularPatientsList : newPatientsList).length ===
              0 ? (
                <div className="bg-white rounded-3xl border border-[#D4E4F4] p-8 text-center text-sm text-slate-500">
                  No {patientListTab === 'regular' ? 'regular checkup' : 'new'} patients recorded in
                  your list yet.
                </div>
              ) : (
                <div className="space-y-5">
                  {(patientListTab === 'regular' ? regularPatientsList : newPatientsList).map(
                    ({ patient, visits, reportVisits, isRegular, ownEditableAppt, patientFollowUps }) => {
                      const latestReportVisit = reportVisits[0];
                      return (
                        <div
                          key={patient.patientId}
                          className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-4 shadow-sm"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4F0FC] pb-4">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-display font-bold text-xl text-[#0F2942]">
                                  {patient.fullName}
                                </h3>
                                <span
                                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg ${
                                    isRegular
                                      ? 'bg-[#CCFBF1] text-[#0F766E]'
                                      : 'bg-[#E4F0FC] text-[#0284C7]'
                                  }`}
                                >
                                  {isRegular ? 'Regular Checkup Patient' : 'New Patient'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 font-mono-tabular mt-1">
                                {patient.patientId} · {patient.phone}
                                {patient.age ? ` · Age ${patient.age}` : ''} · {visits.length}{' '}
                                visit(s) recorded · {reportVisits.length} report(s)
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              {ownEditableAppt && (
                                <button
                                  type="button"
                                  onClick={() => openReportEditor(ownEditableAppt)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F2942] text-white text-xs font-bold cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  {ownEditableAppt.visitReport
                                    ? 'Update Visit Report'
                                    : 'Record Visit Report'}
                                </button>
                              )}
                              {isRegular && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextD = new Date();
                                    nextD.setDate(nextD.getDate() + 3);
                                    const suggested =
                                      latestReportVisit?.visitReport?.recommendedNextVisitDate ||
                                      nextD.toISOString().slice(0, 10);
                                    const summary = latestReportVisit?.visitReport
                                      ? `${latestReportVisit.visitReport.reportTitle} (${latestReportVisit.appointmentDate})`
                                      : 'Regular follow-up checkup';
                                    setReminderTarget({
                                      patientId: patient.patientId,
                                      patientName: patient.fullName,
                                      sourceAppointmentId: latestReportVisit?.appointmentId || visits[0]?.appointmentId,
                                      reportSummary: summary,
                                    });
                                    setReminderDate(suggested);
                                    setReminderMsg(
                                      `Namaste ${patient.fullName}, please visit ${
                                        doctorHospital?.hospitalName || 'our clinic'
                                      } for your regular follow-up checkup around ${suggested} and carry your previous visit report.`
                                    );
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  Send Next-Visit Reminder (via Admin)
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Visit History Dates/Times & Visit Reports */}
                          <div className="space-y-2.5">
                            <p className="text-xs font-bold text-[#0F2942]">
                              Visit Timeline &amp; Previous Reports ({visits.length})
                            </p>
                            <div className="grid md:grid-cols-2 gap-3">
                              {visits.map((v) => {
                                const vDoc =
                                  v.doctorId === activeDoctor.doctorId
                                    ? activeDoctor.fullName
                                    : `Hospital Specialist (${v.doctorId})`;
                                return (
                                  <div
                                    key={v.appointmentId}
                                    className="rounded-2xl border border-[#E4F0FC] bg-[#F8FBFF] p-4 space-y-2 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-mono-tabular font-bold text-[#0284C7]">
                                        {v.appointmentDate} · {v.appointmentTime} ({v.appointmentId})
                                      </span>
                                      <span className="capitalize font-bold text-slate-700">
                                        {v.attendanceStatus.replace('_', ' ')}
                                      </span>
                                    </div>
                                    <p className="text-slate-600">
                                      <strong>Doctor:</strong> {vDoc} ·{' '}
                                      {v.reasonForVisit || 'Consultation'}
                                    </p>

                                    {v.visitReport ? (
                                      <div className="rounded-xl bg-white border border-[#BFD9F2] p-3 space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                          <p className="font-bold text-[#0F2942]">
                                            {v.visitReport.reportTitle}
                                          </p>
                                          <span
                                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                              v.visitReport.reportRiskSignal === 'stable_adherent'
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : v.visitReport.reportRiskSignal ===
                                                  'needs_monitoring'
                                                ? 'bg-amber-100 text-amber-800'
                                                : 'bg-rose-100 text-rose-800'
                                            }`}
                                          >
                                            {v.visitReport.reportRiskSignal.replace(/_/g, ' ')}
                                          </span>
                                        </div>
                                        {v.visitReport.vitalsSummary && (
                                          <p className="font-mono-tabular text-[11px] text-[#0284C7]">
                                            Vitals: {v.visitReport.vitalsSummary}
                                          </p>
                                        )}
                                        <p className="text-slate-700">{v.visitReport.findings}</p>
                                        {v.visitReport.recommendedNextVisitDate && (
                                          <p className="text-[11px] font-semibold text-[#0D9488]">
                                            Recommended Next Visit:{' '}
                                            <span className="font-mono-tabular">
                                              {v.visitReport.recommendedNextVisitDate}
                                            </span>
                                          </p>
                                        )}
                                        {v.doctorId === activeDoctor.doctorId && (
                                          <button
                                            type="button"
                                            onClick={() => openReportEditor(v)}
                                            className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer pt-1"
                                          >
                                            Edit Report Details
                                          </button>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex items-center justify-between pt-1">
                                        <span className="text-slate-400 italic">
                                          No visit report recorded yet
                                        </span>
                                        {v.doctorId === activeDoctor.doctorId && (
                                          <button
                                            type="button"
                                            onClick={() => openReportEditor(v)}
                                            className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                                          >
                                            + Add Report
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Next-Visit Follow-up Reminders Queued/Sent for this Patient */}
                          {patientFollowUps.length > 0 && (
                            <div className="rounded-2xl border border-[#BFD9F2] bg-[#F0F7FF] p-4 space-y-2 text-xs">
                              <p className="font-bold text-[#0F2942]">
                                Doctor Next-Visit Reminders (Dispatched via Admin Portal)
                              </p>
                              {patientFollowUps.map((rem) => (
                                <div
                                  key={rem.reminderId}
                                  className="rounded-xl bg-white border border-[#D4E4F4] p-3 flex flex-wrap items-center justify-between gap-2"
                                >
                                  <div className="space-y-0.5">
                                    <p className="font-semibold text-[#0F2942]">
                                      Next Visit:{' '}
                                      <span className="font-mono-tabular text-[#0284C7]">
                                        {rem.suggestedNextDate}
                                      </span>{' '}
                                      · {rem.reportSummary}
                                    </p>
                                    <p className="text-slate-600">{rem.message}</p>
                                  </div>
                                  <span
                                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                                      rem.status === 'sent_by_admin'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {rem.status === 'sent_by_admin'
                                      ? 'Sent by Admin to Patient'
                                      : 'Pending Admin Dispatch'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    }
                  )}
                </div>
              )}
            </div>
          )}

          {/* 7. AVAILABILITY MANAGEMENT */}
          {section === 'availability' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-4">
                <h2 className="font-display font-bold text-xl">Generate Appointment Slots</h2>
                <div className="grid sm:grid-cols-4 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-bold mb-1">Date</label>
                    <input
                      type="date"
                      value={slotDate}
                      onChange={(e) => setSlotDate(e.target.value)}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Start Hour (24h)</label>
                    <input
                      type="number"
                      min={6}
                      max={20}
                      value={slotStartHour}
                      onChange={(e) => setSlotStartHour(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">End Hour (24h)</label>
                    <input
                      type="number"
                      min={7}
                      max={22}
                      value={slotEndHour}
                      onChange={(e) => setSlotEndHour(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Duration (mins)</label>
                    <select
                      value={slotDuration}
                      onChange={(e) => setSlotDuration(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                    >
                      <option value={15}>15 mins</option>
                      <option value={20}>20 mins</option>
                      <option value={30}>30 mins</option>
                      <option value={45}>45 mins</option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    generateSlots({
                      doctorId: activeDoctor.doctorId,
                      date: slotDate,
                      startHour: slotStartHour,
                      endHour: slotEndHour,
                      durationMinutes: slotDuration,
                    })
                  }
                  className="px-6 py-3 rounded-xl bg-[#0D9488] text-white font-bold text-sm cursor-pointer"
                >
                  Generate Available Slots
                </button>
              </div>

              <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-4">
                <h3 className="font-display font-bold text-lg">
                  Manage Individual Slots for {slotDate}
                </h3>
                <p className="text-xs text-slate-600">
                  Click any open slot to mark it unavailable (blocked), or unblock a blocked slot.
                  Booked slots are locked to prevent double-booking conflicts.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {doctorSlots
                    .filter((s) => s.date === slotDate)
                    .map((s) => (
                      <button
                        key={s.slotId}
                        type="button"
                        disabled={s.availabilityStatus === 'booked'}
                        onClick={() =>
                          toggleSlot(
                            s.slotId,
                            s.availabilityStatus === 'available' ? 'blocked' : 'available'
                          )
                        }
                        className={`p-3.5 rounded-2xl border text-left text-xs font-mono-tabular transition-colors ${
                          s.availabilityStatus === 'booked'
                            ? 'bg-[#E4F0FC] border-[#0284C7] text-[#0F2942] cursor-not-allowed'
                            : s.availabilityStatus === 'blocked'
                            ? 'bg-slate-100 border-slate-300 text-slate-500 cursor-pointer'
                            : 'bg-[#F0FDFA] border-[#0D9488] text-[#0F2942] cursor-pointer'
                        }`}
                      >
                        <p className="font-bold">
                          {s.startTime} - {s.endTime}
                        </p>
                        <p className="font-sans mt-0.5 capitalize font-semibold">
                          {s.availabilityStatus === 'booked'
                            ? `Booked (${s.appointmentId})`
                            : s.availabilityStatus === 'blocked'
                            ? 'Blocked (Tap to open)'
                            : 'Available (Tap to block)'}
                        </p>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* 8. APPOINTMENT HISTORY */}
          {section === 'history' && (
            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-4">
              <h2 className="font-display font-bold text-xl">Completed & Past Appointments</h2>
              <div className="space-y-2.5">
                {doctorAppointments
                  .filter((a) => a.attendanceStatus !== 'upcoming')
                  .map((a) => {
                    const pat = doctorData?.patients.find((p) => p.patientId === a.patientId);
                    return (
                      <div
                        key={a.appointmentId}
                        className="p-4 rounded-2xl bg-[#F8FBFF] border border-[#E4F0FC] flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <div>
                          <span className="font-mono-tabular font-bold text-[#0284C7] mr-2">
                            {a.appointmentId}
                          </span>
                          <span className="font-semibold">{pat?.fullName || a.patientId}</span>
                          <span className="text-slate-500 ml-2">
                            · {a.appointmentDate} {a.appointmentTime}
                          </span>
                        </div>
                        <span className="capitalize font-bold">
                          {a.attendanceStatus.replace('_', ' ')}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* 9. NO-SHOW ANALYTICS */}
          {section === 'analytics' && (
            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-5">
              <div>
                <h2 className="font-display font-bold text-xl">
                  Doctor No-Show Risk Summary (Simulated PS-15 Estimates)
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Simulated estimates help prioritize reminder outreach without denying care.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <p className="text-xs text-emerald-800">Low Risk</p>
                  <p className="font-display font-bold text-2xl text-emerald-900 tabular-nums">
                    {doctorAppointments.filter((a) => a.riskCategory === 'low').length}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                  <p className="text-xs text-amber-800">Medium Risk</p>
                  <p className="font-display font-bold text-2xl text-amber-900 tabular-nums">
                    {doctorAppointments.filter((a) => a.riskCategory === 'medium').length}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200">
                  <p className="text-xs text-rose-800">High Risk</p>
                  <p className="font-display font-bold text-2xl text-rose-900 tabular-nums">
                    {doctorAppointments.filter((a) => a.riskCategory === 'high').length}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 10. SETTINGS */}
          {section === 'settings' && (
            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-4">
              <h2 className="font-display font-bold text-xl">Consultation Preferences</h2>
              <div>
                <p className="text-xs font-bold mb-2">Working Days</p>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => {
                    const active = activeDoctor.workingDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? activeDoctor.workingDays.filter((d) => d !== day)
                            : [...activeDoctor.workingDays, day];
                          updateDoctor(activeDoctor.doctorId, { workingDays: next });
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-[#0D9488] text-white'
                            : 'bg-[#F0F7FF] text-[#0F2942] border border-[#BFD9F2]'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={() => notify('info', 'Preferences Synced', 'Doctor working days saved.')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E4F0FC] text-[#0F2942] text-xs font-bold cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                Verify Active Session
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Add / Edit Visit Report Modal */}
      {reportModalAppt && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2942]/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingReport(true);
              const ok = await saveVisitReport(reportModalAppt.appointmentId, {
                reportTitle: reportForm.reportTitle,
                vitalsSummary: reportForm.vitalsSummary,
                findings: reportForm.findings,
                reportRiskSignal: reportForm.reportRiskSignal,
                recommendedNextVisitDate: reportForm.recommendedNextVisitDate || undefined,
                doctorNotes: reportForm.doctorNotes,
                markAttended: reportForm.markAttended,
              });
              setSavingReport(false);
              if (ok) setReportModalAppt(null);
            }}
            className="bg-white rounded-3xl border border-[#D4E4F4] shadow-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-[#0284C7]">
                  Visit Report · {reportModalAppt.appointmentId} ({reportModalAppt.appointmentDate}{' '}
                  {reportModalAppt.appointmentTime})
                </p>
                <h3 className="font-display font-bold text-xl text-[#0F2942]">
                  {doctorData?.patients.find((p) => p.patientId === reportModalAppt.patientId)
                    ?.fullName || reportModalAppt.patientId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReportModalAppt(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#0F2942] mb-1">Report Title *</label>
                <input
                  required
                  type="text"
                  value={reportForm.reportTitle}
                  onChange={(e) => setReportForm({ ...reportForm, reportTitle: e.target.value })}
                  className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0F2942] mb-1">
                  Vitals / Test Summary (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., BP 130/82 mmHg · Hb 12.1 g/dL · ECG Normal"
                  value={reportForm.vitalsSummary}
                  onChange={(e) => setReportForm({ ...reportForm, vitalsSummary: e.target.value })}
                  className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0F2942] mb-1">
                  Clinical Findings &amp; Checkup Summary *
                </label>
                <textarea
                  required
                  rows={3}
                  value={reportForm.findings}
                  onChange={(e) => setReportForm({ ...reportForm, findings: e.target.value })}
                  className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0F2942] mb-1">
                    Report Risk Signal (Used by Admin Risk Engine)
                  </label>
                  <select
                    value={reportForm.reportRiskSignal}
                    onChange={(e) =>
                      setReportForm({
                        ...reportForm,
                        reportRiskSignal: e.target.value as ReportRiskSignal,
                      })
                    }
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-xs font-semibold"
                  >
                    <option value="stable_adherent">Stable &amp; Adherent (-8% risk)</option>
                    <option value="needs_monitoring">Needs Close Monitoring (+8% risk)</option>
                    <option value="missed_medication_or_follow_up">
                      Missed Meds / Follow-Up (+14% risk)
                    </option>
                    <option value="missed_lab_or_unstable">
                      Missed Lab / Unstable Vitals (+18% risk)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#0F2942] mb-1">
                    Recommended Next Visit Date
                  </label>
                  <input
                    type="date"
                    value={reportForm.recommendedNextVisitDate}
                    onChange={(e) =>
                      setReportForm({ ...reportForm, recommendedNextVisitDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {reportModalAppt.attendanceStatus === 'upcoming' && (
                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reportForm.markAttended}
                    onChange={(e) =>
                      setReportForm({ ...reportForm, markAttended: e.target.checked })
                    }
                  />
                  <span className="font-semibold text-[#0F2942]">
                    Mark this appointment as Attended when saving report
                  </span>
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReportModalAppt(null)}
                className="px-4 py-2 rounded-xl border border-[#BFD9F2] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingReport}
                className="px-5 py-2.5 rounded-xl bg-[#0D9488] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {savingReport ? 'Saving...' : 'Save Report & Recalculate Admin Risk'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Queue Doctor Next-Visit Reminder for Admin Dispatch Modal */}
      {reminderTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2942]/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSendingReminder(true);
              const ok = await sendDoctorFollowUpReminder({
                patientId: reminderTarget.patientId,
                sourceAppointmentId: reminderTarget.sourceAppointmentId,
                reportSummary: reminderTarget.reportSummary,
                suggestedNextDate: reminderDate,
                message: reminderMsg,
              });
              setSendingReminder(false);
              if (ok) setReminderTarget(null);
            }}
            className="bg-white rounded-3xl border border-[#D4E4F4] shadow-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#0D9488]">
                  Regular Patient Next-Visit Reminder (Sent via Admin Portal)
                </p>
                <h3 className="font-display font-bold text-lg text-[#0F2942]">
                  {reminderTarget.patientName} ({reminderTarget.patientId})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReminderTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F0F7FF] border border-[#BFD9F2] p-3 text-xs text-[#0F2942]">
              <strong>Linked Report:</strong> {reminderTarget.reportSummary}
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Suggested Next Checkup Date *</label>
              <input
                required
                type="date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
                className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">
                Doctor Message for Patient *
              </label>
              <textarea
                required
                rows={3}
                value={reminderMsg}
                onChange={(e) => setReminderMsg(e.target.value)}
                className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReminderTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#BFD9F2] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sendingReminder}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0D9488] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingReminder ? 'Queuing...' : 'Queue Reminder for Admin to Send'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Big Entrance Emergency Alert Modal (Registered or Unregistered Walk-In) */}
      {showEmergencyModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2942]/65 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setEmSubmitting(true);
              const created = await triggerEmergencyAlert({
                doctorId: activeDoctor.doctorId,
                isRegistered: emIsRegistered,
                patientId: emIsRegistered ? emPatientId : undefined,
                patientName: emIsRegistered
                  ? (doctorData?.patients || []).find((p) => p.patientId === emPatientId)
                      ?.fullName || 'Registered Patient'
                  : emPatientName,
                patientPhone: emIsRegistered ? undefined : emPatientPhone,
                age: !emIsRegistered && emAge ? Number(emAge) : undefined,
                symptoms: emSymptoms,
                severity: emSeverity,
                emergencyRiskScore: emRiskScore,
              });
              setEmSubmitting(false);
              if (created) setShowEmergencyModal(false);
            }}
            className="bg-white rounded-3xl border-2 border-rose-300 shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-rose-700">
                  <Siren className="w-4 h-4" />
                  Emergency Triage Broadcast
                </div>
                <h3 className="font-display font-extrabold text-xl text-[#0F2942]">
                  Alert Admin, Staff, Attender &amp; Waiting Patients
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEmergencyModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-[#F8FBFF] p-1.5 rounded-2xl border border-[#D4E4F4]">
              <button
                type="button"
                onClick={() => setEmIsRegistered(false)}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  !emIsRegistered
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                Unregistered Walk-In
              </button>
              <button
                type="button"
                onClick={() => setEmIsRegistered(true)}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  emIsRegistered
                    ? 'bg-[#0F2942] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Users className="w-4 h-4" />
                Registered Patient
              </button>
            </div>

            {emIsRegistered ? (
              <div>
                <label className="block text-xs font-bold text-[#0F2942] mb-1">
                  Select Registered Patient *
                </label>
                <select
                  required
                  value={emPatientId}
                  onChange={(e) => setEmPatientId(e.target.value)}
                  className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm"
                >
                  <option value="">Choose patient...</option>
                  {(doctorData?.patients || []).map((pat) => (
                    <option key={pat.patientId} value={pat.patientId}>
                      {pat.fullName} ({pat.patientId} · {pat.phone})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#0F2942] mb-1">
                    Walk-In Patient Name *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g., Ramesh Walk-In"
                    value={emPatientName}
                    onChange={(e) => setEmPatientName(e.target.value)}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F2942] mb-1">
                    Age (Optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    placeholder="58"
                    value={emAge}
                    onChange={(e) => setEmAge(e.target.value)}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold text-[#0F2942] mb-1">
                    Emergency Contact / Attender Phone (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="+91 98480 00000"
                    value={emPatientPhone}
                    onChange={(e) => setEmPatientPhone(e.target.value)}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0F2942] mb-1">
                  Emergency Severity *
                </label>
                <select
                  value={emSeverity}
                  onChange={(e) => {
                    const sev = e.target.value as EmergencySeverity;
                    setEmSeverity(sev);
                    setEmRiskScore(sev === 'critical' ? 94 : sev === 'high' ? 80 : 65);
                  }}
                  className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2.5 text-sm font-semibold"
                >
                  <option value="critical">Critical — Life / Vital Threat</option>
                  <option value="high">High — Acute Severe Distress</option>
                  <option value="urgent">Urgent — Priority Intervention</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2942] mb-1">
                  Clinical Triage Risk Score (1–100) *
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  max={100}
                  value={emRiskScore}
                  onChange={(e) =>
                    setEmRiskScore(Math.max(1, Math.min(100, Number(e.target.value) || 50)))
                  }
                  className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm font-bold text-rose-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F2942] mb-1">
                Emergency Condition &amp; Symptoms *
              </label>
              <textarea
                required
                rows={3}
                placeholder="e.g., Sudden acute chest pain, diaphoresis, SpO2 88%, requires immediate ECG & stabilization."
                value={emSymptoms}
                onChange={(e) => setEmSymptoms(e.target.value)}
                className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3 py-2 text-sm"
              />
            </div>

            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900 space-y-1">
              <p className="font-bold">What happens on submit:</p>
              <p>
                • Admin &amp; hospital staff receive an urgent emergency dispatch banner.
                <br />• Your waiting patients today are notified to wait while you treat this
                emergency first (without exposing this patient&apos;s identity).
                <br />• Free same-specialty doctors ({activeDoctor.specialization}) at{' '}
                {doctorHospital?.hospitalName || 'your hospital'} are automatically alerted.
                <br />• Highest risk score is placed <strong>#1 Treat First</strong> even if
                unregistered.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowEmergencyModal(false)}
                className="px-4 py-2.5 rounded-xl border border-[#BFD9F2] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={emSubmitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                <AlertOctagon className="w-4 h-4" />
                {emSubmitting ? 'Broadcasting Alert...' : 'Broadcast Emergency Alert Now'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
