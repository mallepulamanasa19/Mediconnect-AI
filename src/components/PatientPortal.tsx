import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  Building2,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  FileCheck2,
  FileText,
  Globe,
  HelpCircle,
  Home,
  Info,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Mic,
  MicOff,
  Phone,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Stethoscope,
  User,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import { useMediConnect } from '../context/MediConnectContext.tsx';
import { useMediVoice } from '../hooks/useMediVoice.ts';
import { LANGUAGE_META, PATIENT_COPY } from '../i18n/translations.ts';
import type {
  Appointment,
  Doctor,
  Hospital,
  LanguageCode,
  PatientRiskProfile,
  SpecialtyRecommendation,
  VisitType,
} from '../types.ts';
import { DoctorAvatar, HospitalLocationModal, MediConnectLogo } from './SharedUI.tsx';
import { FloatingMediVoice } from './FloatingMediVoice.tsx';

type PatientTab =
  | 'guided'
  | 'find_doctor'
  | 'voice'
  | 'appointments'
  | 'hospitals'
  | 'profile'
  | 'help';

const CORE_MEDICAL_SPECIALTIES = [
  'Allergist / Immunologist',
  'Cardiologist',
  'Dentist / Dental Specialist',
  'Dermatologist',
  'Dietitian / Nutritionist',
  'Emergency Medicine Specialist',
  'Endocrinologist',
  'ENT Specialist',
  'Gastroenterologist',
  'General Physician',
  'General Surgeon',
  'Geriatrician',
  'Gynecologist',
  'Hematologist',
  'Hepatologist',
  'Infectious Disease Specialist',
  'Nephrologist',
  'Neurologist',
  'Neurosurgeon',
  'Obstetrician',
  'Oncologist',
  'Ophthalmologist',
  'Orthopedist',
  'Pain Management Specialist',
  'Pediatrician',
  'Physiotherapist',
  'Psychiatrist',
  'Psychologist',
  'Pulmonologist',
  'Rheumatologist',
  'Sleep Medicine Specialist',
  'Urologist',
  'Vascular Surgeon',
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function addMinutesToTime(hhmm: string, mins: number): string {
  const [hStr, mStr] = (hhmm || '09:00').split(':');
  const total = (Number(hStr) || 9) * 60 + (Number(mStr) || 0) + mins;
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const PatientPortal: React.FC = () => {
  const {
    patientData,
    patientUser,
    patientWorkspaces,
    patientUnlocked,
    fetchPatientWorkspaces,
    claimPatientAccount,
    registerPatientAccount,
    loginPatientAccount,
    logoutPatient,
    language,
    setLanguage,
    notify,
    recommendSpecialty,
    bookAppointment,
    updateAppointment,
    updateArrivalStatus,
    updatePatient,
    markNotificationRead,
    logoutPortal,
  } = useMediConnect();

  const copy = PATIENT_COPY[language];
  const voice = useMediVoice(language);

  // Patient auth gate state
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [claimingPatientId, setClaimingPatientId] = useState<string | null>(null);
  const [claimPassword, setClaimPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAge, setRegAge] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [tab, setTab] = useState<PatientTab>('guided');
  const [step, setStep] = useState<number>(1);
  const [showNotifs, setShowNotifs] = useState(false);

  // Symptom & AI Recommendation state
  const [symptomText, setSymptomText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<SpecialtyRecommendation | null>(null);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('All Specialties');

  // Location filters
  const [stateFilter, setStateFilter] = useState<string>('All');
  const [districtFilter, setDistrictFilter] = useState<string>('All');
  const [townFilter, setTownFilter] = useState<string>('All');
  const [villageFilter, setVillageFilter] = useState<string>('All');
  const [locationSearch, setLocationSearch] = useState<string>('');
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  // Modals & Booking state
  const [profileDoctor, setProfileDoctor] = useState<Doctor | null>(null);
  const [locationHospital, setLocationHospital] = useState<Hospital | null>(null);
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [bookingName, setBookingName] = useState<string>('');
  const [bookingPhone, setBookingPhone] = useState<string>('');
  const [bookingAge, setBookingAge] = useState<string>('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);
  const [bookingRiskProfile, setBookingRiskProfile] = useState<PatientRiskProfile>({
    travelDistanceBand: 'local',
    transportSupport: 'standard',
    scheduleConflictRisk: false,
    reachabilityRisk: false,
  });
  const [bookingVisitType, setBookingVisitType] = useState<VisitType>('new');

  // Inline patient risk/support editor on My Appointments
  const [editingSupportApptId, setEditingSupportApptId] = useState<string | null>(null);
  const [draftApptRiskProfile, setDraftApptRiskProfile] = useState<PatientRiskProfile>({
    travelDistanceBand: 'local',
    transportSupport: 'standard',
    scheduleConflictRisk: false,
    reachabilityRisk: false,
  });
  const [savingApptRisk, setSavingApptRisk] = useState(false);

  // Reschedule modal state
  const [rescheduleAppt, setRescheduleAppt] = useState<Appointment | null>(null);
  const [rescheduleSlotId, setRescheduleSlotId] = useState<string>('');

  // Profile form state
  const [profileForm, setProfileForm] = useState({ fullName: '', phone: '', age: '' });

  // Voice conversation log
  const [voiceLog, setVoiceLog] = useState<Array<{ speaker: 'assistant' | 'patient'; text: string }>>([
    { speaker: 'assistant', text: LANGUAGE_META[language].welcomePrompt },
  ]);

  useEffect(() => {
    if (!patientUnlocked) {
      fetchPatientWorkspaces();
    }
  }, [patientUnlocked, fetchPatientWorkspaces]);

  useEffect(() => {
    setBookingDoctor(null);
    setConfirmedAppt(null);
    setEditingSupportApptId(null);
    setRescheduleAppt(null);
    setTab('guided');
    setStep(1);
  }, [patientUser?.patientId]);

  const activePatient = useMemo(
    () =>
      (patientData?.patients || []).find((p) => p.patientId === patientUser?.patientId) ||
      patientData?.patients?.[0] ||
      null,
    [patientData?.patients, patientUser?.patientId]
  );

  const activeHospitals = useMemo(
    () => (patientData?.hospitals || []).filter((h) => h.status === 'active'),
    [patientData?.hospitals]
  );

  const approvedDoctors = useMemo(
    () => (patientData?.doctors || []).filter((d) => d.profileStatus === 'approved'),
    [patientData?.doctors]
  );

  const patientNotifications = useMemo(
    () =>
      (patientData?.notifications || []).filter(
        (n) => n.targetRole === 'patient' && n.targetId === activePatient?.patientId
      ),
    [patientData?.notifications, activePatient?.patientId]
  );
  const unreadCount = patientNotifications.filter((n) => !n.read).length;

  // Location option lists derived from active hospitals
  const statesList = useMemo(
    () => Array.from(new Set(activeHospitals.map((h) => h.state))).sort(),
    [activeHospitals]
  );
  const districtsList = useMemo(
    () =>
      Array.from(
        new Set(
          activeHospitals
            .filter((h) => stateFilter === 'All' || h.state === stateFilter)
            .map((h) => h.district)
        )
      ).sort(),
    [activeHospitals, stateFilter]
  );
  const townsList = useMemo(
    () =>
      Array.from(
        new Set(
          activeHospitals
            .filter(
              (h) =>
                (stateFilter === 'All' || h.state === stateFilter) &&
                (districtFilter === 'All' || h.district === districtFilter)
            )
            .map((h) => h.town)
        )
      ).sort(),
    [activeHospitals, stateFilter, districtFilter]
  );
  const villagesList = useMemo(
    () =>
      Array.from(
        new Set(
          activeHospitals
            .filter(
              (h) =>
                (stateFilter === 'All' || h.state === stateFilter) &&
                (districtFilter === 'All' || h.district === districtFilter) &&
                (townFilter === 'All' || h.town === townFilter) &&
                Boolean(h.village)
            )
            .map((h) => h.village)
        )
      ).sort(),
    [activeHospitals, stateFilter, districtFilter, townFilter]
  );

  const dynamicSpecialties = useMemo(() => {
    const set = new Set<string>(CORE_MEDICAL_SPECIALTIES);
    for (const doc of approvedDoctors) {
      if (doc.specialization) set.add(doc.specialization);
    }
    if (aiResult?.suggestedSpecialty) {
      set.add(aiResult.suggestedSpecialty);
    }
    for (const rel of aiResult?.relatedSpecialties || []) {
      if (rel) set.add(rel);
    }
    return ['All Specialties', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [approvedDoctors, aiResult]);

  // Filtered and sorted approved doctors
  const matchingDoctors = useMemo(() => {
    const query = locationSearch.trim().toLowerCase();
    const list = approvedDoctors
      .map((doc) => {
        const hospital = activeHospitals.find((h) => h.hospitalId === doc.hospitalId);
        const availableSlotsCount = (patientData?.slots || []).filter(
          (s) => s.doctorId === doc.doctorId && s.availabilityStatus === 'available'
        ).length;
        return { doc, hospital, availableSlotsCount };
      })
      .filter(({ doc, hospital }) => {
        if (!hospital) return false;
        if (
          selectedSpecialty !== 'All Specialties' &&
          !doc.specialization.toLowerCase().includes(selectedSpecialty.toLowerCase()) &&
          !selectedSpecialty.toLowerCase().includes(doc.specialization.toLowerCase())
        ) {
          return false;
        }
        if (stateFilter !== 'All' && hospital.state !== stateFilter) return false;
        if (districtFilter !== 'All' && hospital.district !== districtFilter) return false;
        if (townFilter !== 'All' && hospital.town !== townFilter) return false;
        if (villageFilter !== 'All' && hospital.village !== villageFilter) return false;
        if (query) {
          const hay = `${doc.fullName} ${doc.specialization} ${hospital.hospitalName} ${hospital.district} ${hospital.town} ${hospital.village}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      });

    list.sort((a, b) => {
      const aVer = a.doc.verificationStatus === 'verified' ? 1 : 0;
      const bVer = b.doc.verificationStatus === 'verified' ? 1 : 0;
      if (bVer !== aVer) return bVer - aVer;
      return b.availableSlotsCount - a.availableSlotsCount;
    });
    return list;
  }, [
    approvedDoctors,
    activeHospitals,
    patientData?.slots,
    selectedSpecialty,
    stateFilter,
    districtFilter,
    townFilter,
    villageFilter,
    locationSearch,
  ]);

  const handleLanguagePick = (lang: LanguageCode, shouldSpeak = true) => {
    setLanguage(lang);
    const msg = LANGUAGE_META[lang].welcomePrompt;
    setVoiceLog((prev) => [...prev, { speaker: 'assistant', text: msg }]);
    if (shouldSpeak) {
      voice.speak(msg, lang);
    }
  };

  const handleRunSymptomAI = async (overrideText?: string) => {
    const query = (overrideText ?? symptomText).trim();
    if (!query) {
      notify('warning', 'Describe Concern', 'Please type or speak your health problem first.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await recommendSpecialty(query, language);
      setAiResult(result);
      setSelectedSpecialty(result.suggestedSpecialty);
      const replyText = result.urgentEvaluationNeeded
        ? `${copy.emergencyHeading}. ${result.safetyMessage}`
        : `${result.suggestedSpecialty}: ${result.shortExplanation}`;
      setVoiceLog((prev) => [...prev, { speaker: 'assistant', text: replyText }]);
      voice.speak(replyText);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI suggestion service.';
      setAiError(msg);
      notify('warning', 'AI Notice', msg);
    } finally {
      setAiLoading(false);
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation is not supported in your browser. Please select your location manually.');
      return;
    }
    setGeoStatus('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        let closest: Hospital | null = null;
        let minDist = Infinity;
        for (const h of activeHospitals) {
          if (h.latitude !== undefined && h.longitude !== undefined) {
            const d = haversineKm(latitude, longitude, h.latitude, h.longitude);
            if (d < minDist) {
              minDist = d;
              closest = h;
            }
          }
        }
        if (closest) {
          setStateFilter(closest.state);
          setDistrictFilter(closest.district);
          setTownFilter(closest.town);
          setVillageFilter('All');
          setGeoStatus(
            `Matched nearest demo hub: ${closest.town}, ${closest.district} (${Math.round(minDist)} km away).`
          );
          notify('success', 'Location Matched', `Filtered to ${closest.town}, ${closest.district}.`);
        } else {
          setGeoStatus('Location obtained. Choose your preferred district below.');
        }
      },
      () => {
        setGeoStatus('Location permission denied. Please choose State, District, and Town manually below.');
        notify('info', 'Manual Selection', 'Location permission was declined; select location manually.');
      },
      { timeout: 8000 }
    );
  };

  const openDoctorBooking = (doctor: Doctor) => {
    setBookingDoctor(doctor);
    setConfirmedAppt(null);
    const docSlots = (patientData?.slots || [])
      .filter((s) => s.doctorId === doctor.doctorId)
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
    const firstAvail = docSlots.find((s) => s.availabilityStatus === 'available');
    setSelectedDate(firstAvail?.date || docSlots[0]?.date || '');
    setSelectedSlotId(firstAvail?.slotId || '');
    setBookingName(activePatient?.fullName || '');
    setBookingPhone(activePatient?.phone || '');
    setBookingAge(activePatient?.age ? String(activePatient.age) : '');
    setBookingRiskProfile({
      travelDistanceBand: 'local',
      transportSupport: 'standard',
      scheduleConflictRisk: false,
      reachabilityRisk: false,
    });
    const hasPriorDocOrHospVisit = (patientData?.appointments || []).some(
      (a) =>
        a.patientId === activePatient?.patientId &&
        a.attendanceStatus !== 'cancelled' &&
        (a.doctorId === doctor.doctorId || a.hospitalId === doctor.hospitalId)
    );
    setBookingVisitType(hasPriorDocOrHospVisit ? 'regular' : 'new');
    setTab('guided');
    setStep(5);
    voice.speak(copy.stepGuidance[5]);
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingDoctor || !selectedSlotId) {
      notify('warning', 'Select a Time Slot', 'Please pick an available date and time slot.');
      return;
    }
    if (!bookingName.trim() || !bookingPhone.trim()) {
      notify('warning', 'Contact Required', 'Please enter patient name and mobile number.');
      return;
    }
    setBookingSubmitting(true);
    const res = await bookAppointment({
      patientId: activePatient?.patientId,
      patientName: bookingName.trim(),
      patientPhone: bookingPhone.trim(),
      patientAge: bookingAge ? Number(bookingAge) : undefined,
      preferredLanguage: language,
      doctorId: bookingDoctor.doctorId,
      slotId: selectedSlotId,
      reasonForVisit: symptomText.trim() || `${bookingDoctor.specialization} Consultation`,
      suggestedSpecialty: aiResult?.suggestedSpecialty || bookingDoctor.specialization,
      patientRiskProfile: bookingRiskProfile,
      visitType: bookingVisitType,
    });
    setBookingSubmitting(false);
    if (res) {
      const slotObj = patientData?.slots.find((s) => s.slotId === selectedSlotId);
      setConfirmedAppt({
        appointmentId: res.appointmentId,
        patientId: res.patientId,
        doctorId: bookingDoctor.doctorId,
        hospitalId: bookingDoctor.hospitalId,
        slotId: selectedSlotId,
        appointmentDate: selectedDate,
        appointmentTime: slotObj?.startTime || '',
        reasonForVisit: symptomText.trim() || 'Consultation',
        suggestedSpecialty: bookingDoctor.specialization,
        bookingStatus: 'confirmed',
        attendanceStatus: 'upcoming',
        createdAt: new Date().toISOString(),
        reminderStatus: 'sent_in_app',
        noShowProbability: res.noShowProbability ?? 18,
        riskCategory: res.riskCategory ?? 'low',
        patientRiskProfile: bookingRiskProfile,
        visitType: bookingVisitType,
        isDemoData: true,
      });
      voice.speak(`${copy.confirmedHeading}. ${bookingDoctor.fullName}. ${selectedDate}.`);
    }
  };

  const handleDownloadConfirmation = (appt: Appointment) => {
    const doc = patientData?.doctors.find((d) => d.doctorId === appt.doctorId);
    const hosp = patientData?.hospitals.find((h) => h.hospitalId === appt.hospitalId);
    const pat = patientData?.patients.find((p) => p.patientId === appt.patientId);
    const lines = [
      'MEDICONNECT AI — APPOINTMENT CONFIRMATION (DEMO)',
      '=================================================',
      `Appointment ID : ${appt.appointmentId}`,
      `Patient Name   : ${pat?.fullName || bookingName}`,
      `Doctor         : ${doc?.fullName || appt.doctorId} (${doc?.specialization || ''})`,
      `Hospital       : ${hosp?.hospitalName || ''}`,
      `Address        : ${hosp?.fullAddress || ''}`,
      `Date & Time    : ${appt.appointmentDate} at ${appt.appointmentTime}`,
      `Status         : ${appt.bookingStatus.toUpperCase()}`,
      `Maps Link      : ${hosp?.mapsUrl || ''}`,
      '',
      'Note: Educational prototype demonstration record.',
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MediConnect-${appt.appointmentId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleVoiceCommand = (spokenText: string) => {
    const lower = spokenText.toLowerCase();
    setVoiceLog((prev) => [...prev, { speaker: 'patient', text: spokenText }]);

    if (lower.includes('telugu') || lower.includes('తెలుగు')) {
      handleLanguagePick('te', true);
      return;
    }
    if (lower.includes('hindi') || lower.includes('हिन्दी') || lower.includes('हिंदी')) {
      handleLanguagePick('hi', true);
      return;
    }
    if (lower.includes('english')) {
      handleLanguagePick('en', true);
      return;
    }
    if (lower.includes('repeat')) {
      voice.repeatInstructions();
      return;
    }
    if (lower.includes('stop')) {
      voice.stopSpeaking();
      return;
    }
    if (lower.includes('appointment') || lower.includes('booking')) {
      setTab('appointments');
      const msg = 'Opening your appointments list.';
      setVoiceLog((prev) => [...prev, { speaker: 'assistant', text: msg }]);
      voice.speak(msg);
      return;
    }
    if (lower.includes('hospital') || lower.includes('map') || lower.includes('location')) {
      setTab('hospitals');
      const msg = 'Showing hospital locations and Google Maps directions.';
      setVoiceLog((prev) => [...prev, { speaker: 'assistant', text: msg }]);
      voice.speak(msg);
      return;
    }
    if (lower.includes('find doctor') || lower.includes('search doctor')) {
      setTab('guided');
      setStep(4);
      const msg = `Showing ${matchingDoctors.length} approved doctors.`;
      setVoiceLog((prev) => [...prev, { speaker: 'assistant', text: msg }]);
      voice.speak(msg);
      return;
    }

    // Otherwise treat as symptom input and ask Gemini
    setSymptomText(spokenText);
    setTab('guided');
    setStep(2);
    handleRunSymptomAI(spokenText);
  };

  const pageReadText =
    tab === 'guided'
      ? copy.stepGuidance[step] || copy.welcomeHeading
      : tab === 'appointments'
      ? 'My Appointments page. You can confirm attendance, reschedule, or cancel upcoming appointments.'
      : tab === 'hospitals'
      ? 'Hospital Locations page. Tap View Hospital Location on any clinic to get Google Maps directions.'
      : copy.welcomeHeading;

  // Slots for the selected booking doctor
  const bookingDoctorDates = useMemo(() => {
    if (!bookingDoctor || !patientData?.slots) return [];
    return Array.from(
      new Set(
        patientData.slots.filter((s) => s.doctorId === bookingDoctor.doctorId).map((s) => s.date)
      )
    ).sort();
  }, [bookingDoctor, patientData?.slots]);

  const bookingDoctorDaySlots = useMemo(() => {
    if (!bookingDoctor || !patientData?.slots || !selectedDate) return [];
    return patientData.slots
      .filter((s) => s.doctorId === bookingDoctor.doctorId && s.date === selectedDate)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [bookingDoctor, patientData?.slots, selectedDate]);

  const patientAppointments = useMemo(() => {
    if (!activePatient || !patientData?.appointments) return [];
    return patientData.appointments.filter((a) => a.patientId === activePatient.patientId);
  }, [activePatient, patientData?.appointments]);

  const upcomingAppts = patientAppointments.filter((a) => a.attendanceStatus === 'upcoming');
  const pastAppts = patientAppointments.filter((a) => a.attendanceStatus !== 'upcoming');

  const rescheduleAvailableSlots = useMemo(() => {
    if (!rescheduleAppt || !patientData?.slots) return [];
    return patientData.slots
      .filter(
        (s) =>
          s.doctorId === rescheduleAppt.doctorId &&
          s.availabilityStatus === 'available' &&
          s.slotId !== rescheduleAppt.slotId
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
  }, [rescheduleAppt, patientData?.slots]);

  // Strict Authenticated Patient Isolation Gate
  if (!patientUnlocked || !patientUser || !patientData || !activePatient) {
    return (
      <div className="min-h-screen bg-[#F0F7FF] text-[#0F2942] flex flex-col">
        <header className="bg-white border-b border-[#D4E4F4] px-4 sm:px-8 h-18 flex items-center justify-between gap-4">
          <button type="button" onClick={logoutPortal} className="cursor-pointer">
            <MediConnectLogo />
          </button>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-[#E4F0FC] border border-[#BFD9F2] rounded-xl px-2.5 py-1.5">
              <Globe className="w-4 h-4 text-[#0284C7]" />
              <select
                aria-label="Preferred Language"
                value={language}
                onChange={(e) => handleLanguagePick(e.target.value as LanguageCode, false)}
                className="bg-transparent text-xs sm:text-sm font-semibold text-[#0F2942] focus:outline-none cursor-pointer"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>
            <button
              type="button"
              onClick={logoutPortal}
              className="px-4 py-2 rounded-xl border border-[#BFD9F2] text-sm font-semibold hover:bg-[#F8FBFF] cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="max-w-4xl w-full grid lg:grid-cols-12 gap-6 items-start">
            {/* Left: Patient Sign In / New Registration */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-[#D4E4F4] shadow-sm p-6 sm:p-8 space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#0284C7] text-white flex items-center justify-center shrink-0">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#0284C7]">
                    Private Patient Portal · Personal Medical Privacy
                  </p>
                  <h1 className="font-display font-extrabold text-2xl text-[#0F2942]">
                    Patient Portal Sign In
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                    Your appointments, phone number, and health reminders are private to your
                    account. Other patients cannot view your visits or booking details.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F0F7FF] border border-[#D4E4F4]">
                <button
                  type="button"
                  onClick={() => setAuthTab('login')}
                  className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-[#0284C7] text-white'
                      : 'text-slate-600 hover:text-[#0F2942]'
                  }`}
                >
                  Sign In to My Account
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('register')}
                  className={`py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-[#0284C7] text-white'
                      : 'text-slate-600 hover:text-[#0F2942]'
                  }`}
                >
                  Create New Account
                </button>
              </div>

              {authTab === 'login' ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setAuthSubmitting(true);
                    await loginPatientAccount(loginIdentifier, loginPassword);
                    setAuthSubmitting(false);
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Patient ID or Mobile Number *
                    </label>
                    <input
                      required
                      type="text"
                      placeholder="e.g., PAT-201 or +91 98491 11223"
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Password *</label>
                    <input
                      required
                      type="password"
                      placeholder="Enter your private password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-3 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full py-3.5 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {authSubmitting ? 'Verifying...' : 'Sign In to My Patient Portal'}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setAuthSubmitting(true);
                    const ok = await registerPatientAccount({
                      fullName: regName,
                      phone: regPhone,
                      age: regAge ? Number(regAge) : undefined,
                      preferredLanguage: language,
                      password: regPassword,
                    });
                    setAuthSubmitting(false);
                    if (ok) {
                      setRegName('');
                      setRegPhone('');
                      setRegAge('');
                      setRegPassword('');
                    }
                  }}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="block text-xs font-bold mb-1">Full Name *</label>
                    <input
                      required
                      type="text"
                      placeholder="e.g., Srinivasulu Naidu"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1">Mobile Number *</label>
                      <input
                        required
                        type="tel"
                        placeholder="+91 98480 12345"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Age (Optional)</label>
                      <input
                        type="number"
                        min={0}
                        max={120}
                        placeholder="e.g., 58"
                        value={regAge}
                        onChange={(e) => setRegAge(e.target.value)}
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
                    {authSubmitting ? 'Creating Account...' : 'Create Private Patient Account'}
                  </button>
                </form>
              )}
            </div>

            {/* Right: Existing Demo Patients (Claim once with password) */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-[#D4E4F4] shadow-sm p-6 space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#0D9488]">Demo Patient Profiles</p>
                <h2 className="font-display font-bold text-lg text-[#0F2942] mt-0.5">
                  First-Time Setup &amp; Claim
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  To protect patient privacy, claim an unclaimed demo profile by setting a password
                  once, or click Fill ID to sign in.
                </p>
              </div>

              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {patientWorkspaces.map((ws) => (
                  <div
                    key={ws.patientId}
                    className="rounded-2xl border border-[#D4E4F4] bg-[#F8FBFF] p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono-tabular text-[11px] font-bold text-[#0284C7]">
                          {ws.patientId}
                        </p>
                        <p className="font-display font-bold text-sm text-[#0F2942]">
                          {ws.fullName}
                        </p>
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
                      claimingPatientId === ws.patientId ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            setAuthSubmitting(true);
                            const ok = await claimPatientAccount(ws.patientId, claimPassword);
                            setAuthSubmitting(false);
                            if (ok) {
                              setClaimingPatientId(null);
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
                            Claim &amp; Enter
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setClaimingPatientId(ws.patientId);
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
                        onClick={() => {
                          setAuthTab('login');
                          setLoginIdentifier(ws.patientId);
                        }}
                        className="w-full py-2 rounded-xl border border-[#BFD9F2] bg-white hover:bg-[#E4F0FC] text-[#0F2942] text-xs font-semibold cursor-pointer"
                      >
                        Fill ID in Sign-In Form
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

  return (
    <div className="min-h-screen bg-[#F0F7FF] text-[#0F2942] flex flex-col">
      {/* Patient Portal Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#D4E4F4] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={logoutPortal}
              className="cursor-pointer"
              aria-label="Return to MediConnect AI Home"
            >
              <MediConnectLogo size="sm" />
            </button>
            <span className="hidden sm:inline text-sm text-slate-500">· Patient Portal</span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Signed-In Private Patient Indicator */}
            <div className="hidden md:flex items-center gap-2 bg-[#F8FBFF] border border-[#D4E4F4] rounded-xl px-3 py-1.5">
              <User className="w-4 h-4 text-[#0284C7]" />
              <span className="text-xs font-semibold text-[#0F2942] max-w-[180px] truncate">
                {activePatient.fullName} ({activePatient.patientId})
              </span>
              <button
                type="button"
                onClick={() => void logoutPatient()}
                className="ml-1 text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
              >
                Switch
              </button>
            </div>

            {/* Always-accessible Language Switcher */}
            <div className="flex items-center gap-1.5 bg-[#E4F0FC] border border-[#BFD9F2] rounded-xl px-2.5 py-1.5">
              <Globe className="w-4 h-4 text-[#0284C7]" />
              <select
                aria-label="Preferred Language"
                value={language}
                onChange={(e) => handleLanguagePick(e.target.value as LanguageCode, false)}
                className="bg-transparent text-xs sm:text-sm font-semibold text-[#0F2942] focus:outline-none cursor-pointer"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifs((v) => !v)}
                className="relative p-2.5 rounded-xl border border-[#D4E4F4] bg-white hover:bg-[#F8FBFF] text-[#0F2942] cursor-pointer"
                aria-label="View Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#0284C7] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-[#D4E4F4] shadow-xl p-4 z-50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="font-display font-bold text-sm">In-App Reminders</p>
                    <button
                      type="button"
                      onClick={() => setShowNotifs(false)}
                      className="text-xs text-slate-500 hover:text-[#0F2942]"
                    >
                      Close
                    </button>
                  </div>
                  {patientNotifications.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">No new reminders for {activePatient?.fullName}.</p>
                  ) : (
                    patientNotifications.slice(0, 5).map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 rounded-xl border text-xs space-y-1 ${
                          n.read ? 'border-slate-100 bg-slate-50' : 'border-[#BFD9F2] bg-[#F0F7FF]'
                        }`}
                      >
                        <p className="font-semibold text-[#0F2942]">{n.title}</p>
                        <p className="text-slate-600">{n.message}</p>
                        {!n.read && (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className="text-[#0284C7] font-semibold hover:underline"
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
              onClick={logoutPortal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D4E4F4] bg-white hover:bg-[#F8FBFF] text-sm font-semibold text-[#0F2942] cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </div>
        </div>

        {/* 7-Item Accessible Patient Navigation */}
        <nav className="bg-[#F8FBFF] border-t border-[#E4F0FC]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center gap-2 overflow-x-auto">
            {(
              [
                { id: 'guided', label: copy.nav.home, icon: Home },
                { id: 'find_doctor', label: copy.nav.findDoctor, icon: Stethoscope },
                { id: 'voice', label: copy.nav.voiceAssistant, icon: Mic },
                { id: 'appointments', label: copy.nav.myAppointments, icon: Calendar },
                { id: 'hospitals', label: copy.nav.hospitalLocations, icon: MapPin },
                { id: 'profile', label: copy.nav.profile, icon: User },
                { id: 'help', label: copy.nav.help, icon: HelpCircle },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    if (item.id === 'find_doctor') {
                      setStep(4);
                    }
                    if (item.id === 'profile' && activePatient) {
                      setProfileForm({
                        fullName: activePatient.fullName,
                        phone: activePatient.phone,
                        age: activePatient.age ? String(activePatient.age) : '',
                      });
                    }
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0284C7] text-white shadow-sm'
                      : 'bg-white text-[#0F2942] border border-[#D4E4F4] hover:bg-[#E4F0FC]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 pb-28">
        {/* Demo Notice Strip */}
        <div className="mb-6 rounded-2xl bg-white border border-[#D4E4F4] px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-slate-600 no-print">
          <span>{copy.demoNotice}</span>
          <button
            type="button"
            onClick={() => voice.speak(pageReadText)}
            className="inline-flex items-center gap-1.5 text-[#0D9488] font-semibold hover:underline whitespace-nowrap cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            {copy.voiceControls.readPage}
          </button>
        </div>

        {/* GUIDED 5-STEP FLOW & FIND A DOCTOR */}
        {(tab === 'guided' || tab === 'find_doctor') && (
          <div className="space-y-6">
            {/* Stepper Header */}
            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-4 sm:p-5 no-print">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  { num: 1, label: copy.steps.language },
                  { num: 2, label: copy.steps.symptoms },
                  { num: 3, label: copy.steps.location },
                  { num: 4, label: copy.steps.doctors },
                  { num: 5, label: copy.steps.confirm },
                ].map((s) => {
                  const isCurrent = step === s.num;
                  const isDone = step > s.num;
                  return (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => {
                        if (s.num === 5 && !bookingDoctor && matchingDoctors[0]) {
                          openDoctorBooking(matchingDoctors[0].doc);
                        } else {
                          setStep(s.num);
                        }
                      }}
                      className={`px-3.5 py-3 rounded-2xl text-sm font-bold text-left transition-colors cursor-pointer flex items-center justify-between ${
                        isCurrent
                          ? 'bg-[#0284C7] text-white'
                          : isDone
                          ? 'bg-[#CCFBF1] text-[#0F2942]'
                          : 'bg-[#F0F7FF] text-slate-600 hover:bg-[#E4F0FC]'
                      }`}
                    >
                      <span className="truncate">{s.label}</span>
                      {isDone && <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STEP 1: LANGUAGE SELECTION */}
            {step === 1 && (
              <section className="bg-white rounded-3xl border border-[#D4E4F4] p-7 sm:p-10 space-y-8 shadow-sm">
                <div className="max-w-3xl space-y-3">
                  <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-[#0F2942] leading-tight">
                    {copy.welcomeHeading}
                  </h1>
                  <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                    {copy.welcomeSub}
                  </p>
                </div>

                <div className="grid sm:grid-cols-3 gap-5">
                  {(['en', 'te', 'hi'] as LanguageCode[]).map((code) => {
                    const selected = language === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => handleLanguagePick(code, true)}
                        className={`p-7 rounded-3xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[150px] ${
                          selected
                            ? 'border-[#0284C7] bg-[#E4F0FC]/60 shadow-sm'
                            : 'border-[#D4E4F4] bg-[#F8FBFF] hover:border-[#0284C7]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Globe
                            className={`w-7 h-7 ${selected ? 'text-[#0284C7]' : 'text-slate-500'}`}
                          />
                          {selected && <CheckCircle2 className="w-6 h-6 text-[#0D9488]" />}
                        </div>
                        <div className="mt-4">
                          <p className="font-display font-bold text-2xl text-[#0F2942]">
                            {LANGUAGE_META[code].nativeLabel}
                          </p>
                          <p className="text-sm text-slate-600 mt-0.5">{LANGUAGE_META[code].label}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => voice.speak(LANGUAGE_META[language].welcomePrompt)}
                    className="inline-flex items-center gap-2.5 px-6 py-4 rounded-2xl bg-[#CCFBF1] hover:bg-[#99F6E4] text-[#0F2942] font-bold text-base cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5 text-[#0D9488]" />
                    {copy.voiceControls.repeat}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStep(2);
                      voice.speak(copy.stepGuidance[2]);
                    }}
                    className="inline-flex items-center gap-3 px-8 py-4 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-display font-bold text-lg shadow-sm cursor-pointer"
                  >
                    <span>{copy.steps.symptoms}</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </section>
            )}

            {/* STEP 2: SYMPTOM INPUT & GEMINI SPECIALTY RECOMMENDATION */}
            {step === 2 && (
              <section className="bg-white rounded-3xl border border-[#D4E4F4] p-7 sm:p-10 space-y-6 shadow-sm">
                <div className="space-y-2">
                  <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F2942]">
                    {copy.symptomHeading}
                  </h2>
                  <p className="text-base text-slate-600">{copy.symptomSub}</p>
                </div>

                <div className="space-y-4">
                  <textarea
                    rows={4}
                    value={symptomText}
                    onChange={(e) => setSymptomText(e.target.value)}
                    placeholder={copy.symptomPlaceholder}
                    className="w-full rounded-2xl border-2 border-[#BFD9F2] bg-[#F8FBFF] p-4 text-base sm:text-lg text-[#0F2942] focus:outline-none focus:border-[#0284C7]"
                  />

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        voice.isListening
                          ? voice.stopListening()
                          : voice.startListening((spoken) => {
                              setSymptomText(spoken);
                            })
                      }
                      className={`inline-flex items-center gap-2.5 px-6 py-4 rounded-2xl font-bold text-base cursor-pointer transition-colors ${
                        voice.isListening
                          ? 'bg-rose-600 text-white'
                          : 'bg-[#0D9488] hover:bg-[#0F766E] text-white'
                      }`}
                    >
                      {voice.isListening ? (
                        <MicOff className="w-5 h-5" />
                      ) : (
                        <Mic className="w-5 h-5" />
                      )}
                      <span>
                        {voice.isListening ? copy.voiceControls.listening : copy.speakProblem}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={() => handleRunSymptomAI()}
                      className="inline-flex items-center gap-2.5 px-7 py-4 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white font-display font-bold text-base cursor-pointer"
                    >
                      <Sparkles className="w-5 h-5" />
                      <span>{aiLoading ? 'Analyzing...' : copy.findSpecialistBtn}</span>
                    </button>
                  </div>

                  <div className="rounded-2xl bg-[#F8FBFF] border border-[#E4F0FC] px-4 py-3 text-xs sm:text-sm text-slate-600">
                    Describe <strong>any</strong> health problem, symptom, body part, injury,
                    chronic condition, mental health concern, or child/elderly care issue in your
                    own words or voice—there are no preset example limits.
                  </div>
                </div>

                {/* Gemini AI Structured Output */}
                {aiError && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    {aiError}
                  </div>
                )}

                {aiResult && (
                  <div
                    className={`rounded-3xl border-2 p-6 space-y-4 ${
                      aiResult.urgentEvaluationNeeded
                        ? 'border-rose-400 bg-rose-50'
                        : 'border-[#0D9488] bg-[#F0FDFA]'
                    }`}
                  >
                    {aiResult.urgentEvaluationNeeded && (
                      <div className="flex items-start gap-3 p-4 rounded-2xl bg-rose-600 text-white">
                        <AlertOctagon className="w-6 h-6 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-display font-bold text-lg">{copy.emergencyHeading}</p>
                          <p className="text-sm mt-1">
                            Please visit the nearest emergency hospital immediately or call 108 /
                            112 instead of waiting for a routine appointment slot.
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-slate-500">
                          AI Navigation Suggestion · Confidence: {aiResult.confidenceIndicator}
                        </p>
                        <h3 className="font-display font-bold text-2xl text-[#0F2942] mt-1">
                          Suggested Specialty: {aiResult.suggestedSpecialty}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          voice.speak(
                            `${aiResult.suggestedSpecialty}. ${aiResult.shortExplanation}`
                          )
                        }
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#BFD9F2] text-sm font-semibold text-[#0F2942] cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4 text-[#0D9488]" />
                        Listen
                      </button>
                    </div>

                    <p className="text-base text-[#0F2942] leading-relaxed">
                      {aiResult.shortExplanation}
                    </p>

                    {aiResult.evaluationFocus && (
                      <p className="text-sm text-[#0F2942] bg-white/80 border border-[#D4E4F4] rounded-xl px-4 py-3">
                        <strong>What this specialist checks:</strong> {aiResult.evaluationFocus}
                      </p>
                    )}

                    {(aiResult.relatedSpecialties || []).length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-600">
                          Related / First-Visit Clinic Options:
                        </span>
                        {(aiResult.relatedSpecialties || []).map((rel) => {
                          const localCount = approvedDoctors.filter((d) =>
                            d.specialization.toLowerCase().includes(rel.toLowerCase())
                          ).length;
                          return (
                            <button
                              key={rel}
                              type="button"
                              onClick={() => setSelectedSpecialty(rel)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                                selectedSpecialty === rel
                                  ? 'bg-[#0284C7] text-white border-[#0284C7]'
                                  : 'bg-white text-[#0F2942] border-[#BFD9F2] hover:bg-[#E4F0FC]'
                              }`}
                            >
                              {rel}
                              {localCount > 0 ? ` (${localCount} available)` : ''}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {aiResult.clarificationPrompt && (
                      <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                        Clarification helpful: {aiResult.clarificationPrompt}
                      </p>
                    )}

                    <div className="text-xs text-slate-600 border-t border-slate-200/80 pt-3 space-y-1">
                      <p className="font-medium text-[#0F2942]">{aiResult.safetyMessage}</p>
                      <p>{copy.aiDisclaimer}</p>
                    </div>
                  </div>
                )}

                {/* Direct Specialty Selector & Navigation */}
                <div className="rounded-2xl bg-[#F8FBFF] border border-[#D4E4F4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex-1">
                    <label
                      htmlFor="manual-specialty"
                      className="block text-sm font-bold text-[#0F2942] mb-1.5"
                    >
                      Selected Medical Specialty (you may adjust anytime)
                    </label>
                    <select
                      id="manual-specialty"
                      value={selectedSpecialty}
                      onChange={(e) => setSelectedSpecialty(e.target.value)}
                      className="w-full sm:max-w-md rounded-xl border border-[#BFD9F2] bg-white px-4 py-3 text-base font-medium text-[#0F2942]"
                    >
                      {dynamicSpecialties.map((sp) => (
                        <option key={sp} value={sp}>
                          {sp}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-[#BFD9F2] bg-white font-semibold text-[#0F2942] cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStep(3);
                        voice.speak(copy.stepGuidance[3]);
                      }}
                      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-display font-bold text-base cursor-pointer"
                    >
                      <span>{copy.steps.location}</span>
                      <ArrowRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* STEP 3: LOCATION SELECTION */}
            {step === 3 && (
              <section className="bg-white rounded-3xl border border-[#D4E4F4] p-7 sm:p-10 space-y-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F2942]">
                      {copy.locationHeading}
                    </h2>
                    <p className="text-base text-slate-600 mt-1">{copy.locationSub}</p>
                  </div>

                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-base cursor-pointer shrink-0"
                  >
                    <Compass className="w-5 h-5" />
                    {copy.useCurrentLocation}
                  </button>
                </div>

                {geoStatus && (
                  <p className="text-sm font-medium text-[#0F2942] bg-[#E4F0FC] border border-[#BFD9F2] rounded-2xl px-4 py-3">
                    {geoStatus}
                  </p>
                )}

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-[#0F2942] mb-1.5">
                      {copy.stateLabel}
                    </label>
                    <select
                      value={stateFilter}
                      onChange={(e) => {
                        setStateFilter(e.target.value);
                        setDistrictFilter('All');
                        setTownFilter('All');
                        setVillageFilter('All');
                      }}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-4 py-3.5 text-base font-medium"
                    >
                      <option value="All">All States</option>
                      {statesList.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-[#0F2942] mb-1.5">
                      {copy.districtLabel}
                    </label>
                    <select
                      value={districtFilter}
                      onChange={(e) => {
                        setDistrictFilter(e.target.value);
                        setTownFilter('All');
                        setVillageFilter('All');
                      }}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-4 py-3.5 text-base font-medium"
                    >
                      <option value="All">All Districts</option>
                      {districtsList.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-[#0F2942] mb-1.5">
                      {copy.townLabel}
                    </label>
                    <select
                      value={townFilter}
                      onChange={(e) => {
                        setTownFilter(e.target.value);
                        setVillageFilter('All');
                      }}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-4 py-3.5 text-base font-medium"
                    >
                      <option value="All">All Towns / Cities</option>
                      {townsList.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-[#0F2942] mb-1.5">
                      {copy.villageLabel}
                    </label>
                    <select
                      value={villageFilter}
                      onChange={(e) => setVillageFilter(e.target.value)}
                      className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-4 py-3.5 text-base font-medium"
                    >
                      <option value="All">All Villages</option>
                      {villagesList.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={locationSearch}
                    onChange={(e) => setLocationSearch(e.target.value)}
                    placeholder={copy.searchLocationPlaceholder}
                    className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-[#BFD9F2] bg-[#F8FBFF] text-base focus:outline-none focus:border-[#0284C7]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStateFilter('All');
                      setDistrictFilter('All');
                      setTownFilter('All');
                      setVillageFilter('All');
                      setLocationSearch('');
                    }}
                    className="text-sm font-semibold text-[#0284C7] hover:underline cursor-pointer"
                  >
                    Clear location filters
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-[#BFD9F2] bg-white font-semibold cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStep(4);
                        voice.speak(copy.stepGuidance[4]);
                      }}
                      className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-display font-bold text-base cursor-pointer"
                    >
                      <span>
                        {copy.continueToDoctors} ({matchingDoctors.length})
                      </span>
                      <ArrowRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* STEP 4: DOCTOR SEARCH & RECOMMENDATION */}
            {step === 4 && (
              <section className="space-y-6">
                <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F2942]">
                        {copy.doctorsHeading}
                      </h2>
                      <p className="text-sm text-slate-600 mt-1">{copy.doctorsSub}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F0F7FF] border border-[#BFD9F2] text-sm font-semibold text-[#0F2942] cursor-pointer self-start"
                    >
                      <MapPin className="w-4 h-4 text-[#0284C7]" />
                      Change Location ({districtFilter === 'All' ? 'All Districts' : districtFilter})
                    </button>
                  </div>

                  {/* Quick Inline Specialty + Search Filter */}
                  <div className="grid sm:grid-cols-3 gap-3 pt-2">
                    <select
                      aria-label="Filter by Specialty"
                      value={selectedSpecialty}
                      onChange={(e) => setSelectedSpecialty(e.target.value)}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-3 text-sm font-semibold"
                    >
                      {dynamicSpecialties.map((sp) => (
                        <option key={sp} value={sp}>
                          {sp}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter by District"
                      value={districtFilter}
                      onChange={(e) => {
                        setDistrictFilter(e.target.value);
                        setTownFilter('All');
                      }}
                      className="rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-3.5 py-3 text-sm font-semibold"
                    >
                      <option value="All">All Districts</option>
                      {districtsList.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>

                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={locationSearch}
                        onChange={(e) => setLocationSearch(e.target.value)}
                        placeholder="Search doctor, hospital, town..."
                        className="w-full pl-10 pr-3 py-3 rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] text-sm"
                      />
                    </div>
                  </div>
                </div>

                {matchingDoctors.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-[#D4E4F4] p-10 text-center space-y-4">
                    <p className="text-base font-medium text-slate-700">
                      {selectedSpecialty !== 'All Specialties'
                        ? `No ${selectedSpecialty} is currently listed in the selected district/filter.`
                        : copy.noDoctorsFound}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      {(aiResult?.relatedSpecialties || [])
                        .filter((rel) =>
                          approvedDoctors.some((d) =>
                            d.specialization.toLowerCase().includes(rel.toLowerCase())
                          )
                        )
                        .map((rel) => (
                          <button
                            key={rel}
                            type="button"
                            onClick={() => setSelectedSpecialty(rel)}
                            className="px-5 py-3 rounded-xl bg-[#0D9488] text-white font-semibold text-sm cursor-pointer"
                          >
                            View {rel}
                          </button>
                        ))}
                      {selectedSpecialty !== 'General Physician' &&
                        approvedDoctors.some((d) =>
                          d.specialization.toLowerCase().includes('general physician')
                        ) && (
                          <button
                            type="button"
                            onClick={() => setSelectedSpecialty('General Physician')}
                            className="px-5 py-3 rounded-xl bg-[#E4F0FC] text-[#0F2942] font-semibold text-sm cursor-pointer"
                          >
                            Consult General Physician First
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSpecialty('All Specialties');
                          setDistrictFilter('All');
                          setTownFilter('All');
                          setVillageFilter('All');
                          setLocationSearch('');
                        }}
                        className="px-6 py-3 rounded-xl bg-[#0284C7] text-white font-semibold text-sm cursor-pointer"
                      >
                        Show All Approved Doctors
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 gap-5">
                    {matchingDoctors.map(({ doc, hospital, availableSlotsCount }) => (
                      <article
                        key={doc.doctorId}
                        className="bg-white rounded-3xl border border-[#D4E4F4] p-6 flex flex-col justify-between gap-5 shadow-sm hover:border-[#0284C7] transition-colors"
                      >
                        <div className="space-y-4">
                          <div className="flex items-start gap-4">
                            <DoctorAvatar doctor={doc} size="md" />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="font-display font-bold text-xl text-[#0F2942]">
                                  {doc.fullName}
                                </h3>
                                {doc.verificationStatus === 'verified' ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                    <ShieldCheck className="w-4 h-4" />
                                    Verified Credentials
                                  </span>
                                ) : (
                                  <span className="text-xs font-semibold text-amber-700">
                                    Verification Pending
                                  </span>
                                )}
                              </div>
                              <p className="text-sm font-semibold text-[#0284C7] mt-0.5">
                                {doc.specialization}
                              </p>
                              <p className="text-xs text-slate-600 mt-1">
                                {doc.qualifications} ·{' '}
                                {doc.verifiedExperience !== null
                                  ? `${doc.verifiedExperience} yrs Verified Experience`
                                  : `${doc.declaredExperience} yrs Declared (Unverified)`}
                              </p>
                            </div>
                          </div>

                          <div className="rounded-2xl bg-[#F8FBFF] border border-[#E4F0FC] p-4 space-y-1.5 text-sm">
                            <div className="flex items-start gap-2">
                              <Building2 className="w-4 h-4 text-[#0D9488] mt-0.5 shrink-0" />
                              <div>
                                <p className="font-semibold text-[#0F2942]">
                                  {hospital?.hospitalName}
                                </p>
                                <p className="text-xs text-slate-600">{hospital?.fullAddress}</p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-1">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
                                {doc.consultationTimings} ({doc.workingDays.join(', ')})
                              </span>
                              {doc.consultationFee !== undefined && (
                                <span className="font-mono-tabular font-semibold text-[#0F2942]">
                                  Fee: ₹{doc.consultationFee}
                                </span>
                              )}
                              <span className="font-semibold text-[#0D9488] tabular-nums">
                                {availableSlotsCount} open slots
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <button
                            type="button"
                            onClick={() => setProfileDoctor(doc)}
                            className="px-4 py-3 rounded-xl border border-[#BFD9F2] bg-white hover:bg-[#F0F7FF] text-sm font-semibold text-[#0F2942] cursor-pointer"
                          >
                            {copy.viewProfile}
                          </button>
                          <button
                            type="button"
                            onClick={() => hospital && setLocationHospital(hospital)}
                            className="px-4 py-3 rounded-xl border border-[#BFD9F2] bg-white hover:bg-[#F0F7FF] text-sm font-semibold text-[#0F2942] cursor-pointer"
                          >
                            {copy.viewHospitalLocation}
                          </button>
                          <button
                            type="button"
                            onClick={() => openDoctorBooking(doc)}
                            className="px-4 py-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-bold cursor-pointer"
                          >
                            {copy.bookAppointment}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* STEP 5: APPOINTMENT BOOKING & CONFIRMATION */}
            {step === 5 && bookingDoctor && (
              <section className="bg-white rounded-3xl border border-[#D4E4F4] p-7 sm:p-10 space-y-6 shadow-sm">
                {confirmedAppt ? (
                  <div className="space-y-6">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-8 h-8" />
                      </div>
                      <div>
                        <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F2942]">
                          {copy.confirmedHeading}
                        </h2>
                        <p className="text-sm text-slate-600">
                          Synced live with {bookingDoctor.fullName}’s dashboard and Admin monitor.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-3xl border-2 border-[#BFD9F2] bg-[#F8FBFF] p-6 grid sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-xs text-slate-500">Appointment ID</p>
                        <p className="font-mono-tabular font-bold text-lg text-[#0284C7]">
                          {confirmedAppt.appointmentId}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Booking Status</p>
                        <p className="font-bold text-emerald-700 uppercase">
                          {confirmedAppt.bookingStatus}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Patient Name</p>
                        <p className="font-semibold text-[#0F2942]">{bookingName}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Doctor & Specialty</p>
                        <p className="font-semibold text-[#0F2942]">
                          {bookingDoctor.fullName} · {bookingDoctor.specialization}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Date & Time</p>
                        <p className="font-mono-tabular font-semibold text-[#0F2942]">
                          {confirmedAppt.appointmentDate} at {confirmedAppt.appointmentTime}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Hospital Location</p>
                        <p className="font-semibold text-[#0F2942]">
                          {
                            activeHospitals.find((h) => h.hospitalId === bookingDoctor.hospitalId)
                              ?.hospitalName
                          }
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Visit Classification</p>
                        <p className="font-semibold text-[#0D9488]">
                          {confirmedAppt.visitType === 'regular'
                            ? 'Regular Checkup Visit (Linked to Prior Reports)'
                            : 'New Patient Consultation'}
                        </p>
                      </div>
                      <div className="sm:col-span-2 pt-2 border-t border-[#D4E4F4] flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs text-slate-500">
                            Attendance Readiness & Support Score (Shared with Scheduling Desk)
                          </p>
                          <p className="text-sm font-bold text-[#0F2942] mt-0.5">
                            {confirmedAppt.riskCategory === 'high'
                              ? 'Priority Early Reminder Support'
                              : confirmedAppt.riskCategory === 'medium'
                              ? 'Moderate Support Recommended'
                              : 'Smooth Visit Expected'}{' '}
                            <span className="font-mono-tabular text-[#0284C7]">
                              ({confirmedAppt.noShowProbability}% computed risk)
                            </span>
                          </p>
                        </div>
                        <span
                          className={`text-xs font-bold px-3 py-1.5 rounded-xl capitalize ${
                            confirmedAppt.riskCategory === 'high'
                              ? 'bg-rose-100 text-rose-700'
                              : confirmedAppt.riskCategory === 'medium'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {confirmedAppt.riskCategory} Risk Category
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 no-print">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#0F2942] text-white font-semibold text-sm cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                        {copy.printSlip}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadConfirmation(confirmedAppt)}
                        className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-[#BFD9F2] bg-white text-[#0F2942] font-semibold text-sm cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        {copy.downloadSlip}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTab('appointments');
                        }}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0284C7] text-white font-bold text-sm cursor-pointer"
                      >
                        <Calendar className="w-4 h-4" />
                        {copy.nav.myAppointments}
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleConfirmBooking} className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4F0FC] pb-5">
                      <div className="flex items-center gap-4">
                        <DoctorAvatar doctor={bookingDoctor} size="md" />
                        <div>
                          <h2 className="font-display font-bold text-2xl text-[#0F2942]">
                            {bookingDoctor.fullName}
                          </h2>
                          <p className="text-sm text-slate-600">
                            {bookingDoctor.specialization} · {bookingDoctor.qualifications} ·{' '}
                            {bookingDoctor.verifiedExperience !== null
                              ? `${bookingDoctor.verifiedExperience} yrs Verified`
                              : `${bookingDoctor.declaredExperience} yrs Declared`}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(4)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0284C7] cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        Change Doctor
                      </button>
                    </div>

                    {/* Visit Classification: Regular Checkup vs New Visit */}
                    {(() => {
                      const priorCountWithDocOrHosp = (patientData?.appointments || []).filter(
                        (a) =>
                          a.patientId === activePatient?.patientId &&
                          a.attendanceStatus !== 'cancelled' &&
                          (a.doctorId === bookingDoctor.doctorId ||
                            a.hospitalId === bookingDoctor.hospitalId)
                      ).length;
                      const priorReportsWithDocOrHosp = (patientData?.appointments || []).filter(
                        (a) =>
                          a.patientId === activePatient?.patientId &&
                          (a.doctorId === bookingDoctor.doctorId ||
                            a.hospitalId === bookingDoctor.hospitalId) &&
                          Boolean(a.visitReport)
                      ).length;
                      return (
                        <div className="rounded-2xl border border-[#BFD9F2] bg-[#F0F7FF] p-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold text-[#0F2942]">
                                Are you visiting for a regular checkup or a new consultation?
                              </p>
                              <p className="text-[11px] text-slate-600 mt-0.5">
                                {priorCountWithDocOrHosp > 0
                                  ? `Detected ${priorCountWithDocOrHosp} prior visit(s) and ${priorReportsWithDocOrHosp} medical report(s) at this doctor/hospital — updates Doctor's Regular Patients list & risk calculation.`
                                  : 'Marks your visit as a Regular Checkup or New Patient consultation in the Doctor & Admin portals.'}
                              </p>
                            </div>
                          </div>
                          <div className="grid sm:grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setBookingVisitType('regular')}
                              className={`px-4 py-3 rounded-xl border text-left text-xs font-bold cursor-pointer ${
                                bookingVisitType === 'regular'
                                  ? 'bg-[#0D9488] text-white border-[#0D9488]'
                                  : 'bg-white text-[#0F2942] border-[#BFD9F2]'
                              }`}
                            >
                              Regular Checkup Visit
                              <span className="block font-normal opacity-90 mt-0.5">
                                Follow-up checkup — includes prior visit dates &amp; reports
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setBookingVisitType('new')}
                              className={`px-4 py-3 rounded-xl border text-left text-xs font-bold cursor-pointer ${
                                bookingVisitType === 'new'
                                  ? 'bg-[#0F2942] text-white border-[#0F2942]'
                                  : 'bg-white text-[#0F2942] border-[#BFD9F2]'
                              }`}
                            >
                              New Visit / First Consultation
                              <span className="block font-normal opacity-90 mt-0.5">
                                Adds you to the Doctor&apos;s New Patients list
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Date Picker */}
                    <div className="space-y-2.5">
                      <label className="block text-base font-bold text-[#0F2942]">
                        {copy.selectDate}
                      </label>
                      <div className="flex flex-wrap gap-2.5">
                        {bookingDoctorDates.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              setSelectedDate(d);
                              const firstOpen = (patientData?.slots || []).find(
                                (s) =>
                                  s.doctorId === bookingDoctor.doctorId &&
                                  s.date === d &&
                                  s.availabilityStatus === 'available'
                              );
                              setSelectedSlotId(firstOpen?.slotId || '');
                            }}
                            className={`px-5 py-3 rounded-xl font-mono-tabular text-sm font-semibold cursor-pointer border ${
                              selectedDate === d
                                ? 'bg-[#0F2942] text-white border-[#0F2942]'
                                : 'bg-[#F8FBFF] text-[#0F2942] border-[#BFD9F2] hover:bg-[#E4F0FC]'
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Time Slots Grid */}
                    <div className="space-y-2.5">
                      <label className="block text-base font-bold text-[#0F2942]">
                        {copy.selectSlot}
                      </label>
                      {bookingDoctorDaySlots.length === 0 ? (
                        <p className="text-sm text-slate-500">
                          No slots published for this date yet. Try another date.
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {bookingDoctorDaySlots.map((slot) => {
                            const isOpen = slot.availabilityStatus === 'available';
                            const isSelected = selectedSlotId === slot.slotId;
                            return (
                              <button
                                key={slot.slotId}
                                type="button"
                                disabled={!isOpen}
                                onClick={() => setSelectedSlotId(slot.slotId)}
                                className={`px-4 py-3.5 rounded-2xl border text-center font-mono-tabular text-sm font-bold transition-colors ${
                                  !isOpen
                                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed line-through'
                                    : isSelected
                                    ? 'bg-[#0284C7] border-[#0284C7] text-white cursor-pointer'
                                    : 'bg-[#F8FBFF] border-[#BFD9F2] text-[#0F2942] hover:border-[#0284C7] cursor-pointer'
                                }`}
                              >
                                <div>
                                  {slot.startTime} - {slot.endTime}
                                </div>
                                <div className="text-[11px] font-sans font-medium mt-0.5">
                                  {slot.availabilityStatus === 'available'
                                    ? 'Available'
                                    : slot.availabilityStatus === 'booked'
                                    ? 'Booked'
                                    : 'Unavailable'}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Patient Details */}
                    <div className="grid sm:grid-cols-3 gap-4 pt-2">
                      <div>
                        <label className="block text-sm font-bold text-[#0F2942] mb-1.5">
                          {copy.patientNameLabel}
                        </label>
                        <input
                          type="text"
                          required
                          value={bookingName}
                          onChange={(e) => setBookingName(e.target.value)}
                          className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-4 py-3 text-base"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-[#0F2942] mb-1.5">
                          {copy.patientPhoneLabel}
                        </label>
                        <input
                          type="tel"
                          required
                          value={bookingPhone}
                          onChange={(e) => setBookingPhone(e.target.value)}
                          className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-4 py-3 text-base"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-[#0F2942] mb-1.5">
                          {copy.patientAgeLabel}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={120}
                          value={bookingAge}
                          onChange={(e) => setBookingAge(e.target.value)}
                          className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-4 py-3 text-base"
                        />
                      </div>
                    </div>

                    {/* Patient-Reported Attendance & Travel Risk Factors */}
                    <div className="rounded-3xl border border-[#BFD9F2] bg-[#F8FBFF] p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-[#0284C7]">
                            Visit Support & Attendance Risk Check (Optional)
                          </p>
                          <h3 className="font-display font-bold text-lg text-[#0F2942] mt-0.5">
                            Help us understand any travel or timing challenges for this visit
                          </h3>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Your answers help the hospital desk send timely reminders and keep your
                            visit smooth. Care is never refused based on risk level.
                          </p>
                        </div>
                        <div className="rounded-2xl bg-white border border-[#D4E4F4] px-4 py-2 text-right shrink-0">
                          <p className="text-[11px] font-semibold text-slate-500">
                            Patient Support Impact
                          </p>
                          <p className="font-mono-tabular font-bold text-sm text-[#0F2942]">
                            {(() => {
                              const delta =
                                (bookingRiskProfile.travelDistanceBand === 'long_rural'
                                  ? 15
                                  : bookingRiskProfile.travelDistanceBand === 'moderate'
                                  ? 6
                                  : 0) +
                                (bookingRiskProfile.transportSupport === 'needs_escort'
                                  ? 12
                                  : bookingRiskProfile.transportSupport === 'arranged'
                                  ? -10
                                  : 0) +
                                (bookingRiskProfile.scheduleConflictRisk ? 14 : 0) +
                                (bookingRiskProfile.reachabilityRisk ? 12 : 0);
                              return delta > 0
                                ? `+${delta}% (Early Reminder Recommended)`
                                : delta < 0
                                ? `${delta}% (Lower Risk)`
                                : '0% (Standard)';
                            })()}
                          </p>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-[#0F2942] mb-1.5">
                            Travel Distance to Hospital
                          </label>
                          <select
                            value={bookingRiskProfile.travelDistanceBand}
                            onChange={(e) =>
                              setBookingRiskProfile((prev) => ({
                                ...prev,
                                travelDistanceBand: e.target
                                  .value as PatientRiskProfile['travelDistanceBand'],
                              }))
                            }
                            className="w-full rounded-xl border border-[#BFD9F2] bg-white px-3.5 py-2.5 text-sm font-medium text-[#0F2942]"
                          >
                            <option value="local">Local / Nearby (&lt; 10 km) · Standard (+0%)</option>
                            <option value="moderate">Moderate Travel (10–25 km) · (+6%)</option>
                            <option value="long_rural">
                              Long Rural Travel (&gt; 25 km) · (+15%)
                            </option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#0F2942] mb-1.5">
                            Transport & Companion Availability
                          </label>
                          <select
                            value={bookingRiskProfile.transportSupport}
                            onChange={(e) =>
                              setBookingRiskProfile((prev) => ({
                                ...prev,
                                transportSupport: e.target
                                  .value as PatientRiskProfile['transportSupport'],
                              }))
                            }
                            className="w-full rounded-xl border border-[#BFD9F2] bg-white px-3.5 py-2.5 text-sm font-medium text-[#0F2942]"
                          >
                            <option value="standard">Regular bus / auto commute (+0%)</option>
                            <option value="arranged">
                              Family vehicle / transport confirmed (-10%)
                            </option>
                            <option value="needs_escort">
                              Needs caregiver escort or transport help (+12%)
                            </option>
                          </select>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-white border border-[#D4E4F4] text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={bookingRiskProfile.scheduleConflictRisk}
                            onChange={(e) =>
                              setBookingRiskProfile((prev) => ({
                                ...prev,
                                scheduleConflictRisk: e.target.checked,
                              }))
                            }
                            className="mt-0.5 rounded border-[#BFD9F2]"
                          />
                          <span>
                            <strong className="text-[#0F2942] block">
                              Possible work, farm, or family clash (+14%)
                            </strong>
                            <span className="text-slate-500">
                              Alerts the hospital desk if rescheduling support may be needed
                            </span>
                          </span>
                        </label>

                        <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-white border border-[#D4E4F4] text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={bookingRiskProfile.reachabilityRisk}
                            onChange={(e) =>
                              setBookingRiskProfile((prev) => ({
                                ...prev,
                                reachabilityRisk: e.target.checked,
                              }))
                            }
                            className="mt-0.5 rounded border-[#BFD9F2]"
                          />
                          <span>
                            <strong className="text-[#0F2942] block">
                              Weak mobile signal — send early reminder (+12%)
                            </strong>
                            <span className="text-slate-500">
                              Helps scheduling staff prioritize early reminder calls
                            </span>
                          </span>
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E4F0FC]">
                      <p className="text-xs text-slate-500">
                        Slot availability is re-verified at confirmation to prevent double booking.
                      </p>
                      <button
                        type="submit"
                        disabled={bookingSubmitting || !selectedSlotId}
                        className="px-8 py-4 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white font-display font-bold text-lg cursor-pointer"
                      >
                        {bookingSubmitting ? 'Confirming...' : copy.confirmBookingBtn}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}
          </div>
        )}

        {/* DEDICATED VOICE ASSISTANT PAGE */}
        {tab === 'voice' && (
          <section className="bg-white rounded-3xl border border-[#D4E4F4] p-7 sm:p-10 space-y-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F2942]">
                  {copy.voiceControls.title}
                </h2>
                <p className="text-base text-slate-600 mt-1">
                  Speak in English, Telugu, or Hindi—or tap any quick button below for spoken
                  step-by-step guidance.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(['en', 'te', 'hi'] as LanguageCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleLanguagePick(code, true)}
                    className={`px-4 py-2.5 rounded-xl font-bold text-sm cursor-pointer ${
                      language === code
                        ? 'bg-[#0F2942] text-white'
                        : 'bg-[#F0F7FF] text-[#0F2942] border border-[#BFD9F2]'
                    }`}
                  >
                    {LANGUAGE_META[code].nativeLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() =>
                  voice.isListening
                    ? voice.stopListening()
                    : voice.startListening(handleVoiceCommand)
                }
                className={`py-4 px-5 rounded-2xl font-bold text-base flex items-center justify-center gap-2 cursor-pointer ${
                  voice.isListening ? 'bg-rose-600 text-white' : 'bg-[#0284C7] text-white'
                }`}
              >
                {voice.isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                {voice.isListening ? copy.voiceControls.listening : copy.voiceControls.speak}
              </button>
              <button
                type="button"
                onClick={voice.repeatInstructions}
                className="py-4 px-5 rounded-2xl bg-[#E4F0FC] text-[#0F2942] font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                {copy.voiceControls.repeat}
              </button>
              <button
                type="button"
                onClick={() => voice.speak(pageReadText)}
                className="py-4 px-5 rounded-2xl bg-[#CCFBF1] text-[#0F2942] font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <Volume2 className="w-5 h-5" />
                {copy.voiceControls.readPage}
              </button>
              <button
                type="button"
                onClick={voice.stopSpeaking}
                className="py-4 px-5 rounded-2xl bg-slate-100 text-[#0F2942] font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <Square className="w-5 h-5" />
                {copy.voiceControls.stop}
              </button>
            </div>

            {!voice.speechRecognitionSupported && (
              <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3">
                {copy.voiceControls.unsupportedNotice}
              </p>
            )}

            <div className="rounded-2xl border border-[#D4E4F4] bg-[#F8FBFF] p-5 space-y-3 max-h-80 overflow-y-auto">
              {voiceLog.map((entry, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-2xl text-sm max-w-xl ${
                    entry.speaker === 'assistant'
                      ? 'bg-white border border-[#BFD9F2] text-[#0F2942]'
                      : 'bg-[#0284C7] text-white ml-auto'
                  }`}
                >
                  <p className="text-[11px] font-bold opacity-70 mb-0.5">
                    {entry.speaker === 'assistant' ? 'MediVoice' : 'You'}
                  </p>
                  <p>{entry.text}</p>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!symptomText.trim()) return;
                handleVoiceCommand(symptomText);
              }}
              className="flex gap-3"
            >
              <input
                type="text"
                value={symptomText}
                onChange={(e) => setSymptomText(e.target.value)}
                placeholder={copy.voiceControls.typeFallbackPlaceholder}
                className="flex-1 rounded-2xl border border-[#BFD9F2] bg-[#F8FBFF] px-4 py-3.5 text-base"
              />
              <button
                type="submit"
                className="px-6 py-3.5 rounded-2xl bg-[#0D9488] text-white font-bold text-base cursor-pointer"
              >
                {copy.voiceControls.sendText}
              </button>
            </form>
          </section>
        )}

        {/* MY APPOINTMENTS */}
        {tab === 'appointments' && (
          <section className="space-y-6">
            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display font-extrabold text-2xl text-[#0F2942]">
                  {copy.nav.myAppointments} — {activePatient?.fullName}
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Confirm attendance, request rescheduling, or cancel upcoming appointments.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTab('guided');
                  setStep(2);
                }}
                className="px-5 py-3 rounded-xl bg-[#0284C7] text-white font-bold text-sm cursor-pointer"
              >
                + Book New Appointment
              </button>
            </div>

            {/* Hospital Staff Emergency Wait Notice Banner (Anonymized — Zero Emergency PII) */}
            {(patientData?.patientEmergencyNotices || []).length > 0 && (
              <div className="rounded-3xl border-2 border-rose-300 bg-rose-50 p-5 space-y-3">
                <div className="flex items-center gap-2 text-rose-800 font-display font-extrabold text-base">
                  <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0" />
                  Important Hospital Staff Notice — Doctor Treating Emergency Case
                </div>
                <div className="space-y-2">
                  {(patientData?.patientEmergencyNotices || []).map((notice) => (
                    <div
                      key={notice.emergencyId}
                      className="rounded-2xl border border-rose-200 bg-white p-4 text-xs sm:text-sm space-y-1"
                    >
                      <p className="font-bold text-[#0F2942]">
                        {notice.doctorName} · {notice.hospitalName}
                      </p>
                      <p className="text-slate-700">{notice.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Next-Visit Reminders Delivered by Doctor via Admin Desk */}
            {(patientData?.followUpReminders || []).length > 0 && (
              <div className="bg-white rounded-3xl border border-[#99F6E4] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center">
                      <CalendarCheck2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-lg text-[#0F2942]">
                        Next-Visit Reminders from Your Doctor (
                        {(patientData?.followUpReminders || []).length})
                      </h3>
                      <p className="text-xs text-slate-600">
                        Regular checkup follow-up reminders prepared by your doctor and dispatched by
                        the hospital desk.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-3">
                  {(patientData?.followUpReminders || []).map((rem) => {
                    const doc = patientData?.doctors.find((d) => d.doctorId === rem.doctorId);
                    const hosp = patientData?.hospitals.find((h) => h.hospitalId === rem.hospitalId);
                    return (
                      <div
                        key={rem.reminderId}
                        className="rounded-2xl border border-[#D4E4F4] bg-[#F8FBFF] p-4 space-y-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-bold text-sm text-[#0F2942]">
                            {doc?.fullName || rem.doctorId} ·{' '}
                            <span className="text-[#0284C7] font-semibold">
                              {hosp?.hospitalName || rem.hospitalId}
                            </span>
                          </p>
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#CCFBF1] text-[#0F766E] font-mono-tabular font-bold">
                            Next Visit: {rem.suggestedNextDate}
                          </span>
                        </div>
                        <p className="text-slate-700 leading-relaxed">{rem.message}</p>
                        {rem.reportSummary && (
                          <p className="rounded-xl bg-white border border-[#E4F0FC] px-3 py-2 text-[11px] text-slate-600">
                            <strong className="text-[#0F2942]">Report Summary:</strong>{' '}
                            {rem.reportSummary}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-slate-500">
                            Delivered {rem.sentByAdminAt ? rem.sentByAdminAt.slice(0, 10) : ''}
                          </span>
                          {doc && (
                            <button
                              type="button"
                              onClick={() => openDoctorBooking(doc)}
                              className="px-3 py-1.5 rounded-lg bg-[#0D9488] text-white font-bold cursor-pointer"
                            >
                              Book Follow-Up Visit
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-4">
              <h3 className="font-display font-bold text-lg text-[#0F2942]">
                Upcoming Appointments ({upcomingAppts.length})
              </h3>
              {upcomingAppts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#D4E4F4] p-6 text-sm text-slate-600">
                  No upcoming appointments for {activePatient?.fullName}.
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {upcomingAppts.map((appt) => {
                    const doc = patientData?.doctors.find((d) => d.doctorId === appt.doctorId);
                    const hosp = patientData?.hospitals.find((h) => h.hospitalId === appt.hospitalId);
                    const pred = patientData?.predictions.find((p) => p.appointmentId === appt.appointmentId);
                    const isEditingSupport = editingSupportApptId === appt.appointmentId;
                    const factors = pred?.contributingFactors || [];
                    const graceMins =
                      appt.checkInGraceMinutes ?? patientData?.settings.appointmentGraceMinutes ?? 15;
                    const arrivalDeadline = addMinutesToTime(appt.appointmentTime, graceMins);
                    return (
                      <div
                        key={appt.appointmentId}
                        className="bg-white rounded-3xl border border-[#D4E4F4] p-6 space-y-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-mono-tabular text-xs font-semibold text-[#0284C7]">
                                {appt.appointmentId} · {appt.bookingStatus}
                              </p>
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                                  appt.visitType === 'regular'
                                    ? 'bg-[#CCFBF1] text-[#0F766E]'
                                    : 'bg-[#E4F0FC] text-[#0F2942]'
                                }`}
                              >
                                {appt.visitType === 'regular' ? 'Regular Checkup' : 'New Visit'}
                              </span>
                              {appt.reallocatedFromAppointmentId && (
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                                  Priority High-Risk Slot Assigned
                                </span>
                              )}
                            </div>
                            <h4 className="font-display font-bold text-lg text-[#0F2942] mt-0.5">
                              {doc?.fullName}
                            </h4>
                            <p className="text-sm text-slate-600">
                              {doc?.specialization} · {hosp?.hospitalName}
                            </p>
                          </div>
                          <div className="text-right space-y-1">
                            <span className="inline-block font-mono-tabular text-sm font-bold text-[#0F2942] bg-[#F0F7FF] px-3 py-1.5 rounded-xl">
                              {appt.appointmentDate} · {appt.appointmentTime}
                            </span>
                            <p className="text-[11px] font-semibold text-[#0284C7] flex items-center justify-end gap-1">
                              <Clock className="w-3 h-3" />
                              Arrive by {arrivalDeadline} ({graceMins}m limit)
                            </p>
                          </div>
                        </div>

                        {appt.arrivalStatus === 'emergency_delayed' && (
                          <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900 font-semibold">
                            Hospital Staff Update: Your doctor is currently treating an emergency
                            patient first. Please wait in the waiting area—you will be called next.
                          </div>
                        )}

                        {(appt.arrivalStatus === 'late_pending_outreach' ||
                          (appt.outreachAttempts || []).length > 0) &&
                          appt.arrivalStatus !== 'arrived' &&
                          appt.arrivalStatus !== 'on_my_way' && (
                            <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="font-bold">
                                  Urgent Punctuality Alert (SMS / Call Sent)
                                </p>
                                <p>
                                  You have passed the {graceMins}-minute arrival window. Confirm now
                                  so your slot is not reassigned to a high-risk patient.
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  void updateArrivalStatus(appt.appointmentId, 'on_my_way')
                                }
                                className="px-3.5 py-2 rounded-xl bg-[#0F2942] text-white font-bold cursor-pointer shrink-0"
                              >
                                I&apos;m On My Way
                              </button>
                            </div>
                          )}

                        {appt.reallocatedReason && (
                          <div className="rounded-2xl border border-[#99F6E4] bg-[#F0FDFA] px-4 py-2.5 text-xs text-[#0F766E] font-semibold">
                            {appt.reallocatedReason}
                          </div>
                        )}

                        <p className="text-xs text-slate-600">
                          Reminder Status:{' '}
                          <strong className="text-[#0F2942]">
                            {appt.reminderStatus === 'confirmed_by_patient'
                              ? 'Confirmed by You'
                              : appt.reminderStatus === 'sent_in_app'
                              ? 'In-App Reminder Sent'
                              : 'Pending'}
                          </strong>
                          {' · '}Arrival:{' '}
                          <strong className="capitalize text-[#0F2942]">
                            {(appt.arrivalStatus || 'pending').replace(/_/g, ' ')}
                          </strong>
                        </p>

                        {/* Friendly Visit Risk & Support Factors Breakdown */}
                        <div className="rounded-2xl border border-[#D4E4F4] bg-[#F8FBFF] p-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F2942]">
                              {appt.riskCategory === 'high' ? (
                                <AlertTriangle className="w-4 h-4 text-rose-600" />
                              ) : (
                                <Info className="w-4 h-4 text-[#0284C7]" />
                              )}
                              <span>Attendance Risk & Support Factors</span>
                            </div>
                            <span
                              className={`text-xs font-mono-tabular font-bold px-2.5 py-1 rounded-lg ${
                                appt.riskCategory === 'high'
                                  ? 'bg-rose-100 text-rose-700'
                                  : appt.riskCategory === 'medium'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {appt.noShowProbability}% ·{' '}
                              {appt.riskCategory === 'high'
                                ? 'Extra Support'
                                : appt.riskCategory === 'medium'
                                ? 'Early Reminder'
                                : 'Smooth Visit'}
                            </span>
                          </div>

                          {factors.length > 0 && (
                            <div className="space-y-1 text-xs">
                              {factors.slice(0, 6).map((f, idx) => (
                                <div
                                  key={f.id || idx}
                                  className="flex items-center justify-between gap-2 text-slate-700"
                                >
                                  <span className="truncate">
                                    • {f.factor}{' '}
                                    {f.source === 'patient_reported' && (
                                      <span className="text-[#0284C7] font-semibold">
                                        (Your check)
                                      </span>
                                    )}
                                    {f.source === 'visit_report' && (
                                      <span className="text-[#0D9488] font-semibold">
                                        (Visit report)
                                      </span>
                                    )}
                                    {f.source === 'admin_ordered' && (
                                      <span className="text-[#0F2942] font-semibold">
                                        (Hospital note)
                                      </span>
                                    )}
                                  </span>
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
                          )}

                          <div className="pt-1 flex items-center justify-between gap-2 border-t border-[#E4F0FC]">
                            <p className="text-[11px] text-slate-500">
                              18% baseline + booking, history, visit reports &amp; your travel inputs
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditingSupport) {
                                  setEditingSupportApptId(null);
                                } else {
                                  setEditingSupportApptId(appt.appointmentId);
                                  setDraftApptRiskProfile(
                                    appt.patientRiskProfile || {
                                      travelDistanceBand: 'local',
                                      transportSupport: 'standard',
                                      scheduleConflictRisk: false,
                                      reachabilityRisk: false,
                                    }
                                  );
                                }
                              }}
                              className="text-xs font-bold text-[#0284C7] hover:underline cursor-pointer shrink-0"
                            >
                              {isEditingSupport ? 'Close Editor' : 'Update My Risk Factors'}
                            </button>
                          </div>

                          {isEditingSupport && (
                            <div className="mt-2 pt-3 border-t border-[#D4E4F4] space-y-3 text-xs">
                              <div className="grid sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block font-bold text-[#0F2942] mb-1">
                                    Travel Distance
                                  </label>
                                  <select
                                    value={draftApptRiskProfile.travelDistanceBand}
                                    onChange={(e) =>
                                      setDraftApptRiskProfile((prev) => ({
                                        ...prev,
                                        travelDistanceBand: e.target
                                          .value as PatientRiskProfile['travelDistanceBand'],
                                      }))
                                    }
                                    className="w-full rounded-lg border border-[#BFD9F2] bg-white px-2.5 py-2 text-xs"
                                  >
                                    <option value="local">Local (&lt; 10 km) (+0%)</option>
                                    <option value="moderate">Moderate (10–25 km) (+6%)</option>
                                    <option value="long_rural">Long Rural (&gt; 25 km) (+15%)</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block font-bold text-[#0F2942] mb-1">
                                    Transport Help
                                  </label>
                                  <select
                                    value={draftApptRiskProfile.transportSupport}
                                    onChange={(e) =>
                                      setDraftApptRiskProfile((prev) => ({
                                        ...prev,
                                        transportSupport: e.target
                                          .value as PatientRiskProfile['transportSupport'],
                                      }))
                                    }
                                    className="w-full rounded-lg border border-[#BFD9F2] bg-white px-2.5 py-2 text-xs"
                                  >
                                    <option value="standard">Regular commute (+0%)</option>
                                    <option value="arranged">Family transport ready (-10%)</option>
                                    <option value="needs_escort">Needs escort / help (+12%)</option>
                                  </select>
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-3">
                                <label className="flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={draftApptRiskProfile.scheduleConflictRisk}
                                    onChange={(e) =>
                                      setDraftApptRiskProfile((prev) => ({
                                        ...prev,
                                        scheduleConflictRisk: e.target.checked,
                                      }))
                                    }
                                  />
                                  <span>Work / shift clash (+14%)</span>
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={draftApptRiskProfile.reachabilityRisk}
                                    onChange={(e) =>
                                      setDraftApptRiskProfile((prev) => ({
                                        ...prev,
                                        reachabilityRisk: e.target.checked,
                                      }))
                                    }
                                  />
                                  <span>Weak mobile signal (+12%)</span>
                                </label>
                              </div>
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  disabled={savingApptRisk}
                                  onClick={async () => {
                                    setSavingApptRisk(true);
                                    const ok = await updateAppointment(appt.appointmentId, {
                                      patientRiskProfile: draftApptRiskProfile,
                                    });
                                    setSavingApptRisk(false);
                                    if (ok) setEditingSupportApptId(null);
                                  }}
                                  className="px-3.5 py-2 rounded-lg bg-[#0284C7] text-white font-bold cursor-pointer disabled:opacity-60"
                                >
                                  {savingApptRisk ? 'Updating...' : 'Save & Recalculate'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {appt.reminderStatus !== 'confirmed_by_patient' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateAppointment(appt.appointmentId, {
                                  reminderStatus: 'confirmed_by_patient',
                                })
                              }
                              className="px-4 py-2.5 rounded-xl bg-[#0D9488] text-white text-xs font-bold cursor-pointer"
                            >
                              Confirm Attendance (-15% Risk)
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleAppt(appt);
                              setRescheduleSlotId('');
                            }}
                            className="px-4 py-2.5 rounded-xl border border-[#BFD9F2] bg-white text-[#0F2942] text-xs font-bold cursor-pointer"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateAppointment(appt.appointmentId, {
                                bookingStatus: 'cancelled',
                                attendanceStatus: 'cancelled',
                              })
                            }
                            className="px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                          {hosp && (
                            <button
                              type="button"
                              onClick={() => setLocationHospital(hosp)}
                              className="px-4 py-2.5 rounded-xl bg-[#F0F7FF] text-[#0284C7] text-xs font-bold cursor-pointer"
                            >
                              Hospital Map
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-3 pt-2">
              <h3 className="font-display font-bold text-lg text-[#0F2942]">
                Previous Visits &amp; Medical Reports ({pastAppts.length})
              </h3>
              {pastAppts.length === 0 ? (
                <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6 text-sm text-slate-500 text-center">
                  No past appointments or visit reports recorded yet.
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {pastAppts.map((appt) => {
                    const doc = patientData?.doctors.find((d) => d.doctorId === appt.doctorId);
                    const hosp = patientData?.hospitals.find((h) => h.hospitalId === appt.hospitalId);
                    return (
                      <div
                        key={appt.appointmentId}
                        className="bg-white rounded-3xl border border-[#D4E4F4] p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-tabular text-xs font-bold text-[#0284C7]">
                                {appt.appointmentId}
                              </span>
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                                  appt.visitType === 'regular'
                                    ? 'bg-[#CCFBF1] text-[#0F766E]'
                                    : 'bg-[#E4F0FC] text-[#0F2942]'
                                }`}
                              >
                                {appt.visitType === 'regular' ? 'Regular Checkup' : 'New Visit'}
                              </span>
                              <span className="text-[11px] font-bold capitalize text-slate-600">
                                · {appt.attendanceStatus.replace('_', ' ')}
                              </span>
                            </div>
                            <p className="font-display font-bold text-base text-[#0F2942] mt-1">
                              {doc?.fullName || appt.doctorId}
                            </p>
                            <p className="text-xs text-slate-600">
                              {hosp?.hospitalName || appt.hospitalId}
                            </p>
                          </div>
                          <span className="font-mono-tabular text-xs font-bold text-[#0F2942] bg-[#F8FBFF] border border-[#E4F0FC] px-3 py-1.5 rounded-xl">
                            {appt.appointmentDate} · {appt.appointmentTime}
                          </span>
                        </div>

                        {(appt.arrivalStatus === 'no_response_reallocated' ||
                          appt.reallocatedReason) && (
                          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                            <strong>Slot Update:</strong>{' '}
                            {appt.reallocatedReason ||
                              'Slot reallocated to a high-risk priority patient after no response to late SMS/call outreach.'}
                          </div>
                        )}

                        {appt.visitReport ? (
                          <div className="rounded-2xl border border-[#BFD9F2] bg-[#F8FBFF] p-3.5 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#0F2942] flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5 text-[#0284C7]" />
                                {appt.visitReport.reportTitle}
                              </span>
                              {appt.visitReport.recommendedNextVisitDate && (
                                <span className="font-mono-tabular text-[11px] font-bold text-[#0D9488]">
                                  Next Visit: {appt.visitReport.recommendedNextVisitDate}
                                </span>
                              )}
                            </div>
                            <p className="text-slate-600">
                              <strong>Vitals:</strong> {appt.visitReport.vitalsSummary}
                            </p>
                            <p className="text-slate-700 leading-relaxed">
                              <strong>Doctor Findings:</strong> {appt.visitReport.findings}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500 italic">
                            No medical visit report attached to this appointment yet.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* HOSPITAL LOCATIONS */}
        {tab === 'hospitals' && (
          <section className="space-y-6">
            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-6">
              <h2 className="font-display font-extrabold text-2xl text-[#0F2942]">
                {copy.nav.hospitalLocations}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Active demonstration hospitals & clinics with Google Maps links and directions.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-5">
              {activeHospitals.map((h) => {
                const linkedDocs = approvedDoctors.filter((d) => d.hospitalId === h.hospitalId);
                return (
                  <div
                    key={h.hospitalId}
                    className="bg-white rounded-3xl border border-[#D4E4F4] p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#0D9488]">{h.hospitalType}</p>
                      <h3 className="font-display font-bold text-xl text-[#0F2942]">
                        {h.hospitalName}
                      </h3>
                      <p className="text-sm text-slate-600">{h.fullAddress}</p>
                      <p className="text-xs text-slate-500">
                        {h.district} District · {h.town}
                        {h.village ? ` · ${h.village}` : ''} · {linkedDocs.length} approved doctors
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => setLocationHospital(h)}
                        className="px-4 py-2.5 rounded-xl bg-[#0284C7] text-white text-sm font-bold cursor-pointer"
                      >
                        {copy.viewHospitalLocation}
                      </button>
                      <a
                        href={h.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2.5 rounded-xl border border-[#BFD9F2] text-[#0F2942] text-sm font-semibold"
                      >
                        Open Google Maps
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* PROFILE */}
        {tab === 'profile' && (
          <section className="bg-white rounded-3xl border border-[#D4E4F4] p-7 sm:p-10 max-w-2xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-extrabold text-2xl text-[#0F2942]">
                  My Private Patient Profile
                </h2>
                <p className="text-sm text-slate-600">
                  Signed-in Account: <span className="font-mono-tabular font-semibold">{activePatient.patientId}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => void logoutPatient()}
                className="px-4 py-2 rounded-xl bg-[#E4F0FC] text-[#0F2942] text-sm font-semibold cursor-pointer"
              >
                Sign Out / Switch Account
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await updatePatient(activePatient.patientId, {
                  fullName: profileForm.fullName || activePatient.fullName,
                  phone: profileForm.phone || activePatient.phone,
                  age: profileForm.age ? Number(profileForm.age) : activePatient.age,
                  preferredLanguage: language,
                });
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-bold mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={profileForm.fullName || activePatient.fullName || ''}
                  onChange={(e) => setProfileForm((f) => ({ ...f, fullName: e.target.value }))}
                  className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-4 py-3 text-base"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    value={profileForm.phone || activePatient.phone || ''}
                    onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-4 py-3 text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">Age (Optional)</label>
                  <input
                    type="number"
                    value={profileForm.age || (activePatient.age ? String(activePatient.age) : '')}
                    onChange={(e) => setProfileForm((f) => ({ ...f, age: e.target.value }))}
                    className="w-full rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] px-4 py-3 text-base"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-6 py-3.5 rounded-2xl bg-[#0284C7] text-white font-bold text-base cursor-pointer"
              >
                Save Profile Changes
              </button>
            </form>
          </section>
        )}

        {/* HELP & GUIDANCE */}
        {tab === 'help' && (
          <section className="bg-white rounded-3xl border border-[#D4E4F4] p-7 sm:p-10 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F2942]">
                {copy.nav.help}
              </h2>
              <button
                type="button"
                onClick={() =>
                  voice.speak(
                    Object.values(copy.stepGuidance).join(' ')
                  )
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0D9488] text-white font-bold text-sm cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Read All Steps Aloud
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5].map((num) => (
                <div
                  key={num}
                  className="p-5 rounded-2xl border border-[#E4F0FC] bg-[#F8FBFF] space-y-2"
                >
                  <p className="font-display font-bold text-base text-[#0284C7]">Step {num}</p>
                  <p className="text-sm text-[#0F2942] leading-relaxed">{copy.stepGuidance[num]}</p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 flex items-start gap-3">
              <Phone className="w-5 h-5 text-rose-700 mt-0.5 shrink-0" />
              <div className="text-sm text-rose-900">
                <p className="font-bold">Emergency Safety Guidance</p>
                <p className="mt-1">
                  If you experience severe chest pain, breathing trouble, sudden weakness, or heavy
                  bleeding, do not wait for an online slot. Call emergency services (108 / 112) or
                  go directly to the nearest emergency hospital.
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Doctor Full Profile Modal */}
      {profileDoctor && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2942]/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-[#D4E4F4] shadow-xl max-w-2xl w-full p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <DoctorAvatar doctor={profileDoctor} size="lg" />
                <div>
                  <h3 className="font-display font-bold text-2xl text-[#0F2942]">
                    {profileDoctor.fullName}
                  </h3>
                  <p className="text-base font-semibold text-[#0284C7]">
                    {profileDoctor.specialization}
                  </p>
                  <p className="text-sm text-slate-600">{profileDoctor.qualifications}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileDoctor(null)}
                className="p-2 rounded-xl hover:bg-[#F0F7FF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-sm bg-[#F8FBFF] border border-[#E4F0FC] rounded-2xl p-4">
              <div>
                <p className="text-xs text-slate-500">Medical Registration</p>
                <p className="font-mono-tabular font-semibold text-[#0F2942]">
                  {profileDoctor.medicalRegistrationNumber}
                </p>
                <p className="text-xs text-slate-600">{profileDoctor.registrationAuthority}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Experience Verification</p>
                <p className="font-semibold text-emerald-700 flex items-center gap-1">
                  <FileCheck2 className="w-4 h-4" />
                  {profileDoctor.verifiedExperience !== null
                    ? `${profileDoctor.verifiedExperience} yrs Verified (${profileDoctor.verificationDate})`
                    : 'Pending Admin Verification'}
                </p>
                <p className="text-xs text-slate-500">
                  Declared: {profileDoctor.declaredExperience} yrs · Post-Reg:{' '}
                  {profileDoctor.calculatedExperience} yrs
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Medical College & Graduation</p>
                <p className="font-medium text-[#0F2942]">
                  {profileDoctor.college} ({profileDoctor.graduationYear})
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Certifications & Awards</p>
                <p className="font-medium text-[#0F2942]">
                  {profileDoctor.certifications.join(', ') || '—'}
                </p>
                {profileDoctor.awards && (
                  <p className="text-xs text-[#0D9488] flex items-center gap-1 mt-0.5">
                    <Award className="w-3.5 h-3.5" />
                    {profileDoctor.awards}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setProfileDoctor(null)}
                className="px-5 py-3 rounded-xl border border-[#BFD9F2] font-semibold text-sm cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = profileDoctor;
                  setProfileDoctor(null);
                  openDoctorBooking(target);
                }}
                className="px-6 py-3 rounded-xl bg-[#0284C7] text-white font-bold text-sm cursor-pointer"
              >
                {copy.bookAppointment}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleAppt && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2942]/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-[#D4E4F4] shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#0F2942]">
                Reschedule {rescheduleAppt.appointmentId}
              </h3>
              <button
                type="button"
                onClick={() => setRescheduleAppt(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Select a new available slot for the same doctor:
            </p>
            <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto">
              {rescheduleAvailableSlots.slice(0, 12).map((s) => (
                <button
                  key={s.slotId}
                  type="button"
                  onClick={() => setRescheduleSlotId(s.slotId)}
                  className={`p-3 rounded-xl border text-xs font-mono-tabular font-semibold text-left cursor-pointer ${
                    rescheduleSlotId === s.slotId
                      ? 'bg-[#0284C7] text-white border-[#0284C7]'
                      : 'bg-[#F8FBFF] border-[#BFD9F2] text-[#0F2942]'
                  }`}
                >
                  {s.date} · {s.startTime}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleAppt(null)}
                className="px-4 py-2.5 rounded-xl border border-[#BFD9F2] text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rescheduleSlotId}
                onClick={async () => {
                  await updateAppointment(rescheduleAppt.appointmentId, {
                    newSlotId: rescheduleSlotId,
                  });
                  setRescheduleAppt(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#0284C7] text-white disabled:opacity-50 text-sm font-bold cursor-pointer"
              >
                Confirm New Time
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hospital Google Maps Modal */}
      <HospitalLocationModal
        hospital={locationHospital}
        doctorsAtHospital={approvedDoctors.filter(
          (d) => d.hospitalId === locationHospital?.hospitalId
        )}
        onClose={() => setLocationHospital(null)}
      />

      {/* Persistent Floating MediVoice Assistant */}
      <FloatingMediVoice
        language={language}
        onChangeLanguage={(lang) => handleLanguagePick(lang, true)}
        isListening={voice.isListening}
        isSpeaking={voice.isSpeaking}
        speechRecognitionSupported={voice.speechRecognitionSupported}
        voiceError={voice.voiceError}
        lastSpokenText={voice.lastSpokenText}
        pageReadText={pageReadText}
        onSpeakCommand={() => voice.startListening(handleVoiceCommand)}
        onStopListening={voice.stopListening}
        onRepeat={voice.repeatInstructions}
        onReadPage={(text) => voice.speak(text)}
        onStopVoice={voice.stopSpeaking}
        onSubmitCommand={handleVoiceCommand}
      />
    </div>
  );
};
