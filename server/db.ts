import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AdminAccount,
  Appointment,
  ContributingFactor,
  DatabaseSnapshot,
  Doctor,
  DoctorFollowUpReminder,
  EmergencyBackupDoctor,
  EmergencyCase,
  Hospital,
  Patient,
  PatientEmergencyNotice,
  PatientRiskProfile,
  PlatformSettings,
  Prediction,
  PredictionCalculationBreakdown,
  PublicAdminWorkspace,
  PublicDoctorWorkspace,
  PublicPatientWorkspace,
  ReminderNotification,
  ReportRiskSignal,
  RiskCategory,
  SimulationRequest,
  SimulationResult,
  SimulationScheduleSlot,
  Slot,
  User,
  VisitReport,
  VisitType,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'mediconnect-db.json');

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  highRiskThreshold: 70,
  mediumRiskThreshold: 40,
  defaultOverbookCap: 2,
  maxWaitMinutesThreshold: 25,
  appointmentGraceMinutes: 15,
};

export function sanitizePhoneForTel(phone?: string): string {
  if (!phone || typeof phone !== 'string') return '';
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  return cleaned.startsWith('+') ? `+${cleaned.slice(1).replace(/\+/g, '')}` : cleaned.replace(/\+/g, '');
}

export function findSameSpecialtyBackupDoctors(
  snapshot: DatabaseSnapshot,
  sourceDoctor: Doctor,
  date: string
): EmergencyBackupDoctor[] {
  return snapshot.doctors
    .filter(
      (d) =>
        d.doctorId !== sourceDoctor.doctorId &&
        d.hospitalId === sourceDoctor.hospitalId &&
        d.specialization === sourceDoctor.specialization &&
        d.profileStatus === 'approved'
    )
    .map((colleague) => {
      const upcomingToday = snapshot.appointments.filter(
        (a) =>
          a.doctorId === colleague.doctorId &&
          a.appointmentDate === date &&
          a.bookingStatus !== 'cancelled' &&
          a.attendanceStatus === 'upcoming'
      );
      const openSlotsToday = snapshot.slots.filter(
        (s) =>
          s.doctorId === colleague.doctorId &&
          s.date === date &&
          s.availabilityStatus === 'available'
      );
      const isFreeNow = upcomingToday.length === 0 || openSlotsToday.length > 0;
      return {
        doctorId: colleague.doctorId,
        fullName: colleague.fullName,
        specialization: colleague.specialization,
        isFreeNow,
        acceptedToAssist: false,
      };
    });
}

export function sortEmergencyCases(cases: EmergencyCase[]): EmergencyCase[] {
  return [...cases].sort((a, b) => {
    const aResolved = a.status === 'resolved' ? 1 : 0;
    const bResolved = b.status === 'resolved' ? 1 : 0;
    if (aResolved !== bResolved) return aResolved - bResolved;
    if (b.emergencyRiskScore !== a.emergencyRiskScore) {
      return b.emergencyRiskScore - a.emergencyRiskScore;
    }
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function hashAdminPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyAdminPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derivedBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, storedBuf);
}

function formatDateOffset(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addMinutesToTime(timeStr: string, minutesToAdd: number): string {
  const [h, m] = timeStr.split(':').map(Number);
  const total = h * 60 + m + minutesToAdd;
  const newH = Math.floor(total / 60) % 24;
  const newM = total % 60;
  return `${String(newH).padStart(2, '0')}:${String(newM).padStart(2, '0')}`;
}

function buildMapsUrl(address: string, lat?: number, lng?: number): string {
  if (lat !== undefined && lng !== undefined) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function sanitizePatientRiskProfile(raw: unknown): PatientRiskProfile | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const travelDistanceBand: PatientRiskProfile['travelDistanceBand'] =
    obj.travelDistanceBand === 'long_rural'
      ? 'long_rural'
      : obj.travelDistanceBand === 'moderate'
      ? 'moderate'
      : 'local';
  const transportSupport: PatientRiskProfile['transportSupport'] =
    obj.transportSupport === 'needs_escort'
      ? 'needs_escort'
      : obj.transportSupport === 'arranged'
      ? 'arranged'
      : 'standard';
  const scheduleConflictRisk = Boolean(obj.scheduleConflictRisk);
  const reachabilityRisk = Boolean(obj.reachabilityRisk);
  const notes = typeof obj.notes === 'string' ? obj.notes.trim().slice(0, 240) : undefined;
  return {
    travelDistanceBand,
    transportSupport,
    scheduleConflictRisk,
    reachabilityRisk,
    ...(notes ? { notes } : {}),
  };
}

export interface PatientReportContext {
  appointmentId: string;
  appointmentDate: string;
  appointmentTime: string;
  visitReport: VisitReport;
}

export function sanitizeVisitReport(
  raw: unknown,
  existing?: VisitReport
): VisitReport | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const reportTitle = typeof obj.reportTitle === 'string' ? obj.reportTitle.trim().slice(0, 140) : '';
  const findings = typeof obj.findings === 'string' ? obj.findings.trim().slice(0, 800) : '';
  if (!reportTitle || !findings) return null;

  const allowedSignals: ReportRiskSignal[] = [
    'stable_adherent',
    'needs_monitoring',
    'missed_medication_or_follow_up',
    'missed_lab_or_unstable',
  ];
  const reportRiskSignal: ReportRiskSignal = allowedSignals.includes(
    obj.reportRiskSignal as ReportRiskSignal
  )
    ? (obj.reportRiskSignal as ReportRiskSignal)
    : 'needs_monitoring';

  const vitalsSummary =
    typeof obj.vitalsSummary === 'string' && obj.vitalsSummary.trim()
      ? obj.vitalsSummary.trim().slice(0, 200)
      : undefined;
  const recommendedNextVisitDate =
    typeof obj.recommendedNextVisitDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.recommendedNextVisitDate.trim())
      ? obj.recommendedNextVisitDate.trim()
      : undefined;
  const doctorNotes =
    typeof obj.doctorNotes === 'string' && obj.doctorNotes.trim()
      ? obj.doctorNotes.trim().slice(0, 400)
      : undefined;

  const now = new Date().toISOString();
  return {
    reportId: existing?.reportId || `REP-${Date.now().toString(36).toUpperCase()}`,
    reportTitle,
    ...(vitalsSummary ? { vitalsSummary } : {}),
    findings,
    reportRiskSignal,
    ...(recommendedNextVisitDate ? { recommendedNextVisitDate } : {}),
    ...(doctorNotes ? { doctorNotes } : {}),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

export function getPatientReportContexts(
  appointments: Array<
    Pick<
      Appointment,
      'appointmentId' | 'patientId' | 'appointmentDate' | 'appointmentTime' | 'visitReport' | 'ownerAdminId'
    >
  >,
  patientId: string,
  ownerAdminId?: string
): PatientReportContext[] {
  return appointments
    .filter(
      (a) =>
        a.patientId === patientId &&
        Boolean(a.visitReport) &&
        (!ownerAdminId || !a.ownerAdminId || a.ownerAdminId === ownerAdminId)
    )
    .map((a) => ({
      appointmentId: a.appointmentId,
      appointmentDate: a.appointmentDate,
      appointmentTime: a.appointmentTime,
      visitReport: a.visitReport!,
    }))
    .sort(
      (a, b) =>
        b.appointmentDate.localeCompare(a.appointmentDate) ||
        b.appointmentTime.localeCompare(a.appointmentTime)
    );
}

export function calculateNoShowPrediction(
  appointment: Pick<
    Appointment,
    | 'appointmentId'
    | 'appointmentDate'
    | 'appointmentTime'
    | 'reminderStatus'
    | 'createdAt'
    | 'patientRiskProfile'
    | 'customRiskFactors'
    | 'visitType'
    | 'visitReport'
  >,
  patient: Patient | undefined,
  thresholds = { highRiskThreshold: 70, mediumRiskThreshold: 40 },
  patientReports: PatientReportContext[] = []
): Prediction {
  const baseRate = 18; // baseline population rate (%)
  const patientHistoryFactors: ContributingFactor[] = [];
  const bookingSignalFactors: ContributingFactor[] = [];
  const patientReportedFactors: ContributingFactor[] = [];
  const visitReportFactors: ContributingFactor[] = [];

  let patientHistoryDelta = 0;
  let bookingSignalDelta = 0;
  let patientReportedDelta = 0;
  let reportRiskDelta = 0;

  const priorNoShows = patient?.priorNoShowCount ?? 0;
  const priorCancels = patient?.priorCancelledCount ?? 0;
  const priorAttended = patient?.priorAttendedCount ?? 0;

  if (priorNoShows >= 2) {
    patientHistoryDelta += 34;
    patientHistoryFactors.push({
      source: 'patient_history',
      numericDelta: 34,
      factor: `Prior missed appointments (${priorNoShows})`,
      impact: '+34%',
      direction: 'increases_risk',
    });
  } else if (priorNoShows === 1) {
    patientHistoryDelta += 18;
    patientHistoryFactors.push({
      source: 'patient_history',
      numericDelta: 18,
      factor: '1 previous missed appointment',
      impact: '+18%',
      direction: 'increases_risk',
    });
  } else if (priorAttended >= 2) {
    patientHistoryDelta -= 10;
    patientHistoryFactors.push({
      source: 'patient_history',
      numericDelta: -10,
      factor: `Consistent attendance history (${priorAttended} visits)`,
      impact: '-10%',
      direction: 'reduces_risk',
    });
  }

  if (priorCancels >= 2) {
    patientHistoryDelta += 14;
    patientHistoryFactors.push({
      source: 'patient_history',
      numericDelta: 14,
      factor: `Multiple prior cancellations (${priorCancels})`,
      impact: '+14%',
      direction: 'increases_risk',
    });
  }

  // Lead time factor
  const apptDate = new Date(`${appointment.appointmentDate}T09:00:00`);
  const createdDate = new Date(appointment.createdAt);
  const leadDays = Math.max(
    0,
    Math.round((apptDate.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24))
  );
  if (leadDays >= 7) {
    bookingSignalDelta += 16;
    bookingSignalFactors.push({
      source: 'booking_signal',
      numericDelta: 16,
      factor: `Extended booking lead time (${leadDays} days ahead)`,
      impact: '+16%',
      direction: 'increases_risk',
    });
  } else if (leadDays <= 1) {
    bookingSignalDelta -= 6;
    bookingSignalFactors.push({
      source: 'booking_signal',
      numericDelta: -6,
      factor: 'Short-notice booking (<= 1 day lead time)',
      impact: '-6%',
      direction: 'reduces_risk',
    });
  }

  // Reminder status factor
  if (appointment.reminderStatus === 'confirmed_by_patient') {
    bookingSignalDelta -= 15;
    bookingSignalFactors.push({
      source: 'booking_signal',
      numericDelta: -15,
      factor: 'Patient confirmed attendance reminder',
      impact: '-15%',
      direction: 'reduces_risk',
    });
  } else if (appointment.reminderStatus === 'pending') {
    bookingSignalDelta += 18;
    bookingSignalFactors.push({
      source: 'booking_signal',
      numericDelta: 18,
      factor: 'Reminder confirmation still pending',
      impact: '+18%',
      direction: 'increases_risk',
    });
  } else {
    bookingSignalDelta += 6;
    bookingSignalFactors.push({
      source: 'booking_signal',
      numericDelta: 6,
      factor: 'In-app reminder sent (awaiting patient confirmation)',
      impact: '+6%',
      direction: 'increases_risk',
    });
  }

  // Time & weekday factor
  const hour = Number(appointment.appointmentTime.split(':')[0] || 10);
  if (hour >= 16) {
    bookingSignalDelta += 10;
    bookingSignalFactors.push({
      source: 'booking_signal',
      numericDelta: 10,
      factor: 'Late afternoon/evening consultation slot (>= 16:00)',
      impact: '+10%',
      direction: 'increases_risk',
    });
  } else if (hour <= 11) {
    bookingSignalDelta -= 4;
    bookingSignalFactors.push({
      source: 'booking_signal',
      numericDelta: -4,
      factor: 'Morning consultation slot (<= 11:00)',
      impact: '-4%',
      direction: 'reduces_risk',
    });
  }

  const dayOfWeek = apptDate.getDay();
  const dayOfWeekLabel = WEEKDAY_NAMES[dayOfWeek] || 'Weekday';
  if (dayOfWeek === 1 || dayOfWeek === 6) {
    bookingSignalDelta += 6;
    bookingSignalFactors.push({
      source: 'booking_signal',
      numericDelta: 6,
      factor: dayOfWeek === 1 ? 'Monday start-of-week schedule' : 'Saturday weekend schedule',
      impact: '+6%',
      direction: 'increases_risk',
    });
  }

  // Patient-reported travel & attendance support signals (collected from Patient Portal)
  const pRisk = appointment.patientRiskProfile || {
    travelDistanceBand: 'local' as const,
    transportSupport: 'standard' as const,
    scheduleConflictRisk: false,
    reachabilityRisk: false,
  };

  if (pRisk.travelDistanceBand === 'long_rural') {
    patientReportedDelta += 15;
    patientReportedFactors.push({
      source: 'patient_reported',
      numericDelta: 15,
      factor: 'Patient reported long rural travel (> 25 km)',
      impact: '+15%',
      direction: 'increases_risk',
    });
  } else if (pRisk.travelDistanceBand === 'moderate') {
    patientReportedDelta += 6;
    patientReportedFactors.push({
      source: 'patient_reported',
      numericDelta: 6,
      factor: 'Patient reported moderate travel distance (10-25 km)',
      impact: '+6%',
      direction: 'increases_risk',
    });
  }

  if (pRisk.transportSupport === 'needs_escort') {
    patientReportedDelta += 12;
    patientReportedFactors.push({
      source: 'patient_reported',
      numericDelta: 12,
      factor: 'Patient needs caregiver escort or bus transport help',
      impact: '+12%',
      direction: 'increases_risk',
    });
  } else if (pRisk.transportSupport === 'arranged') {
    patientReportedDelta -= 10;
    patientReportedFactors.push({
      source: 'patient_reported',
      numericDelta: -10,
      factor: 'Patient confirmed family transport arranged',
      impact: '-10%',
      direction: 'reduces_risk',
    });
  }

  if (pRisk.scheduleConflictRisk) {
    patientReportedDelta += 14;
    patientReportedFactors.push({
      source: 'patient_reported',
      numericDelta: 14,
      factor: 'Patient flagged possible work / farm shift conflict',
      impact: '+14%',
      direction: 'increases_risk',
    });
  }

  if (pRisk.reachabilityRisk) {
    patientReportedDelta += 12;
    patientReportedFactors.push({
      source: 'patient_reported',
      numericDelta: 12,
      factor: 'Patient reported weak mobile signal (needs early reminder)',
      impact: '+12%',
      direction: 'increases_risk',
    });
  }

  // Visit Reports & Regular Checkup Continuity Signals (computed from previous & current visit reports)
  const mergedReportsMap = new Map<string, PatientReportContext>();
  for (const entry of patientReports) {
    if (entry.visitReport) {
      mergedReportsMap.set(entry.appointmentId, entry);
    }
  }
  if (appointment.visitReport) {
    mergedReportsMap.set(appointment.appointmentId, {
      appointmentId: appointment.appointmentId,
      appointmentDate: appointment.appointmentDate,
      appointmentTime: appointment.appointmentTime,
      visitReport: appointment.visitReport,
    });
  }
  const allReports = Array.from(mergedReportsMap.values()).sort(
    (a, b) =>
      b.appointmentDate.localeCompare(a.appointmentDate) ||
      b.appointmentTime.localeCompare(a.appointmentTime)
  );
  const latestReportEntry = allReports[0];
  const resolvedVisitType: VisitType =
    appointment.visitType === 'regular' || (allReports.length > 0 && appointment.visitType !== 'new')
      ? 'regular'
      : 'new';

  if (latestReportEntry) {
    const sig = latestReportEntry.visitReport.reportRiskSignal;
    const title = latestReportEntry.visitReport.reportTitle;
    if (sig === 'missed_lab_or_unstable') {
      reportRiskDelta += 18;
      visitReportFactors.push({
        source: 'visit_report',
        numericDelta: 18,
        factor: `Visit report (${title} · ${latestReportEntry.appointmentDate}): Missed lab / unstable parameters`,
        impact: '+18%',
        direction: 'increases_risk',
      });
    } else if (sig === 'missed_medication_or_follow_up') {
      reportRiskDelta += 14;
      visitReportFactors.push({
        source: 'visit_report',
        numericDelta: 14,
        factor: `Visit report (${title} · ${latestReportEntry.appointmentDate}): Missed medication or follow-up check`,
        impact: '+14%',
        direction: 'increases_risk',
      });
    } else if (sig === 'needs_monitoring') {
      reportRiskDelta += 8;
      visitReportFactors.push({
        source: 'visit_report',
        numericDelta: 8,
        factor: `Visit report (${title} · ${latestReportEntry.appointmentDate}): Needs close monitoring`,
        impact: '+8%',
        direction: 'increases_risk',
      });
    } else {
      reportRiskDelta -= 8;
      visitReportFactors.push({
        source: 'visit_report',
        numericDelta: -8,
        factor: `Visit report (${title} · ${latestReportEntry.appointmentDate}): Stable checkup & adherent`,
        impact: '-8%',
        direction: 'reduces_risk',
      });
    }
  }

  if (resolvedVisitType === 'regular' && (allReports.length >= 1 || priorAttended >= 1)) {
    reportRiskDelta -= 6;
    visitReportFactors.push({
      source: 'visit_report',
      numericDelta: -6,
      factor: `Regular checkup continuity (${allReports.length} visit report${allReports.length === 1 ? '' : 's'} on file)`,
      impact: '-6%',
      direction: 'reduces_risk',
    });
  }

  // Admin-assigned ordered risk factors for this collected appointment
  const customList = Array.isArray(appointment.customRiskFactors)
    ? appointment.customRiskFactors
    : [];
  let adminOrderedDelta = 0;
  const customFactors: ContributingFactor[] = customList.map((cf, index) => {
    const absPct = Math.max(1, Math.min(50, Math.round(Math.abs(cf.impactPercent || 0))));
    const delta = cf.direction === 'increases_risk' ? absPct : -absPct;
    adminOrderedDelta += delta;
    return {
      id: cf.id,
      order: index + 1,
      isCustom: true,
      source: 'admin_ordered',
      numericDelta: delta,
      factor: cf.factor,
      impact: `${cf.direction === 'increases_risk' ? '+' : '-'}${absPct}%`,
      direction: cf.direction,
    };
  });

  const orderedAutomatic = [
    ...visitReportFactors,
    ...patientReportedFactors,
    ...patientHistoryFactors,
    ...bookingSignalFactors,
  ].map((sf, idx) => ({
    ...sf,
    isCustom: false,
    order: customFactors.length + idx + 1,
  }));

  const combinedFactors: ContributingFactor[] = [...customFactors, ...orderedAutomatic];

  const rawScore = Math.round(
    baseRate +
      patientHistoryDelta +
      bookingSignalDelta +
      patientReportedDelta +
      reportRiskDelta +
      adminOrderedDelta
  );
  const probability = Math.max(5, Math.min(95, rawScore));

  const riskCategory: RiskCategory =
    probability >= thresholds.highRiskThreshold
      ? 'high'
      : probability >= thresholds.mediumRiskThreshold
      ? 'medium'
      : 'low';

  const reminderPriority: Prediction['reminderPriority'] =
    riskCategory === 'high'
      ? '1 - Urgent'
      : riskCategory === 'medium'
      ? '2 - High'
      : '3 - Standard';

  const calculationBreakdown: PredictionCalculationBreakdown = {
    baseRate,
    patientHistoryDelta,
    bookingSignalDelta,
    patientReportedDelta,
    reportRiskDelta,
    adminOrderedDelta,
    rawScore,
    clampedScore: probability,
    highRiskThreshold: thresholds.highRiskThreshold,
    mediumRiskThreshold: thresholds.mediumRiskThreshold,
    signalsEvaluated: {
      priorNoShowCount: priorNoShows,
      priorAttendedCount: priorAttended,
      priorCancelledCount: priorCancels,
      leadDays,
      reminderStatus: appointment.reminderStatus,
      appointmentTime: appointment.appointmentTime,
      dayOfWeekLabel,
      travelDistanceBand: pRisk.travelDistanceBand,
      transportSupport: pRisk.transportSupport,
      scheduleConflictRisk: pRisk.scheduleConflictRisk,
      reachabilityRisk: pRisk.reachabilityRisk,
      visitType: resolvedVisitType,
      priorVisitReportsCount: allReports.length,
      latestReportRiskSignal: latestReportEntry ? latestReportEntry.visitReport.reportRiskSignal : 'none',
    },
  };

  return {
    predictionId: `PRED-${appointment.appointmentId}`,
    appointmentId: appointment.appointmentId,
    probability,
    riskCategory,
    reminderPriority,
    contributingFactors: combinedFactors,
    calculationBreakdown,
    modelVersion: 'simulated-baseline-v1.0',
    predictionTimestamp: new Date().toISOString(),
    predictionType: 'simulated_baseline',
  };
}

export function generateSlotsForDoctorDate(
  doctor: Doctor,
  date: string,
  startHour = 9,
  endHour = 13,
  durationMinutes = 30,
  existingSlots: Slot[] = []
): Slot[] {
  const created: Slot[] = [];
  let cursor = `${String(startHour).padStart(2, '0')}:00`;
  const endMinutes = endHour * 60;

  while (true) {
    const [h, m] = cursor.split(':').map(Number);
    if (h * 60 + m + durationMinutes > endMinutes) break;
    const endTime = addMinutesToTime(cursor, durationMinutes);
    const alreadyExists = existingSlots.some(
      (s) => s.doctorId === doctor.doctorId && s.date === date && s.startTime === cursor
    );
    if (!alreadyExists) {
      created.push({
        slotId: `SLT-${doctor.doctorId}-${date.replace(/-/g, '')}-${cursor.replace(':', '')}`,
        doctorId: doctor.doctorId,
        hospitalId: doctor.hospitalId,
        date,
        startTime: cursor,
        endTime,
        availabilityStatus: 'available',
        appointmentId: null,
        ownerAdminId: doctor.ownerAdminId || 'ADM-01',
      });
    }
    cursor = endTime;
  }
  return created;
}

export function createSeedDatabase(): DatabaseSnapshot {
  const today = formatDateOffset(0);
  const plus1 = formatDateOffset(1);
  const plus2 = formatDateOffset(2);
  const plus3 = formatDateOffset(3);
  const minus2 = formatDateOffset(-2);
  const minus5 = formatDateOffset(-5);
  const minus8 = formatDateOffset(-8);
  const minus12 = formatDateOffset(-12);

  const hospitals: Hospital[] = [
    {
      hospitalId: 'HSP-01',
      hospitalName: 'Kurnool Care Multi-Specialty Hospital (Demo)',
      hospitalType: 'Multi-Specialty Hospital',
      state: 'Andhra Pradesh',
      district: 'Kurnool',
      town: 'Kurnool',
      village: 'Kallur',
      fullAddress: 'Plot 14, Bellary Road, Kallur, Kurnool, Andhra Pradesh 518002',
      postalCode: '518002',
      latitude: 15.8281,
      longitude: 78.0373,
      mapsUrl: buildMapsUrl('Kurnool Care Multi-Specialty Hospital, Kurnool, Andhra Pradesh', 15.8281, 78.0373),
      attenderName: 'Raju Yadav (Floor Duty Attender)',
      attenderPhone: '+91 98490 55101',
      status: 'active',
      isDemoData: true,
    },
    {
      hospitalId: 'HSP-02',
      hospitalName: 'Nandyal Civic Health Clinic (Demo)',
      hospitalType: 'Community Clinic',
      state: 'Andhra Pradesh',
      district: 'Nandyal',
      town: 'Nandyal',
      village: 'Panyam',
      fullAddress: '22-8, Tekke Main Road, Near Panyam Cross, Nandyal, Andhra Pradesh 518501',
      postalCode: '518501',
      latitude: 15.4777,
      longitude: 78.4836,
      mapsUrl: buildMapsUrl('Nandyal Civic Health Clinic, Nandyal, Andhra Pradesh', 15.4777, 78.4836),
      attenderName: 'Kishore Babu (Ward Attender)',
      attenderPhone: '+91 98490 55102',
      status: 'active',
      isDemoData: true,
    },
    {
      hospitalId: 'HSP-03',
      hospitalName: 'Krishna Valley Dental & Medical Center (Demo)',
      hospitalType: 'Specialty Center',
      state: 'Andhra Pradesh',
      district: 'NTR',
      town: 'Vijayawada',
      village: 'Kanuru',
      fullAddress: '40-9-11, Bandar Road, Kanuru, Vijayawada, Andhra Pradesh 520007',
      postalCode: '520007',
      latitude: 16.5062,
      longitude: 80.648,
      mapsUrl: buildMapsUrl('Vijayawada Kanuru Bandar Road, Andhra Pradesh', 16.5062, 80.648),
      attenderName: 'Srinivas Rao (Clinic Attender)',
      attenderPhone: '+91 98490 55103',
      status: 'active',
      isDemoData: true,
    },
    {
      hospitalId: 'HSP-04',
      hospitalName: 'Amaravati Ortho & Spine Institute (Demo)',
      hospitalType: 'Specialty Center',
      state: 'Andhra Pradesh',
      district: 'Guntur',
      town: 'Guntur',
      village: 'Mangalagiri',
      fullAddress: '8-12-4, Lakshmipuram Main Rd, Guntur, Andhra Pradesh 522007',
      postalCode: '522007',
      latitude: 16.3067,
      longitude: 80.4365,
      mapsUrl: buildMapsUrl('Lakshmipuram Guntur, Andhra Pradesh', 16.3067, 80.4365),
      attenderName: 'Prakash Goud (Emergency Attender)',
      attenderPhone: '+91 98490 55104',
      status: 'active',
      isDemoData: true,
    },
    {
      hospitalId: 'HSP-05',
      hospitalName: 'Sri Venkateswara Community Hospital (Demo)',
      hospitalType: 'Multi-Specialty Hospital',
      state: 'Andhra Pradesh',
      district: 'Tirupati',
      town: 'Tirupati',
      village: 'Chandragiri',
      fullAddress: '19-3-45, Air Bypass Road, Chandragiri Mandal, Tirupati, Andhra Pradesh 517501',
      postalCode: '517501',
      latitude: 13.6288,
      longitude: 79.4192,
      mapsUrl: buildMapsUrl('Tirupati Air Bypass Road, Andhra Pradesh', 13.6288, 79.4192),
      attenderName: 'Balaji Naidu (Duty Attender)',
      attenderPhone: '+91 98490 55105',
      status: 'active',
      isDemoData: true,
    },
  ];

  const currentYear = new Date().getFullYear();

  const doctors: Doctor[] = [
    {
      doctorId: 'DR-101',
      userId: 'USR-DR-101',
      fullName: 'Dr. Ananya Rao',
      email: 'ananya.rao@demo.mediconnect',
      phone: '+91 98480 11201',
      photograph: '/src/assets/images/doctor_portrait_female_a_1796790501147.jpg',
      medicalRegistrationNumber: 'APMC-DEMO-24891',
      registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
      specialization: 'Cardiologist',
      qualifications: 'MBBS, MD (General Medicine), DM (Cardiology)',
      college: 'Kurnool Medical College',
      graduationYear: 2011,
      registrationYear: 2012,
      certifications: ['Fellowship in Non-Invasive Cardiology', 'BLS & ACLS Instructor'],
      awards: 'District Preventive Cardiology Service Citation (Demo)',
      supportingDocuments: ['APMC_Reg_24891.pdf', 'DM_Cardiology_Certificate.pdf'],
      declaredExperience: 13,
      calculatedExperience: currentYear - 2012,
      verifiedExperience: 12,
      verificationStatus: 'verified',
      verificationDate: minus12,
      verificationNotes: 'Registration & DM cardiology dates verified against submitted demo records.',
      hospitalId: 'HSP-01',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      consultationTimings: '09:00 AM - 01:00 PM',
      appointmentDuration: 30,
      consultationFee: 500,
      profileStatus: 'approved',
      isDemoData: true,
    },
    {
      doctorId: 'DR-102',
      userId: 'USR-DR-102',
      fullName: 'Dr. Venkatesh Murthy',
      email: 'venkatesh.m@demo.mediconnect',
      phone: '+91 98480 11202',
      photograph: '/src/assets/images/doctor_portrait_male_a_1796790499739.jpg',
      medicalRegistrationNumber: 'APMC-DEMO-18432',
      registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
      specialization: 'General Physician',
      qualifications: 'MBBS, MD (Internal Medicine)',
      college: 'Sri Venkateswara Medical College, Tirupati',
      graduationYear: 2005,
      registrationYear: 2006,
      certifications: ['Diabetes & Chronic Care Management', 'Rural Telemedicine Care'],
      awards: 'Community Primary Care Leadership Award (Demo)',
      supportingDocuments: ['APMC_Reg_18432.pdf', 'MD_Internal_Med.pdf'],
      declaredExperience: 19,
      calculatedExperience: currentYear - 2006,
      verifiedExperience: 18,
      verificationStatus: 'verified',
      verificationDate: minus12,
      verificationNotes: 'Verified senior general medicine practitioner record.',
      hospitalId: 'HSP-02',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      consultationTimings: '09:00 AM - 01:00 PM',
      appointmentDuration: 30,
      consultationFee: 300,
      profileStatus: 'approved',
      isDemoData: true,
    },
    {
      doctorId: 'DR-103',
      userId: 'USR-DR-103',
      fullName: 'Dr. Deepika Reddy',
      email: 'deepika.reddy@demo.mediconnect',
      phone: '+91 98480 11203',
      photograph: '/src/assets/images/doctor_portrait_female_b_1796790501554.jpg',
      medicalRegistrationNumber: 'APDC-DEMO-33104',
      registrationAuthority: 'Andhra Pradesh State Dental Council (Demo)',
      specialization: 'Dentist / Dental Specialist',
      qualifications: 'BDS, MDS (Endodontics & Conservative Dentistry)',
      college: 'Sibar Institute of Dental Sciences, Guntur',
      graduationYear: 2016,
      registrationYear: 2017,
      certifications: ['Microscopic Endodontics Certification', 'Pediatric Dental Care'],
      awards: 'Best Clinical Case Presentation 2022 (Demo)',
      supportingDocuments: ['APDC_Reg_33104.pdf', 'MDS_Endodontics.pdf'],
      declaredExperience: 8,
      calculatedExperience: currentYear - 2017,
      verifiedExperience: 8,
      verificationStatus: 'verified',
      verificationDate: minus8,
      verificationNotes: 'Dental council registration verified.',
      hospitalId: 'HSP-03',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      consultationTimings: '09:30 AM - 01:30 PM',
      appointmentDuration: 30,
      consultationFee: 400,
      profileStatus: 'approved',
      isDemoData: true,
    },
    {
      doctorId: 'DR-104',
      userId: 'USR-DR-104',
      fullName: 'Dr. Karthikeya Naidu',
      email: 'karthikeya.n@demo.mediconnect',
      phone: '+91 98480 11204',
      photograph: '/src/assets/images/doctor_portrait_male_b_1796790501357.jpg',
      medicalRegistrationNumber: 'APMC-DEMO-29015',
      registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
      specialization: 'Orthopedist',
      qualifications: 'MBBS, MS (Orthopedics)',
      college: 'Guntur Medical College',
      graduationYear: 2014,
      registrationYear: 2015,
      certifications: ['Joint Replacement & Arthroscopy Training', 'Trauma Fracture Management'],
      awards: 'State Ortho Mobility Initiative Recognition (Demo)',
      supportingDocuments: ['APMC_Reg_29015.pdf', 'MS_Ortho_Cert.pdf'],
      declaredExperience: 10,
      calculatedExperience: currentYear - 2015,
      verifiedExperience: 10,
      verificationStatus: 'verified',
      verificationDate: minus8,
      hospitalId: 'HSP-04',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      consultationTimings: '09:00 AM - 01:00 PM',
      appointmentDuration: 30,
      consultationFee: 450,
      profileStatus: 'approved',
      isDemoData: true,
    },
    {
      doctorId: 'DR-105',
      userId: 'USR-DR-105',
      fullName: 'Dr. Padmavathi Devi',
      email: 'padmavathi.d@demo.mediconnect',
      phone: '+91 98480 11205',
      photograph: '/src/assets/images/doctor_portrait_female_c_1796790501469.jpg',
      medicalRegistrationNumber: 'APMC-DEMO-21108',
      registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
      specialization: 'Pediatrician',
      qualifications: 'MBBS, MD (Pediatrics)',
      college: 'Andhra Medical College, Visakhapatnam',
      graduationYear: 2009,
      registrationYear: 2010,
      certifications: ['Neonatal Intensive Care Certification', 'Childhood Immunization Specialist'],
      awards: 'Maternal & Child Wellness Award (Demo)',
      supportingDocuments: ['APMC_Reg_21108.pdf', 'MD_Pediatrics.pdf'],
      declaredExperience: 15,
      calculatedExperience: currentYear - 2010,
      verifiedExperience: 14,
      verificationStatus: 'verified',
      verificationDate: minus12,
      hospitalId: 'HSP-05',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      consultationTimings: '09:00 AM - 01:00 PM',
      appointmentDuration: 30,
      consultationFee: 400,
      profileStatus: 'approved',
      isDemoData: true,
    },
    {
      doctorId: 'DR-106',
      userId: 'USR-DR-106',
      fullName: 'Dr. Ramesh Babu',
      email: 'ramesh.babu@demo.mediconnect',
      phone: '+91 98480 11206',
      photograph: '',
      medicalRegistrationNumber: 'APMC-DEMO-26450',
      registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
      specialization: 'ENT Specialist',
      qualifications: 'MBBS, MS (Otorhinolaryngology)',
      college: 'Kurnool Medical College',
      graduationYear: 2013,
      registrationYear: 2014,
      certifications: ['Endoscopic Sinus Evaluation', 'Audiology & Vertigo Assessment'],
      awards: 'Regional ENT Camp Honor (Demo)',
      supportingDocuments: ['APMC_Reg_26450.pdf', 'MS_ENT.pdf'],
      declaredExperience: 11,
      calculatedExperience: currentYear - 2014,
      verifiedExperience: 11,
      verificationStatus: 'verified',
      verificationDate: minus8,
      hospitalId: 'HSP-01',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Wed', 'Thu', 'Fri', 'Sat'],
      consultationTimings: '09:00 AM - 12:30 PM',
      appointmentDuration: 30,
      consultationFee: 350,
      profileStatus: 'approved',
      isDemoData: true,
    },
    {
      doctorId: 'DR-107',
      userId: 'USR-DR-107',
      fullName: 'Dr. Shalini Verma',
      email: 'shalini.verma@demo.mediconnect',
      phone: '+91 98480 11207',
      photograph: '',
      medicalRegistrationNumber: 'APMC-DEMO-31922',
      registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
      specialization: 'Dermatologist',
      qualifications: 'MBBS, MD (Dermatology, Venereology & Leprology)',
      college: 'Siddhartha Medical College, Vijayawada',
      graduationYear: 2015,
      registrationYear: 2016,
      certifications: ['Clinical Dermatoscopy', 'Allergy & Eczema Care'],
      awards: 'Skin Health Awareness Volunteer Medal (Demo)',
      supportingDocuments: ['APMC_Reg_31922.pdf', 'MD_Derm.pdf'],
      declaredExperience: 9,
      calculatedExperience: currentYear - 2016,
      verifiedExperience: 9,
      verificationStatus: 'verified',
      verificationDate: minus5,
      hospitalId: 'HSP-03',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Thu', 'Fri', 'Sat'],
      consultationTimings: '10:00 AM - 01:00 PM',
      appointmentDuration: 30,
      consultationFee: 400,
      profileStatus: 'approved',
      isDemoData: true,
    },
    {
      doctorId: 'DR-108',
      userId: 'USR-DR-108',
      fullName: 'Dr. Suresh Chowdary',
      email: 'suresh.c@demo.mediconnect',
      phone: '+91 98480 11208',
      photograph: '',
      medicalRegistrationNumber: 'APMC-DEMO-23770',
      registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
      specialization: 'Ophthalmologist',
      qualifications: 'MBBS, MS (Ophthalmology)',
      college: 'Rangaraya Medical College, Kakinada',
      graduationYear: 2012,
      registrationYear: 2013,
      certifications: ['Cataract Phacoemulsification', 'Diabetic Retinopathy Screening'],
      awards: 'Rural Vision Screening Drive Appreciation (Demo)',
      supportingDocuments: ['APMC_Reg_23770.pdf', 'MS_Ophthal.pdf'],
      declaredExperience: 12,
      calculatedExperience: currentYear - 2013,
      verifiedExperience: 12,
      verificationStatus: 'verified',
      verificationDate: minus8,
      hospitalId: 'HSP-04',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Wed', 'Fri', 'Sat'],
      consultationTimings: '09:00 AM - 01:00 PM',
      appointmentDuration: 30,
      consultationFee: 350,
      profileStatus: 'approved',
      isDemoData: true,
    },
    {
      doctorId: 'DR-109',
      userId: 'USR-DR-109',
      fullName: 'Dr. Meenakshi Iyer',
      email: 'meenakshi.i@demo.mediconnect',
      phone: '+91 98480 11209',
      photograph: '',
      medicalRegistrationNumber: 'APMC-DEMO-25614',
      registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
      specialization: 'Gynecologist',
      qualifications: 'MBBS, MD (Obstetrics & Gynecology)',
      college: 'Sri Venkateswara Medical College, Tirupati',
      graduationYear: 2012,
      registrationYear: 2013,
      certifications: ['High-Risk Prenatal Care', 'Preventive Women Health'],
      awards: 'Safe Motherhood Community Recognition (Demo)',
      supportingDocuments: ['APMC_Reg_25614.pdf', 'MD_OBG.pdf'],
      declaredExperience: 12,
      calculatedExperience: currentYear - 2013,
      verifiedExperience: 11,
      verificationStatus: 'verified',
      verificationDate: minus12,
      hospitalId: 'HSP-05',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      consultationTimings: '09:00 AM - 01:00 PM',
      appointmentDuration: 30,
      consultationFee: 450,
      profileStatus: 'approved',
      isDemoData: true,
    },
    {
      doctorId: 'DR-110',
      userId: 'USR-DR-110',
      fullName: 'Dr. Harishankar Prasad',
      email: 'harishankar.p@demo.mediconnect',
      phone: '+91 98480 11210',
      photograph: '',
      medicalRegistrationNumber: 'APMC-DEMO-27890',
      registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
      specialization: 'Neurologist',
      qualifications: 'MBBS, MD (Medicine), DM (Neurology)',
      college: 'Nizam Institute of Medical Sciences',
      graduationYear: 2013,
      registrationYear: 2014,
      certifications: ['Stroke & Migraine Care', 'Electrodiagnostic EEG Review'],
      awards: 'Clinical Neurology Research Fellowship (Demo)',
      supportingDocuments: ['APMC_Reg_27890.pdf', 'DM_Neuro.pdf'],
      declaredExperience: 11,
      calculatedExperience: currentYear - 2014,
      verifiedExperience: 10,
      verificationStatus: 'verified',
      verificationDate: minus5,
      hospitalId: 'HSP-02',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Sat'],
      consultationTimings: '09:00 AM - 01:00 PM',
      appointmentDuration: 30,
      consultationFee: 550,
      profileStatus: 'approved',
      isDemoData: true,
    },
    {
      doctorId: 'DR-111',
      userId: 'USR-DR-111',
      fullName: 'Dr. Tejaswi Kulkarni',
      email: 'tejaswi.k@demo.mediconnect',
      phone: '+91 98480 11211',
      photograph: '',
      medicalRegistrationNumber: 'APDC-DEMO-39812',
      registrationAuthority: 'Andhra Pradesh State Dental Council (Demo)',
      specialization: 'Dentist / Dental Specialist',
      qualifications: 'BDS, MDS (Oral & Maxillofacial Surgery)',
      college: 'Government Dental College, Vijayawada',
      graduationYear: 2019,
      registrationYear: 2020,
      certifications: ['Wisdom Tooth Extraction', 'Dental Trauma Care'],
      awards: 'Young Clinician Poster Merit (Demo)',
      supportingDocuments: ['APDC_Reg_39812_Pending.pdf'],
      declaredExperience: 6,
      calculatedExperience: currentYear - 2020,
      verifiedExperience: null,
      verificationStatus: 'pending',
      verificationDate: null,
      verificationNotes: 'Awaiting administrative verification of clinical experience documents.',
      hospitalId: 'HSP-01',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      consultationTimings: '09:00 AM - 01:00 PM',
      appointmentDuration: 30,
      consultationFee: 350,
      profileStatus: 'pending',
      isDemoData: true,
    },
    {
      doctorId: 'DR-112',
      userId: 'USR-DR-112',
      fullName: 'Dr. Srinivasulu Reddy',
      email: 'srinivasulu.r@demo.mediconnect',
      phone: '+91 98480 11212',
      photograph: '',
      medicalRegistrationNumber: 'APMC-DEMO-22419',
      registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
      specialization: 'Cardiologist',
      qualifications: 'MBBS, MD (General Medicine), DM (Cardiology)',
      college: 'Kurnool Medical College',
      graduationYear: 2013,
      registrationYear: 2014,
      certifications: ['Acute Coronary Care', 'Emergency ECG Triage'],
      awards: 'Rapid Cardiac Care Merit (Demo)',
      supportingDocuments: ['APMC_Reg_22419.pdf', 'DM_Cardiology_2018.pdf'],
      declaredExperience: 11,
      calculatedExperience: currentYear - 2014,
      verifiedExperience: 11,
      verificationStatus: 'verified',
      verificationDate: minus8,
      verificationNotes: 'Verified standby Cardiologist at Kurnool Care Multi-Specialty Hospital.',
      hospitalId: 'HSP-01',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      consultationTimings: '09:00 AM - 01:00 PM',
      appointmentDuration: 30,
      consultationFee: 500,
      profileStatus: 'approved',
      isDemoData: true,
    },
    {
      doctorId: 'DR-113',
      userId: 'USR-DR-113',
      fullName: 'Dr. Madhavi Latha',
      email: 'madhavi.l@demo.mediconnect',
      phone: '+91 98480 11213',
      photograph: '',
      medicalRegistrationNumber: 'APMC-DEMO-30518',
      registrationAuthority: 'Andhra Pradesh Medical Council (Demo)',
      specialization: 'Orthopedist',
      qualifications: 'MBBS, MS (Orthopedics)',
      college: 'Guntur Medical College',
      graduationYear: 2015,
      registrationYear: 2016,
      certifications: ['Emergency Trauma Stabilization', 'Fracture Care'],
      awards: 'Regional Orthopedic Emergency Team Citation (Demo)',
      supportingDocuments: ['APMC_Reg_30518.pdf', 'MS_Ortho_2019.pdf'],
      declaredExperience: 9,
      calculatedExperience: currentYear - 2016,
      verifiedExperience: 9,
      verificationStatus: 'verified',
      verificationDate: minus5,
      verificationNotes: 'Verified backup Orthopedist at Amaravati Ortho & Spine Institute.',
      hospitalId: 'HSP-04',
      pendingHospitalChange: null,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      consultationTimings: '09:00 AM - 01:00 PM',
      appointmentDuration: 30,
      consultationFee: 450,
      profileStatus: 'approved',
      isDemoData: true,
    },
  ];

  const patients: Patient[] = [
    {
      patientId: 'PAT-201',
      fullName: 'Lakshmi Narayana',
      age: 64,
      phone: '+91 94401 20001',
      preferredLanguage: 'te',
      priorAttendedCount: 4,
      priorCancelledCount: 0,
      priorNoShowCount: 0,
      createdAt: minus12,
      isDemoData: true,
    },
    {
      patientId: 'PAT-202',
      fullName: 'Savitri Devi',
      age: 58,
      phone: '+91 94401 20002',
      preferredLanguage: 'te',
      priorAttendedCount: 1,
      priorCancelledCount: 2,
      priorNoShowCount: 1,
      createdAt: minus12,
      isDemoData: true,
    },
    {
      patientId: 'PAT-203',
      fullName: 'Raghavendra Singh',
      age: 42,
      phone: '+91 94401 20003',
      preferredLanguage: 'hi',
      priorAttendedCount: 0,
      priorCancelledCount: 2,
      priorNoShowCount: 2,
      createdAt: minus12,
      isDemoData: true,
    },
    {
      patientId: 'PAT-204',
      fullName: 'Bhavani Prasad',
      age: 35,
      phone: '+91 94401 20004',
      preferredLanguage: 'en',
      priorAttendedCount: 3,
      priorCancelledCount: 0,
      priorNoShowCount: 0,
      createdAt: minus8,
      isDemoData: true,
    },
    {
      patientId: 'PAT-205',
      fullName: 'Farida Begum',
      age: 49,
      phone: '+91 94401 20005',
      preferredLanguage: 'hi',
      priorAttendedCount: 2,
      priorCancelledCount: 1,
      priorNoShowCount: 0,
      createdAt: minus8,
      isDemoData: true,
    },
    {
      patientId: 'PAT-206',
      fullName: 'Subba Rao',
      age: 71,
      phone: '+91 94401 20006',
      preferredLanguage: 'te',
      priorAttendedCount: 1,
      priorCancelledCount: 1,
      priorNoShowCount: 2,
      createdAt: minus8,
      isDemoData: true,
    },
    {
      patientId: 'PAT-207',
      fullName: 'Kavitha Kumari',
      age: 29,
      phone: '+91 94401 20007',
      preferredLanguage: 'en',
      priorAttendedCount: 5,
      priorCancelledCount: 0,
      priorNoShowCount: 0,
      createdAt: minus5,
      isDemoData: true,
    },
    {
      patientId: 'PAT-208',
      fullName: 'Mahesh Kumar',
      age: 53,
      phone: '+91 94401 20008',
      preferredLanguage: 'te',
      priorAttendedCount: 1,
      priorCancelledCount: 1,
      priorNoShowCount: 1,
      createdAt: minus5,
      isDemoData: true,
    },
    {
      patientId: 'PAT-209',
      fullName: 'Sunita Sharma',
      age: 39,
      phone: '+91 94401 20009',
      preferredLanguage: 'hi',
      priorAttendedCount: 2,
      priorCancelledCount: 0,
      priorNoShowCount: 0,
      createdAt: minus2,
      isDemoData: true,
    },
    {
      patientId: 'PAT-210',
      fullName: 'Venkataiah Goud',
      age: 66,
      phone: '+91 94401 20010',
      preferredLanguage: 'te',
      priorAttendedCount: 0,
      priorCancelledCount: 2,
      priorNoShowCount: 2,
      createdAt: minus2,
      isDemoData: true,
    },
  ];

  const users: User[] = [
    {
      userId: 'USR-ADMIN-01',
      fullName: 'Platform Administrator (Demo)',
      email: 'admin@demo.mediconnect',
      phone: '+91 90000 00001',
      role: 'admin',
      createdAt: minus12,
      accountStatus: 'active',
    },
    ...doctors.map((d) => ({
      userId: d.userId,
      fullName: d.fullName,
      email: d.email,
      phone: d.phone,
      role: 'doctor' as const,
      createdAt: minus12,
      accountStatus: d.profileStatus === 'approved' ? ('active' as const) : ('pending' as const),
    })),
    ...patients.map((p) => ({
      userId: `USR-${p.patientId}`,
      fullName: p.fullName,
      email: `${p.patientId.toLowerCase()}@demo.mediconnect`,
      phone: p.phone,
      role: 'patient' as const,
      createdAt: p.createdAt,
      accountStatus: 'active' as const,
    })),
  ];

  // Generate slots for all approved doctors across today -> +3 days
  const slots: Slot[] = [];
  const datesToGenerate = [today, plus1, plus2, plus3];
  for (const doc of doctors) {
    if (doc.profileStatus !== 'approved') continue;
    for (const date of datesToGenerate) {
      slots.push(...generateSlotsForDoctorDate(doc, date, 9, 13, doc.appointmentDuration, slots));
    }
  }

  // Create 16 realistic appointments (mix of past attended, past cancelled, past no_show, and upcoming confirmed)
  const rawAppointments: Array<
    Omit<Appointment, 'noShowProbability' | 'riskCategory'> & { overrideProb?: number; overrideRisk?: RiskCategory }
  > = [
    // Today upcoming appointments
    {
      appointmentId: 'APT-301',
      patientId: 'PAT-201',
      doctorId: 'DR-101',
      hospitalId: 'HSP-01',
      slotId: `SLT-DR-101-${today.replace(/-/g, '')}-0900`,
      appointmentDate: today,
      appointmentTime: '09:00',
      reasonForVisit: 'Routine blood pressure & ECG follow-up',
      suggestedSpecialty: 'Cardiologist',
      visitType: 'regular',
      bookingStatus: 'confirmed',
      attendanceStatus: 'upcoming',
      createdAt: `${minus2}T09:30:00.000Z`,
      reminderStatus: 'confirmed_by_patient',
      patientRiskProfile: {
        travelDistanceBand: 'local',
        transportSupport: 'arranged',
        scheduleConflictRisk: false,
        reachabilityRisk: false,
      },
      ownerAdminId: 'ADM-01',
      isDemoData: true,
    },
    {
      appointmentId: 'APT-302',
      patientId: 'PAT-202',
      doctorId: 'DR-101',
      hospitalId: 'HSP-01',
      slotId: `SLT-DR-101-${today.replace(/-/g, '')}-0930`,
      appointmentDate: today,
      appointmentTime: '09:30',
      reasonForVisit: 'Mild chest tightness on exertion',
      suggestedSpecialty: 'Cardiologist',
      bookingStatus: 'confirmed',
      attendanceStatus: 'upcoming',
      createdAt: `${minus8}T10:15:00.000Z`,
      reminderStatus: 'sent_in_app',
      patientRiskProfile: {
        travelDistanceBand: 'moderate',
        transportSupport: 'standard',
        scheduleConflictRisk: false,
        reachabilityRisk: false,
      },
      isDemoData: true,
    },
    {
      appointmentId: 'APT-303',
      patientId: 'PAT-203',
      doctorId: 'DR-101',
      hospitalId: 'HSP-01',
      slotId: `SLT-DR-101-${today.replace(/-/g, '')}-1100`,
      appointmentDate: today,
      appointmentTime: '11:00',
      reasonForVisit: 'Palpitations and fatigue',
      suggestedSpecialty: 'Cardiologist',
      bookingStatus: 'confirmed',
      attendanceStatus: 'upcoming',
      createdAt: `${minus12}T14:20:00.000Z`,
      reminderStatus: 'pending',
      patientRiskProfile: {
        travelDistanceBand: 'long_rural',
        transportSupport: 'needs_escort',
        scheduleConflictRisk: false,
        reachabilityRisk: true,
      },
      isDemoData: true,
    },
    {
      appointmentId: 'APT-304',
      patientId: 'PAT-204',
      doctorId: 'DR-103',
      hospitalId: 'HSP-03',
      slotId: `SLT-DR-103-${today.replace(/-/g, '')}-0930`,
      appointmentDate: today,
      appointmentTime: '09:30',
      reasonForVisit: 'Severe molar tooth pain when chewing',
      suggestedSpecialty: 'Dentist / Dental Specialist',
      bookingStatus: 'confirmed',
      attendanceStatus: 'upcoming',
      createdAt: `${minus2}T08:00:00.000Z`,
      reminderStatus: 'confirmed_by_patient',
      patientRiskProfile: {
        travelDistanceBand: 'local',
        transportSupport: 'standard',
        scheduleConflictRisk: false,
        reachabilityRisk: false,
      },
      isDemoData: true,
    },
    {
      appointmentId: 'APT-305',
      patientId: 'PAT-206',
      doctorId: 'DR-102',
      hospitalId: 'HSP-02',
      slotId: `SLT-DR-102-${today.replace(/-/g, '')}-1000`,
      appointmentDate: today,
      appointmentTime: '10:00',
      reasonForVisit: 'Persistent fever and weakness',
      suggestedSpecialty: 'General Physician',
      bookingStatus: 'confirmed',
      attendanceStatus: 'upcoming',
      createdAt: `${minus8}T11:00:00.000Z`,
      reminderStatus: 'pending',
      patientRiskProfile: {
        travelDistanceBand: 'moderate',
        transportSupport: 'needs_escort',
        scheduleConflictRisk: true,
        reachabilityRisk: false,
      },
      isDemoData: true,
    },
    {
      appointmentId: 'APT-306',
      patientId: 'PAT-207',
      doctorId: 'DR-104',
      hospitalId: 'HSP-04',
      slotId: `SLT-DR-104-${today.replace(/-/g, '')}-1030`,
      appointmentDate: today,
      appointmentTime: '10:30',
      reasonForVisit: 'Knee joint stiffness in mornings',
      suggestedSpecialty: 'Orthopedist',
      visitType: 'regular',
      bookingStatus: 'confirmed',
      attendanceStatus: 'upcoming',
      createdAt: `${minus2}T09:00:00.000Z`,
      reminderStatus: 'confirmed_by_patient',
      patientRiskProfile: {
        travelDistanceBand: 'local',
        transportSupport: 'arranged',
        scheduleConflictRisk: false,
        reachabilityRisk: false,
      },
      ownerAdminId: 'ADM-02',
      isDemoData: true,
    },
    // Upcoming +1 and +2
    {
      appointmentId: 'APT-307',
      patientId: 'PAT-210',
      doctorId: 'DR-105',
      hospitalId: 'HSP-05',
      slotId: `SLT-DR-105-${plus1.replace(/-/g, '')}-0900`,
      appointmentDate: plus1,
      appointmentTime: '09:00',
      reasonForVisit: 'Grandchild seasonal cough & cold review',
      suggestedSpecialty: 'Pediatrician',
      bookingStatus: 'confirmed',
      attendanceStatus: 'upcoming',
      createdAt: `${minus8}T15:00:00.000Z`,
      reminderStatus: 'pending',
      patientRiskProfile: {
        travelDistanceBand: 'long_rural',
        transportSupport: 'needs_escort',
        scheduleConflictRisk: false,
        reachabilityRisk: false,
      },
      isDemoData: true,
    },
    {
      appointmentId: 'APT-308',
      patientId: 'PAT-205',
      doctorId: 'DR-106',
      hospitalId: 'HSP-01',
      slotId: `SLT-DR-106-${plus1.replace(/-/g, '')}-1000`,
      appointmentDate: plus1,
      appointmentTime: '10:00',
      reasonForVisit: 'Ear pain and ringing sound',
      suggestedSpecialty: 'ENT Specialist',
      bookingStatus: 'confirmed',
      attendanceStatus: 'upcoming',
      createdAt: `${minus2}T10:15:00.000Z`,
      reminderStatus: 'sent_in_app',
      isDemoData: true,
    },
    {
      appointmentId: 'APT-309',
      patientId: 'PAT-209',
      doctorId: 'DR-107',
      hospitalId: 'HSP-03',
      slotId: `SLT-DR-107-${plus1.replace(/-/g, '')}-1100`,
      appointmentDate: plus1,
      appointmentTime: '11:00',
      reasonForVisit: 'Skin rash and itching on forearm',
      suggestedSpecialty: 'Dermatologist',
      bookingStatus: 'confirmed',
      attendanceStatus: 'upcoming',
      createdAt: `${minus2}T12:00:00.000Z`,
      reminderStatus: 'confirmed_by_patient',
      isDemoData: true,
    },
    {
      appointmentId: 'APT-310',
      patientId: 'PAT-208',
      doctorId: 'DR-108',
      hospitalId: 'HSP-04',
      slotId: `SLT-DR-108-${plus2.replace(/-/g, '')}-1000`,
      appointmentDate: plus2,
      appointmentTime: '10:00',
      reasonForVisit: 'Eye redness and blurred vision',
      suggestedSpecialty: 'Ophthalmologist',
      bookingStatus: 'confirmed',
      attendanceStatus: 'upcoming',
      createdAt: `${minus5}T16:30:00.000Z`,
      reminderStatus: 'sent_in_app',
      isDemoData: true,
    },
    // Historical completed, no_show, and cancelled appointments
    {
      appointmentId: 'APT-311',
      patientId: 'PAT-201',
      doctorId: 'DR-101',
      hospitalId: 'HSP-01',
      slotId: `HIST-311`,
      appointmentDate: minus2,
      appointmentTime: '09:00',
      reasonForVisit: 'Cardiac checkup',
      suggestedSpecialty: 'Cardiologist',
      visitType: 'regular',
      visitReport: {
        reportId: 'REP-311',
        reportTitle: 'Cardiac Blood Pressure & ECG Follow-Up',
        vitalsSummary: 'BP 134/84 mmHg · Pulse 76 bpm · ECG Sinus Rhythm',
        findings:
          'Blood pressure well controlled on current morning dose. Continue low-sodium diet and routine BP checkup.',
        reportRiskSignal: 'stable_adherent',
        recommendedNextVisitDate: plus3,
        doctorNotes: 'Patient is regular and keeps home BP log accurately.',
        createdAt: `${minus2}T10:15:00.000Z`,
        updatedAt: `${minus2}T10:15:00.000Z`,
      },
      bookingStatus: 'confirmed',
      attendanceStatus: 'attended',
      createdAt: `${minus8}T10:00:00.000Z`,
      reminderStatus: 'confirmed_by_patient',
      ownerAdminId: 'ADM-01',
      isDemoData: true,
    },
    {
      appointmentId: 'APT-312',
      patientId: 'PAT-203',
      doctorId: 'DR-102',
      hospitalId: 'HSP-02',
      slotId: `HIST-312`,
      appointmentDate: minus2,
      appointmentTime: '11:30',
      reasonForVisit: 'General health consultation',
      suggestedSpecialty: 'General Physician',
      visitType: 'new',
      bookingStatus: 'confirmed',
      attendanceStatus: 'no_show',
      createdAt: `${minus12}T14:00:00.000Z`,
      reminderStatus: 'pending',
      ownerAdminId: 'ADM-01',
      isDemoData: true,
    },
    {
      appointmentId: 'APT-313',
      patientId: 'PAT-202',
      doctorId: 'DR-103',
      hospitalId: 'HSP-03',
      slotId: `HIST-313`,
      appointmentDate: minus5,
      appointmentTime: '10:30',
      reasonForVisit: 'Dental sensitivity check',
      suggestedSpecialty: 'Dentist / Dental Specialist',
      visitType: 'new',
      bookingStatus: 'cancelled',
      attendanceStatus: 'cancelled',
      createdAt: `${minus12}T09:00:00.000Z`,
      reminderStatus: 'sent_in_app',
      ownerAdminId: 'ADM-02',
      isDemoData: true,
    },
    {
      appointmentId: 'APT-314',
      patientId: 'PAT-207',
      doctorId: 'DR-109',
      hospitalId: 'HSP-05',
      slotId: `HIST-314`,
      appointmentDate: minus5,
      appointmentTime: '09:30',
      reasonForVisit: 'Preventive consultation',
      suggestedSpecialty: 'Gynecologist',
      visitType: 'regular',
      visitReport: {
        reportId: 'REP-314',
        reportTitle: 'Preventive Vitamin D & Bone Health Checkup',
        vitalsSummary: 'BP 128/80 mmHg · Hb 11.4 g/dL',
        findings:
          'Borderline vitamin D deficiency and mild morning joint stiffness; advised calcium supplement & orthopedic follow-up.',
        reportRiskSignal: 'needs_monitoring',
        recommendedNextVisitDate: plus3,
        doctorNotes: 'Remind patient before next scheduled visit to bring lab strip.',
        createdAt: `${minus5}T10:45:00.000Z`,
        updatedAt: `${minus5}T10:45:00.000Z`,
      },
      bookingStatus: 'confirmed',
      attendanceStatus: 'attended',
      createdAt: `${minus8}T11:30:00.000Z`,
      reminderStatus: 'confirmed_by_patient',
      ownerAdminId: 'ADM-02',
      isDemoData: true,
    },
    {
      appointmentId: 'APT-315',
      patientId: 'PAT-204',
      doctorId: 'DR-110',
      hospitalId: 'HSP-02',
      slotId: `HIST-315`,
      appointmentDate: minus8,
      appointmentTime: '10:00',
      reasonForVisit: 'Frequent headaches',
      suggestedSpecialty: 'Neurologist',
      visitType: 'regular',
      visitReport: {
        reportId: 'REP-315',
        reportTitle: 'Migraine & Fasting Metabolic Review',
        vitalsSummary: 'BP 138/88 mmHg · Weight 74 kg',
        findings:
          'Skipped migraine trigger diary and missed fasting lipid test before review. Needs adherence reminder.',
        reportRiskSignal: 'missed_medication_or_follow_up',
        recommendedNextVisitDate: plus2,
        doctorNotes: 'Follow up with medication compliance checklist.',
        createdAt: `${minus8}T11:15:00.000Z`,
        updatedAt: `${minus8}T11:15:00.000Z`,
      },
      bookingStatus: 'confirmed',
      attendanceStatus: 'attended',
      createdAt: `${minus12}T12:00:00.000Z`,
      reminderStatus: 'confirmed_by_patient',
      ownerAdminId: 'ADM-01',
      isDemoData: true,
    },
    {
      appointmentId: 'APT-316',
      patientId: 'PAT-206',
      doctorId: 'DR-104',
      hospitalId: 'HSP-04',
      slotId: `HIST-316`,
      appointmentDate: minus8,
      appointmentTime: '12:00',
      reasonForVisit: 'Lower back discomfort',
      suggestedSpecialty: 'Orthopedist',
      visitType: 'new',
      bookingStatus: 'cancelled',
      attendanceStatus: 'cancelled',
      createdAt: `${minus12}T15:45:00.000Z`,
      reminderStatus: 'pending',
      ownerAdminId: 'ADM-02',
      isDemoData: true,
    },
  ];

  // Assign hospital-matched ownerAdminId onto rawAppointments before calculating report-aware predictions
  for (const raw of rawAppointments) {
    if (!raw.ownerAdminId) {
      const hosp = hospitals.find((h) => h.hospitalId === raw.hospitalId);
      raw.ownerAdminId = hosp?.ownerAdminId || 'ADM-01';
    }
    if (!raw.visitType) {
      raw.visitType = 'new';
    }
  }

  const predictions: Prediction[] = [];
  const appointments: Appointment[] = rawAppointments.map((raw) => {
    const patient = patients.find((p) => p.patientId === raw.patientId);
    const patientReports = getPatientReportContexts(rawAppointments, raw.patientId, raw.ownerAdminId);
    const pred = calculateNoShowPrediction(raw, patient, DEFAULT_PLATFORM_SETTINGS, patientReports);
    if (raw.overrideProb !== undefined && raw.overrideRisk !== undefined) {
      pred.probability = raw.overrideProb;
      pred.riskCategory = raw.overrideRisk;
      pred.reminderPriority =
        raw.overrideRisk === 'high'
          ? '1 - Urgent'
          : raw.overrideRisk === 'medium'
          ? '2 - High'
          : '3 - Standard';
    }
    predictions.push(pred);

    // Mark matching slot as booked if upcoming
    if (raw.bookingStatus === 'confirmed' && raw.attendanceStatus === 'upcoming') {
      const slot = slots.find(
        (s) =>
          s.doctorId === raw.doctorId &&
          s.date === raw.appointmentDate &&
          s.startTime === raw.appointmentTime
      );
      if (slot) {
        slot.availabilityStatus = 'booked';
        slot.appointmentId = raw.appointmentId;
        raw.slotId = slot.slotId;
      }
    }

    const { overrideProb: _op, overrideRisk: _or, ...cleanAppt } = raw;
    return {
      ...cleanAppt,
      noShowProbability: pred.probability,
      riskCategory: pred.riskCategory,
    };
  });

  // Mark one slot blocked for demo realism
  const sampleBlockSlot = slots.find(
    (s) => s.doctorId === 'DR-101' && s.date === today && s.availabilityStatus === 'available'
  );
  if (sampleBlockSlot) {
    sampleBlockSlot.availabilityStatus = 'blocked';
  }

  const notifications: ReminderNotification[] = [
    {
      id: 'NOTIF-01',
      targetRole: 'patient',
      targetId: 'PAT-201',
      title: 'Upcoming Appointment Today',
      message: `In-app reminder: Your consultation with Dr. Ananya Rao at Kurnool Care Multi-Specialty Hospital is scheduled for ${today} at 09:00.`,
      priority: 'normal',
      createdAt: new Date().toISOString(),
      read: false,
    },
    {
      id: 'NOTIF-02',
      targetRole: 'admin',
      targetId: 'ADM-01',
      title: 'Pending Doctor Verification',
      message: 'Dr. Tejaswi Kulkarni (Dentist / Dental Specialist) submitted credentials for registration and experience verification.',
      priority: 'high',
      createdAt: new Date().toISOString(),
      read: false,
    },
    {
      id: 'NOTIF-03',
      targetRole: 'doctor',
      targetId: 'DR-101',
      title: 'High No-Show Risk Flagged (Simulated)',
      message: 'Appointment APT-303 (11:00 today) has an 85% simulated no-show probability and pending reminder confirmation.',
      priority: 'urgent',
      createdAt: new Date().toISOString(),
      read: false,
    },
    {
      id: 'NOTIF-04',
      targetRole: 'admin',
      targetId: 'ADM-02',
      title: 'Upcoming Coastal Region Appointment Alert',
      message: 'Appointment APT-307 (Tirupati) is pending patient confirmation reminder.',
      priority: 'normal',
      createdAt: new Date().toISOString(),
      read: false,
    },
    {
      id: 'NOTIF-05',
      targetRole: 'admin',
      targetId: 'ADM-01',
      title: 'Doctor Next-Visit Reminder Ready to Send',
      message: `Dr. Ananya Rao queued a follow-up checkup reminder for regular patient Lakshmi Narayana (next visit ${plus3}).`,
      priority: 'high',
      createdAt: new Date().toISOString(),
      read: false,
    },
    {
      id: 'NOTIF-06',
      targetRole: 'patient',
      targetId: 'PAT-207',
      title: 'Next Checkup Reminder from Dr. Deepika Verma',
      message: `Based on your Preventive Vitamin D & Bone Health Checkup report, please plan your follow-up visit around ${plus3}.`,
      priority: 'high',
      createdAt: new Date().toISOString(),
      read: false,
    },
  ];

  const followUpReminders: DoctorFollowUpReminder[] = [
    {
      reminderId: 'FUP-501',
      patientId: 'PAT-201',
      doctorId: 'DR-101',
      hospitalId: 'HSP-01',
      sourceAppointmentId: 'APT-311',
      reportSummary: 'Cardiac Blood Pressure & ECG Follow-Up (BP 134/84 mmHg · Stable adherent)',
      suggestedNextDate: plus3,
      message:
        'Namaste Lakshmi ji, please visit Kurnool Care Hospital for your regular BP & ECG checkup and carry your morning medication strip.',
      status: 'requested_by_doctor',
      createdAt: new Date().toISOString(),
      ownerAdminId: 'ADM-01',
    },
    {
      reminderId: 'FUP-502',
      patientId: 'PAT-207',
      doctorId: 'DR-109',
      hospitalId: 'HSP-05',
      sourceAppointmentId: 'APT-314',
      reportSummary: 'Preventive Vitamin D & Bone Health Checkup (Needs monitoring · Hb 11.4 g/dL)',
      suggestedNextDate: plus3,
      message:
        'Savitri garu, please visit Tirupati Balaji Community Clinic for your follow-up review and bring your calcium & vitamin D lab sheet.',
      status: 'sent_by_admin',
      createdAt: `${minus2}T09:00:00.000Z`,
      sentByAdminAt: `${minus2}T11:30:00.000Z`,
      ownerAdminId: 'ADM-02',
    },
  ];

  const adminAccounts: AdminAccount[] = [
    {
      adminId: 'ADM-01',
      fullName: 'Rayalaseema Regional Admin',
      email: 'admin.rayalaseema@demo.mediconnect',
      region: 'Kurnool & Nandyal Hospitals',
      passwordHash: null,
      createdAt: minus12,
    },
    {
      adminId: 'ADM-02',
      fullName: 'Coastal & Tirupati Regional Admin',
      email: 'admin.coastal@demo.mediconnect',
      region: 'Vijayawada, Guntur & Tirupati Hospitals',
      passwordHash: null,
      createdAt: minus12,
    },
  ];

  const seeded: DatabaseSnapshot = {
    users,
    doctors,
    patients,
    hospitals,
    appointments,
    slots,
    predictions,
    notifications,
    followUpReminders,
    emergencyCases: [],
    lastUpdated: new Date().toISOString(),
    settings: { ...DEFAULT_PLATFORM_SETTINGS },
    adminAccounts,
    adminSettings: {
      'ADM-01': { ...DEFAULT_PLATFORM_SETTINGS },
      'ADM-02': { ...DEFAULT_PLATFORM_SETTINGS },
    },
  };

  return ensureAdminIsolationFields(seeded);
}

export function ensureAdminIsolationFields(snapshot: DatabaseSnapshot): DatabaseSnapshot {
  if (!Array.isArray(snapshot.adminAccounts) || snapshot.adminAccounts.length === 0) {
    const today = new Date().toISOString().slice(0, 10);
    snapshot.adminAccounts = [
      {
        adminId: 'ADM-01',
        fullName: 'Rayalaseema Regional Admin',
        email: 'admin.rayalaseema@demo.mediconnect',
        region: 'Kurnool & Nandyal Hospitals',
        passwordHash: null,
        createdAt: today,
      },
      {
        adminId: 'ADM-02',
        fullName: 'Coastal & Tirupati Regional Admin',
        email: 'admin.coastal@demo.mediconnect',
        region: 'Vijayawada, Guntur & Tirupati Hospitals',
        passwordHash: null,
        createdAt: today,
      },
    ];
  }

  if (!snapshot.adminSettings) {
    snapshot.adminSettings = {};
  }
  for (const acc of snapshot.adminAccounts) {
    if (!snapshot.adminSettings[acc.adminId]) {
      snapshot.adminSettings[acc.adminId] = { ...DEFAULT_PLATFORM_SETTINGS, ...snapshot.settings };
    } else if (snapshot.adminSettings[acc.adminId].appointmentGraceMinutes === undefined) {
      snapshot.adminSettings[acc.adminId].appointmentGraceMinutes =
        DEFAULT_PLATFORM_SETTINGS.appointmentGraceMinutes;
    }
  }
  if (snapshot.settings && snapshot.settings.appointmentGraceMinutes === undefined) {
    snapshot.settings.appointmentGraceMinutes = DEFAULT_PLATFORM_SETTINGS.appointmentGraceMinutes;
  }

  const defaultAttenders: Record<string, { attenderName: string; attenderPhone: string }> = {
    'HSP-01': { attenderName: 'Raju Yadav (Floor Duty Attender)', attenderPhone: '+91 98490 55101' },
    'HSP-02': { attenderName: 'Kishore Babu (Ward Attender)', attenderPhone: '+91 98490 55102' },
    'HSP-03': { attenderName: 'Srinivas Rao (Clinic Attender)', attenderPhone: '+91 98490 55103' },
    'HSP-04': { attenderName: 'Prakash Goud (Emergency Attender)', attenderPhone: '+91 98490 55104' },
    'HSP-05': { attenderName: 'Balaji Naidu (Duty Attender)', attenderPhone: '+91 98490 55105' },
  };

  const hospOwnerMap = new Map<string, string>();
  for (const h of snapshot.hospitals) {
    if (!h.ownerAdminId) {
      h.ownerAdminId = ['HSP-03', 'HSP-04', 'HSP-05'].includes(h.hospitalId) ? 'ADM-02' : 'ADM-01';
    }
    if (!h.attenderPhone && defaultAttenders[h.hospitalId]) {
      h.attenderName = h.attenderName || defaultAttenders[h.hospitalId].attenderName;
      h.attenderPhone = defaultAttenders[h.hospitalId].attenderPhone;
    }
    hospOwnerMap.set(h.hospitalId, h.ownerAdminId);
  }

  const docOwnerMap = new Map<string, string>();
  for (const d of snapshot.doctors) {
    if (!d.ownerAdminId) {
      d.ownerAdminId = hospOwnerMap.get(d.hospitalId) || 'ADM-01';
    }
    if (d.passwordHash === undefined) {
      d.passwordHash = null;
    }
    docOwnerMap.set(d.doctorId, d.ownerAdminId);
  }

  for (const s of snapshot.slots) {
    if (!s.ownerAdminId) {
      s.ownerAdminId = hospOwnerMap.get(s.hospitalId) || docOwnerMap.get(s.doctorId) || 'ADM-01';
    }
  }

  const demoRiskDefaults: Record<string, PatientRiskProfile> = {
    'APT-301': { travelDistanceBand: 'local', transportSupport: 'arranged', scheduleConflictRisk: false, reachabilityRisk: false },
    'APT-302': { travelDistanceBand: 'moderate', transportSupport: 'standard', scheduleConflictRisk: false, reachabilityRisk: false },
    'APT-303': { travelDistanceBand: 'long_rural', transportSupport: 'needs_escort', scheduleConflictRisk: false, reachabilityRisk: true },
    'APT-304': { travelDistanceBand: 'local', transportSupport: 'standard', scheduleConflictRisk: false, reachabilityRisk: false },
    'APT-305': { travelDistanceBand: 'moderate', transportSupport: 'needs_escort', scheduleConflictRisk: true, reachabilityRisk: false },
    'APT-306': { travelDistanceBand: 'local', transportSupport: 'arranged', scheduleConflictRisk: false, reachabilityRisk: false },
    'APT-307': { travelDistanceBand: 'long_rural', transportSupport: 'needs_escort', scheduleConflictRisk: false, reachabilityRisk: false },
  };

  const demoVisitDefaults: Record<string, VisitType> = {
    'APT-301': 'regular',
    'APT-306': 'regular',
    'APT-311': 'regular',
    'APT-314': 'regular',
    'APT-315': 'regular',
  };

  const demoReportsDefaults: Record<string, VisitReport> = {
    'APT-311': {
      reportId: 'REP-311',
      reportTitle: 'Cardiac Blood Pressure & ECG Follow-Up',
      vitalsSummary: 'BP 134/84 mmHg · Pulse 76 bpm · ECG Sinus Rhythm',
      findings:
        'Blood pressure well controlled on current morning dose. Continue low-sodium diet and routine BP checkup.',
      reportRiskSignal: 'stable_adherent',
      recommendedNextVisitDate: formatDateOffset(3),
      doctorNotes: 'Patient is regular and keeps home BP log accurately.',
      createdAt: `${formatDateOffset(-2)}T10:15:00.000Z`,
      updatedAt: `${formatDateOffset(-2)}T10:15:00.000Z`,
    },
    'APT-314': {
      reportId: 'REP-314',
      reportTitle: 'Preventive Vitamin D & Bone Health Checkup',
      vitalsSummary: 'BP 128/80 mmHg · Hb 11.4 g/dL',
      findings:
        'Borderline vitamin D deficiency and mild morning joint stiffness; advised calcium supplement & orthopedic follow-up.',
      reportRiskSignal: 'needs_monitoring',
      recommendedNextVisitDate: formatDateOffset(3),
      doctorNotes: 'Remind patient before next scheduled visit to bring lab strip.',
      createdAt: `${formatDateOffset(-5)}T10:45:00.000Z`,
      updatedAt: `${formatDateOffset(-5)}T10:45:00.000Z`,
    },
    'APT-315': {
      reportId: 'REP-315',
      reportTitle: 'Migraine & Fasting Metabolic Review',
      vitalsSummary: 'BP 138/88 mmHg · Weight 74 kg',
      findings:
        'Skipped migraine trigger diary and missed fasting lipid test before review. Needs adherence reminder.',
      reportRiskSignal: 'missed_medication_or_follow_up',
      recommendedNextVisitDate: formatDateOffset(2),
      doctorNotes: 'Follow up with medication compliance checklist.',
      createdAt: `${formatDateOffset(-8)}T11:15:00.000Z`,
      updatedAt: `${formatDateOffset(-8)}T11:15:00.000Z`,
    },
  };

  const apptOwnerMap = new Map<string, string>();
  const patientFirstApptOwner = new Map<string, string>();
  for (const a of snapshot.appointments) {
    if (!a.ownerAdminId) {
      a.ownerAdminId = hospOwnerMap.get(a.hospitalId) || docOwnerMap.get(a.doctorId) || 'ADM-01';
    }
    if (!a.patientRiskProfile && demoRiskDefaults[a.appointmentId]) {
      a.patientRiskProfile = { ...demoRiskDefaults[a.appointmentId] };
      const existingPred = snapshot.predictions.find((p) => p.appointmentId === a.appointmentId);
      if (existingPred) delete existingPred.calculationBreakdown;
    }
    if (!a.visitType) {
      a.visitType = demoVisitDefaults[a.appointmentId] || 'new';
    }
    if (!a.arrivalStatus) {
      a.arrivalStatus = a.attendanceStatus === 'attended' ? 'arrived' : 'pending';
    }
    if (a.checkInGraceMinutes === undefined) {
      const ownerId = a.ownerAdminId || 'ADM-01';
      a.checkInGraceMinutes =
        snapshot.adminSettings?.[ownerId]?.appointmentGraceMinutes ??
        DEFAULT_PLATFORM_SETTINGS.appointmentGraceMinutes ??
        15;
    }
    if (!a.visitReport && demoReportsDefaults[a.appointmentId]) {
      a.visitReport = { ...demoReportsDefaults[a.appointmentId] };
    }
    apptOwnerMap.set(a.appointmentId, a.ownerAdminId);
    if (!patientFirstApptOwner.has(a.patientId)) {
      patientFirstApptOwner.set(a.patientId, a.ownerAdminId);
    }
  }
  if (!Array.isArray(snapshot.emergencyCases)) {
    snapshot.emergencyCases = [];
  }

  if (!Array.isArray(snapshot.followUpReminders)) {
    snapshot.followUpReminders = [
      {
        reminderId: 'FUP-501',
        patientId: 'PAT-201',
        doctorId: 'DR-101',
        hospitalId: 'HSP-01',
        sourceAppointmentId: 'APT-311',
        reportSummary: 'Cardiac Blood Pressure & ECG Follow-Up (BP 134/84 mmHg · Stable adherent)',
        suggestedNextDate: formatDateOffset(3),
        message:
          'Namaste Lakshmi ji, please visit Kurnool Care Hospital for your regular BP & ECG checkup and carry your morning medication strip.',
        status: 'requested_by_doctor',
        createdAt: new Date().toISOString(),
        ownerAdminId: 'ADM-01',
      },
      {
        reminderId: 'FUP-502',
        patientId: 'PAT-207',
        doctorId: 'DR-109',
        hospitalId: 'HSP-05',
        sourceAppointmentId: 'APT-314',
        reportSummary: 'Preventive Vitamin D & Bone Health Checkup (Needs monitoring · Hb 11.4 g/dL)',
        suggestedNextDate: formatDateOffset(3),
        message:
          'Savitri garu, please visit Tirupati Balaji Community Clinic for your follow-up review and bring your calcium & vitamin D lab sheet.',
        status: 'sent_by_admin',
        createdAt: `${formatDateOffset(-2)}T09:00:00.000Z`,
        sentByAdminAt: `${formatDateOffset(-2)}T11:30:00.000Z`,
        ownerAdminId: 'ADM-02',
      },
    ];
  } else {
    for (const r of snapshot.followUpReminders) {
      if (!r.ownerAdminId) {
        r.ownerAdminId = hospOwnerMap.get(r.hospitalId) || docOwnerMap.get(r.doctorId) || 'ADM-01';
      }
    }
  }

  const patMap = new Map<string, Patient>();
  for (const pat of snapshot.patients) {
    if (!pat.ownerAdminId) {
      pat.ownerAdminId = patientFirstApptOwner.get(pat.patientId) || 'ADM-01';
    }
    if (pat.passwordHash === undefined) {
      pat.passwordHash = null;
    }
    patMap.set(pat.patientId, pat);
  }

  for (const p of snapshot.predictions) {
    if (!p.ownerAdminId) {
      p.ownerAdminId = apptOwnerMap.get(p.appointmentId) || 'ADM-01';
    }
    if (!p.calculationBreakdown || p.calculationBreakdown.reportRiskDelta === undefined) {
      const appt = snapshot.appointments.find((a) => a.appointmentId === p.appointmentId);
      if (appt) {
        const pat = patMap.get(appt.patientId);
        const ownerId = appt.ownerAdminId || 'ADM-01';
        const thresholds = snapshot.adminSettings?.[ownerId] || snapshot.settings;
        const patientReports = getPatientReportContexts(snapshot.appointments, appt.patientId, ownerId);
        const recomputed = calculateNoShowPrediction(appt, pat, thresholds, patientReports);
        p.probability = recomputed.probability;
        p.riskCategory = recomputed.riskCategory;
        p.reminderPriority = recomputed.reminderPriority;
        p.contributingFactors = recomputed.contributingFactors;
        p.calculationBreakdown = recomputed.calculationBreakdown;
        appt.noShowProbability = recomputed.probability;
        appt.riskCategory = recomputed.riskCategory;
      }
    }
  }

  for (const n of snapshot.notifications) {
    if (n.targetRole === 'admin' && n.targetId === 'ADMIN') {
      n.targetId = 'ADM-01';
    }
  }

  return snapshot;
}

export function getPublicAdminWorkspaces(snapshot: DatabaseSnapshot): PublicAdminWorkspace[] {
  return (snapshot.adminAccounts || []).map((acc) => ({
    adminId: acc.adminId,
    fullName: acc.fullName,
    email: acc.email,
    region: acc.region,
    claimed: Boolean(acc.passwordHash),
  }));
}

export function getPublicDoctorWorkspaces(snapshot: DatabaseSnapshot): PublicDoctorWorkspace[] {
  return snapshot.doctors.map((doc) => {
    const hosp = snapshot.hospitals.find((h) => h.hospitalId === doc.hospitalId);
    return {
      doctorId: doc.doctorId,
      fullName: doc.fullName,
      specialization: doc.specialization,
      hospitalId: doc.hospitalId,
      hospitalName: hosp?.hospitalName || 'Assigned Facility',
      email: doc.email,
      profileStatus: doc.profileStatus,
      claimed: Boolean(doc.passwordHash),
    };
  });
}

export function getPublicPatientWorkspaces(snapshot: DatabaseSnapshot): PublicPatientWorkspace[] {
  return snapshot.patients.map((pat) => ({
    patientId: pat.patientId,
    fullName: pat.fullName,
    preferredLanguage: pat.preferredLanguage,
    claimed: Boolean(pat.passwordHash),
  }));
}

function stripDoctorSecrets(doc: Doctor): Doctor {
  const { passwordHash: _pw, ...rest } = doc;
  return rest;
}

function stripPatientSecrets(pat: Patient): Patient {
  const { passwordHash: _pw, ...rest } = pat;
  return rest;
}

function stripDoctorForPublicCatalog(doc: Doctor): Doctor {
  const { passwordHash: _pw, ownerAdminId: _owner, ...rest } = doc;
  return {
    ...rest,
    email: '',
    phone: '',
    medicalRegistrationNumber: '',
    supportingDocuments: [],
    verificationNotes: undefined,
    pendingHospitalChange: undefined,
  };
}

export function buildAdminScopedSnapshot(
  snapshot: DatabaseSnapshot,
  adminId: string
): DatabaseSnapshot {
  const scopedHospitals = snapshot.hospitals.filter((h) => h.ownerAdminId === adminId);
  const scopedDoctors = snapshot.doctors
    .filter((d) => d.ownerAdminId === adminId)
    .map(stripDoctorSecrets);
  const scopedAppointments = snapshot.appointments.filter((a) => a.ownerAdminId === adminId);
  const scopedSlots = snapshot.slots.filter((s) => s.ownerAdminId === adminId);
  const scopedApptIds = new Set(scopedAppointments.map((a) => a.appointmentId));
  const scopedPredictions = snapshot.predictions.filter(
    (p) => p.ownerAdminId === adminId || scopedApptIds.has(p.appointmentId)
  );
  const scopedPatientIds = new Set(scopedAppointments.map((a) => a.patientId));
  const scopedPatients = snapshot.patients
    .filter((p) => p.ownerAdminId === adminId || scopedPatientIds.has(p.patientId))
    .map(stripPatientSecrets);
  const allowedUserIds = new Set<string>([
    ...scopedDoctors.map((d) => d.userId),
    ...scopedPatients.map((p) => `USR-${p.patientId}`),
  ]);
  const scopedUsers = snapshot.users.filter((u) => allowedUserIds.has(u.userId));
  const scopedNotifications = snapshot.notifications.filter(
    (n) => n.targetRole === 'admin' && n.targetId === adminId
  );
  const scopedSettings =
    snapshot.adminSettings?.[adminId] || snapshot.settings || DEFAULT_PLATFORM_SETTINGS;

  const scopedFollowUps = (snapshot.followUpReminders || []).filter(
    (r) => r.ownerAdminId === adminId
  );
  const scopedEmergencies = sortEmergencyCases(
    (snapshot.emergencyCases || []).filter((e) => e.ownerAdminId === adminId)
  );

  return {
    users: scopedUsers,
    doctors: scopedDoctors,
    patients: scopedPatients,
    hospitals: scopedHospitals,
    appointments: scopedAppointments,
    slots: scopedSlots,
    predictions: scopedPredictions,
    notifications: scopedNotifications,
    followUpReminders: scopedFollowUps,
    emergencyCases: scopedEmergencies,
    lastUpdated: snapshot.lastUpdated,
    settings: { ...scopedSettings },
  };
}

export function buildDoctorScopedSnapshot(
  snapshot: DatabaseSnapshot,
  doctorId: string
): DatabaseSnapshot {
  const targetDoc = snapshot.doctors.find((d) => d.doctorId === doctorId);
  const scopedDoctors = targetDoc ? [stripDoctorSecrets(targetDoc)] : [];
  const scopedHospitals = targetDoc
    ? snapshot.hospitals
        .filter((h) => h.hospitalId === targetDoc.hospitalId)
        .map(({ ownerAdminId: _owner, ...rest }) => rest)
    : [];
  const ownDoctorAppts = snapshot.appointments.filter((a) => a.doctorId === doctorId);
  const scopedPatientIds = new Set(ownDoctorAppts.map((a) => a.patientId));
  // Include own appointments + prior/hospital checkup history for those same patients at this doctor's hospital
  const scopedAppointments = snapshot.appointments
    .filter(
      (a) =>
        a.doctorId === doctorId ||
        (targetDoc && a.hospitalId === targetDoc.hospitalId && scopedPatientIds.has(a.patientId))
    )
    .map(({ ownerAdminId: _owner, ...rest }) => rest);
  const scopedSlots = snapshot.slots
    .filter((s) => s.doctorId === doctorId)
    .map(({ ownerAdminId: _owner, ...rest }) => rest);
  const scopedPatients = snapshot.patients
    .filter((p) => scopedPatientIds.has(p.patientId))
    .map((p) => {
      const { ownerAdminId: _owner, ...clean } = stripPatientSecrets(p);
      return clean;
    });
  const scopedApptIds = new Set(ownDoctorAppts.map((a) => a.appointmentId));
  const scopedPredictions = snapshot.predictions
    .filter((p) => scopedApptIds.has(p.appointmentId))
    .map(({ ownerAdminId: _owner, ...rest }) => rest);
  const scopedNotifications = snapshot.notifications.filter(
    (n) => n.targetRole === 'doctor' && n.targetId === doctorId
  );
  const scopedFollowUps = (snapshot.followUpReminders || [])
    .filter((r) => r.doctorId === doctorId)
    .map(({ ownerAdminId: _owner, ...rest }) => rest);
  const scopedEmergencies = sortEmergencyCases(
    (snapshot.emergencyCases || [])
      .filter(
        (e) =>
          targetDoc &&
          (e.hospitalId === targetDoc.hospitalId ||
            e.doctorId === doctorId ||
            (e.notifiedBackupDoctors || []).some((b) => b.doctorId === doctorId))
      )
      .map(({ ownerAdminId: _owner, ...rest }) => rest)
  );

  return {
    users: [],
    doctors: scopedDoctors,
    patients: scopedPatients,
    hospitals: scopedHospitals,
    appointments: scopedAppointments,
    slots: scopedSlots,
    predictions: scopedPredictions,
    notifications: scopedNotifications,
    followUpReminders: scopedFollowUps,
    emergencyCases: scopedEmergencies,
    lastUpdated: snapshot.lastUpdated,
    settings: { ...snapshot.settings },
  };
}

export function buildPatientScopedSnapshot(
  snapshot: DatabaseSnapshot,
  patientId: string
): DatabaseSnapshot {
  const targetPat = snapshot.patients.find((p) => p.patientId === patientId);
  const scopedPatients = targetPat
    ? [
        (() => {
          const { ownerAdminId: _owner, ...clean } = stripPatientSecrets(targetPat);
          return clean;
        })(),
      ]
    : [];
  const activeHospitals = snapshot.hospitals
    .filter((h) => h.status === 'active')
    .map(({ ownerAdminId: _owner, attenderPhone: _ap, ...rest }) => rest);
  const approvedDocs = snapshot.doctors
    .filter((d) => d.profileStatus === 'approved')
    .map((d) => {
      const { passwordHash: _pw, ownerAdminId: _owner, ...rest } = d;
      return {
        ...rest,
        email: '',
        phone: '',
        pendingHospitalChange: undefined,
      };
    });
  const scopedAppointments = snapshot.appointments
    .filter((a) => a.patientId === patientId)
    .map(({ ownerAdminId: _owner, ...rest }) => rest);
  const ownApptIds = new Set(scopedAppointments.map((a) => a.appointmentId));
  const scopedSlots = snapshot.slots.map(({ ownerAdminId: _owner, ...rest }) => ({
    ...rest,
    appointmentId: rest.appointmentId && ownApptIds.has(rest.appointmentId) ? rest.appointmentId : null,
  }));
  const scopedPredictions = snapshot.predictions
    .filter((p) => ownApptIds.has(p.appointmentId))
    .map(({ ownerAdminId: _owner, ...rest }) => rest);
  const scopedNotifications = snapshot.notifications.filter(
    (n) => n.targetRole === 'patient' && n.targetId === patientId
  );
  const scopedFollowUps = (snapshot.followUpReminders || [])
    .filter((r) => r.patientId === patientId && r.status === 'sent_by_admin')
    .map(({ ownerAdminId: _owner, ...rest }) => rest);

  // Build anonymized emergency wait notices strictly for this patient's affected upcoming appointments (zero PII of emergency cases)
  const activeEmergencies = (snapshot.emergencyCases || []).filter((e) => e.status !== 'resolved');
  const patientEmergencyNotices: PatientEmergencyNotice[] = [];
  for (const appt of scopedAppointments) {
    if (appt.attendanceStatus !== 'upcoming') continue;
    const matchedEmergency = activeEmergencies.find(
      (e) => e.doctorId === appt.doctorId && e.hospitalId === appt.hospitalId
    );
    if (matchedEmergency) {
      const hosp = snapshot.hospitals.find((h) => h.hospitalId === appt.hospitalId);
      const doc = snapshot.doctors.find((d) => d.doctorId === appt.doctorId);
      patientEmergencyNotices.push({
        emergencyId: matchedEmergency.emergencyId,
        appointmentId: appt.appointmentId,
        hospitalName: hosp?.hospitalName || 'Hospital',
        doctorName: doc?.fullName || 'Your Doctor',
        message: `${doc?.fullName || 'Your doctor'} is attending an urgent emergency patient first at ${hosp?.hospitalName || 'the hospital'}. Your appointment (${appt.appointmentDate} ${appt.appointmentTime}) remains confirmed — thank you for waiting.`,
        staffNoticeSentAt: matchedEmergency.staffWaitNoticeSentAt,
      });
    }
  }

  return {
    users: [],
    doctors: approvedDocs,
    patients: scopedPatients,
    hospitals: activeHospitals,
    appointments: scopedAppointments,
    slots: scopedSlots,
    predictions: scopedPredictions,
    notifications: scopedNotifications,
    followUpReminders: scopedFollowUps,
    emergencyCases: [],
    patientEmergencyNotices,
    lastUpdated: snapshot.lastUpdated,
    settings: { ...snapshot.settings },
  };
}

export function sanitizePublicSnapshot(snapshot: DatabaseSnapshot): DatabaseSnapshot {
  const approvedDoctors = snapshot.doctors.filter((d) => d.profileStatus === 'approved');
  const activeHospitals = snapshot.hospitals.filter((h) => h.status === 'active');

  return {
    users: [],
    doctors: approvedDoctors.map(stripDoctorForPublicCatalog),
    patients: [],
    hospitals: activeHospitals.map(({ ownerAdminId: _owner, attenderPhone: _ap, ...rest }) => rest),
    appointments: [],
    slots: snapshot.slots.map(({ ownerAdminId: _owner, appointmentId: _apptId, ...rest }) => ({
      ...rest,
      appointmentId: null,
    })),
    predictions: [],
    notifications: [],
    followUpReminders: [],
    emergencyCases: [],
    patientEmergencyNotices: [],
    lastUpdated: snapshot.lastUpdated,
    settings: { ...snapshot.settings },
    publicStats: {
      approvedDoctorsCount: approvedDoctors.length,
      activeHospitalsCount: activeHospitals.length,
      totalAppointmentsCount: snapshot.appointments.length,
    },
  };
}

type SseListener = (snapshot: DatabaseSnapshot) => void;

class SharedStore {
  private data: DatabaseSnapshot;
  private listeners = new Set<SseListener>();

  constructor() {
    this.data = this.loadOrSeed();
  }

  private loadOrSeed(): DatabaseSnapshot {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseSnapshot;
        if (parsed && Array.isArray(parsed.doctors) && Array.isArray(parsed.hospitals)) {
          const migrated = ensureAdminIsolationFields(parsed);
          this.persist(migrated);
          return migrated;
        }
      }
    } catch {
      // Fall back to fresh seed if file corrupted
    }
    const seeded = createSeedDatabase();
    this.persist(seeded);
    return seeded;
  }

  private persist(snapshot: DatabaseSnapshot): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(snapshot, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to persist MediConnect database:', err);
    }
  }

  public getSnapshot(): DatabaseSnapshot {
    return this.data;
  }

  public commit(mutator: (draft: DatabaseSnapshot) => void): DatabaseSnapshot {
    mutator(this.data);
    this.data.lastUpdated = new Date().toISOString();
    this.persist(this.data);
    this.broadcast();
    return this.data;
  }

  public resetDemo(): DatabaseSnapshot {
    this.data = createSeedDatabase();
    this.persist(this.data);
    this.broadcast();
    return this.data;
  }

  public subscribe(listener: SseListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private broadcast(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.data);
      } catch {
        // Ignore disconnected listener
      }
    }
  }
}

export const store = new SharedStore();

export function runScheduleSimulation(
  snapshot: DatabaseSnapshot,
  req: SimulationRequest
): SimulationResult {
  const doctor = snapshot.doctors.find((d) => d.doctorId === req.doctorId);
  const daySlots = snapshot.slots
    .filter((s) => s.doctorId === req.doctorId && s.date === req.date)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const dayAppointments = snapshot.appointments.filter(
    (a) =>
      a.doctorId === req.doctorId &&
      a.appointmentDate === req.date &&
      a.bookingStatus !== 'cancelled'
  );

  const originalTotal = daySlots.length || 8;
  const bookedSlots = daySlots.filter((s) => s.availabilityStatus === 'booked').length;
  const blockedSlots = daySlots.filter((s) => s.availabilityStatus === 'blocked').length;
  const availableSlots = Math.max(0, originalTotal - bookedSlots - blockedSlots);

  let expectedNoShowsOrig = 0;
  const origVisualSlots: SimulationScheduleSlot[] = daySlots.map((s) => {
    const appt = dayAppointments.find((a) => a.slotId === s.slotId || a.appointmentTime === s.startTime);
    if (s.availabilityStatus === 'booked' && appt) {
      expectedNoShowsOrig += appt.noShowProbability / 100;
      return {
        label: appt.appointmentId,
        time: s.startTime,
        status: 'occupied',
        riskCategory: appt.riskCategory,
        probability: appt.noShowProbability,
      };
    }
    return {
      label: s.availabilityStatus === 'blocked' ? 'Blocked' : 'Open',
      time: s.startTime,
      status: s.availabilityStatus === 'blocked' ? 'blocked' : 'available',
    };
  });

  const expectedAttendedOrig = Math.max(0, Number((bookedSlots - expectedNoShowsOrig).toFixed(1)));
  const origUtilisation = originalTotal > 0 ? Math.round((expectedAttendedOrig / originalTotal) * 100) : 0;
  const origWait = Math.round(10 + bookedSlots * 1.8);

  // Proposed schedule calculation
  const baseWindowMinutes = 4 * 60; // 4-hour session
  const proposedDuration = Math.max(15, Math.min(60, req.proposedDurationMinutes || 25));
  const proposedTotalSlots = Math.floor(baseWindowMinutes / proposedDuration);

  const highRiskCount = dayAppointments.filter((a) => a.riskCategory === 'high').length;
  const mediumRiskCount = dayAppointments.filter((a) => a.riskCategory === 'medium').length;
  const potentialEmptyFromRisk = Math.floor(highRiskCount * 0.8 + mediumRiskCount * 0.4);

  const safeOverbook = req.enableOverbookingSimulation
    ? Math.min(req.maxOverbookSlots, Math.max(1, potentialEmptyFromRisk))
    : 0;

  const projectedBookings = Math.min(proposedTotalSlots + safeOverbook, bookedSlots + safeOverbook);
  const expectedAttendedProposed = Math.min(
    proposedTotalSlots,
    Number((expectedAttendedOrig + safeOverbook * 0.82).toFixed(1))
  );
  const proposedUtilisation =
    proposedTotalSlots > 0
      ? Math.min(100, Math.round((expectedAttendedProposed / proposedTotalSlots) * 100))
      : 0;

  // Shorter focused intervals + filling high-risk gaps impacts wait time
  const arrivalCollisionPenalty = safeOverbook > 1 ? safeOverbook * 6 : safeOverbook * 3;
  const durationRelief = proposedDuration < (doctor?.appointmentDuration ?? 30) ? -4 : 3;
  const proposedWait = Math.max(6, origWait + durationRelief + arrivalCollisionPenalty);

  let safetyWarning: string | null = null;
  if (req.enableOverbookingSimulation && proposedWait > req.maxWaitLimitMinutes) {
    safetyWarning = `Overbooking simulation exceeds your configured waiting-time ceiling (${proposedWait} min > ${req.maxWaitLimitMinutes} min limit). Reduce overbooking cap or increase slot duration before applying changes.`;
  } else if (req.enableOverbookingSimulation) {
    safetyWarning =
      'Simulation only: Controlled overbooking is NOT applied to real patient appointments automatically. Always verify patient confirmations first.';
  }

  const proposedVisualSlots: SimulationScheduleSlot[] = [];
  let cursor = '09:00';
  for (let i = 0; i < proposedTotalSlots; i++) {
    const existingAppt = dayAppointments[i];
    proposedVisualSlots.push({
      label: existingAppt ? existingAppt.appointmentId : 'Open',
      time: cursor,
      status: existingAppt ? 'occupied' : 'available',
      riskCategory: existingAppt?.riskCategory,
      probability: existingAppt?.noShowProbability,
    });
    cursor = addMinutesToTime(cursor, proposedDuration);
  }
  for (let j = 0; j < safeOverbook; j++) {
    proposedVisualSlots.push({
      label: `SIM-OB-${j + 1}`,
      time: dayAppointments[j]?.appointmentTime || '11:00',
      status: 'simulated_overbook',
    });
  }

  return {
    doctorId: req.doctorId,
    doctorName: doctor?.fullName || req.doctorId,
    date: req.date,
    original: {
      totalSlots: originalTotal,
      bookedSlots,
      blockedSlots,
      availableSlots,
      expectedAttended: expectedAttendedOrig,
      expectedNoShows: Number(expectedNoShowsOrig.toFixed(1)),
      utilisationPct: origUtilisation,
      estimatedWaitMinutes: origWait,
      slots: origVisualSlots,
    },
    proposed: {
      totalSlots: proposedTotalSlots,
      projectedBookings,
      overbookedCount: safeOverbook,
      expectedAttended: expectedAttendedProposed,
      expectedNoShows: Number(Math.max(0, expectedNoShowsOrig - safeOverbook * 0.5).toFixed(1)),
      utilisationPct: proposedUtilisation,
      estimatedWaitMinutes: proposedWait,
      slots: proposedVisualSlots,
    },
    safetyWarning,
    comparisonSeries: [
      { metric: 'Slot Utilisation (%)', Original: origUtilisation, Proposed: proposedUtilisation },
      { metric: 'Est. Wait Time (min)', Original: origWait, Proposed: proposedWait },
      {
        metric: 'Expected Attended',
        Original: expectedAttendedOrig,
        Proposed: expectedAttendedProposed,
      },
      {
        metric: 'Predicted Missed',
        Original: Number(expectedNoShowsOrig.toFixed(1)),
        Proposed: Number(Math.max(0, expectedNoShowsOrig - safeOverbook * 0.5).toFixed(1)),
      },
    ],
  };
}
