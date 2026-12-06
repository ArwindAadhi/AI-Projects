import React, { useEffect, useState } from 'react';
import {
  Camera,
  Eye,
  HelpCircle,
  Info,
  Keyboard,
  Palette,
  RotateCcw,
  Settings,
  ShieldCheck,
  Trash2,
  User,
  Volume2,
} from 'lucide-react';
import type { AppTheme, Difficulty, PlayerProfile, PlayerSettings } from '../../types';
import { THEME_OPTIONS } from '../../styles/themes';
import { sanitizeDisplayName } from '../../utils/sanitize';

interface SettingsScreenProps {
  profile: PlayerProfile;
  settings: PlayerSettings;
  onUpdateProfile: (profile: PlayerProfile) => void;
  onUpdateSettings: (settings: PlayerSettings) => void;
  onResetStats: () => void;
  onReplayOnboarding?: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  profile,
  settings,
  onUpdateProfile,
  onUpdateSettings,
  onResetStats,
  onReplayOnboarding,
}) => {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        if (!navigator.mediaDevices?.enumerateDevices) return;
        const list = await navigator.mediaDevices.enumerateDevices();
        setDevices(list.filter((d) => d.kind === 'videoinput'));
      } catch {
        // Ignore
      }
    };
    void load();
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Settings &amp; Preferences
        </h1>
        <p className="text-sm text-slate-300">
          Customize your player profile, audio, accessibility, camera, and default rules.
        </p>
      </div>

      {/* Player Profile */}
      <section className="broadcast-card rounded-2xl p-5 space-y-4">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white uppercase tracking-wider">
          <User className="h-4 w-4 text-emerald-400" />
          Player Profile
        </h2>
        <div>
          <label htmlFor="displayNameInput" className="block text-xs font-semibold text-slate-300 mb-1.5">
            Display Name
          </label>
          <input
            id="displayNameInput"
            type="text"
            maxLength={24}
            value={profile.displayName}
            onChange={(e) =>
              onUpdateProfile({
                ...profile,
                displayName: e.target.value,
              })
            }
            onBlur={(e) =>
              onUpdateProfile({
                ...profile,
                displayName: sanitizeDisplayName(e.target.value, 'Striker'),
              })
            }
            className="w-full sm:w-80 rounded-xl bg-navy-950 px-4 py-2.5 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>
      </section>

      {/* Stadium Theme */}
      <section className="broadcast-card rounded-2xl p-5 space-y-4">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white uppercase tracking-wider">
          <Palette className="h-4 w-4 text-emerald-400" />
          Stadium Theme
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {THEME_OPTIONS.map((t) => {
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: t.id as AppTheme })}
                aria-pressed={active}
                className={`flex items-center justify-between rounded-xl px-4 py-3 text-left transition ${
                  active
                    ? 'bg-emerald-400/15 ring-2 ring-emerald-400'
                    : 'bg-white/5 ring-1 ring-white/10 hover:bg-white/10'
                }`}
              >
                <div>
                  <div className="text-sm font-bold text-white">{t.name}</div>
                  <div className="text-xs text-slate-400">{t.tagline}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  {t.swatches.map((hex, i) => (
                    <span
                      key={i}
                      className="h-4 w-4 rounded-full ring-1 ring-white/25"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Audio & Accessibility */}
      <section className="broadcast-card rounded-2xl p-5 space-y-4">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white uppercase tracking-wider">
          <Volume2 className="h-4 w-4 text-emerald-400" />
          Audio &amp; Accessibility
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-white">Sound Effects</div>
              <div className="text-xs text-slate-400">Bat hits, crowd cheers, countdown cues</div>
            </div>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) =>
                onUpdateSettings({ ...settings, soundEnabled: e.target.checked })
              }
              className="h-5 w-5 accent-emerald-400"
            />
          </label>

          <div className="rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-200 mb-2">
              <span>Master Volume</span>
              <span className="font-mono-num">{Math.round(settings.soundVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.soundVolume}
              onChange={(e) =>
                onUpdateSettings({ ...settings, soundVolume: Number(e.target.value) })
              }
              className="w-full accent-emerald-400"
            />
          </div>

          <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-white">Hands-Free Auto-Next Ball</div>
              <div className="text-xs text-slate-400">Auto-start next ball 2s after result</div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoNextBall}
              onChange={(e) =>
                onUpdateSettings({ ...settings, autoNextBall: e.target.checked })
              }
              className="h-5 w-5 accent-emerald-400"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-white">Spoken Countdown</div>
              <div className="text-xs text-slate-400">Voice cues: &ldquo;Three, Two, One, Show!&rdquo;</div>
            </div>
            <input
              type="checkbox"
              checked={settings.spokenCountdown}
              onChange={(e) =>
                onUpdateSettings({ ...settings, spokenCountdown: e.target.checked })
              }
              className="h-5 w-5 accent-emerald-400"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-white">Voice Commentary</div>
              <div className="text-xs text-slate-400">Spoken calls on boundaries, wickets &amp; wins</div>
            </div>
            <input
              type="checkbox"
              checked={settings.voiceCommentary}
              onChange={(e) =>
                onUpdateSettings({ ...settings, voiceCommentary: e.target.checked })
              }
              className="h-5 w-5 accent-emerald-400"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-white">Haptic Vibration</div>
              <div className="text-xs text-slate-400">Tactile feedback on reveals &amp; wickets</div>
            </div>
            <input
              type="checkbox"
              checked={settings.hapticsEnabled}
              onChange={(e) =>
                onUpdateSettings({ ...settings, hapticsEnabled: e.target.checked })
              }
              className="h-5 w-5 accent-emerald-400"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-white">Live Captions</div>
              <div className="text-xs text-slate-400">Show commentary &amp; cue captions</div>
            </div>
            <input
              type="checkbox"
              checked={settings.captionsEnabled}
              onChange={(e) =>
                onUpdateSettings({ ...settings, captionsEnabled: e.target.checked })
              }
              className="h-5 w-5 accent-emerald-400"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-white">Reduced Motion</div>
              <div className="text-xs text-slate-400">Minimize shake and pop animations</div>
            </div>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) =>
                onUpdateSettings({ ...settings, reducedMotion: e.target.checked })
              }
              className="h-5 w-5 accent-emerald-400"
            />
          </label>
        </div>
      </section>

      {/* Camera & Input */}
      <section className="broadcast-card rounded-2xl p-5 space-y-4">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white uppercase tracking-wider">
          <Camera className="h-4 w-4 text-emerald-400" />
          Camera &amp; Input Defaults
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-white">Mirror Camera Preview</div>
              <div className="text-xs text-slate-400">Natural selfie-style horizontal flip</div>
            </div>
            <input
              type="checkbox"
              checked={settings.mirrorCamera}
              onChange={(e) =>
                onUpdateSettings({ ...settings, mirrorCamera: e.target.checked })
              }
              className="h-5 w-5 accent-emerald-400"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer">
            <div className="flex items-center gap-2">
              <Keyboard className="h-4 w-4 text-sky-400 shrink-0" />
              <div>
                <div className="text-sm font-semibold text-white">Default Manual Fallback</div>
                <div className="text-xs text-slate-400">Use buttons/keys instead of camera</div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.manualFallbackEnabled}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  manualFallbackEnabled: e.target.checked,
                })
              }
              className="h-5 w-5 accent-emerald-400"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label htmlFor="cameraSelect" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Preferred Camera Device
            </label>
            <select
              id="cameraSelect"
              value={settings.preferredCameraId ?? ''}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  preferredCameraId: e.target.value || null,
                })
              }
              className="w-full rounded-xl bg-navy-950 px-3 py-2.5 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <option value="">System Default (Front / Auto)</option>
              {devices.map((d, idx) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="countdownSpeed" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Countdown Pace ({settings.countdownSpeedMs}ms per beat)
            </label>
            <input
              id="countdownSpeed"
              type="range"
              min={550}
              max={1150}
              step={50}
              value={settings.countdownSpeedMs}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  countdownSpeedMs: Number(e.target.value),
                })
              }
              className="w-full accent-emerald-400 mt-2"
            />
          </div>
        </div>
      </section>

      {/* Default Match Rules */}
      <section className="broadcast-card rounded-2xl p-5 space-y-4">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white uppercase tracking-wider">
          <Settings className="h-4 w-4 text-emerald-400" />
          Default Quick Match Rules
        </h2>

        <div className="flex flex-wrap gap-2">
          {(['EASY', 'MEDIUM', 'HARD'] as Difficulty[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onUpdateSettings({ ...settings, defaultDifficulty: d })}
              className={`rounded-xl px-4 py-2 font-display text-xs font-bold transition ${
                settings.defaultDifficulty === d
                  ? 'bg-emerald-400 text-navy-950'
                  : 'bg-white/6 text-slate-200 ring-1 ring-white/10 hover:bg-white/12'
              }`}
            >
              {d} AI
            </button>
          ))}
        </div>

        <label className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10 cursor-pointer">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-amber-400" />
            <div>
              <div className="text-sm font-semibold text-white">High Contrast Scoreboard</div>
              <div className="text-xs text-slate-400">Boost contrast on cards and borders</div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.highContrast}
            onChange={(e) =>
              onUpdateSettings({ ...settings, highContrast: e.target.checked })
            }
            className="h-5 w-5 accent-emerald-400"
          />
        </label>
      </section>

      {/* About, Privacy & Tutorial */}
      <section className="broadcast-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-white uppercase tracking-wider">
            <Info className="h-4 w-4 text-emerald-400" />
            Privacy, Support &amp; App Info
          </h2>
          <span className="rounded-full bg-white/8 px-3 py-1 font-mono-num text-[11px] font-semibold text-slate-300 ring-1 ring-white/10">
            Version 0.2.0 (Android PoC)
          </span>
        </div>

        <div className="rounded-xl bg-white/5 p-3.5 text-xs text-slate-300 ring-1 ring-white/10 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>On-Device Camera &amp; Local Storage Disclosure</span>
          </div>
          <p className="text-slate-400 leading-relaxed">
            Camera frames are processed strictly on your device using MediaPipe and are never uploaded. Your stats, challenges, and career progress stay locally on this device; online rooms transmit only your display name, room code, and locked number choices over HTTPS/WSS.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400 space-y-1">
            <div>
              Support contact: <span className="text-amber-300 font-medium">Pending owner confirmation</span>{' '}
              <span className="text-slate-500">(placeholder: support@handcricket.live)</span>
            </div>
            <div>
              Privacy Policy URL: <span className="text-amber-300 font-medium">Pending hosted URL before Play Store release</span>
            </div>
          </div>
          {onReplayOnboarding && (
            <button
              type="button"
              onClick={onReplayOnboarding}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white ring-1 ring-white/15 hover:bg-white/15 transition"
            >
              <HelpCircle className="h-4 w-4 text-emerald-400" />
              Replay How-To Guide
            </button>
          )}
        </div>
      </section>

      {/* Data Reset */}
      <section className="broadcast-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-rose-500/20">
        <div>
          <h3 className="text-sm font-bold text-white">Reset Local Statistics &amp; History</h3>
          <p className="text-xs text-slate-400">
            Clears your recorded wins, runs, match history, and calibration profile.
          </p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-300 ring-1 ring-rose-500/35 hover:bg-rose-500/25 transition"
          >
            <Trash2 className="h-4 w-4" />
            Reset Data
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetStats();
                setConfirmReset(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-xl bg-white/10 px-3 py-2.5 text-xs font-semibold text-slate-300"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
