import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import {
  buildAdminScopedSnapshot,
  buildDoctorScopedSnapshot,
  buildPatientScopedSnapshot,
  calculateNoShowPrediction,
  DEFAULT_PLATFORM_SETTINGS,
  findSameSpecialtyBackupDoctors,
  generateSlotsForDoctorDate,
  getPatientReportContexts,
  getPublicAdminWorkspaces,
  getPublicDoctorWorkspaces,
  getPublicPatientWorkspaces,
  hashAdminPassword,
  runScheduleSimulation,
  sanitizePatientRiskProfile,
  sanitizePhoneForTel,
  sanitizePublicSnapshot,
  sanitizeVisitReport,
  store,
  verifyAdminPassword,
} from './server/db.ts';
import type {
  AdminAccount,
  AdminProfile,
  Appointment,
  ArrivalStatus,
  CustomRiskFactor,
  Doctor,
  DoctorFollowUpReminder,
  EmergencyCase,
  EmergencySeverity,
  EmergencyStatus,
  Hospital,
  OutreachAttempt,
  Patient,
  PublicDoctorWorkspace,
  PublicPatientWorkspace,
  SimulationRequest,
  SpecialtyRecommendation,
} from './src/types.ts';

const PORT = 3000;
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const adminSessions = new Map<string, { adminId: string; expiresAt: number }>();
const doctorSessions = new Map<string, { doctorId: string; expiresAt: number }>();
const patientSessions = new Map<string, { patientId: string; expiresAt: number }>();

function toAdminProfile(acc: AdminAccount): AdminProfile {
  return {
    adminId: acc.adminId,
    fullName: acc.fullName,
    email: acc.email,
    region: acc.region,
  };
}

function toDoctorWorkspace(doc: Doctor, hospitals: Hospital[]): PublicDoctorWorkspace {
  const hosp = hospitals.find((h) => h.hospitalId === doc.hospitalId);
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
}

function toPatientWorkspace(pat: Patient): PublicPatientWorkspace {
  return {
    patientId: pat.patientId,
    fullName: pat.fullName,
    preferredLanguage: pat.preferredLanguage,
    claimed: Boolean(pat.passwordHash),
  };
}

function normalizePhone(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

function issueAdminToken(adminId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, {
    adminId,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  });
  return token;
}

function issueDoctorToken(doctorId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  doctorSessions.set(token, {
    doctorId,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  });
  return token;
}

function issuePatientToken(patientId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  patientSessions.set(token, {
    patientId,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  });
  return token;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

function resolveAdminFromRequest(req: Request): string | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const session = adminSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    adminSessions.delete(token);
    return null;
  }
  const snapshot = store.getSnapshot();
  const exists = (snapshot.adminAccounts || []).some((a) => a.adminId === session.adminId);
  if (!exists) {
    adminSessions.delete(token);
    return null;
  }
  return session.adminId;
}

function resolveDoctorFromRequest(req: Request): string | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const session = doctorSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    doctorSessions.delete(token);
    return null;
  }
  const snapshot = store.getSnapshot();
  const exists = snapshot.doctors.some((d) => d.doctorId === session.doctorId);
  if (!exists) {
    doctorSessions.delete(token);
    return null;
  }
  return session.doctorId;
}

function resolvePatientFromRequest(req: Request): string | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const session = patientSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    patientSessions.delete(token);
    return null;
  }
  const snapshot = store.getSnapshot();
  const exists = snapshot.patients.some((p) => p.patientId === session.patientId);
  if (!exists) {
    patientSessions.delete(token);
    return null;
  }
  return session.patientId;
}

function requireAdminAuth(req: Request, res: Response): string | null {
  const adminId = resolveAdminFromRequest(req);
  if (!adminId) {
    res.status(401).json({ error: 'Admin authentication required. Please sign in to your Admin workspace.' });
    return null;
  }
  return adminId;
}

function requireDoctorAuth(req: Request, res: Response): string | null {
  const doctorId = resolveDoctorFromRequest(req);
  if (!doctorId) {
    res.status(401).json({ error: 'Doctor authentication required. Please sign in to your Doctor Portal.' });
    return null;
  }
  return doctorId;
}

function requirePatientAuth(req: Request, res: Response): string | null {
  const patientId = resolvePatientFromRequest(req);
  if (!patientId) {
    res.status(401).json({ error: 'Patient authentication required. Please sign in to your Patient Portal.' });
    return null;
  }
  return patientId;
}

function revokeAdminToken(req: Request): void {
  const token = extractBearerToken(req);
  if (token) {
    adminSessions.delete(token);
  }
}

function revokeDoctorToken(req: Request): void {
  const token = extractBearerToken(req);
  if (token) {
    doctorSessions.delete(token);
  }
}

function revokePatientToken(req: Request): void {
  const token = extractBearerToken(req);
  if (token) {
    patientSessions.delete(token);
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      timestamp: new Date().toISOString(),
    });
  });

  // SSE stream for real-time cross-portal synchronization
  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendSnapshot = () => {
      const snapshot = store.getSnapshot();
      res.write(`event: sync\ndata: ${JSON.stringify({ lastUpdated: snapshot.lastUpdated })}\n\n`);
    };

    sendSnapshot();
    const unsubscribe = store.subscribe(() => {
      sendSnapshot();
    });

    const keepAlive = setInterval(() => {
      res.write(': keep-alive\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
      res.end();
    });
  });

  // Admin Workspace Directory (safe public listing: never exposes passwords or private workspace data)
  app.get('/api/admin/accounts', (_req, res) => {
    res.json(getPublicAdminWorkspaces(store.getSnapshot()));
  });

  // Claim an unclaimed seeded Admin workspace by setting its password for the first time
  app.post('/api/admin/claim', (req, res) => {
    const { adminId, password } = req.body as { adminId?: string; password?: string };
    if (!adminId || !password || password.trim().length < 6) {
      return res.status(400).json({ error: 'Admin workspace ID and a password of at least 6 characters are required.' });
    }

    const current = store.getSnapshot();
    const acc = (current.adminAccounts || []).find((a) => a.adminId === adminId);
    if (!acc) {
      return res.status(404).json({ error: 'Admin workspace not found.' });
    }
    if (acc.passwordHash !== null) {
      return res.status(409).json({
        error: 'This Admin workspace is already claimed. Please sign in with your email and password.',
      });
    }

    const passwordHash = hashAdminPassword(password.trim());
    const updated = store.commit((draft) => {
      const target = (draft.adminAccounts || []).find((a) => a.adminId === adminId)!;
      target.passwordHash = passwordHash;
    });

    const claimedAcc = (updated.adminAccounts || []).find((a) => a.adminId === adminId)!;
    const token = issueAdminToken(claimedAcc.adminId);
    res.json({
      token,
      admin: toAdminProfile(claimedAcc),
      snapshot: buildAdminScopedSnapshot(updated, claimedAcc.adminId),
    });
  });

  // Register a brand-new isolated Admin workspace
  app.post('/api/admin/register', (req, res) => {
    const { fullName, email, region, password } = req.body as {
      fullName?: string;
      email?: string;
      region?: string;
      password?: string;
    };
    const cleanName = (fullName || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanRegion = (region || '').trim() || 'Independent Facility Group';
    const cleanPassword = (password || '').trim();

    if (!cleanName || !cleanEmail || cleanPassword.length < 6) {
      return res.status(400).json({
        error: 'Full name, valid email, and a password of at least 6 characters are required.',
      });
    }

    const current = store.getSnapshot();
    const emailTaken = (current.adminAccounts || []).some(
      (a) => a.email.toLowerCase() === cleanEmail
    );
    if (emailTaken) {
      return res.status(409).json({ error: 'An Admin account with this email already exists.' });
    }

    const adminId = `ADM-${Math.floor(100 + Math.random() * 899)}`;
    const passwordHash = hashAdminPassword(cleanPassword);

    const updated = store.commit((draft) => {
      if (!draft.adminAccounts) draft.adminAccounts = [];
      if (!draft.adminSettings) draft.adminSettings = {};
      draft.adminAccounts.push({
        adminId,
        fullName: cleanName,
        email: cleanEmail,
        region: cleanRegion,
        passwordHash,
        createdAt: new Date().toISOString().slice(0, 10),
      });
      draft.adminSettings[adminId] = { ...DEFAULT_PLATFORM_SETTINGS };
    });

    const newAcc = (updated.adminAccounts || []).find((a) => a.adminId === adminId)!;
    const token = issueAdminToken(adminId);
    res.status(201).json({
      token,
      admin: toAdminProfile(newAcc),
      snapshot: buildAdminScopedSnapshot(updated, adminId),
    });
  });

  // Sign in to an existing Admin workspace
  app.post('/api/admin/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPassword = (password || '').trim();
    if (!cleanEmail || !cleanPassword) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const current = store.getSnapshot();
    const acc = (current.adminAccounts || []).find((a) => a.email.toLowerCase() === cleanEmail);
    if (!acc) {
      return res.status(401).json({ error: 'Invalid Admin email or password.' });
    }
    if (!acc.passwordHash) {
      return res.status(403).json({
        error: 'This workspace has not set a password yet. Select it under Regional Workspaces to claim & set its password.',
      });
    }
    if (!verifyAdminPassword(cleanPassword, acc.passwordHash)) {
      return res.status(401).json({ error: 'Invalid Admin email or password.' });
    }

    const token = issueAdminToken(acc.adminId);
    res.json({
      token,
      admin: toAdminProfile(acc),
      snapshot: buildAdminScopedSnapshot(current, acc.adminId),
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    revokeAdminToken(req);
    res.json({ ok: true });
  });

  // Strictly scoped Admin state (returns ONLY the authenticated Admin's own records)
  app.get('/api/admin/state', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;
    res.json(buildAdminScopedSnapshot(store.getSnapshot(), adminId));
  });

  // Doctor Directory & Authentication (safe public directory + private per-doctor sessions)
  app.get('/api/doctor/accounts', (_req, res) => {
    res.json(getPublicDoctorWorkspaces(store.getSnapshot()));
  });

  app.post('/api/doctor/claim', (req, res) => {
    const { doctorId, password } = req.body as { doctorId?: string; password?: string };
    if (!doctorId || !password || password.trim().length < 6) {
      return res.status(400).json({ error: 'Doctor ID and a password of at least 6 characters are required.' });
    }
    const current = store.getSnapshot();
    const doc = current.doctors.find((d) => d.doctorId === doctorId);
    if (!doc) {
      return res.status(404).json({ error: 'Doctor account not found.' });
    }
    if (doc.passwordHash) {
      return res.status(409).json({
        error: 'This Doctor account is already claimed. Please sign in with your email and password.',
      });
    }
    const passwordHash = hashAdminPassword(password.trim());
    const updated = store.commit((draft) => {
      const target = draft.doctors.find((d) => d.doctorId === doctorId)!;
      target.passwordHash = passwordHash;
    });
    const claimedDoc = updated.doctors.find((d) => d.doctorId === doctorId)!;
    const token = issueDoctorToken(claimedDoc.doctorId);
    res.json({
      token,
      doctor: toDoctorWorkspace(claimedDoc, updated.hospitals),
      snapshot: buildDoctorScopedSnapshot(updated, claimedDoc.doctorId),
    });
  });

  app.post('/api/doctor/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    const cleanId = (email || '').trim().toLowerCase();
    const cleanPassword = (password || '').trim();
    if (!cleanId || !cleanPassword) {
      return res.status(400).json({ error: 'Doctor email (or ID) and password are required.' });
    }
    const current = store.getSnapshot();
    const doc = current.doctors.find(
      (d) => d.email.toLowerCase() === cleanId || d.doctorId.toLowerCase() === cleanId
    );
    if (!doc) {
      return res.status(401).json({ error: 'Invalid Doctor email or password.' });
    }
    if (!doc.passwordHash) {
      return res.status(403).json({
        error: 'This Doctor account has not set a password yet. Select your profile under Doctor Directory to claim & set its password.',
      });
    }
    if (!verifyAdminPassword(cleanPassword, doc.passwordHash)) {
      return res.status(401).json({ error: 'Invalid Doctor email or password.' });
    }
    const token = issueDoctorToken(doc.doctorId);
    res.json({
      token,
      doctor: toDoctorWorkspace(doc, current.hospitals),
      snapshot: buildDoctorScopedSnapshot(current, doc.doctorId),
    });
  });

  app.post('/api/doctor/logout', (req, res) => {
    revokeDoctorToken(req);
    res.json({ ok: true });
  });

  app.get('/api/doctor/state', (req, res) => {
    const doctorId = requireDoctorAuth(req, res);
    if (!doctorId) return;
    res.json(buildDoctorScopedSnapshot(store.getSnapshot(), doctorId));
  });

  // Patient Directory & Authentication (safe public directory without phone numbers + private per-patient sessions)
  app.get('/api/patient/accounts', (_req, res) => {
    res.json(getPublicPatientWorkspaces(store.getSnapshot()));
  });

  app.post('/api/patient/claim', (req, res) => {
    const { patientId, password } = req.body as { patientId?: string; password?: string };
    if (!patientId || !password || password.trim().length < 6) {
      return res.status(400).json({ error: 'Patient ID and a password of at least 6 characters are required.' });
    }
    const current = store.getSnapshot();
    const pat = current.patients.find((p) => p.patientId === patientId);
    if (!pat) {
      return res.status(404).json({ error: 'Patient account not found.' });
    }
    if (pat.passwordHash) {
      return res.status(409).json({
        error: 'This Patient account is already claimed. Please sign in with your Patient ID or mobile number and password.',
      });
    }
    const passwordHash = hashAdminPassword(password.trim());
    const updated = store.commit((draft) => {
      const target = draft.patients.find((p) => p.patientId === patientId)!;
      target.passwordHash = passwordHash;
    });
    const claimedPat = updated.patients.find((p) => p.patientId === patientId)!;
    const token = issuePatientToken(claimedPat.patientId);
    res.json({
      token,
      patient: toPatientWorkspace(claimedPat),
      snapshot: buildPatientScopedSnapshot(updated, claimedPat.patientId),
    });
  });

  app.post('/api/patient/register', (req, res) => {
    const { fullName, phone, age, preferredLanguage, password } = req.body as {
      fullName?: string;
      phone?: string;
      age?: number;
      preferredLanguage?: Patient['preferredLanguage'];
      password?: string;
    };
    const cleanName = (fullName || '').trim();
    const cleanPhone = (phone || '').trim();
    const cleanPassword = (password || '').trim();
    if (!cleanName || !cleanPhone || cleanPassword.length < 6) {
      return res.status(400).json({
        error: 'Full name, mobile number, and a password of at least 6 characters are required.',
      });
    }
    const normPhone = normalizePhone(cleanPhone);
    if (normPhone.length < 7) {
      return res.status(400).json({ error: 'Please enter a valid mobile number.' });
    }

    const current = store.getSnapshot();
    const phoneTaken = current.patients.some((p) => normalizePhone(p.phone) === normPhone);
    if (phoneTaken) {
      return res.status(409).json({
        error: 'An account with this mobile number already exists. Please sign in instead.',
      });
    }

    const patientId = `PAT-${Math.floor(300 + Math.random() * 699)}`;
    const passwordHash = hashAdminPassword(cleanPassword);

    const updated = store.commit((draft) => {
      const newPatient: Patient = {
        patientId,
        fullName: cleanName,
        age: age ? Number(age) : undefined,
        phone: cleanPhone,
        preferredLanguage: preferredLanguage || 'en',
        priorAttendedCount: 0,
        priorCancelledCount: 0,
        priorNoShowCount: 0,
        createdAt: new Date().toISOString().slice(0, 10),
        passwordHash,
        ownerAdminId: draft.adminAccounts?.[0]?.adminId || 'ADM-01',
        isDemoData: true,
      };
      draft.patients.push(newPatient);
      draft.users.push({
        userId: `USR-${patientId}`,
        fullName: newPatient.fullName,
        email: `${patientId.toLowerCase()}@demo.mediconnect`,
        phone: newPatient.phone,
        role: 'patient',
        createdAt: newPatient.createdAt,
        accountStatus: 'active',
      });
    });

    const createdPat = updated.patients.find((p) => p.patientId === patientId)!;
    const token = issuePatientToken(patientId);
    res.status(201).json({
      token,
      patient: toPatientWorkspace(createdPat),
      snapshot: buildPatientScopedSnapshot(updated, patientId),
    });
  });

  app.post('/api/patient/login', (req, res) => {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    const cleanId = (identifier || '').trim();
    const cleanPassword = (password || '').trim();
    if (!cleanId || !cleanPassword) {
      return res.status(400).json({ error: 'Patient ID (or mobile number) and password are required.' });
    }
    const cleanIdLower = cleanId.toLowerCase();
    const normIdPhone = normalizePhone(cleanId);
    const current = store.getSnapshot();
    const pat = current.patients.find(
      (p) =>
        p.patientId.toLowerCase() === cleanIdLower ||
        (normIdPhone.length >= 7 && normalizePhone(p.phone) === normIdPhone)
    );
    if (!pat) {
      return res.status(401).json({ error: 'Invalid Patient ID / mobile number or password.' });
    }
    if (!pat.passwordHash) {
      return res.status(403).json({
        error: 'This Patient account has not set a password yet. Select it under Demo Patients to claim & set its password.',
      });
    }
    if (!verifyAdminPassword(cleanPassword, pat.passwordHash)) {
      return res.status(401).json({ error: 'Invalid Patient ID / mobile number or password.' });
    }
    const token = issuePatientToken(pat.patientId);
    res.json({
      token,
      patient: toPatientWorkspace(pat),
      snapshot: buildPatientScopedSnapshot(current, pat.patientId),
    });
  });

  app.post('/api/patient/logout', (req, res) => {
    revokePatientToken(req);
    res.json({ ok: true });
  });

  app.get('/api/patient/state', (req, res) => {
    const patientId = requirePatientAuth(req, res);
    if (!patientId) return;
    res.json(buildPatientScopedSnapshot(store.getSnapshot(), patientId));
  });

  // Get synchronized snapshot scoped by caller authentication; unauthenticated callers get zero-PII public catalog only
  app.get('/api/state', (req, res) => {
    const adminId = resolveAdminFromRequest(req);
    const doctorId = resolveDoctorFromRequest(req);
    const patientId = resolvePatientFromRequest(req);
    const snapshot = store.getSnapshot();
    if (adminId) {
      return res.json(buildAdminScopedSnapshot(snapshot, adminId));
    }
    if (doctorId) {
      return res.json(buildDoctorScopedSnapshot(snapshot, doctorId));
    }
    if (patientId) {
      return res.json(buildPatientScopedSnapshot(snapshot, patientId));
    }
    res.json(sanitizePublicSnapshot(snapshot));
  });

  // Reset demo data (requires authenticated Admin)
  app.post('/api/reset-demo', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;
    const reset = store.resetDemo();
    adminSessions.clear();
    doctorSessions.clear();
    patientSessions.clear();
    res.json({ reset: true, snapshot: sanitizePublicSnapshot(reset) });
  });

  // Update Admin Settings (strictly scoped to the authenticated Admin's own settings & appointments)
  app.patch('/api/settings', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;
    const {
      highRiskThreshold,
      mediumRiskThreshold,
      defaultOverbookCap,
      maxWaitMinutesThreshold,
      appointmentGraceMinutes,
    } = req.body;
    const updated = store.commit((draft) => {
      if (!draft.adminSettings) draft.adminSettings = {};
      const currentAdminSettings = draft.adminSettings[adminId] || { ...DEFAULT_PLATFORM_SETTINGS };
      if (typeof highRiskThreshold === 'number') currentAdminSettings.highRiskThreshold = highRiskThreshold;
      if (typeof mediumRiskThreshold === 'number') currentAdminSettings.mediumRiskThreshold = mediumRiskThreshold;
      if (typeof defaultOverbookCap === 'number') currentAdminSettings.defaultOverbookCap = defaultOverbookCap;
      if (typeof maxWaitMinutesThreshold === 'number') {
        currentAdminSettings.maxWaitMinutesThreshold = maxWaitMinutesThreshold;
      }
      if (typeof appointmentGraceMinutes === 'number' && !Number.isNaN(appointmentGraceMinutes)) {
        currentAdminSettings.appointmentGraceMinutes = Math.max(
          5,
          Math.min(60, Math.round(appointmentGraceMinutes))
        );
      }
      draft.adminSettings[adminId] = currentAdminSettings;

      // Recompute predictions & sync arrival grace limit ONLY for appointments belonging to this Admin
      for (const appt of draft.appointments) {
        if (appt.ownerAdminId !== adminId) continue;
        if (appt.attendanceStatus === 'upcoming') {
          appt.checkInGraceMinutes = currentAdminSettings.appointmentGraceMinutes ?? 15;
        }
        const patient = draft.patients.find((p) => p.patientId === appt.patientId);
        const patientReports = getPatientReportContexts(draft.appointments, appt.patientId, adminId);
        const pred = calculateNoShowPrediction(appt, patient, currentAdminSettings, patientReports);
        appt.noShowProbability = pred.probability;
        appt.riskCategory = pred.riskCategory;
        const predIdx = draft.predictions.findIndex((p) => p.appointmentId === appt.appointmentId);
        if (predIdx >= 0) {
          draft.predictions[predIdx] = { ...pred, ownerAdminId: adminId };
        } else {
          draft.predictions.unshift({ ...pred, ownerAdminId: adminId });
        }
      }
    });
    res.json(buildAdminScopedSnapshot(updated, adminId));
  });

  // Doctor Registration (always enters pending verification; assigned to selected hospital's owning Admin; requires password)
  app.post('/api/doctors', (req, res) => {
    const body = req.body;
    if (!body.fullName || !body.medicalRegistrationNumber || !body.specialization) {
      return res.status(400).json({ error: 'Full name, registration number, and specialization are required.' });
    }
    const adminId = resolveAdminFromRequest(req);
    const rawPassword = typeof body.password === 'string' ? body.password.trim() : '';
    if (!adminId && rawPassword.length < 6) {
      return res.status(400).json({ error: 'A private password of at least 6 characters is required to secure your Doctor Portal.' });
    }

    const currentYear = new Date().getFullYear();
    const regYear = Number(body.registrationYear) || currentYear;
    const gradYear = Number(body.graduationYear) || regYear;
    const declaredExp = Math.max(0, Number(body.declaredExperience) || 0);
    const calculatedExp = Math.max(0, currentYear - regYear);

    const doctorId = `DR-${Math.floor(200 + Math.random() * 799)}`;
    const userId = `USR-${doctorId}`;
    const passwordHash = rawPassword.length >= 6 ? hashAdminPassword(rawPassword) : null;

    let resolvedHospitalId = body.hospitalId || '';
    const updated = store.commit((draft) => {
      const existingHospital = draft.hospitals.find((h) => h.hospitalId === resolvedHospitalId);
      const ownerAdminId =
        adminId ||
        existingHospital?.ownerAdminId ||
        (typeof body.ownerAdminId === 'string' &&
        (draft.adminAccounts || []).some((a) => a.adminId === body.ownerAdminId)
          ? body.ownerAdminId
          : draft.adminAccounts?.[0]?.adminId || 'ADM-01');

      if (!resolvedHospitalId && body.newHospital?.hospitalName) {
        const hospId = `HSP-${Math.floor(10 + Math.random() * 89)}`;
        const fullAddr = body.newHospital.fullAddress || `${body.newHospital.town}, ${body.newHospital.district}, ${body.newHospital.state}`;
        const lat = body.newHospital.latitude ? Number(body.newHospital.latitude) : undefined;
        const lng = body.newHospital.longitude ? Number(body.newHospital.longitude) : undefined;
        const newHospital: Hospital = {
          hospitalId: hospId,
          hospitalName: `${body.newHospital.hospitalName} (Demo)`,
          hospitalType: body.newHospital.hospitalType || 'Community Clinic',
          state: body.newHospital.state || 'Andhra Pradesh',
          district: body.newHospital.district || 'Kurnool',
          town: body.newHospital.town || 'Kurnool',
          village: body.newHospital.village || '',
          fullAddress: fullAddr,
          postalCode: body.newHospital.postalCode || '518001',
          latitude: lat,
          longitude: lng,
          mapsUrl:
            body.newHospital.mapsUrl ||
            (lat && lng
              ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
              : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddr)}`),
          status: 'active',
          ownerAdminId,
          isDemoData: true,
        };
        draft.hospitals.push(newHospital);
        resolvedHospitalId = hospId;
      }

      const targetHospital = draft.hospitals.find(
        (h) => h.hospitalId === (resolvedHospitalId || draft.hospitals[0]?.hospitalId)
      );
      const docOwnerAdminId = targetHospital?.ownerAdminId || ownerAdminId;

      const newDoctor: Doctor = {
        doctorId,
        userId,
        fullName: body.fullName,
        email: body.email || `${doctorId.toLowerCase()}@demo.mediconnect`,
        phone: body.phone || '+91 90000 00000',
        photograph: body.photograph || '',
        medicalRegistrationNumber: body.medicalRegistrationNumber,
        registrationAuthority: body.registrationAuthority || 'Andhra Pradesh Medical Council (Demo)',
        specialization: body.specialization,
        qualifications: body.qualifications || 'MBBS',
        college: body.college || 'Medical College',
        graduationYear: gradYear,
        registrationYear: regYear,
        certifications: Array.isArray(body.certifications)
          ? body.certifications
          : String(body.certifications || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
        awards: body.awards || '',
        supportingDocuments: Array.isArray(body.supportingDocuments)
          ? body.supportingDocuments
          : String(body.supportingDocuments || 'Registration_Certificate_Uploaded.pdf')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
        declaredExperience: declaredExp,
        calculatedExperience: calculatedExp,
        verifiedExperience: null, // Never auto-verified by doctor input
        verificationStatus: 'pending',
        verificationDate: null,
        verificationNotes: 'Submitted for administrative review.',
        hospitalId: resolvedHospitalId || draft.hospitals[0]?.hospitalId || 'HSP-01',
        pendingHospitalChange: null,
        workingDays: Array.isArray(body.workingDays) && body.workingDays.length > 0
          ? body.workingDays
          : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        consultationTimings: body.consultationTimings || '09:00 AM - 01:00 PM',
        appointmentDuration: Number(body.appointmentDuration) || 30,
        consultationFee: body.consultationFee ? Number(body.consultationFee) : 350,
        profileStatus: 'pending',
        passwordHash,
        ownerAdminId: docOwnerAdminId,
        isDemoData: true,
      };

      draft.doctors.push(newDoctor);
      draft.users.push({
        userId,
        fullName: newDoctor.fullName,
        email: newDoctor.email,
        phone: newDoctor.phone,
        role: 'doctor',
        createdAt: new Date().toISOString().slice(0, 10),
        accountStatus: 'pending',
      });
      draft.notifications.unshift({
        id: `NOTIF-${Date.now()}`,
        targetRole: 'admin',
        targetId: docOwnerAdminId,
        title: 'New Doctor Registration Submitted',
        message: `${newDoctor.fullName} (${newDoctor.specialization}) registered with ${newDoctor.declaredExperience} yrs declared experience. Awaiting verification.`,
        priority: 'high',
        createdAt: new Date().toISOString(),
        read: false,
      });
    });

    const createdDoc = updated.doctors.find((d) => d.doctorId === doctorId)!;
    if (adminId) {
      return res.status(201).json({ doctorId, snapshot: buildAdminScopedSnapshot(updated, adminId) });
    }
    const token = issueDoctorToken(doctorId);
    res.status(201).json({
      doctorId,
      token,
      doctor: toDoctorWorkspace(createdDoc, updated.hospitals),
      snapshot: buildDoctorScopedSnapshot(updated, doctorId),
    });
  });

  // Update Doctor (Admin approval/verification strictly scoped to owning Admin; Doctor self-edit restricted to authenticated doctor's own profile)
  app.patch('/api/doctors/:id', (req, res) => {
    const { id } = req.params;
    const body = req.body;
    const current = store.getSnapshot();
    const targetDoc = current.doctors.find((d) => d.doctorId === id);
    if (!targetDoc) return res.status(404).json({ error: 'Doctor not found.' });

    const adminId = resolveAdminFromRequest(req);
    const authedDocId = resolveDoctorFromRequest(req);
    const adminOnlyFields = [
      'profileStatus',
      'verificationStatus',
      'verifiedExperience',
      'verificationNotes',
      'approveHospitalChange',
      'rejectHospitalChange',
    ];
    const touchesAdminOnlyField = adminOnlyFields.some((f) => body[f] !== undefined);

    if (!adminId && !authedDocId) {
      return res.status(401).json({ error: 'Authentication required. Sign in as this Doctor or owning Admin.' });
    }
    if (adminId) {
      if (targetDoc.ownerAdminId !== adminId) {
        return res.status(403).json({
          error: 'Access denied: This doctor belongs to another Admin workspace.',
        });
      }
    } else {
      if (authedDocId !== id) {
        return res.status(403).json({
          error: 'Access denied: Doctors can only update their own profile.',
        });
      }
      if (touchesAdminOnlyField) {
        return res.status(403).json({
          error: 'Admin sign-in is required to verify or approve doctor records.',
        });
      }
    }

    const updated = store.commit((draft) => {
      const doc = draft.doctors.find((d) => d.doctorId === id)!;
      const editableFields: Array<keyof Doctor> = adminId
        ? [
            'fullName',
            'email',
            'phone',
            'photograph',
            'medicalRegistrationNumber',
            'registrationAuthority',
            'specialization',
            'qualifications',
            'college',
            'graduationYear',
            'registrationYear',
            'certifications',
            'awards',
            'supportingDocuments',
            'declaredExperience',
            'hospitalId',
            'workingDays',
            'consultationTimings',
            'appointmentDuration',
            'consultationFee',
            'profileStatus',
            'verificationStatus',
            'verifiedExperience',
            'verificationNotes',
          ]
        : [
            'fullName',
            'email',
            'phone',
            'photograph',
            'qualifications',
            'certifications',
            'awards',
            'workingDays',
            'consultationTimings',
            'appointmentDuration',
            'consultationFee',
          ];

      for (const field of editableFields) {
        if (body[field] !== undefined) {
          // @ts-expect-error dynamic field assignment validated by list
          doc[field] = body[field];
        }
      }

      const currentYear = new Date().getFullYear();
      doc.calculatedExperience = Math.max(0, currentYear - Number(doc.registrationYear || currentYear));

      if (adminId && body.verificationStatus === 'verified') {
        doc.verificationDate = new Date().toISOString().slice(0, 10);
        if (doc.verifiedExperience === null || body.verifiedExperience !== undefined) {
          doc.verifiedExperience =
            body.verifiedExperience !== undefined
              ? Number(body.verifiedExperience)
              : Math.min(doc.declaredExperience, doc.calculatedExperience);
        }
      } else if (adminId && body.verificationStatus === 'rejected') {
        doc.verifiedExperience = null;
        doc.verificationDate = new Date().toISOString().slice(0, 10);
      }

      // If admin approves pending hospital change
      if (adminId && body.approveHospitalChange === true && doc.pendingHospitalChange) {
        const reqChange = doc.pendingHospitalChange;
        const matchedHospital = draft.hospitals.find(
          (h) =>
            h.ownerAdminId === adminId &&
            h.hospitalName.toLowerCase() === reqChange.hospitalName.toLowerCase()
        );
        if (matchedHospital) {
          doc.hospitalId = matchedHospital.hospitalId;
        } else {
          const hospId = `HSP-${Math.floor(10 + Math.random() * 89)}`;
          draft.hospitals.push({
            hospitalId: hospId,
            hospitalName: reqChange.hospitalName,
            hospitalType: (reqChange.hospitalType as Hospital['hospitalType']) || 'Community Clinic',
            state: reqChange.state,
            district: reqChange.district,
            town: reqChange.town,
            village: reqChange.village,
            fullAddress: reqChange.fullAddress,
            postalCode: reqChange.postalCode,
            latitude: reqChange.latitude,
            longitude: reqChange.longitude,
            mapsUrl: reqChange.mapsUrl,
            status: 'active',
            ownerAdminId: doc.ownerAdminId || adminId,
            isDemoData: true,
          });
          doc.hospitalId = hospId;
        }
        doc.workingDays = reqChange.workingDays;
        doc.consultationTimings = reqChange.consultationTimings;
        doc.appointmentDuration = reqChange.appointmentDuration;
        doc.pendingHospitalChange = null;
        draft.notifications.unshift({
          id: `NOTIF-${Date.now()}`,
          targetRole: 'doctor',
          targetId: doc.doctorId,
          title: 'Hospital Change Approved',
          message: `Your workplace update to ${reqChange.hospitalName} was approved by Admin and is now live in the Patient Portal.`,
          priority: 'normal',
          createdAt: new Date().toISOString(),
          read: false,
        });
      } else if (adminId && body.rejectHospitalChange === true && doc.pendingHospitalChange) {
        doc.pendingHospitalChange = null;
      }

      // Auto-generate today & next 2 days slots when a doctor becomes approved if they have none
      if (doc.profileStatus === 'approved') {
        const hasSlots = draft.slots.some((s) => s.doctorId === doc.doctorId);
        if (!hasSlots) {
          for (let offset = 0; offset <= 3; offset++) {
            const d = new Date();
            d.setDate(d.getDate() + offset);
            const dateStr = d.toISOString().slice(0, 10);
            draft.slots.push(
              ...generateSlotsForDoctorDate(doc, dateStr, 9, 13, doc.appointmentDuration || 30, draft.slots)
            );
          }
        }
      }

      const user = draft.users.find((u) => u.userId === doc.userId);
      if (user) {
        user.accountStatus =
          doc.profileStatus === 'approved' ? 'active' : doc.profileStatus === 'pending' ? 'pending' : 'inactive';
      }
    });

    res.json(
      adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : buildDoctorScopedSnapshot(updated, authedDocId!)
    );
  });

  // Doctor submits a workplace / hospital change request (strictly authenticated to that Doctor or owning Admin)
  app.post('/api/doctors/:id/hospital-change', (req, res) => {
    const { id } = req.params;
    const body = req.body;
    const targetDoc = store.getSnapshot().doctors.find((d) => d.doctorId === id);
    if (!targetDoc) return res.status(404).json({ error: 'Doctor not found.' });

    const adminId = resolveAdminFromRequest(req);
    const authedDocId = resolveDoctorFromRequest(req);
    if (!adminId && !authedDocId) {
      return res.status(401).json({ error: 'Doctor sign-in required to submit hospital updates.' });
    }
    if (adminId && targetDoc.ownerAdminId !== adminId) {
      return res.status(403).json({ error: 'Access denied: Doctor belongs to another Admin workspace.' });
    }
    if (!adminId && authedDocId !== id) {
      return res.status(403).json({ error: 'Access denied: Doctors can only update their own workplace.' });
    }

    const fullAddr =
      body.fullAddress || `${body.town || ''}, ${body.district || ''}, ${body.state || ''}`.trim();
    const lat = body.latitude ? Number(body.latitude) : undefined;
    const lng = body.longitude ? Number(body.longitude) : undefined;

    const updated = store.commit((draft) => {
      const doc = draft.doctors.find((d) => d.doctorId === id)!;
      doc.pendingHospitalChange = {
        hospitalName: body.hospitalName,
        hospitalType: body.hospitalType || 'Community Clinic',
        state: body.state || 'Andhra Pradesh',
        district: body.district || '',
        town: body.town || '',
        village: body.village || '',
        fullAddress: fullAddr,
        postalCode: body.postalCode || '',
        latitude: lat,
        longitude: lng,
        mapsUrl:
          body.mapsUrl ||
          (lat && lng
            ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddr)}`),
        workingDays: Array.isArray(body.workingDays) ? body.workingDays : doc.workingDays,
        consultationTimings: body.consultationTimings || doc.consultationTimings,
        appointmentDuration: Number(body.appointmentDuration) || doc.appointmentDuration,
        requestedAt: new Date().toISOString(),
      };
      draft.notifications.unshift({
        id: `NOTIF-${Date.now()}`,
        targetRole: 'admin',
        targetId: doc.ownerAdminId || 'ADM-01',
        title: 'Hospital Change Awaiting Approval',
        message: `${doc.fullName} requested to update workplace to ${body.hospitalName} (${body.district}).`,
        priority: 'high',
        createdAt: new Date().toISOString(),
        read: false,
      });
    });

    res.json(
      adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : buildDoctorScopedSnapshot(updated, authedDocId!)
    );
  });

  // Hospitals CRUD (Strictly Admin-authenticated & scoped to owning Admin)
  app.post('/api/hospitals', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;
    const body = req.body;
    if (!body.hospitalName || !body.state || !body.district || !body.town) {
      return res.status(400).json({ error: 'Hospital name, state, district, and town are required.' });
    }
    const hospitalId = `HSP-${Math.floor(10 + Math.random() * 89)}`;
    const fullAddress =
      body.fullAddress || `${body.village ? body.village + ', ' : ''}${body.town}, ${body.district}, ${body.state}`;
    const lat = body.latitude ? Number(body.latitude) : undefined;
    const lng = body.longitude ? Number(body.longitude) : undefined;

    const updated = store.commit((draft) => {
      draft.hospitals.push({
        hospitalId,
        hospitalName: body.hospitalName,
        hospitalType: body.hospitalType || 'Multi-Specialty Hospital',
        state: body.state,
        district: body.district,
        town: body.town,
        village: body.village || '',
        fullAddress,
        postalCode: body.postalCode || '',
        latitude: lat,
        longitude: lng,
        mapsUrl:
          body.mapsUrl ||
          (lat && lng
            ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`),
        attenderName: typeof body.attenderName === 'string' ? body.attenderName.trim().slice(0, 80) : '',
        attenderPhone: typeof body.attenderPhone === 'string' ? body.attenderPhone.trim().slice(0, 30) : '',
        status: 'active',
        ownerAdminId: adminId,
        isDemoData: true,
      });
    });

    res.status(201).json({ hospitalId, snapshot: buildAdminScopedSnapshot(updated, adminId) });
  });

  app.patch('/api/hospitals/:id', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;
    const { id } = req.params;
    const body = req.body;
    const targetHosp = store.getSnapshot().hospitals.find((h) => h.hospitalId === id);
    if (!targetHosp) return res.status(404).json({ error: 'Hospital not found.' });
    if (targetHosp.ownerAdminId !== adminId) {
      return res.status(403).json({ error: 'Access denied: Hospital belongs to another Admin workspace.' });
    }

    const updated = store.commit((draft) => {
      const hosp = draft.hospitals.find((h) => h.hospitalId === id)!;
      const { ownerAdminId: _ignored, ...safeBody } = body;
      Object.assign(hosp, {
        ...safeBody,
        ...(typeof body.attenderName === 'string'
          ? { attenderName: body.attenderName.trim().slice(0, 80) }
          : {}),
        ...(typeof body.attenderPhone === 'string'
          ? { attenderPhone: body.attenderPhone.trim().slice(0, 30) }
          : {}),
        latitude: body.latitude !== undefined ? Number(body.latitude) : hosp.latitude,
        longitude: body.longitude !== undefined ? Number(body.longitude) : hosp.longitude,
      });
      if (!body.mapsUrl && body.fullAddress) {
        hosp.mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hosp.fullAddress)}`;
      }
    });
    res.json(buildAdminScopedSnapshot(updated, adminId));
  });

  app.delete('/api/hospitals/:id', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;
    const { id } = req.params;
    const targetHosp = store.getSnapshot().hospitals.find((h) => h.hospitalId === id);
    if (!targetHosp) return res.status(404).json({ error: 'Hospital not found.' });
    if (targetHosp.ownerAdminId !== adminId) {
      return res.status(403).json({ error: 'Access denied: Hospital belongs to another Admin workspace.' });
    }
    const updated = store.commit((draft) => {
      const hosp = draft.hospitals.find((h) => h.hospitalId === id);
      if (hosp) hosp.status = 'inactive';
    });
    res.json(buildAdminScopedSnapshot(updated, adminId));
  });

  // Patients CRUD (strictly authenticated Admin or owning Patient)
  app.post('/api/patients', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;
    const body = req.body;
    if (!body.fullName || !body.phone) {
      return res.status(400).json({ error: 'Patient name and phone number are required.' });
    }
    const patientId = `PAT-${Math.floor(300 + Math.random() * 699)}`;
    const updated = store.commit((draft) => {
      const newPatient: Patient = {
        patientId,
        fullName: body.fullName,
        age: body.age ? Number(body.age) : undefined,
        phone: body.phone,
        preferredLanguage: body.preferredLanguage || 'en',
        priorAttendedCount: 0,
        priorCancelledCount: 0,
        priorNoShowCount: 0,
        createdAt: new Date().toISOString().slice(0, 10),
        passwordHash: null,
        ownerAdminId: adminId,
        isDemoData: true,
      };
      draft.patients.push(newPatient);
      draft.users.push({
        userId: `USR-${patientId}`,
        fullName: newPatient.fullName,
        email: `${patientId.toLowerCase()}@demo.mediconnect`,
        phone: newPatient.phone,
        role: 'patient',
        createdAt: newPatient.createdAt,
        accountStatus: 'active',
      });
    });
    res.status(201).json({
      patientId,
      snapshot: buildAdminScopedSnapshot(updated, adminId),
    });
  });

  app.patch('/api/patients/:id', (req, res) => {
    const { id } = req.params;
    const body = req.body;
    const current = store.getSnapshot();
    const targetPatient = current.patients.find((p) => p.patientId === id);
    if (!targetPatient) return res.status(404).json({ error: 'Patient not found.' });

    const adminId = resolveAdminFromRequest(req);
    const authedPatientId = resolvePatientFromRequest(req);
    if (!adminId && !authedPatientId) {
      return res.status(401).json({ error: 'Authentication required to edit patient profile.' });
    }
    if (adminId) {
      const ownsPatient =
        targetPatient.ownerAdminId === adminId ||
        current.appointments.some((a) => a.patientId === id && a.ownerAdminId === adminId);
      if (!ownsPatient) {
        return res.status(403).json({
          error: 'Access denied: This patient record belongs to another Admin workspace.',
        });
      }
    } else if (authedPatientId !== id) {
      return res.status(403).json({
        error: 'Access denied: You can only view or update your own Patient profile.',
      });
    }

    const updated = store.commit((draft) => {
      const patient = draft.patients.find((p) => p.patientId === id)!;
      if (body.fullName !== undefined) patient.fullName = body.fullName;
      if (body.phone !== undefined) patient.phone = body.phone;
      if (body.age !== undefined) patient.age = Number(body.age);
      if (body.preferredLanguage !== undefined) patient.preferredLanguage = body.preferredLanguage;
    });
    res.json(
      adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : buildPatientScopedSnapshot(updated, authedPatientId!)
    );
  });

  // Slots Management (strictly authenticated to owning Doctor or owning Admin)
  app.post('/api/slots/generate', (req, res) => {
    const { doctorId, date, startHour, endHour, durationMinutes } = req.body;
    const snapshot = store.getSnapshot();
    const doctor = snapshot.doctors.find((d) => d.doctorId === doctorId);
    if (!doctor) return res.status(404).json({ error: 'Doctor not found.' });

    const adminId = resolveAdminFromRequest(req);
    const authedDocId = resolveDoctorFromRequest(req);
    if (!adminId && !authedDocId) {
      return res.status(401).json({ error: 'Doctor or Admin sign-in required to generate slots.' });
    }
    if (adminId && doctor.ownerAdminId !== adminId) {
      return res.status(403).json({ error: 'Access denied: Doctor belongs to another Admin workspace.' });
    }
    if (!adminId && authedDocId !== doctorId) {
      return res.status(403).json({ error: 'Access denied: You can only generate slots for your own schedule.' });
    }

    let addedCount = 0;
    const updated = store.commit((draft) => {
      const generated = generateSlotsForDoctorDate(
        doctor,
        date,
        Number(startHour) || 9,
        Number(endHour) || 13,
        Number(durationMinutes) || doctor.appointmentDuration || 30,
        draft.slots
      );
      addedCount = generated.length;
      draft.slots.push(...generated);
    });
    res.json({
      addedCount,
      snapshot: adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : buildDoctorScopedSnapshot(updated, authedDocId!),
    });
  });

  app.patch('/api/slots/:id', (req, res) => {
    const { id } = req.params;
    const { availabilityStatus } = req.body;
    const snapshot = store.getSnapshot();
    const slot = snapshot.slots.find((s) => s.slotId === id);
    if (!slot) return res.status(404).json({ error: 'Slot not found.' });

    const adminId = resolveAdminFromRequest(req);
    const authedDocId = resolveDoctorFromRequest(req);
    if (!adminId && !authedDocId) {
      return res.status(401).json({ error: 'Doctor or Admin sign-in required to manage slots.' });
    }
    if (adminId && slot.ownerAdminId !== adminId) {
      return res.status(403).json({ error: 'Access denied: Slot belongs to another Admin workspace.' });
    }
    if (!adminId && authedDocId !== slot.doctorId) {
      return res.status(403).json({ error: 'Access denied: Cannot modify another doctor’s slot.' });
    }

    if (slot.availabilityStatus === 'booked') {
      return res.status(409).json({ error: 'Cannot alter a booked slot directly. Cancel or reschedule the appointment first.' });
    }

    const updated = store.commit((draft) => {
      const target = draft.slots.find((s) => s.slotId === id)!;
      if (availabilityStatus === 'available' || availabilityStatus === 'blocked') {
        target.availabilityStatus = availabilityStatus;
      }
    });
    res.json(
      adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : buildDoctorScopedSnapshot(updated, authedDocId!)
    );
  });

  // Atomic Appointment Booking (requires authenticated Patient or owning Admin; strict ownership binding)
  app.post('/api/appointments', (req, res) => {
    const adminId = resolveAdminFromRequest(req);
    const authedPatientId = resolvePatientFromRequest(req);
    if (!adminId && !authedPatientId) {
      return res.status(401).json({ error: 'Please sign in to your Patient account to book an appointment.' });
    }

    const {
      patientId,
      patientName,
      patientPhone,
      patientAge,
      preferredLanguage,
      doctorId,
      slotId,
      reasonForVisit,
      suggestedSpecialty,
      patientRiskProfile,
      visitType,
    } = req.body;

    if (!doctorId || !slotId) {
      return res.status(400).json({ error: 'Doctor and slot selection are required.' });
    }
    if (authedPatientId && patientId && patientId !== authedPatientId) {
      return res.status(403).json({ error: 'Access denied: You can only book appointments for your own Patient account.' });
    }

    const current = store.getSnapshot();
    const doctor = current.doctors.find((d) => d.doctorId === doctorId);
    if (!doctor || doctor.profileStatus !== 'approved') {
      return res.status(400).json({ error: 'Selected doctor is not active or approved for booking.' });
    }

    const ownerAdminId = doctor.ownerAdminId || 'ADM-01';
    if (adminId && ownerAdminId !== adminId) {
      return res.status(403).json({ error: 'Access denied: Doctor belongs to another Admin workspace.' });
    }

    const slot = current.slots.find((s) => s.slotId === slotId && s.doctorId === doctorId);
    if (!slot) {
      return res.status(404).json({ error: 'Selected appointment slot was not found.' });
    }
    if (slot.availabilityStatus !== 'available') {
      return res.status(409).json({
        error: 'Double-booking prevented: This time slot was just booked or blocked. Please choose another available slot.',
      });
    }

    const appointmentId = `APT-${Math.floor(400 + Math.random() * 599)}`;
    let resolvedPatientId = authedPatientId || patientId;

    const updated = store.commit((draft) => {
      const liveSlot = draft.slots.find((s) => s.slotId === slotId)!;
      if (liveSlot.availabilityStatus !== 'available') {
        throw new Error('SLOT_UNAVAILABLE');
      }

      let patient = draft.patients.find((p) => p.patientId === resolvedPatientId);
      if (!patient && adminId) {
        resolvedPatientId = `PAT-${Math.floor(300 + Math.random() * 699)}`;
        patient = {
          patientId: resolvedPatientId,
          fullName: patientName || 'Walk-in Patient (Demo)',
          age: patientAge ? Number(patientAge) : undefined,
          phone: patientPhone || '+91 90000 00000',
          preferredLanguage: preferredLanguage || 'en',
          priorAttendedCount: 0,
          priorCancelledCount: 0,
          priorNoShowCount: 0,
          createdAt: new Date().toISOString().slice(0, 10),
          passwordHash: null,
          ownerAdminId,
          isDemoData: true,
        };
        draft.patients.push(patient);
      }
      if (!patient) {
        throw new Error('PATIENT_NOT_FOUND');
      }

      const safePatientRisk = sanitizePatientRiskProfile(patientRiskProfile);
      const hasPriorDocOrHospVisit = draft.appointments.some(
        (a) =>
          a.patientId === resolvedPatientId &&
          a.bookingStatus !== 'cancelled' &&
          (a.doctorId === doctorId || a.hospitalId === slot.hospitalId)
      );
      const resolvedVisitType: 'regular' | 'new' =
        visitType === 'regular' || hasPriorDocOrHospVisit ? 'regular' : 'new';

      const adminThresholds = draft.adminSettings?.[ownerAdminId] || draft.settings;
      const newAppt: Appointment = {
        appointmentId,
        patientId: resolvedPatientId,
        doctorId,
        hospitalId: slot.hospitalId,
        slotId: slot.slotId,
        appointmentDate: slot.date,
        appointmentTime: slot.startTime,
        reasonForVisit: reasonForVisit || 'General Consultation',
        suggestedSpecialty: suggestedSpecialty || doctor.specialization,
        visitType: resolvedVisitType,
        bookingStatus: 'confirmed',
        attendanceStatus: 'upcoming',
        arrivalStatus: 'pending',
        checkInGraceMinutes: adminThresholds.appointmentGraceMinutes ?? 15,
        createdAt: new Date().toISOString(),
        reminderStatus: 'sent_in_app',
        noShowProbability: 0,
        riskCategory: 'low',
        ...(safePatientRisk ? { patientRiskProfile: safePatientRisk } : {}),
        ownerAdminId,
        isDemoData: true,
      };
      const patientReports = getPatientReportContexts(
        draft.appointments,
        resolvedPatientId!,
        ownerAdminId
      );
      const prediction = calculateNoShowPrediction(
        newAppt,
        patient,
        adminThresholds,
        patientReports
      );
      prediction.ownerAdminId = ownerAdminId;
      newAppt.noShowProbability = prediction.probability;
      newAppt.riskCategory = prediction.riskCategory;

      liveSlot.availabilityStatus = 'booked';
      liveSlot.appointmentId = appointmentId;

      draft.appointments.unshift(newAppt);
      draft.predictions.unshift(prediction);

      draft.notifications.unshift(
        {
          id: `NOTIF-${Date.now()}-D`,
          targetRole: 'doctor',
          targetId: doctorId,
          title:
            resolvedVisitType === 'regular'
              ? 'Regular Patient Checkup Booked'
              : 'New Patient Appointment Booked',
          message: `${patient.fullName} (${resolvedVisitType === 'regular' ? 'Regular Checkup' : 'New Patient'}) booked ${slot.date} at ${slot.startTime} (${appointmentId}).`,
          priority: prediction.riskCategory === 'high' ? 'urgent' : 'normal',
          createdAt: new Date().toISOString(),
          read: false,
        },
        {
          id: `NOTIF-${Date.now()}-P`,
          targetRole: 'patient',
          targetId: resolvedPatientId,
          title: 'Appointment Confirmed',
          message: `Confirmed ${appointmentId} with ${doctor.fullName} on ${slot.date} at ${slot.startTime}.`,
          priority: 'normal',
          createdAt: new Date().toISOString(),
          read: false,
        }
      );
    });

    const createdAppointment = updated.appointments.find((a) => a.appointmentId === appointmentId);
    res.status(201).json({
      appointment: createdAppointment,
      patientId: resolvedPatientId,
      snapshot: adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : buildPatientScopedSnapshot(updated, resolvedPatientId!),
    });
  });

  // Update Appointment (strictly scoped to owning Patient, assigned Doctor, or owning Admin)
  app.patch('/api/appointments/:id', (req, res) => {
    const { id } = req.params;
    const body = req.body;
    const current = store.getSnapshot();
    const targetAppt = current.appointments.find((a) => a.appointmentId === id);
    if (!targetAppt) return res.status(404).json({ error: 'Appointment not found.' });

    const adminId = resolveAdminFromRequest(req);
    const authedDocId = resolveDoctorFromRequest(req);
    const authedPatientId = resolvePatientFromRequest(req);

    if (!adminId && !authedDocId && !authedPatientId) {
      return res.status(401).json({ error: 'Authentication required to update this appointment.' });
    }

    if (adminId) {
      if (targetAppt.ownerAdminId !== adminId) {
        return res.status(403).json({
          error: 'Access denied: This appointment belongs to another Admin workspace.',
        });
      }
    } else if (authedDocId) {
      if (targetAppt.doctorId !== authedDocId) {
        return res.status(403).json({
          error: 'Access denied: This appointment belongs to another doctor.',
        });
      }
      if (Array.isArray(body.customRiskFactors)) {
        return res.status(403).json({ error: 'Admin sign-in is required to edit ordered risk factors.' });
      }
    } else if (authedPatientId) {
      if (targetAppt.patientId !== authedPatientId) {
        return res.status(403).json({
          error: 'Access denied: You can only view or modify your own appointments.',
        });
      }
      if (Array.isArray(body.customRiskFactors) || body.triggerInAppReminder) {
        return res.status(403).json({ error: 'Admin sign-in is required for administrative actions.' });
      }
      if (body.attendanceStatus === 'attended' || body.attendanceStatus === 'no_show') {
        return res.status(403).json({ error: 'Doctor or Admin sign-in is required to mark visit attendance.' });
      }
    }

    try {
      const updated = store.commit((draft) => {
        const appt = draft.appointments.find((a) => a.appointmentId === id)!;
        const patient = draft.patients.find((p) => p.patientId === appt.patientId);
        const ownerAdminId = appt.ownerAdminId || 'ADM-01';
        const thresholds = draft.adminSettings?.[ownerAdminId] || draft.settings;

        // Reschedule to a new slot
        if (body.newSlotId && body.newSlotId !== appt.slotId) {
          const newSlot = draft.slots.find((s) => s.slotId === body.newSlotId);
          if (!newSlot || newSlot.availabilityStatus !== 'available') {
            throw new Error('RESCHEDULE_SLOT_UNAVAILABLE');
          }
          const oldSlot = draft.slots.find((s) => s.slotId === appt.slotId);
          if (oldSlot) {
            oldSlot.availabilityStatus = 'available';
            oldSlot.appointmentId = null;
          }
          newSlot.availabilityStatus = 'booked';
          newSlot.appointmentId = appt.appointmentId;
          appt.slotId = newSlot.slotId;
          appt.appointmentDate = newSlot.date;
          appt.appointmentTime = newSlot.startTime;
          appt.bookingStatus = 'rescheduled';
          appt.attendanceStatus = 'upcoming';
        }

        if (body.bookingStatus === 'cancelled' || body.attendanceStatus === 'cancelled') {
          appt.bookingStatus = 'cancelled';
          appt.attendanceStatus = 'cancelled';
          const slot = draft.slots.find((s) => s.slotId === appt.slotId);
          if (slot && slot.appointmentId === appt.appointmentId) {
            slot.availabilityStatus = 'available';
            slot.appointmentId = null;
          }
          if (patient) patient.priorCancelledCount += 1;
        } else if (body.attendanceStatus && (adminId || authedDocId)) {
          appt.attendanceStatus = body.attendanceStatus;
          if (patient && body.attendanceStatus === 'attended') patient.priorAttendedCount += 1;
          if (patient && body.attendanceStatus === 'no_show') patient.priorNoShowCount += 1;
        }

        if (body.reminderStatus) {
          appt.reminderStatus = body.reminderStatus;
        }

        if (adminId && Array.isArray(body.customRiskFactors)) {
          appt.customRiskFactors = (body.customRiskFactors as CustomRiskFactor[])
            .filter((f) => f && typeof f.factor === 'string' && f.factor.trim().length > 0)
            .map((f, idx) => ({
              id: f.id || `RF-${Date.now()}-${idx}`,
              factor: f.factor.trim(),
              impactPercent: Math.max(1, Math.min(50, Math.round(Math.abs(Number(f.impactPercent) || 10)))),
              direction: f.direction === 'reduces_risk' ? 'reduces_risk' : 'increases_risk',
            }));
        }

        if (body.patientRiskProfile && typeof body.patientRiskProfile === 'object') {
          const safePatientRisk = sanitizePatientRiskProfile(body.patientRiskProfile);
          if (safePatientRisk) {
            appt.patientRiskProfile = safePatientRisk;
          }
        }

        // Recompute simulated prediction if appointment is still upcoming or risk factors were edited
        if (
          appt.attendanceStatus === 'upcoming' ||
          Array.isArray(body.customRiskFactors) ||
          Boolean(body.patientRiskProfile)
        ) {
          const patientReports = getPatientReportContexts(
            draft.appointments,
            appt.patientId,
            ownerAdminId
          );
          const refreshedPred = calculateNoShowPrediction(
            appt,
            patient,
            thresholds,
            patientReports
          );
          refreshedPred.ownerAdminId = ownerAdminId;
          appt.noShowProbability = refreshedPred.probability;
          appt.riskCategory = refreshedPred.riskCategory;
          const idx = draft.predictions.findIndex((p) => p.appointmentId === appt.appointmentId);
          if (idx >= 0) {
            draft.predictions[idx] = refreshedPred;
          } else {
            draft.predictions.unshift(refreshedPred);
          }
        }

        if (adminId && body.triggerInAppReminder) {
          appt.reminderStatus = 'sent_in_app';
          draft.notifications.unshift({
            id: `NOTIF-${Date.now()}`,
            targetRole: 'patient',
            targetId: appt.patientId,
            title: 'Appointment Confirmation Reminder (In-App)',
            message: `Reminder for ${appt.appointmentId} on ${appt.appointmentDate} at ${appt.appointmentTime}. Please confirm attendance in My Appointments.`,
            priority: appt.riskCategory === 'high' ? 'urgent' : 'high',
            createdAt: new Date().toISOString(),
            read: false,
          });
        }
      });

      res.json(
        adminId
          ? buildAdminScopedSnapshot(updated, adminId)
          : authedDocId
          ? buildDoctorScopedSnapshot(updated, authedDocId)
          : buildPatientScopedSnapshot(updated, authedPatientId!)
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'RESCHEDULE_SLOT_UNAVAILABLE') {
        return res.status(409).json({ error: 'Selected reschedule slot is no longer available.' });
      }
      res.status(500).json({ error: 'Unable to update appointment.' });
    }
  });

  // Update Ordered Risk Factors for a Collected Appointment (Strictly Admin-authenticated & scoped to owning Admin)
  app.patch('/api/appointments/:id/risk-factors', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;

    const { id } = req.params;
    const { customRiskFactors, applyToPatientUpcoming } = req.body as {
      customRiskFactors?: CustomRiskFactor[];
      applyToPatientUpcoming?: boolean;
    };

    if (!Array.isArray(customRiskFactors)) {
      return res.status(400).json({ error: 'customRiskFactors must be an ordered array.' });
    }

    const current = store.getSnapshot();
    const targetAppt = current.appointments.find((a) => a.appointmentId === id);
    if (!targetAppt) return res.status(404).json({ error: 'Appointment not found.' });
    if (targetAppt.ownerAdminId !== adminId) {
      return res.status(403).json({
        error: 'Access denied: Cannot modify risk factors for another Admin workspace.',
      });
    }

    const sanitized: CustomRiskFactor[] = customRiskFactors
      .filter((f) => f && typeof f.factor === 'string' && f.factor.trim().length > 0)
      .map((f, idx) => ({
        id: f.id || `RF-${Date.now()}-${idx}`,
        factor: f.factor.trim(),
        impactPercent: Math.max(1, Math.min(50, Math.round(Math.abs(Number(f.impactPercent) || 10)))),
        direction: f.direction === 'reduces_risk' ? 'reduces_risk' : 'increases_risk',
      }));

    const updated = store.commit((draft) => {
      const appt = draft.appointments.find((a) => a.appointmentId === id)!;
      const patient = draft.patients.find((p) => p.patientId === appt.patientId);
      const thresholds = draft.adminSettings?.[adminId] || draft.settings;

      // Only affect appointments strictly owned by this Admin
      const affectedAppointments = applyToPatientUpcoming
        ? draft.appointments.filter(
            (a) =>
              a.ownerAdminId === adminId &&
              (a.appointmentId === appt.appointmentId ||
                (a.patientId === appt.patientId && a.attendanceStatus === 'upcoming'))
          )
        : [appt];

      for (const target of affectedAppointments) {
        target.customRiskFactors = sanitized.map((item, idx) => ({
          ...item,
          id: target.appointmentId === appt.appointmentId ? item.id : `${item.id}-${target.appointmentId}-${idx}`,
        }));
        const patientReports = getPatientReportContexts(
          draft.appointments,
          target.patientId,
          adminId
        );
        const refreshedPred = calculateNoShowPrediction(
          target,
          patient,
          thresholds,
          patientReports
        );
        refreshedPred.ownerAdminId = adminId;
        target.noShowProbability = refreshedPred.probability;
        target.riskCategory = refreshedPred.riskCategory;
        const predIdx = draft.predictions.findIndex((p) => p.appointmentId === target.appointmentId);
        if (predIdx >= 0) {
          draft.predictions[predIdx] = refreshedPred;
        } else {
          draft.predictions.unshift(refreshedPred);
        }
      }
    });

    res.json(buildAdminScopedSnapshot(updated, adminId));
  });

  // Save / Update Visit Report for an Appointment (Doctor of that appointment or owning Admin; recalculates patient's upcoming risk scores in Admin Portal)
  app.put('/api/appointments/:id/visit-report', (req, res) => {
    const { id } = req.params;
    const current = store.getSnapshot();
    const targetAppt = current.appointments.find((a) => a.appointmentId === id);
    if (!targetAppt) return res.status(404).json({ error: 'Appointment not found.' });

    const adminId = resolveAdminFromRequest(req);
    const authedDocId = resolveDoctorFromRequest(req);
    const authedPatientId = resolvePatientFromRequest(req);

    if (!adminId && !authedDocId) {
      if (authedPatientId) {
        return res.status(403).json({
          error: 'Access denied: Only the attending Doctor or Admin can record clinical visit reports.',
        });
      }
      return res.status(401).json({
        error: 'Doctor or Admin sign-in required to save visit reports.',
      });
    }

    if (adminId && targetAppt.ownerAdminId !== adminId) {
      return res.status(403).json({
        error: 'Access denied: This appointment belongs to another Admin workspace.',
      });
    }
    if (!adminId && authedDocId !== targetAppt.doctorId) {
      return res.status(403).json({
        error: 'Access denied: You can only record reports for your own appointments.',
      });
    }

    const sanitizedReport = sanitizeVisitReport(req.body, targetAppt.visitReport);
    if (!sanitizedReport) {
      return res.status(400).json({
        error: 'Report title and clinical findings are required.',
      });
    }

    const markAttended = Boolean((req.body as { markAttended?: boolean }).markAttended);

    const updated = store.commit((draft) => {
      const appt = draft.appointments.find((a) => a.appointmentId === id)!;
      const patient = draft.patients.find((p) => p.patientId === appt.patientId);
      const ownerId = appt.ownerAdminId || 'ADM-01';
      const thresholds = draft.adminSettings?.[ownerId] || draft.settings;

      appt.visitReport = sanitizedReport;
      if (markAttended && appt.attendanceStatus === 'upcoming') {
        appt.attendanceStatus = 'attended';
        if (patient) {
          patient.priorAttendedCount += 1;
        }
      }

      // Recalculate risk prediction for this appointment and any upcoming appointments for this patient in this Admin workspace
      const patientReports = getPatientReportContexts(draft.appointments, appt.patientId, ownerId);
      const toRecalc = draft.appointments.filter(
        (a) =>
          a.ownerAdminId === ownerId &&
          a.patientId === appt.patientId &&
          (a.appointmentId === appt.appointmentId || a.attendanceStatus === 'upcoming')
      );

      for (const item of toRecalc) {
        const refreshed = calculateNoShowPrediction(item, patient, thresholds, patientReports);
        refreshed.ownerAdminId = ownerId;
        item.noShowProbability = refreshed.probability;
        item.riskCategory = refreshed.riskCategory;
        const predIdx = draft.predictions.findIndex((p) => p.appointmentId === item.appointmentId);
        if (predIdx >= 0) {
          draft.predictions[predIdx] = refreshed;
        } else {
          draft.predictions.unshift(refreshed);
        }
      }

      if (
        sanitizedReport.reportRiskSignal === 'missed_lab_or_unstable' ||
        sanitizedReport.reportRiskSignal === 'missed_medication_or_follow_up'
      ) {
        draft.notifications.unshift({
          id: `NOTIF-${Date.now()}-RPT`,
          targetRole: 'admin',
          targetId: ownerId,
          title: 'Visit Report Flagged Follow-Up Risk',
          message: `Report "${sanitizedReport.reportTitle}" for ${patient?.fullName || appt.patientId} (${appt.appointmentDate} ${appt.appointmentTime}) recalculated patient no-show risk factors.`,
          priority: 'high',
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
    });

    res.json(
      adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : buildDoctorScopedSnapshot(updated, authedDocId!)
    );
  });

  // Doctor queues a Next-Visit Follow-Up Reminder for a Regular Patient (to be dispatched by Admin Portal)
  app.post('/api/doctor/follow-up-reminders', (req, res) => {
    const authedDocId = requireDoctorAuth(req, res);
    if (!authedDocId) return;

    const { patientId, sourceAppointmentId, reportSummary, suggestedNextDate, message } = req.body as {
      patientId?: string;
      sourceAppointmentId?: string;
      reportSummary?: string;
      suggestedNextDate?: string;
      message?: string;
    };

    const cleanPatientId = (patientId || '').trim();
    const cleanNextDate = (suggestedNextDate || '').trim();
    const cleanMessage = (message || '').trim();

    if (!cleanPatientId || !/^\d{4}-\d{2}-\d{2}$/.test(cleanNextDate) || !cleanMessage) {
      return res.status(400).json({
        error: 'Patient, valid suggested next visit date (YYYY-MM-DD), and reminder message are required.',
      });
    }

    const current = store.getSnapshot();
    const doc = current.doctors.find((d) => d.doctorId === authedDocId);
    if (!doc) return res.status(404).json({ error: 'Doctor profile not found.' });

    const patient = current.patients.find((p) => p.patientId === cleanPatientId);
    if (!patient) return res.status(404).json({ error: 'Patient not found.' });

    const hasLink = current.appointments.some(
      (a) =>
        a.patientId === cleanPatientId &&
        (a.doctorId === authedDocId || a.hospitalId === doc.hospitalId)
    );
    if (!hasLink) {
      return res.status(403).json({
        error: 'Access denied: You can only send follow-up reminders for patients linked to your practice.',
      });
    }

    const ownerAdminId = doc.ownerAdminId || 'ADM-01';
    const reminderId = `FUP-${Date.now().toString(36).toUpperCase()}`;

    const newReminder: DoctorFollowUpReminder = {
      reminderId,
      patientId: cleanPatientId,
      doctorId: authedDocId,
      hospitalId: doc.hospitalId,
      ...(sourceAppointmentId ? { sourceAppointmentId: sourceAppointmentId.trim() } : {}),
      reportSummary: (reportSummary || 'Regular checkup follow-up review').trim().slice(0, 240),
      suggestedNextDate: cleanNextDate,
      message: cleanMessage.slice(0, 500),
      status: 'requested_by_doctor',
      createdAt: new Date().toISOString(),
      ownerAdminId,
    };

    const updated = store.commit((draft) => {
      if (!Array.isArray(draft.followUpReminders)) {
        draft.followUpReminders = [];
      }
      draft.followUpReminders.unshift(newReminder);
      draft.notifications.unshift({
        id: `NOTIF-${Date.now()}-FUP`,
        targetRole: 'admin',
        targetId: ownerAdminId,
        title: 'Doctor Next-Visit Reminder Pending Dispatch',
        message: `${doc.fullName} requested a next-visit reminder for regular patient ${patient.fullName} (Suggested: ${cleanNextDate}). Send it from Admin Portal.`,
        priority: 'high',
        createdAt: new Date().toISOString(),
        read: false,
      });
    });

    res.status(201).json({
      reminder: newReminder,
      snapshot: buildDoctorScopedSnapshot(updated, authedDocId),
    });
  });

  // Admin dispatches a Doctor-issued Next-Visit Follow-Up Reminder to the Patient Portal
  app.post('/api/admin/follow-up-reminders/:id/send', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;

    const { id } = req.params;
    const current = store.getSnapshot();
    const targetReminder = (current.followUpReminders || []).find((r) => r.reminderId === id);
    if (!targetReminder) {
      return res.status(404).json({ error: 'Follow-up reminder not found.' });
    }
    if (targetReminder.ownerAdminId !== adminId) {
      return res.status(403).json({
        error: 'Access denied: This follow-up reminder belongs to another Admin workspace.',
      });
    }

    const updated = store.commit((draft) => {
      const rem = (draft.followUpReminders || []).find((r) => r.reminderId === id)!;
      const doc = draft.doctors.find((d) => d.doctorId === rem.doctorId);
      const hosp = draft.hospitals.find((h) => h.hospitalId === rem.hospitalId);
      const pat = draft.patients.find((p) => p.patientId === rem.patientId);

      rem.status = 'sent_by_admin';
      rem.sentByAdminAt = new Date().toISOString();

      draft.notifications.unshift(
        {
          id: `NOTIF-${Date.now()}-P-FUP`,
          targetRole: 'patient',
          targetId: rem.patientId,
          title: `Next Checkup Reminder from ${doc?.fullName || 'Your Doctor'}`,
          message: `Sent by ${hosp?.hospitalName || 'Hospital'} Desk: ${rem.message} (Suggested visit: ${rem.suggestedNextDate} · Report: ${rem.reportSummary})`,
          priority: 'high',
          createdAt: new Date().toISOString(),
          read: false,
        },
        {
          id: `NOTIF-${Date.now()}-D-FUP`,
          targetRole: 'doctor',
          targetId: rem.doctorId,
          title: 'Next-Visit Reminder Sent to Patient',
          message: `Admin dispatched your follow-up reminder to regular patient ${pat?.fullName || rem.patientId} for ${rem.suggestedNextDate}.`,
          priority: 'normal',
          createdAt: new Date().toISOString(),
          read: false,
        }
      );
    });

    res.json(buildAdminScopedSnapshot(updated, adminId));
  });

  // --- APPOINTMENT TIME LIMIT, LATE OUTREACH (SMS & CALL) & HIGH-RISK SLOT REALLOCATION ---

  app.post('/api/appointments/:id/arrival-status', (req, res) => {
    const { id } = req.params;
    const { arrivalStatus } = req.body as { arrivalStatus?: ArrivalStatus };

    const adminId = resolveAdminFromRequest(req);
    const authedDocId = resolveDoctorFromRequest(req);
    const authedPatientId = resolvePatientFromRequest(req);

    if (!adminId && !authedDocId && !authedPatientId) {
      return res.status(401).json({ error: 'Authentication required to update arrival status.' });
    }

    const current = store.getSnapshot();
    const targetAppt = current.appointments.find((a) => a.appointmentId === id);
    if (!targetAppt) return res.status(404).json({ error: 'Appointment not found.' });

    if (adminId && targetAppt.ownerAdminId !== adminId) {
      return res.status(403).json({ error: 'Access denied: Appointment belongs to another Admin workspace.' });
    }
    if (authedDocId && targetAppt.doctorId !== authedDocId) {
      return res.status(403).json({ error: 'Access denied: Appointment belongs to another Doctor.' });
    }
    if (authedPatientId) {
      if (targetAppt.patientId !== authedPatientId) {
        return res.status(403).json({ error: 'Access denied: You can only update your own appointment.' });
      }
      if (arrivalStatus !== 'on_my_way') {
        return res.status(403).json({ error: 'Patients can only report "On My Way" status.' });
      }
    }

    const allowed: ArrivalStatus[] = [
      'pending',
      'arrived',
      'on_my_way',
      'late_pending_outreach',
      'emergency_delayed',
    ];
    if (!arrivalStatus || !allowed.includes(arrivalStatus)) {
      return res.status(400).json({ error: 'Invalid arrival status.' });
    }

    const updated = store.commit((draft) => {
      const appt = draft.appointments.find((a) => a.appointmentId === id)!;
      appt.arrivalStatus = arrivalStatus;
      if (arrivalStatus === 'on_my_way' && authedPatientId) {
        const pat = draft.patients.find((p) => p.patientId === appt.patientId);
        draft.notifications.unshift({
          id: `NOTIF-${Date.now()}-OMW`,
          targetRole: 'admin',
          targetId: appt.ownerAdminId || 'ADM-01',
          title: 'Patient Confirmed On The Way',
          message: `${pat?.fullName || appt.patientId} confirmed they are on the way for ${appt.appointmentId} (${appt.appointmentDate} ${appt.appointmentTime}).`,
          priority: 'high',
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
    });

    res.json(
      adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : authedDocId
        ? buildDoctorScopedSnapshot(updated, authedDocId)
        : buildPatientScopedSnapshot(updated, authedPatientId!)
    );
  });

  app.post('/api/admin/appointments/:id/outreach', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;

    const { id } = req.params;
    const { channel, outcome, message } = req.body as {
      channel?: 'sms' | 'call';
      outcome?: 'sent' | 'no_response' | 'answered_coming';
      message?: string;
    };

    if (channel !== 'sms' && channel !== 'call') {
      return res.status(400).json({ error: 'Outreach channel must be "sms" or "call".' });
    }

    const current = store.getSnapshot();
    const targetAppt = current.appointments.find((a) => a.appointmentId === id);
    if (!targetAppt) return res.status(404).json({ error: 'Appointment not found.' });
    if (targetAppt.ownerAdminId !== adminId) {
      return res.status(403).json({
        error: 'Access denied: Cannot contact patients from another Admin workspace.',
      });
    }

    const pat = current.patients.find((p) => p.patientId === targetAppt.patientId);
    const doc = current.doctors.find((d) => d.doctorId === targetAppt.doctorId);
    const hosp = current.hospitals.find((h) => h.hospitalId === targetAppt.hospitalId);
    const grace = targetAppt.checkInGraceMinutes ?? current.adminSettings?.[adminId]?.appointmentGraceMinutes ?? 15;
    const resolvedOutcome: OutreachAttempt['outcome'] =
      outcome === 'no_response' || outcome === 'answered_coming' ? outcome : 'sent';

    const cleanMessage =
      typeof message === 'string' && message.trim().length > 0
        ? message.trim().slice(0, 320)
        : channel === 'sms'
        ? `SMS Alert to ${pat?.phone || 'mobile'}: Your appointment ${targetAppt.appointmentId} (${targetAppt.appointmentTime} with ${doc?.fullName || 'Doctor'} at ${hosp?.hospitalName || 'Clinic'}) is past the ${grace}-minute arrival time limit. Please arrive or tap "On My Way" immediately before the slot is reassigned to a high-risk patient.`
        : `Phone call outreach to ${pat?.phone || 'mobile'} for late arrival (${targetAppt.appointmentId}): ${
            resolvedOutcome === 'no_response'
              ? 'No response on mobile call — slot marked eligible for high-risk reallocation.'
              : resolvedOutcome === 'answered_coming'
              ? 'Patient answered call and confirmed arrival shortly.'
              : 'Mobile call initiated to remind patient to arrive on time.'
          }`;

    const updated = store.commit((draft) => {
      const appt = draft.appointments.find((a) => a.appointmentId === id)!;
      if (!Array.isArray(appt.outreachAttempts)) appt.outreachAttempts = [];
      const attempt: OutreachAttempt = {
        id: `OUT-${Date.now().toString(36).toUpperCase()}`,
        channel,
        phoneNumber: pat?.phone || '',
        message: cleanMessage,
        outcome: resolvedOutcome,
        timestamp: new Date().toISOString(),
      };
      appt.outreachAttempts.unshift(attempt);
      if (resolvedOutcome === 'answered_coming') {
        appt.arrivalStatus = 'on_my_way';
      } else {
        appt.arrivalStatus = 'late_pending_outreach';
      }

      draft.notifications.unshift({
        id: `NOTIF-${Date.now()}-OUT`,
        targetRole: 'patient',
        targetId: appt.patientId,
        title:
          channel === 'sms'
            ? `Urgent Mobile SMS: Arrival Time Limit (${appt.appointmentId})`
            : `Missed / Urgent Call Alert (${appt.appointmentId})`,
        message: cleanMessage,
        priority: 'urgent',
        createdAt: new Date().toISOString(),
        read: false,
      });
    });

    res.json({
      telHref: sanitizePhoneForTel(pat?.phone),
      snapshot: buildAdminScopedSnapshot(updated, adminId),
    });
  });

  app.post('/api/admin/appointments/:id/reallocate-slot', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;

    const { id } = req.params;
    const { targetAppointmentId, targetPatientId, reason } = req.body as {
      targetAppointmentId?: string;
      targetPatientId?: string;
      reason?: string;
    };

    const current = store.getSnapshot();
    const originalAppt = current.appointments.find((a) => a.appointmentId === id);
    if (!originalAppt) return res.status(404).json({ error: 'Appointment not found.' });
    if (originalAppt.ownerAdminId !== adminId) {
      return res.status(403).json({
        error: 'Access denied: Cannot reallocate appointments from another Admin workspace.',
      });
    }
    if (originalAppt.arrivalStatus === 'no_response_reallocated') {
      return res.status(409).json({ error: 'This appointment slot has already been reallocated.' });
    }
    if (originalAppt.attendanceStatus !== 'upcoming') {
      return res.status(409).json({ error: 'Only upcoming appointments can be reallocated.' });
    }

    // Validate recipient target within the same Admin workspace
    let chosenTargetAppt: Appointment | undefined;
    if (targetAppointmentId) {
      chosenTargetAppt = current.appointments.find(
        (a) =>
          a.appointmentId === targetAppointmentId &&
          a.ownerAdminId === adminId &&
          a.appointmentId !== id &&
          a.attendanceStatus === 'upcoming'
      );
      if (!chosenTargetAppt) {
        return res.status(404).json({
          error: 'Selected high-risk recipient appointment was not found in your Admin workspace.',
        });
      }
    } else if (!targetPatientId) {
      // Automatically pick highest-risk upcoming appointment in this Admin workspace
      chosenTargetAppt = current.appointments
        .filter(
          (a) =>
            a.ownerAdminId === adminId &&
            a.appointmentId !== id &&
            a.attendanceStatus === 'upcoming' &&
            a.patientId !== originalAppt.patientId
        )
        .sort((a, b) => b.noShowProbability - a.noShowProbability)[0];
    }

    let recipientPatientId = chosenTargetAppt?.patientId || targetPatientId || '';
    if (!recipientPatientId) {
      const highRiskPatient = current.patients
        .filter((p) => p.ownerAdminId === adminId && p.patientId !== originalAppt.patientId)
        .sort((a, b) => b.priorNoShowCount - a.priorNoShowCount)[0];
      recipientPatientId = highRiskPatient?.patientId || '';
    }

    if (!recipientPatientId) {
      return res.status(400).json({
        error: 'No eligible high-risk patient found in your workspace to receive this slot.',
      });
    }

    const recipientPatient = current.patients.find((p) => p.patientId === recipientPatientId);
    if (!recipientPatient) {
      return res.status(404).json({ error: 'High-risk recipient patient not found.' });
    }
    const ownsRecipient =
      recipientPatient.ownerAdminId === adminId ||
      current.appointments.some((a) => a.patientId === recipientPatientId && a.ownerAdminId === adminId);
    if (!ownsRecipient) {
      return res.status(403).json({
        error: 'Access denied: Recipient patient belongs to another Admin workspace.',
      });
    }

    let finalReallocatedApptId = '';

    const updated = store.commit((draft) => {
      const orig = draft.appointments.find((a) => a.appointmentId === id)!;
      const origPatient = draft.patients.find((p) => p.patientId === orig.patientId);
      const freedSlot = draft.slots.find((s) => s.slotId === orig.slotId);
      const doc = draft.doctors.find((d) => d.doctorId === orig.doctorId);
      const hosp = draft.hospitals.find((h) => h.hospitalId === orig.hospitalId);
      const thresholds = draft.adminSettings?.[adminId] || draft.settings;
      const cleanReason =
        typeof reason === 'string' && reason.trim().length > 0
          ? reason.trim().slice(0, 240)
          : 'No arrival within time limit and no response to SMS & call outreach.';

      // 1. Mark original late/unresponsive appointment as reallocated & no_show
      orig.arrivalStatus = 'no_response_reallocated';
      orig.attendanceStatus = 'no_show';
      orig.bookingStatus = 'cancelled';
      orig.reallocatedReason = cleanReason;
      if (origPatient) {
        origPatient.priorNoShowCount += 1;
      }

      // 2. Move chosen high-risk upcoming appointment OR create confirmed appointment in freed slot
      if (chosenTargetAppt) {
        const target = draft.appointments.find(
          (a) => a.appointmentId === chosenTargetAppt!.appointmentId
        )!;
        const oldSlot = draft.slots.find((s) => s.slotId === target.slotId);
        if (oldSlot && oldSlot.appointmentId === target.appointmentId) {
          oldSlot.availabilityStatus = 'available';
          oldSlot.appointmentId = null;
        }
        if (freedSlot) {
          freedSlot.availabilityStatus = 'booked';
          freedSlot.appointmentId = target.appointmentId;
          target.slotId = freedSlot.slotId;
        }
        target.doctorId = orig.doctorId;
        target.hospitalId = orig.hospitalId;
        target.appointmentDate = orig.appointmentDate;
        target.appointmentTime = orig.appointmentTime;
        target.bookingStatus = 'rescheduled';
        target.arrivalStatus = 'pending';
        target.checkInGraceMinutes = thresholds.appointmentGraceMinutes ?? 15;
        target.reallocatedFromAppointmentId = orig.appointmentId;
        target.reallocatedReason = `High-risk patient prioritized into freed slot (${orig.appointmentId})`;

        const tPat = draft.patients.find((p) => p.patientId === target.patientId);
        const tReports = getPatientReportContexts(draft.appointments, target.patientId, adminId);
        const refreshed = calculateNoShowPrediction(target, tPat, thresholds, tReports);
        refreshed.ownerAdminId = adminId;
        target.noShowProbability = refreshed.probability;
        target.riskCategory = refreshed.riskCategory;
        const pIdx = draft.predictions.findIndex((p) => p.appointmentId === target.appointmentId);
        if (pIdx >= 0) draft.predictions[pIdx] = refreshed;
        else draft.predictions.unshift(refreshed);

        finalReallocatedApptId = target.appointmentId;
      } else {
        const newApptId = `APT-${Math.floor(400 + Math.random() * 599)}`;
        const tPat = draft.patients.find((p) => p.patientId === recipientPatientId)!;
        const newAppt: Appointment = {
          appointmentId: newApptId,
          patientId: recipientPatientId,
          doctorId: orig.doctorId,
          hospitalId: orig.hospitalId,
          slotId: orig.slotId,
          appointmentDate: orig.appointmentDate,
          appointmentTime: orig.appointmentTime,
          reasonForVisit: 'High-risk priority slot reallocation',
          suggestedSpecialty: doc?.specialization,
          visitType: 'regular',
          bookingStatus: 'confirmed',
          attendanceStatus: 'upcoming',
          arrivalStatus: 'pending',
          checkInGraceMinutes: thresholds.appointmentGraceMinutes ?? 15,
          reallocatedFromAppointmentId: orig.appointmentId,
          reallocatedReason: `High-risk patient assigned to freed slot (${orig.appointmentId})`,
          createdAt: new Date().toISOString(),
          reminderStatus: 'sent_in_app',
          noShowProbability: 0,
          riskCategory: 'high',
          ownerAdminId: adminId,
          isDemoData: true,
        };
        const tReports = getPatientReportContexts(draft.appointments, recipientPatientId, adminId);
        const pred = calculateNoShowPrediction(newAppt, tPat, thresholds, tReports);
        pred.ownerAdminId = adminId;
        newAppt.noShowProbability = pred.probability;
        newAppt.riskCategory = pred.riskCategory;

        if (freedSlot) {
          freedSlot.availabilityStatus = 'booked';
          freedSlot.appointmentId = newApptId;
        }
        draft.appointments.unshift(newAppt);
        draft.predictions.unshift(pred);
        finalReallocatedApptId = newApptId;
      }

      // 3. Notifications to Original Patient, High-Risk Recipient Patient, and Doctor
      draft.notifications.unshift(
        {
          id: `NOTIF-${Date.now()}-ORIG`,
          targetRole: 'patient',
          targetId: orig.patientId,
          title: `Slot Reassigned Due to No Response (${orig.appointmentId})`,
          message: `You did not arrive within the time limit or respond to SMS/call reminders for ${orig.appointmentDate} at ${orig.appointmentTime}. Your slot was reassigned to a high-risk patient.`,
          priority: 'urgent',
          createdAt: new Date().toISOString(),
          read: false,
        },
        {
          id: `NOTIF-${Date.now()}-HR`,
          targetRole: 'patient',
          targetId: recipientPatientId,
          title: `Priority High-Risk Slot Assigned (${finalReallocatedApptId})`,
          message: `Good news: You have been moved into a freed consultation slot with ${doc?.fullName || orig.doctorId} at ${hosp?.hospitalName || 'Hospital'} on ${orig.appointmentDate} at ${orig.appointmentTime}.`,
          priority: 'urgent',
          createdAt: new Date().toISOString(),
          read: false,
        },
        {
          id: `NOTIF-${Date.now()}-DOC`,
          targetRole: 'doctor',
          targetId: orig.doctorId,
          title: 'Slot Reallocated to High-Risk Patient',
          message: `${orig.appointmentId} (${origPatient?.fullName || orig.patientId}) did not respond after late outreach. Slot ${orig.appointmentDate} ${orig.appointmentTime} reassigned to high-risk patient ${recipientPatient.fullName} (${finalReallocatedApptId}).`,
          priority: 'high',
          createdAt: new Date().toISOString(),
          read: false,
        }
      );
    });

    const reassignedAppt = updated.appointments.find(
      (a) => a.appointmentId === finalReallocatedApptId
    );
    res.json({
      reallocatedAppointmentId: finalReallocatedApptId,
      reassignedToPatientName: recipientPatient.fullName,
      reassignedToRisk: reassignedAppt?.noShowProbability ?? 0,
      snapshot: buildAdminScopedSnapshot(updated, adminId),
    });
  });

  // --- EMERGENCY TRIAGE ALERT, ATTENDER CALL, SAME-SPECIALTY FREE DOCTOR & STAFF WAIT NOTICE ---

  app.post('/api/doctor/emergencies', (req, res) => {
    const authedDocId = resolveDoctorFromRequest(req);
    const adminId = resolveAdminFromRequest(req);
    if (!authedDocId && !adminId) {
      return res.status(401).json({ error: 'Doctor or Admin sign-in required to raise an emergency alert.' });
    }

    const body = req.body as {
      doctorId?: string;
      isRegistered?: boolean;
      patientId?: string;
      patientName?: string;
      patientPhone?: string;
      age?: number;
      symptoms?: string;
      severity?: EmergencySeverity;
      emergencyRiskScore?: number;
    };

    const current = store.getSnapshot();
    const targetDoctorId = authedDocId || (body.doctorId || '').trim();
    const doc = current.doctors.find((d) => d.doctorId === targetDoctorId);
    if (!doc) return res.status(404).json({ error: 'Doctor profile not found.' });
    if (adminId && doc.ownerAdminId !== adminId) {
      return res.status(403).json({
        error: 'Access denied: Doctor belongs to another Admin workspace.',
      });
    }

    const isRegistered = Boolean(body.isRegistered && body.patientId);
    let resolvedPatientName = typeof body.patientName === 'string' ? body.patientName.trim().slice(0, 80) : '';
    let resolvedPatientPhone = typeof body.patientPhone === 'string' ? body.patientPhone.trim().slice(0, 30) : '';
    let resolvedAge = body.age !== undefined && !Number.isNaN(Number(body.age)) ? Number(body.age) : undefined;
    let resolvedPatientId: string | undefined;

    if (isRegistered) {
      const regPatient = current.patients.find((p) => p.patientId === body.patientId);
      if (!regPatient) {
        return res.status(404).json({ error: 'Selected registered patient was not found.' });
      }
      resolvedPatientId = regPatient.patientId;
      resolvedPatientName = regPatient.fullName;
      resolvedPatientPhone = regPatient.phone;
      resolvedAge = regPatient.age;
    } else if (!resolvedPatientName) {
      return res.status(400).json({
        error: 'Please enter the emergency patient name (or select a registered patient).',
      });
    }

    const cleanSymptoms = typeof body.symptoms === 'string' ? body.symptoms.trim().slice(0, 300) : '';
    if (!cleanSymptoms) {
      return res.status(400).json({ error: 'Please describe the emergency symptoms or condition.' });
    }

    const severity: EmergencySeverity =
      body.severity === 'critical' || body.severity === 'high' || body.severity === 'urgent'
        ? body.severity
        : 'critical';
    const defaultScore = severity === 'critical' ? 95 : severity === 'high' ? 80 : 65;
    const rawScore =
      body.emergencyRiskScore !== undefined && !Number.isNaN(Number(body.emergencyRiskScore))
        ? Number(body.emergencyRiskScore)
        : defaultScore;
    const emergencyRiskScore = Math.max(1, Math.min(100, Math.round(rawScore)));

    const hosp = current.hospitals.find((h) => h.hospitalId === doc.hospitalId);
    const todayStr = new Date().toISOString().slice(0, 10);
    const ownerAdminId = doc.ownerAdminId || 'ADM-01';
    const backupDoctors = findSameSpecialtyBackupDoctors(current, doc, todayStr);
    const emergencyId = `EMG-${Date.now().toString(36).toUpperCase()}`;

    const newEmergency: EmergencyCase = {
      emergencyId,
      hospitalId: doc.hospitalId,
      doctorId: doc.doctorId,
      ownerAdminId,
      patientName: resolvedPatientName,
      isRegistered,
      ...(resolvedPatientId ? { patientId: resolvedPatientId } : {}),
      ...(resolvedPatientPhone ? { patientPhone: resolvedPatientPhone } : {}),
      ...(resolvedAge !== undefined ? { age: resolvedAge } : {}),
      symptoms: cleanSymptoms,
      severity,
      emergencyRiskScore,
      status: 'waiting_triage',
      attenderName: hosp?.attenderName || 'Duty Hospital Attender',
      attenderPhone: hosp?.attenderPhone || '',
      attenderNotifiedByCall: false,
      staffWaitNoticeSentAt: new Date().toISOString(),
      notifiedBackupDoctors: backupDoctors,
      createdAt: new Date().toISOString(),
    };

    const updated = store.commit((draft) => {
      if (!Array.isArray(draft.emergencyCases)) draft.emergencyCases = [];
      draft.emergencyCases.unshift(newEmergency);

      // 1. Alert Admin & Hospital Staff
      draft.notifications.unshift({
        id: `NOTIF-${Date.now()}-EMG-ADM`,
        targetRole: 'admin',
        targetId: ownerAdminId,
        title: `EMERGENCY ALERT (${severity.toUpperCase()} · Risk ${emergencyRiskScore}/100)`,
        message: `${doc.fullName} at ${hosp?.hospitalName || doc.hospitalId} raised an emergency alert for ${
          isRegistered ? resolvedPatientName : `${resolvedPatientName} (Unregistered Walk-In)`
        }: ${cleanSymptoms}. Staff wait notices triggered for waiting patients.`,
        priority: 'urgent',
        createdAt: new Date().toISOString(),
        read: false,
      });

      // 2. Notify same-specialty doctors in the same hospital (highlight who is FREE now)
      for (const colleague of backupDoctors) {
        draft.notifications.unshift({
          id: `NOTIF-${Date.now()}-EMG-DOC-${colleague.doctorId}`,
          targetRole: 'doctor',
          targetId: colleague.doctorId,
          title: colleague.isFreeNow
            ? `FREE NOW — Same-Specialty Emergency Backup Needed (${doc.specialization})`
            : `Same-Specialty Emergency Alert at ${hosp?.hospitalName || 'Hospital'}`,
          message: `${doc.fullName} requested ${doc.specialization} emergency backup (${severity.toUpperCase()}, Risk ${emergencyRiskScore}/100) for ${cleanSymptoms}. Open Emergency Console to Accept & Assist.`,
          priority: 'urgent',
          createdAt: new Date().toISOString(),
          read: false,
        });
      }

      // 3. Mark upcoming appointments for this doctor today as emergency_delayed & notify waiting patients (ZERO emergency PII)
      const notifiedPatientIds = new Set<string>();
      for (const appt of draft.appointments) {
        if (
          appt.doctorId === doc.doctorId &&
          appt.appointmentDate === todayStr &&
          appt.attendanceStatus === 'upcoming'
        ) {
          appt.arrivalStatus = 'emergency_delayed';
          if (!notifiedPatientIds.has(appt.patientId)) {
            notifiedPatientIds.add(appt.patientId);
            draft.notifications.unshift({
              id: `NOTIF-${Date.now()}-EMG-PAT-${appt.patientId}`,
              targetRole: 'patient',
              targetId: appt.patientId,
              title: 'Hospital Wait Notice: Doctor Attending Emergency Case',
              message: `Staff Notice (${hosp?.hospitalName || 'Hospital'}): ${doc.fullName} is attending an urgent emergency patient first. Your appointment (${appt.appointmentTime}) remains confirmed — please wait patiently.`,
              priority: 'urgent',
              createdAt: new Date().toISOString(),
              read: false,
            });
          }
        }
      }
    });

    res.status(201).json({
      emergency: newEmergency,
      snapshot: adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : buildDoctorScopedSnapshot(updated, authedDocId!),
    });
  });

  app.post('/api/emergencies/:id/call-attender', (req, res) => {
    const authedDocId = resolveDoctorFromRequest(req);
    const adminId = resolveAdminFromRequest(req);
    if (!authedDocId && !adminId) {
      return res.status(401).json({ error: 'Doctor or Admin sign-in required.' });
    }

    const { id } = req.params;
    const current = store.getSnapshot();
    const em = (current.emergencyCases || []).find((e) => e.emergencyId === id);
    if (!em) return res.status(404).json({ error: 'Emergency case not found.' });

    const doc = authedDocId ? current.doctors.find((d) => d.doctorId === authedDocId) : undefined;
    if (adminId && em.ownerAdminId !== adminId) {
      return res.status(403).json({ error: 'Access denied: Emergency belongs to another Admin workspace.' });
    }
    if (doc && doc.hospitalId !== em.hospitalId && doc.doctorId !== em.doctorId) {
      return res.status(403).json({ error: 'Access denied: Emergency belongs to another hospital.' });
    }

    const updated = store.commit((draft) => {
      const target = (draft.emergencyCases || []).find((e) => e.emergencyId === id)!;
      target.attenderNotifiedByCall = true;
      target.attenderCalledAt = new Date().toISOString();
      draft.notifications.unshift({
        id: `NOTIF-${Date.now()}-ATT`,
        targetRole: 'admin',
        targetId: target.ownerAdminId || 'ADM-01',
        title: `Hospital Attender Called (${target.emergencyId})`,
        message: `${doc?.fullName || 'Doctor'} initiated a phone call to ${target.attenderName || 'Hospital Attender'} (${target.attenderPhone || 'Desk'}) for emergency triage (${target.patientName}).`,
        priority: 'high',
        createdAt: new Date().toISOString(),
        read: false,
      });
    });

    res.json({
      telHref: sanitizePhoneForTel(em.attenderPhone),
      snapshot: adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : buildDoctorScopedSnapshot(updated, authedDocId!),
    });
  });

  app.post('/api/emergencies/:id/staff-wait-notice', (req, res) => {
    const authedDocId = resolveDoctorFromRequest(req);
    const adminId = resolveAdminFromRequest(req);
    if (!authedDocId && !adminId) {
      return res.status(401).json({ error: 'Admin or Doctor sign-in required to send staff wait notices.' });
    }

    const { id } = req.params;
    const { customMessage } = req.body as { customMessage?: string };
    const current = store.getSnapshot();
    const em = (current.emergencyCases || []).find((e) => e.emergencyId === id);
    if (!em) return res.status(404).json({ error: 'Emergency case not found.' });

    const callerDoc = authedDocId ? current.doctors.find((d) => d.doctorId === authedDocId) : undefined;
    if (adminId && em.ownerAdminId !== adminId) {
      return res.status(403).json({ error: 'Access denied: Emergency belongs to another Admin workspace.' });
    }
    if (callerDoc && callerDoc.hospitalId !== em.hospitalId && callerDoc.doctorId !== em.doctorId) {
      return res.status(403).json({ error: 'Access denied: Emergency belongs to another hospital.' });
    }

    const hosp = current.hospitals.find((h) => h.hospitalId === em.hospitalId);
    const doc = current.doctors.find((d) => d.doctorId === em.doctorId);
    const todayStr = new Date().toISOString().slice(0, 10);
    const waitNotice =
      typeof customMessage === 'string' && customMessage.trim().length > 0
        ? customMessage.trim().slice(0, 320)
        : `Staff Notice (${hosp?.hospitalName || 'Hospital'}): ${doc?.fullName || 'Your doctor'} is attending a critical emergency case first. Please wait in the lounge — your appointment remains confirmed.`;

    const updated = store.commit((draft) => {
      const target = (draft.emergencyCases || []).find((e) => e.emergencyId === id)!;
      target.staffWaitNoticeSentAt = new Date().toISOString();
      const notified = new Set<string>();
      for (const appt of draft.appointments) {
        if (
          appt.doctorId === target.doctorId &&
          appt.appointmentDate === todayStr &&
          appt.attendanceStatus === 'upcoming'
        ) {
          appt.arrivalStatus = 'emergency_delayed';
          if (!notified.has(appt.patientId)) {
            notified.add(appt.patientId);
            draft.notifications.unshift({
              id: `NOTIF-${Date.now()}-STAFF-${appt.patientId}`,
              targetRole: 'patient',
              targetId: appt.patientId,
              title: 'Hospital Staff Wait Notice: Emergency Priority',
              message: waitNotice,
              priority: 'urgent',
              createdAt: new Date().toISOString(),
              read: false,
            });
          }
        }
      }
    });

    res.json(
      adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : buildDoctorScopedSnapshot(updated, authedDocId!)
    );
  });

  app.post('/api/emergencies/:id/assist', (req, res) => {
    const authedDocId = requireDoctorAuth(req, res);
    if (!authedDocId) return;

    const { id } = req.params;
    const current = store.getSnapshot();
    const em = (current.emergencyCases || []).find((e) => e.emergencyId === id);
    if (!em) return res.status(404).json({ error: 'Emergency case not found.' });

    const colleague = current.doctors.find((d) => d.doctorId === authedDocId);
    if (!colleague || colleague.hospitalId !== em.hospitalId) {
      return res.status(403).json({
        error: 'Access denied: Only same-hospital colleague doctors can accept emergency backup.',
      });
    }

    const updated = store.commit((draft) => {
      const target = (draft.emergencyCases || []).find((e) => e.emergencyId === id)!;
      if (!Array.isArray(target.notifiedBackupDoctors)) target.notifiedBackupDoctors = [];
      const existing = target.notifiedBackupDoctors.find((b) => b.doctorId === authedDocId);
      if (existing) {
        existing.acceptedToAssist = true;
        existing.acceptedAt = new Date().toISOString();
      } else {
        target.notifiedBackupDoctors.push({
          doctorId: colleague.doctorId,
          fullName: colleague.fullName,
          specialization: colleague.specialization,
          isFreeNow: true,
          acceptedToAssist: true,
          acceptedAt: new Date().toISOString(),
        });
      }
      target.status = target.status === 'waiting_triage' ? 'in_treatment' : target.status;

      draft.notifications.unshift(
        {
          id: `NOTIF-${Date.now()}-ASST-DOC`,
          targetRole: 'doctor',
          targetId: target.doctorId,
          title: 'Same-Specialty Doctor Assisting Emergency',
          message: `${colleague.fullName} (${colleague.specialization}) accepted your emergency backup request for ${target.patientName}.`,
          priority: 'urgent',
          createdAt: new Date().toISOString(),
          read: false,
        },
        {
          id: `NOTIF-${Date.now()}-ASST-ADM`,
          targetRole: 'admin',
          targetId: target.ownerAdminId || 'ADM-01',
          title: 'Same-Specialty Backup Doctor Assigned',
          message: `${colleague.fullName} is assisting ${target.emergencyId} (${target.patientName}).`,
          priority: 'high',
          createdAt: new Date().toISOString(),
          read: false,
        }
      );
    });

    res.json(buildDoctorScopedSnapshot(updated, authedDocId));
  });

  app.patch('/api/emergencies/:id/status', (req, res) => {
    const authedDocId = resolveDoctorFromRequest(req);
    const adminId = resolveAdminFromRequest(req);
    if (!authedDocId && !adminId) {
      return res.status(401).json({ error: 'Doctor or Admin sign-in required.' });
    }

    const { id } = req.params;
    const { status } = req.body as { status?: EmergencyStatus };
    if (status !== 'waiting_triage' && status !== 'in_treatment' && status !== 'resolved') {
      return res.status(400).json({ error: 'Status must be waiting_triage, in_treatment, or resolved.' });
    }

    const current = store.getSnapshot();
    const em = (current.emergencyCases || []).find((e) => e.emergencyId === id);
    if (!em) return res.status(404).json({ error: 'Emergency case not found.' });

    const callerDoc = authedDocId ? current.doctors.find((d) => d.doctorId === authedDocId) : undefined;
    if (adminId && em.ownerAdminId !== adminId) {
      return res.status(403).json({ error: 'Access denied: Emergency belongs to another Admin workspace.' });
    }
    if (callerDoc && callerDoc.hospitalId !== em.hospitalId && callerDoc.doctorId !== em.doctorId) {
      return res.status(403).json({ error: 'Access denied: Emergency belongs to another hospital.' });
    }

    const updated = store.commit((draft) => {
      const target = (draft.emergencyCases || []).find((e) => e.emergencyId === id)!;
      target.status = status;
      if (status === 'resolved') {
        target.resolvedAt = new Date().toISOString();
        const stillActiveForDoctor = (draft.emergencyCases || []).some(
          (e) => e.doctorId === target.doctorId && e.status !== 'resolved'
        );
        if (!stillActiveForDoctor) {
          const notified = new Set<string>();
          for (const appt of draft.appointments) {
            if (
              appt.doctorId === target.doctorId &&
              appt.attendanceStatus === 'upcoming' &&
              appt.arrivalStatus === 'emergency_delayed'
            ) {
              appt.arrivalStatus = 'pending';
              if (!notified.has(appt.patientId)) {
                notified.add(appt.patientId);
                draft.notifications.unshift({
                  id: `NOTIF-${Date.now()}-RES-${appt.patientId}`,
                  targetRole: 'patient',
                  targetId: appt.patientId,
                  title: 'Consultations Resuming Normally',
                  message: `Emergency priority treatment is complete. Your consultation (${appt.appointmentDate} ${appt.appointmentTime}) is proceeding now.`,
                  priority: 'normal',
                  createdAt: new Date().toISOString(),
                  read: false,
                });
              }
            }
          }
        }
      }
    });

    res.json(
      adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : buildDoctorScopedSnapshot(updated, authedDocId!)
    );
  });

  // Smart Scheduling Simulator Endpoint (Strictly Admin-authenticated & scoped to owning Admin's doctors)
  app.post('/api/simulations/schedule', (req, res) => {
    const adminId = requireAdminAuth(req, res);
    if (!adminId) return;
    const simReq = req.body as SimulationRequest;
    if (!simReq.doctorId || !simReq.date) {
      return res.status(400).json({ error: 'Doctor and date are required to run a scheduling simulation.' });
    }
    const snapshot = store.getSnapshot();
    const doc = snapshot.doctors.find((d) => d.doctorId === simReq.doctorId);
    if (!doc) return res.status(404).json({ error: 'Doctor not found.' });
    if (doc.ownerAdminId !== adminId) {
      return res.status(403).json({
        error: 'Access denied: Cannot run simulations on a doctor owned by another Admin workspace.',
      });
    }
    const result = runScheduleSimulation(buildAdminScopedSnapshot(snapshot, adminId), simReq);
    res.json(result);
  });

  // Mark notification read (strictly authenticated and scoped to target owner)
  app.patch('/api/notifications/:id/read', (req, res) => {
    const { id } = req.params;
    const current = store.getSnapshot();
    const target = current.notifications.find((item) => item.id === id);
    const adminId = resolveAdminFromRequest(req);
    const authedDocId = resolveDoctorFromRequest(req);
    const authedPatientId = resolvePatientFromRequest(req);

    if (!adminId && !authedDocId && !authedPatientId) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!target) {
      return res.status(404).json({ error: 'Notification not found.' });
    }

    if (target.targetRole === 'admin') {
      if (!adminId) return res.status(401).json({ error: 'Admin sign-in required.' });
      if (target.targetId !== adminId) {
        return res.status(403).json({ error: 'Access denied: Notification belongs to another Admin.' });
      }
    } else if (target.targetRole === 'doctor') {
      if (!authedDocId) return res.status(401).json({ error: 'Doctor sign-in required.' });
      if (target.targetId !== authedDocId) {
        return res.status(403).json({ error: 'Access denied: Notification belongs to another Doctor.' });
      }
    } else if (target.targetRole === 'patient') {
      if (!authedPatientId) return res.status(401).json({ error: 'Patient sign-in required.' });
      if (target.targetId !== authedPatientId) {
        return res.status(403).json({ error: 'Access denied: Notification belongs to another Patient.' });
      }
    }

    const updated = store.commit((draft) => {
      const n = draft.notifications.find((item) => item.id === id);
      if (n) n.read = true;
    });
    res.json(
      adminId
        ? buildAdminScopedSnapshot(updated, adminId)
        : authedDocId
        ? buildDoctorScopedSnapshot(updated, authedDocId)
        : buildPatientScopedSnapshot(updated, authedPatientId!)
    );
  });

  // Server-Side Gemini API Symptom-to-Specialty Recommendation (Unrestricted Real-World Specialties + Resilient Retry/Fallback)
  app.post('/api/ai/recommend-specialty', async (req, res) => {
    const { description, language = 'en' } = req.body as { description?: string; language?: string };
    if (!description || !description.trim()) {
      return res.status(400).json({ error: 'Please describe your health concern before requesting a suggestion.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'Gemini AI service is not configured yet. Ensure GEMINI_API_KEY is set in AI Studio Settings > Secrets, or choose a medical specialty directly below.',
      });
    }

    const languageLabel =
      language === 'te' ? 'Telugu (te)' : language === 'hi' ? 'Hindi (hi)' : 'English (en)';

    const currentSnapshot = store.getSnapshot();
    const availableClinicSpecialties = Array.from(
      new Set(
        currentSnapshot.doctors
          .filter((d) => d.profileStatus === 'approved')
          .map((d) => d.specialization)
      )
    );

    const systemInstruction = `You are an expert clinical triage & healthcare navigation assistant for MediConnect AI.
Your job is to understand ANY health concern, symptom, condition, injury, chronic issue, mental health concern, or age-specific problem in plain language (including English, Telugu, Hindi, or mixed descriptions) and recommend the MOST ACCURATE real-world medical specialist.

UNRESTRICTED SPECIALIST COVERAGE:
- You are NOT limited to a small fixed list of example specialties. Predict the exact, medically appropriate specialist for ANY problem worldwide—such as:
  Cardiologist, Pulmonologist, Gastroenterologist, Hepatologist, Endocrinologist, Nephrologist, Urologist, Neurologist, Neurosurgeon, Psychiatrist, Psychologist, Dermatologist, Ophthalmologist, ENT Specialist, Dentist / Dental Specialist, Orthopedist, Rheumatologist, Hematologist, Oncologist, Gynecologist, Obstetrician, Pediatrician, Neonatologist, Geriatrician, Allergist / Immunologist, Infectious Disease Specialist, General Surgeon, Vascular Surgeon, Plastic & Reconstructive Surgeon, Physiotherapist, Dietitian / Nutritionist, Pain Management Specialist, Sleep Medicine Specialist, General Physician, Emergency Medicine Specialist, or any other recognized medical specialty.
- Keep "suggestedSpecialty" as a clear, concise English specialist title (e.g., "Gastroenterologist", "Endocrinologist", "Pulmonologist", "Cardiologist") so filters work cleanly.
- In "relatedSpecialties", provide 1 to 3 helpful allied or alternative specialties—if an exact match exists in the currently registered local clinic specialties (${availableClinicSpecialties.join(', ') || 'General Physician'}), include the closest relevant local specialty (such as "General Physician" for initial evaluation when a sub-specialty is not locally listed) so the patient is never left without care options.
- In "evaluationFocus", briefly note in 1 plain sentence what that specialist typically evaluates during a visit.

CRITICAL SAFETY RULES:
1. NEVER provide a medical diagnosis, confirm any disease, prescribe medicines, or recommend treatments.
2. Frame all output as general healthcare navigation guidance to help choose the right specialist.
3. If the description mentions emergency red flags (e.g., chest pain/pressure, severe trouble breathing, sudden weakness/facial drooping/slurred speech, uncontrolled bleeding, severe allergic swelling, fainting/unconsciousness, suicidal distress, severe trauma), set "urgentEvaluationNeeded" to true and clearly advise immediate emergency hospital care rather than routine waiting.
4. Only set "confidenceIndicator" to "Needs Clarification" if the input is genuinely empty of clinical clues (e.g., a single unclear word like "unwell"), and include a helpful "clarificationPrompt".
5. Write "shortExplanation", "evaluationFocus", "safetyMessage", and "clarificationPrompt" in warm, clear, elderly-friendly ${languageLabel}, while keeping "suggestedSpecialty" and "relatedSpecialties" as clean English specialty names.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        enteredDescription: { type: Type.STRING },
        suggestedSpecialty: { type: Type.STRING },
        relatedSpecialties: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        shortExplanation: { type: Type.STRING },
        evaluationFocus: { type: Type.STRING },
        confidenceIndicator: {
          type: Type.STRING,
          enum: ['High', 'Moderate', 'Needs Clarification'],
        },
        safetyMessage: { type: Type.STRING },
        urgentEvaluationNeeded: { type: Type.BOOLEAN },
        clarificationPrompt: { type: Type.STRING },
      },
      required: [
        'enteredDescription',
        'suggestedSpecialty',
        'relatedSpecialties',
        'shortExplanation',
        'evaluationFocus',
        'confidenceIndicator',
        'safetyMessage',
        'urgentEvaluationNeeded',
      ],
    };

    const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'] as const;
    let lastErr: unknown = null;
    let modelResponseText: string | undefined;
    let modelUsed = 'gemini-4-hydrogen';

    for (const modelName of modelsToTry) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          if (attempt > 0) {
            await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
          }
          const response = await ai.models.generateContent({
            model: modelName,
            contents: `Patient health concern: "${description.trim()}"\nPreferred explanation language: ${languageLabel}`,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
            },
          });
          modelResponseText = response.text;
          modelUsed = modelName;
          break;
        } catch (err: unknown) {
          lastErr = err;
          const errStr = err instanceof Error ? err.message : String(err);
          const isTransient =
            errStr.includes('503') ||
            errStr.includes('UNAVAILABLE') ||
            errStr.includes('429') ||
            errStr.includes('RESOURCE_EXHAUSTED') ||
            errStr.includes('ECONNRESET') ||
            errStr.includes('fetch');
          if (!isTransient) {
            break;
          }
        }
      }
      if (modelResponseText) break;
    }

    if (!modelResponseText) {
      const rawMsg = lastErr instanceof Error ? lastErr.message : 'Unexpected Gemini API error.';
      console.error('Gemini API error:', lastErr);
      const isAuthIssue =
        rawMsg.includes('API_KEY_INVALID') ||
        rawMsg.includes('PERMISSION_DENIED') ||
        rawMsg.includes('403') ||
        rawMsg.includes('400');
      const statusCode = isAuthIssue ? 503 : 502;
      return res.status(statusCode).json({
        error: isAuthIssue
          ? 'Gemini API key needs attention in AI Studio Settings > Secrets. Please verify the key and try again.'
          : 'AI service is temporarily busy. Please try again in a moment or select a medical specialty below.',
      });
    }

    try {
      const parsed = JSON.parse(modelResponseText.trim()) as Omit<
        SpecialtyRecommendation,
        'source' | 'modelUsed'
      >;
      const suggestedSpecialty = (parsed.suggestedSpecialty || 'General Physician').trim();
      const relatedSpecialties = Array.isArray(parsed.relatedSpecialties)
        ? parsed.relatedSpecialties
            .map((s) => (typeof s === 'string' ? s.trim() : ''))
            .filter((s) => s.length > 0 && s.toLowerCase() !== suggestedSpecialty.toLowerCase())
            .slice(0, 3)
        : [];

      const result: SpecialtyRecommendation = {
        enteredDescription: parsed.enteredDescription || description.trim(),
        suggestedSpecialty,
        relatedSpecialties,
        shortExplanation:
          parsed.shortExplanation ||
          'A qualified specialist can evaluate your symptoms during an in-person consultation.',
        evaluationFocus: parsed.evaluationFocus || '',
        confidenceIndicator: parsed.confidenceIndicator || 'Moderate',
        safetyMessage:
          parsed.safetyMessage ||
          'This AI suggestion is for healthcare navigation only and is not a medical diagnosis.',
        urgentEvaluationNeeded: Boolean(parsed.urgentEvaluationNeeded),
        clarificationPrompt: parsed.clarificationPrompt || '',
        modelUsed,
        source: 'gemini_ai',
      };

      res.json(result);
    } catch (parseErr: unknown) {
      console.error('Gemini JSON parse error:', parseErr, modelResponseText);
      res.status(502).json({
        error: 'AI returned an unreadable response. Please retry your symptom description.',
      });
    }
  });

  // Guarantee /api/* never falls through to Vite/SPA HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: unknown, req: Request, res: Response, next: express.NextFunction) => {
    if (req.path.startsWith('/api/')) {
      const msg = err instanceof Error ? err.message : 'Unexpected server error.';
      return res.status(500).json({ error: msg });
    }
    next(err);
  });

  // Vite middleware in development, static serve in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MediConnect AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
