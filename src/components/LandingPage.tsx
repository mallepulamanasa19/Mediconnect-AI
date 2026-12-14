import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Globe,
  Mic,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useMediConnect } from '../context/MediConnectContext.tsx';
import { LANGUAGE_META, PATIENT_COPY } from '../i18n/translations.ts';
import type { LanguageCode } from '../types.ts';
import { MediConnectLogo } from './SharedUI.tsx';

type FooterTopic = 'about' | 'features' | 'contact' | 'privacy' | null;

export const LandingPage: React.FC = () => {
  const { data, language, setLanguage, setActivePortal } = useMediConnect();
  const [footerModal, setFooterModal] = useState<FooterTopic>(null);

  const copy = PATIENT_COPY[language];
  const approvedDoctorsCount =
    data?.publicStats?.approvedDoctorsCount ??
    data?.doctors.filter((d) => d.profileStatus === 'approved').length ??
    10;
  const activeHospitalsCount =
    data?.publicStats?.activeHospitalsCount ??
    data?.hospitals.filter((h) => h.status === 'active').length ??
    5;
  const totalAppointmentsCount =
    data?.publicStats?.totalAppointmentsCount ?? data?.appointments.length ?? 16;

  return (
    <div className="min-h-screen flex flex-col bg-[#F0F7FF] text-[#0F2942]">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#D4E4F4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-6">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <MediConnectLogo />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#portals"
              className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0"
            >
              Portals
            </a>
            <a
              href="#capabilities"
              className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0"
            >
              AI Navigation
            </a>
            <a
              href="#capabilities"
              className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0"
            >
              MediVoice
            </a>
            <a
              href="#capabilities"
              className="hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0"
            >
              PS-15 Scheduling
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <label htmlFor="landing-lang" className="sr-only">
              Select Language
            </label>
            <div className="flex items-center gap-1.5 bg-[#F0F7FF] border border-[#BFD9F2] rounded-xl px-2.5 py-1.5">
              <Globe className="w-4 h-4 text-[#0284C7] shrink-0" />
              <select
                id="landing-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="bg-transparent text-sm font-semibold text-[#0F2942] focus:outline-none cursor-pointer"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between bg-white rounded-3xl border border-[#D4E4F4] p-7 sm:p-10 shadow-sm">
              <div className="space-y-5">
                <p className="text-sm font-semibold text-[#0D9488] tracking-wide">
                  PS-15 Smart Healthcare Scheduling & No-Show Prevention Prototype
                </p>
                <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#0F2942] leading-[1.12] tracking-tight">
                  Right Doctor. Right Location. Right Time.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                  MediConnect AI connects administrators, doctors, and patients in one synchronized
                  healthcare platform—pairing multilingual voice assistance and AI specialty
                  guidance with PS-15 no-show risk analytics and smart slot scheduling.
                </p>
              </div>

              <div className="pt-8 space-y-6">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setActivePortal('patient')}
                    className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-display font-bold text-base shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Open Patient Guided Portal
                    <ArrowRight className="w-5 h-5" />
                  </button>
                  <a
                    href="#portals"
                    className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-[#F0F7FF] hover:bg-[#E4F0FC] text-[#0F2942] border border-[#BFD9F2] font-semibold text-base transition-colors whitespace-nowrap"
                  >
                    Choose Role Portal
                  </a>
                </div>

                {/* Live synchronized snapshot figures */}
                <div className="grid grid-cols-3 gap-4 pt-5 border-t border-[#E4F0FC]">
                  <div>
                    <p className="text-2xl sm:text-3xl font-display font-bold text-[#0F2942] tabular-nums">
                      {approvedDoctorsCount}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600">Approved Demo Doctors</p>
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-display font-bold text-[#0D9488] tabular-nums">
                      {activeHospitalsCount}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600">Active AP Clinics</p>
                  </div>
                  <div>
                    <p className="text-2xl sm:text-3xl font-display font-bold text-[#0284C7] tabular-nums">
                      {totalAppointmentsCount}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600">Synced Appointments</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl border border-[#D4E4F4] bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="relative flex-1 min-h-[280px] bg-[#E4F0FC]">
                <img
                  src="/src/assets/images/hero_mediconnect_clinic_1796790501152.jpg"
                  alt="Modern sunlit healthcare clinic reception with welcoming staff and patients"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F2942]/85 via-[#0F2942]/40 to-transparent p-6 text-white">
                  <p className="text-xs font-medium text-[#7DD3FC]">
                    Unified Real-Time Healthcare Database
                  </p>
                  <p className="font-display font-semibold text-lg mt-1 leading-snug">
                    Admin approvals, doctor slots, and patient bookings update simultaneously across
                    every portal.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three Oversized Portal Launch Cards */}
        <section id="portals" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="mb-8">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0F2942]">
              Select Your Portal
            </h2>
            <p className="text-slate-600 mt-1.5 text-base">
              Choose a role below to explore the live synchronized healthcare system.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {/* 1. Admin */}
            <button
              type="button"
              onClick={() => setActivePortal('admin')}
              className="group text-left bg-white hover:bg-[#F8FBFF] rounded-3xl border border-[#D4E4F4] hover:border-[#0284C7] p-7 sm:p-8 shadow-sm transition-all duration-200 flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="w-16 h-16 rounded-2xl bg-[#0F2942] text-white flex items-center justify-center mb-6 group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-8 h-8" />
                </div>
                <h3 className="font-display font-bold text-2xl text-[#0F2942]">Admin</h3>
                <p className="text-base text-slate-600 mt-2 leading-relaxed">
                  Manage the healthcare platform—verify doctor credentials, manage hospitals, monitor
                  PS-15 no-show risk, and simulate daily schedules.
                </p>
                <p className="text-xs text-slate-500 mt-4">
                  9 Management Modules · Live Analytics · Smart Simulator
                </p>
              </div>
              <div className="mt-7 inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#E4F0FC] group-hover:bg-[#0F2942] text-[#0F2942] group-hover:text-white font-semibold text-base transition-colors w-full justify-between">
                <span>Enter Admin Portal</span>
                <ArrowRight className="w-5 h-5" />
              </div>
            </button>

            {/* 2. Doctor */}
            <button
              type="button"
              onClick={() => setActivePortal('doctor')}
              className="group text-left bg-white hover:bg-[#F8FBFF] rounded-3xl border border-[#D4E4F4] hover:border-[#0D9488] p-7 sm:p-8 shadow-sm transition-all duration-200 flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="w-16 h-16 rounded-2xl bg-[#0D9488] text-white flex items-center justify-center mb-6 group-hover:scale-105 transition-transform">
                  <Stethoscope className="w-8 h-8" />
                </div>
                <h3 className="font-display font-bold text-2xl text-[#0F2942]">Doctor</h3>
                <p className="text-base text-slate-600 mt-2 leading-relaxed">
                  Manage doctor profiles and appointments—submit qualifications, update hospital
                  timings, generate slots, and track patient attendance.
                </p>
                <p className="text-xs text-slate-500 mt-4">
                  Registration · Slot Generator · Live Patient Bookings
                </p>
              </div>
              <div className="mt-7 inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#CCFBF1]/70 group-hover:bg-[#0D9488] text-[#0F2942] group-hover:text-white font-semibold text-base transition-colors w-full justify-between">
                <span>Enter Doctor Portal</span>
                <ArrowRight className="w-5 h-5" />
              </div>
            </button>

            {/* 3. Patient */}
            <button
              type="button"
              onClick={() => setActivePortal('patient')}
              className="group text-left bg-gradient-to-br from-white to-[#E4F0FC]/60 hover:to-[#E4F0FC] rounded-3xl border-2 border-[#0284C7] p-7 sm:p-8 shadow-sm transition-all duration-200 flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="w-16 h-16 rounded-2xl bg-[#0284C7] text-white flex items-center justify-center mb-6 group-hover:scale-105 transition-transform">
                  <Users className="w-8 h-8" />
                </div>
                <h3 className="font-display font-bold text-2xl text-[#0F2942]">Patient</h3>
                <p className="text-base text-slate-600 mt-2 leading-relaxed">
                  Find doctors and book appointments—guided 5-step wizard with{' '}
                  {LANGUAGE_META[language].nativeLabel} voice assistance, AI specialty matching, and
                  Google Maps hospital directions.
                </p>
                <p className="text-xs text-[#0284C7] font-medium mt-4">
                  English · తెలుగు · हिन्दी · MediVoice Enabled
                </p>
              </div>
              <div className="mt-7 inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#0284C7] group-hover:bg-[#0369A1] text-white font-semibold text-base transition-colors w-full justify-between">
                <span>Enter Patient Portal</span>
                <ArrowRight className="w-5 h-5" />
              </div>
            </button>
          </div>
        </section>

        {/* Core Platform Capabilities */}
        <section id="capabilities" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-7">
              <div className="w-12 h-12 rounded-2xl bg-[#E4F0FC] text-[#0284C7] flex items-center justify-center mb-4">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-lg text-[#0F2942]">
                01. AI-Powered Healthcare Navigation
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Patients describe symptoms in everyday words or by voice. Gemini AI suggests an
                appropriate medical specialty with safety checks and emergency red-flag alerts—without
                making medical diagnoses.
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-7">
              <div className="w-12 h-12 rounded-2xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center mb-4">
                <Mic className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-lg text-[#0F2942]">
                02. MediVoice Multilingual Assistance
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Built for elderly and first-time visitors with English, Telugu, and Hindi labels,
                spoken step-by-step instructions, repeat-guidance controls, and a text fallback when
                browser microphones are unavailable.
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-[#D4E4F4] p-7">
              <div className="w-12 h-12 rounded-2xl bg-[#E4F0FC] text-[#0F2942] flex items-center justify-center mb-4">
                <CalendarClock className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-lg text-[#0F2942]">
                03. Smart Scheduling & PS-15 Prediction
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Computes transparent, simulated appointment no-show risk scores using non-sensitive
                scheduling history, prioritizes in-app reminders, prevents double booking, and
                simulates waiting-time improvements.
              </p>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-[#BFD9F2] bg-white px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <UserCheck className="w-5 h-5 text-[#0D9488] shrink-0" />
              <span>{copy.demoNotice}</span>
            </div>
            <span className="text-xs font-mono-tabular text-slate-500 whitespace-nowrap">
              {copy.tagline}
            </span>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="bg-white border-t border-[#D4E4F4] py-8 mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <MediConnectLogo size="sm" />
            <span className="text-xs text-slate-500">· Educational PS-15 Healthcare Prototype</span>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setFooterModal('about')}
              className="hover:text-[#0F2942] cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => setFooterModal('features')}
              className="hover:text-[#0F2942] cursor-pointer"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => setFooterModal('contact')}
              className="hover:text-[#0F2942] cursor-pointer"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => setFooterModal('privacy')}
              className="hover:text-[#0F2942] cursor-pointer"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>

      {/* Footer Info Modal */}
      {footerModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2942]/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-[#D4E4F4] shadow-xl max-w-lg w-full p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-xl text-[#0F2942] capitalize">
                {footerModal === 'privacy' ? 'Privacy & Medical Safety Policy' : footerModal}
              </h3>
              <button
                type="button"
                onClick={() => setFooterModal(null)}
                className="p-2 rounded-xl hover:bg-[#F0F7FF] text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {footerModal === 'about' && (
              <p className="text-sm text-slate-600 leading-relaxed">
                MediConnect AI is an educational full-stack healthcare scheduling prototype built
                around Problem Statement PS-15 (Appointment No-Show Prediction & Smart Scheduling).
                It demonstrates how Admin verification, Doctor slot publishing, and Patient guided
                booking operate over a single live database.
              </p>
            )}
            {footerModal === 'features' && (
              <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
                <li>Three interconnected portals (Admin, Doctor, Patient) with live SSE sync.</li>
                <li>Multilingual MediVoice guidance in English, Telugu, and Hindi.</li>
                <li>Server-side Gemini AI symptom-to-specialty routing with safety disclaimers.</li>
                <li>Doctor experience verification distinct from self-declared years.</li>
                <li>Simulated PS-15 no-show risk scoring and controlled schedule simulator.</li>
              </ul>
            )}
            {footerModal === 'contact' && (
              <div className="text-sm text-slate-600 space-y-2">
                <p>Prototype Demonstration Support — MediConnect AI Project Team</p>
                <p>Sample Region Coverage: Kurnool, Nandyal, Vijayawada, Guntur & Tirupati (Demo).</p>
                <p className="text-xs text-slate-500">
                  For medical emergencies, always contact your nearest emergency hospital or dial
                  108 / 112 immediately.
                </p>
              </div>
            )}
            {footerModal === 'privacy' && (
              <div className="text-sm text-slate-600 space-y-2 leading-relaxed">
                <p>
                  All doctors, hospitals, patients, and predictions in this prototype are fictional
                  demonstration records.
                </p>
                <p>
                  Voice recordings are processed transiently in your browser via the Web Speech API
                  and are not stored on our server. Geolocation is requested only when you click
                  “Use My Current Location”. No protected demographic attributes are used in no-show
                  risk estimates.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
