import React, { useState } from 'react';
import {
  Globe,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { LANGUAGE_META, PATIENT_COPY } from '../i18n/translations.ts';
import type { LanguageCode } from '../types.ts';

interface FloatingMediVoiceProps {
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  isListening: boolean;
  isSpeaking: boolean;
  speechRecognitionSupported: boolean;
  voiceError: string | null;
  lastSpokenText: string;
  pageReadText: string;
  onSpeakCommand: () => void;
  onStopListening: () => void;
  onRepeat: () => void;
  onReadPage: (text: string) => void;
  onStopVoice: () => void;
  onSubmitCommand: (text: string) => void;
}

export const FloatingMediVoice: React.FC<FloatingMediVoiceProps> = ({
  language,
  onChangeLanguage,
  isListening,
  isSpeaking,
  speechRecognitionSupported,
  voiceError,
  lastSpokenText,
  pageReadText,
  onSpeakCommand,
  onStopListening,
  onRepeat,
  onReadPage,
  onStopVoice,
  onSubmitCommand,
}) => {
  const [open, setOpen] = useState(false);
  const [typedInput, setTypedInput] = useState('');
  const copy = PATIENT_COPY[language].voiceControls;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedInput.trim()) return;
    onSubmitCommand(typedInput.trim());
    setTypedInput('');
  };

  return (
    <div className="fixed bottom-5 left-5 z-40 no-print">
      {open && (
        <div className="mb-3 w-[calc(100vw-2.5rem)] max-w-sm bg-white rounded-3xl border border-[#BFD9F2] shadow-2xl overflow-hidden">
          <div className="bg-[#0F2942] text-white px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0D9488] flex items-center justify-center">
                <Volume2 className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display font-bold text-sm">{copy.title}</p>
                <p className="text-xs text-[#BAE6FD]">{LANGUAGE_META[language].nativeLabel}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/10"
              aria-label="Minimize MediVoice assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3.5">
            <div className="rounded-2xl bg-[#F0F7FF] border border-[#D4E4F4] p-3.5 text-sm text-[#0F2942] leading-relaxed">
              {lastSpokenText}
            </div>

            {!speechRecognitionSupported && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {copy.unsupportedNotice}
              </p>
            )}

            {voiceError && (
              <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {voiceError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={isListening ? onStopListening : onSpeakCommand}
                className={`flex items-center justify-center gap-2 px-3 py-3 rounded-xl font-semibold text-sm transition-colors cursor-pointer ${
                  isListening
                    ? 'bg-rose-600 text-white'
                    : 'bg-[#0284C7] hover:bg-[#0369A1] text-white'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{isListening ? copy.listening : copy.speak}</span>
              </button>

              <button
                type="button"
                onClick={onRepeat}
                className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-[#E4F0FC] hover:bg-[#D4E4F4] text-[#0F2942] font-semibold text-sm transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{copy.repeat}</span>
              </button>

              <button
                type="button"
                onClick={() => onReadPage(pageReadText)}
                className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-[#CCFBF1] hover:bg-[#99F6E4] text-[#0F2942] font-semibold text-sm transition-colors cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>{copy.readPage}</span>
              </button>

              <button
                type="button"
                onClick={onStopVoice}
                disabled={!isSpeaking}
                className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-[#0F2942] font-semibold text-sm transition-colors cursor-pointer"
              >
                <Square className="w-4 h-4" />
                <span>{copy.stop}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Globe className="w-4 h-4 text-[#0284C7] shrink-0" />
              <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                {copy.changeLang}:
              </span>
              {(['en', 'te', 'hi'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLanguage(code)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    language === code
                      ? 'bg-[#0F2942] text-white'
                      : 'bg-[#F0F7FF] text-[#0F2942] hover:bg-[#E4F0FC]'
                  }`}
                >
                  {LANGUAGE_META[code].nativeLabel}
                </button>
              ))}
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-2 pt-1">
              <div className="relative flex-1">
                <MessageSquare className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={typedInput}
                  onChange={(e) => setTypedInput(e.target.value)}
                  placeholder={copy.typeFallbackPlaceholder}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#BFD9F2] bg-[#F8FBFF] text-sm focus:outline-none focus:border-[#0284C7]"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold cursor-pointer"
                aria-label={copy.sendText}
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating MediVoice Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-xl font-display font-bold text-base transition-transform hover:scale-[1.02] cursor-pointer ${
          isListening
            ? 'bg-rose-600 text-white'
            : 'bg-[#0D9488] hover:bg-[#0F766E] text-white'
        }`}
        aria-label="Open MediVoice Multilingual Assistant"
      >
        <Mic className="w-5 h-5" />
        <span>{isListening ? copy.listening : 'MediVoice'}</span>
      </button>
    </div>
  );
};
