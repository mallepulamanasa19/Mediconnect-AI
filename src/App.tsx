/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { AdminPortal } from './components/AdminPortal.tsx';
import { DoctorPortal } from './components/DoctorPortal.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { PatientPortal } from './components/PatientPortal.tsx';
import { ToastStack } from './components/SharedUI.tsx';
import { MediConnectProvider, useMediConnect } from './context/MediConnectContext.tsx';

const PortalRouter: React.FC = () => {
  const { activePortal, loading, toasts, dismissToast } = useMediConnect();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0F7FF] flex flex-col items-center justify-center p-6 text-[#0F2942]">
        <div className="w-12 h-12 rounded-2xl border-4 border-[#0284C7] border-t-transparent animate-spin mb-4" />
        <p className="font-display font-bold text-lg">Loading MediConnect AI...</p>
        <p className="text-sm text-slate-600 mt-1">Synchronizing portals and clinical schedules</p>
      </div>
    );
  }

  return (
    <>
      {activePortal === 'home' && <LandingPage />}
      {activePortal === 'admin' && <AdminPortal />}
      {activePortal === 'doctor' && <DoctorPortal />}
      {activePortal === 'patient' && <PatientPortal />}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};

export default function App() {
  return (
    <MediConnectProvider>
      <PortalRouter />
    </MediConnectProvider>
  );
}
