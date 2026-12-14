export type LanguageCode = 'en' | 'te' | 'hi';

export type UserRole = 'admin' | 'doctor' | 'patient';

export interface AdminProfile {
  adminId: string;
  fullName: string;
  email: string;
  region: string;
}

export interface PublicAdminWorkspace extends AdminProfile {
  claimed: boolean;
}

export interface AdminAccount extends AdminProfile {
  passwordHash: string | null;
  createdAt: string;
}

export interface PublicDoctorWorkspace {
  doctorId: string;
  fullName: string;
  specialization: string;
  hospitalId: string;
  hospitalName: string;
  email: string;
  profileStatus: Doctor['profileStatus'];
  claimed: boolean;
}

export interface PublicPatientWorkspace {
  patientId: string;
  fullName: string;
  preferredLanguage: LanguageCode;
  claimed: boolean;
}

export interface User {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  createdAt: string;
  accountStatus: 'active' | 'inactive' | 'pending';
}

export interface HospitalChangeRequest {
  hospitalName: string;
  hospitalType: string;
  state: string;
  district: string;
  town: string;
  village: string;
  fullAddress: string;
  postalCode: string;
  latitude?: number;
  longitude?: number;
  mapsUrl: string;
  workingDays: string[];
  consultationTimings: string;
  appointmentDuration: number;
  requestedAt: string;
}

export interface Doctor {
  doctorId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  photograph: string;
  medicalRegistrationNumber: string;
  registrationAuthority: string;
  specialization: string;
  qualifications: string;
  college: string;
  graduationYear: number;
  registrationYear: number;
  certifications: string[];
  awards: string;
  supportingDocuments: string[];
  declaredExperience: number;
  calculatedExperience: number;
  verifiedExperience: number | null;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  verificationDate: string | null;
  verificationNotes?: string;
  hospitalId: string;
  pendingHospitalChange?: HospitalChangeRequest | null;
  workingDays: string[];
  consultationTimings: string;
  appointmentDuration: number;
  consultationFee?: number;
  profileStatus: 'pending' | 'approved' | 'rejected' | 'suspended';
  passwordHash?: string | null;
  ownerAdminId?: string;
  isDemoData: boolean;
}

export interface Patient {
  patientId: string;
  fullName: string;
  age?: number;
  phone: string;
  preferredLanguage: LanguageCode;
  priorAttendedCount: number;
  priorCancelledCount: number;
  priorNoShowCount: number;
  createdAt: string;
  passwordHash?: string | null;
  ownerAdminId?: string;
  isDemoData: boolean;
}

export interface Hospital {
  hospitalId: string;
  hospitalName: string;
  hospitalType: 'Multi-Specialty Hospital' | 'Community Clinic' | 'Specialty Center' | 'Primary Health Center';
  state: string;
  district: string;
  town: string;
  village: string;
  fullAddress: string;
  postalCode: string;
  latitude?: number;
  longitude?: number;
  mapsUrl: string;
  attenderName?: string;
  attenderPhone?: string;
  status: 'active' | 'inactive';
  ownerAdminId?: string;
  isDemoData: boolean;
}

export type BookingStatus = 'confirmed' | 'rescheduled' | 'cancelled';
export type AttendanceStatus = 'upcoming' | 'attended' | 'no_show' | 'cancelled';
export type ReminderStatus = 'pending' | 'sent_in_app' | 'confirmed_by_patient';
export type RiskCategory = 'low' | 'medium' | 'high';
export type VisitType = 'regular' | 'new';

export type ReportRiskSignal =
  | 'stable_adherent'
  | 'needs_monitoring'
  | 'missed_medication_or_follow_up'
  | 'missed_lab_or_unstable';

export interface VisitReport {
  reportId: string;
  reportTitle: string;
  vitalsSummary?: string;
  findings: string;
  reportRiskSignal: ReportRiskSignal;
  recommendedNextVisitDate?: string;
  doctorNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DoctorFollowUpReminder {
  reminderId: string;
  patientId: string;
  doctorId: string;
  hospitalId: string;
  sourceAppointmentId?: string;
  reportSummary: string;
  suggestedNextDate: string;
  message: string;
  status: 'requested_by_doctor' | 'sent_by_admin';
  createdAt: string;
  sentByAdminAt?: string;
  ownerAdminId?: string;
}

export interface CustomRiskFactor {
  id: string;
  factor: string;
  impactPercent: number;
  direction: 'increases_risk' | 'reduces_risk';
}

export interface PatientRiskProfile {
  travelDistanceBand: 'local' | 'moderate' | 'long_rural';
  transportSupport: 'arranged' | 'standard' | 'needs_escort';
  scheduleConflictRisk: boolean;
  reachabilityRisk: boolean;
  notes?: string;
}

export type ArrivalStatus =
  | 'pending'
  | 'arrived'
  | 'on_my_way'
  | 'late_pending_outreach'
  | 'no_response_reallocated'
  | 'emergency_delayed';

export interface OutreachAttempt {
  id: string;
  channel: 'sms' | 'call';
  phoneNumber: string;
  message: string;
  outcome: 'sent' | 'no_response' | 'answered_coming';
  timestamp: string;
}

export interface Appointment {
  appointmentId: string;
  patientId: string;
  doctorId: string;
  hospitalId: string;
  slotId: string;
  appointmentDate: string;
  appointmentTime: string;
  reasonForVisit?: string;
  suggestedSpecialty?: string;
  visitType?: VisitType;
  visitReport?: VisitReport;
  bookingStatus: BookingStatus;
  attendanceStatus: AttendanceStatus;
  arrivalStatus?: ArrivalStatus;
  checkInGraceMinutes?: number;
  outreachAttempts?: OutreachAttempt[];
  reallocatedFromAppointmentId?: string;
  reallocatedReason?: string;
  createdAt: string;
  reminderStatus: ReminderStatus;
  noShowProbability: number;
  riskCategory: RiskCategory;
  patientRiskProfile?: PatientRiskProfile;
  customRiskFactors?: CustomRiskFactor[];
  ownerAdminId?: string;
  isDemoData: boolean;
}

export interface Slot {
  slotId: string;
  doctorId: string;
  hospitalId: string;
  date: string;
  startTime: string;
  endTime: string;
  availabilityStatus: 'available' | 'booked' | 'blocked';
  appointmentId: string | null;
  ownerAdminId?: string;
}

export type FactorSource =
  | 'patient_history'
  | 'booking_signal'
  | 'patient_reported'
  | 'visit_report'
  | 'admin_ordered';

export interface ContributingFactor {
  id?: string;
  order?: number;
  isCustom?: boolean;
  source?: FactorSource;
  numericDelta?: number;
  factor: string;
  impact: string;
  direction: 'increases_risk' | 'reduces_risk';
}

export interface PredictionCalculationBreakdown {
  baseRate: number;
  patientHistoryDelta: number;
  bookingSignalDelta: number;
  patientReportedDelta: number;
  reportRiskDelta?: number;
  adminOrderedDelta: number;
  rawScore: number;
  clampedScore: number;
  highRiskThreshold: number;
  mediumRiskThreshold: number;
  signalsEvaluated: {
    priorNoShowCount: number;
    priorAttendedCount: number;
    priorCancelledCount: number;
    leadDays: number;
    reminderStatus: ReminderStatus;
    appointmentTime: string;
    dayOfWeekLabel: string;
    travelDistanceBand: 'local' | 'moderate' | 'long_rural';
    transportSupport: 'arranged' | 'standard' | 'needs_escort';
    scheduleConflictRisk: boolean;
    reachabilityRisk: boolean;
    visitType?: VisitType;
    priorVisitReportsCount?: number;
    latestReportRiskSignal?: ReportRiskSignal | 'none';
  };
}

export interface Prediction {
  predictionId: string;
  appointmentId: string;
  probability: number;
  riskCategory: RiskCategory;
  reminderPriority: '1 - Urgent' | '2 - High' | '3 - Standard';
  contributingFactors: ContributingFactor[];
  calculationBreakdown?: PredictionCalculationBreakdown;
  modelVersion: string;
  predictionTimestamp: string;
  predictionType: 'simulated_baseline';
  ownerAdminId?: string;
}

export interface ReminderNotification {
  id: string;
  targetRole: UserRole;
  targetId: string;
  title: string;
  message: string;
  priority: 'urgent' | 'high' | 'normal';
  createdAt: string;
  read: boolean;
}

export interface SpecialtyRecommendation {
  enteredDescription: string;
  suggestedSpecialty: string;
  relatedSpecialties?: string[];
  shortExplanation: string;
  evaluationFocus?: string;
  confidenceIndicator: 'High' | 'Moderate' | 'Needs Clarification';
  safetyMessage: string;
  urgentEvaluationNeeded: boolean;
  clarificationPrompt?: string;
  modelUsed?: string;
  source: 'gemini_ai';
}

export interface SimulationRequest {
  doctorId: string;
  date: string;
  proposedDurationMinutes: number;
  enableOverbookingSimulation: boolean;
  maxOverbookSlots: number;
  maxWaitLimitMinutes: number;
}

export interface SimulationScheduleSlot {
  label: string;
  time: string;
  status: 'occupied' | 'available' | 'blocked' | 'simulated_overbook';
  riskCategory?: RiskCategory;
  probability?: number;
}

export interface SimulationResult {
  doctorId: string;
  doctorName: string;
  date: string;
  original: {
    totalSlots: number;
    bookedSlots: number;
    blockedSlots: number;
    availableSlots: number;
    expectedAttended: number;
    expectedNoShows: number;
    utilisationPct: number;
    estimatedWaitMinutes: number;
    slots: SimulationScheduleSlot[];
  };
  proposed: {
    totalSlots: number;
    projectedBookings: number;
    overbookedCount: number;
    expectedAttended: number;
    expectedNoShows: number;
    utilisationPct: number;
    estimatedWaitMinutes: number;
    slots: SimulationScheduleSlot[];
  };
  safetyWarning: string | null;
  comparisonSeries: Array<{
    metric: string;
    Original: number;
    Proposed: number;
  }>;
}

export type EmergencySeverity = 'critical' | 'high' | 'urgent';
export type EmergencyStatus = 'waiting_triage' | 'in_treatment' | 'resolved';

export interface EmergencyBackupDoctor {
  doctorId: string;
  fullName: string;
  specialization: string;
  isFreeNow: boolean;
  acceptedToAssist?: boolean;
  acceptedAt?: string;
}

export interface EmergencyCase {
  emergencyId: string;
  hospitalId: string;
  doctorId: string;
  ownerAdminId?: string;
  patientName: string;
  isRegistered: boolean;
  patientId?: string;
  patientPhone?: string;
  age?: number;
  symptoms: string;
  severity: EmergencySeverity;
  emergencyRiskScore: number;
  status: EmergencyStatus;
  attenderName?: string;
  attenderPhone?: string;
  attenderNotifiedByCall?: boolean;
  attenderCalledAt?: string;
  staffWaitNoticeSentAt?: string;
  notifiedBackupDoctors?: EmergencyBackupDoctor[];
  createdAt: string;
  resolvedAt?: string;
}

export interface PatientEmergencyNotice {
  emergencyId: string;
  appointmentId: string;
  hospitalName: string;
  doctorName: string;
  message: string;
  staffNoticeSentAt?: string;
}

export interface PlatformSettings {
  highRiskThreshold: number;
  mediumRiskThreshold: number;
  defaultOverbookCap: number;
  maxWaitMinutesThreshold: number;
  appointmentGraceMinutes?: number;
}

export interface DatabaseSnapshot {
  users: User[];
  doctors: Doctor[];
  patients: Patient[];
  hospitals: Hospital[];
  appointments: Appointment[];
  slots: Slot[];
  predictions: Prediction[];
  notifications: ReminderNotification[];
  followUpReminders?: DoctorFollowUpReminder[];
  emergencyCases?: EmergencyCase[];
  patientEmergencyNotices?: PatientEmergencyNotice[];
  lastUpdated: string;
  settings: PlatformSettings;
  adminAccounts?: AdminAccount[];
  adminSettings?: Record<string, PlatformSettings>;
  publicStats?: {
    approvedDoctorsCount: number;
    activeHospitalsCount: number;
    totalAppointmentsCount: number;
  };
}
