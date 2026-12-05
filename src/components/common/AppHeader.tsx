import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  Camera,
  Home,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AppScreen } from '../../types';
import { BrandLogo } from './BrandLogo';

interface AppHeaderProps {
  currentScreen: AppScreen;
  soundEnabled: boolean;
  onNavigate: (screen: AppScreen) => void;
  onToggleSound: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  currentScreen,
  soundEnabled,
  onNavigate,
  onToggleSound,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070c18]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {currentScreen !== 'HOME' && (
            <button
              type="button"
              onClick={() => onNavigate('HOME')}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-slate-200 hover:bg-white/10 ring-1 ring-white/10 transition"
              aria-label="Return to Home"
              title="Back to Home"
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('HOME')}
            className="text-left focus:outline-none min-w-0"
          >
            <BrandLogo compact={currentScreen === 'MATCH'} />
          </button>
        </div>

        <nav className="flex items-center gap-1 sm:gap-2 shrink-0" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => onNavigate('HOME')}
            aria-label="Home"
            className={`${currentScreen !== 'HOME' ? 'hidden sm:inline-flex' : 'inline-flex'} items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-2 text-xs font-semibold transition ${
              currentScreen === 'HOME'
                ? 'bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/40'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Home className="h-4 w-4" />
            <span className="hidden sm:inline">Home</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('PRACTICE')}
            aria-label="Practice"
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-2 text-xs font-semibold transition ${
              currentScreen === 'PRACTICE'
                ? 'bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/40'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Camera className="h-4 w-4" />
            <span className="hidden sm:inline">Practice</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('STATISTICS')}
            aria-label="Statistics"
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-2 text-xs font-semibold transition ${
              currentScreen === 'STATISTICS'
                ? 'bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/40'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Stats</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('SETTINGS')}
            aria-label="Settings"
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-2 text-xs font-semibold transition ${
              currentScreen === 'SETTINGS'
                ? 'bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/40'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Settings</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 text-slate-200 hover:bg-white/10 ring-1 ring-white/10 transition"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-rose-400" />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
};
