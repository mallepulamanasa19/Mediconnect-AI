import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  MapPin,
  Navigation,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import type { Doctor, Hospital } from '../types.ts';
import type { ToastMessage } from '../context/MediConnectContext.tsx';

export const MediConnectLogo: React.FC<{ size?: 'sm' | 'md' | 'lg'; light?: boolean }> = ({
  size = 'md',
  light = false,
}) => {
  const dims = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  return (
    <div className="flex items-center gap-3 shrink-0">
      <div
        className={`${dims} rounded-xl bg-gradient-to-br from-[#0284C7] to-[#0D9488] flex items-center justify-center shadow-sm shrink-0`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 32 32" className="w-6 h-6 text-white" fill="none">
          <path
            d="M16 5v22M5 16h22"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="16" cy="16" r="11" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
        </svg>
      </div>
      <span
        className={`font-display font-bold tracking-tight whitespace-nowrap ${
          size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-xl'
        } ${light ? 'text-white' : 'text-[#0F2942]'}`}
      >
        MediConnect AI
      </span>
    </div>
  );
};

export const DoctorAvatar: React.FC<{
  doctor: Pick<Doctor, 'fullName' | 'photograph' | 'specialization'>;
  size?: 'sm' | 'md' | 'lg';
}> = ({ doctor, size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClass =
    size === 'sm' ? 'w-11 h-11 text-sm' : size === 'lg' ? 'w-24 h-24 text-2xl' : 'w-16 h-16 text-lg';

  const initials = doctor.fullName
    .replace(/^Dr\.?\s*/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (doctor.photograph && !imgFailed) {
    return (
      <img
        src={doctor.photograph}
        alt={doctor.fullName}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-2xl object-cover border border-[#D4E4F4] bg-[#E4F0FC] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-2xl bg-gradient-to-br from-[#E4F0FC] to-[#CCFBF1] border border-[#BFD9F2] flex items-center justify-center font-display font-bold text-[#0F2942] shrink-0`}
      aria-label={doctor.fullName}
    >
      {initials || 'DR'}
    </div>
  );
};

export const ToastStack: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] no-print"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const tone =
          t.type === 'success'
            ? 'border-emerald-200 bg-white text-[#0F2942]'
            : t.type === 'error'
            ? 'border-rose-200 bg-white text-[#0F2942]'
            : t.type === 'warning'
            ? 'border-amber-200 bg-white text-[#0F2942]'
            : 'border-[#BFD9F2] bg-white text-[#0F2942]';

        const Icon =
          t.type === 'success'
            ? CheckCircle2
            : t.type === 'error'
            ? XCircle
            : t.type === 'warning'
            ? AlertTriangle
            : Info;

        const iconColor =
          t.type === 'success'
            ? 'text-emerald-600'
            : t.type === 'error'
            ? 'text-rose-600'
            : t.type === 'warning'
            ? 'text-amber-600'
            : 'text-[#0284C7]';

        return (
          <div
            key={t.id}
            className={`rounded-2xl border ${tone} shadow-lg px-4 py-3.5 flex items-start gap-3 transition-all duration-200`}
          >
            <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#0F2942]">{t.title}</p>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{t.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Close notification"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const HospitalLocationModal: React.FC<{
  hospital: Hospital | null;
  doctorsAtHospital?: Doctor[];
  onClose: () => void;
}> = ({ hospital, doctorsAtHospital = [], onClose }) => {
  if (!hospital) return null;

  const destinationQuery =
    hospital.latitude && hospital.longitude
      ? `${hospital.latitude},${hospital.longitude}`
      : encodeURIComponent(hospital.fullAddress);

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${destinationQuery}`;
  const mapsSearchUrl =
    hospital.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${destinationQuery}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2942]/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Location for ${hospital.hospitalName}`}
    >
      <div className="bg-white rounded-3xl border border-[#D4E4F4] shadow-xl max-w-2xl w-full overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#E4F0FC]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#E4F0FC] text-[#0284C7] flex items-center justify-center shrink-0">
              <MapPin className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-lg text-[#0F2942] truncate">
                {hospital.hospitalName}
              </h3>
              <p className="text-sm text-slate-600">
                {hospital.hospitalType} · {hospital.town}, {hospital.district}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-[#F0F7FF] hover:text-[#0F2942]"
            aria-label="Close hospital location dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Interactive Map Pin Card */}
          <div className="rounded-2xl border border-[#D4E4F4] bg-gradient-to-br from-[#F0F7FF] via-[#E4F0FC] to-[#CCFBF1]/40 p-5 relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#0284C7]">Hospital Location Pin</p>
                <p className="text-base font-semibold text-[#0F2942] leading-snug">
                  {hospital.fullAddress}
                </p>
                <p className="text-sm text-slate-600">
                  State: {hospital.state} · District: {hospital.district} · Town: {hospital.town}
                  {hospital.village ? ` · Village: ${hospital.village}` : ''} · PIN: {hospital.postalCode}
                </p>
                {hospital.latitude && hospital.longitude && (
                  <p className="text-xs font-mono-tabular text-slate-500 pt-1">
                    Coordinates: {hospital.latitude.toFixed(4)}° N, {hospital.longitude.toFixed(4)}° E
                  </p>
                )}
              </div>
              <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-white border border-[#D4E4F4] shadow-sm shrink-0">
                <MapPin className="w-8 h-8 text-[#0D9488]" />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-sm transition-colors whitespace-nowrap"
              >
                <Navigation className="w-4 h-4" />
                Get Directions in Google Maps
              </a>
              <a
                href={mapsSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-[#F8FBFF] text-[#0F2942] border border-[#BFD9F2] font-semibold text-sm transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4" />
                Open Map Location
              </a>
            </div>
          </div>

          {doctorsAtHospital.length > 0 && (
            <div>
              <h4 className="font-display font-semibold text-sm text-[#0F2942] mb-2.5">
                Approved Specialists Practicing Here ({doctorsAtHospital.length})
              </h4>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {doctorsAtHospital.map((doc) => (
                  <div
                    key={doc.doctorId}
                    className="flex items-center gap-3 p-3 rounded-xl border border-[#E4F0FC] bg-[#F8FBFF]"
                  >
                    <DoctorAvatar doctor={doc} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F2942] truncate">{doc.fullName}</p>
                      <p className="text-xs text-slate-600 truncate">
                        {doc.specialization} · {doc.consultationTimings}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0" />
            Demo healthcare facility information for educational demonstration. Directions open in Google Maps.
          </p>
        </div>
      </div>
    </div>
  );
};
