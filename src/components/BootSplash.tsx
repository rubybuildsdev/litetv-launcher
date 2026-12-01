import { useEffect, useState } from 'react';
import logoSrc from '../assets/logo-tv-keluarga.png';

interface BootSplashProps {
  onDone: () => void;
}

export function BootSplash({ onDone }: BootSplashProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    let finished = false;
    let exitStarted = false;
    let exitTimer: ReturnType<typeof setTimeout> | null = null;
    const finish = () => {
      if (finished) return;
      finished = true;
      onDone();
    };

    const startExit = (delay = 320) => {
      if (exitStarted) return;
      exitStarted = true;
      setExiting(true);
      exitTimer = setTimeout(finish, delay);
    };

    const autoTimer = setTimeout(() => startExit(320), 1150);

    const onSkip = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      clearTimeout(autoTimer);
      startExit(240);
    };

    window.addEventListener('keydown', onSkip, { capture: true });
    return () => {
      clearTimeout(autoTimer);
      if (exitTimer) clearTimeout(exitTimer);
      window.removeEventListener('keydown', onSkip, { capture: true });
    };
  }, [onDone]);

  return (
    <div
      onClick={() => {
        setExiting(true);
        setTimeout(onDone, 240);
      }}
      style={{ backgroundColor: '#F7F5F0' }}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center select-none overflow-hidden transition-all duration-300 ease-out ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Cahaya aksen biru muda lembut di belakang logo */}
      <div
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 50% 46%, rgba(56, 189, 248, 0.24) 0%, rgba(56, 189, 248, 0.06) 38%, transparent 70%)',
        }}
        className="tv-splash-glow absolute inset-0 pointer-events-none"
      />

      {/* Logo + sapuan kilau kaca */}
      <div className="tv-splash-logo relative w-28 h-28 rounded-[28px] overflow-hidden flex items-center justify-center bg-[#F7F5F0] shadow-[0_14px_36px_rgba(15,23,42,0.08)] border border-sky-400/20">
        <img
          src={logoSrc}
          alt="TV Keluarga"
          width={112}
          height={112}
          className="w-full h-full object-contain"
        />
        <span aria-hidden="true" className="tv-splash-sheen absolute inset-0 pointer-events-none" />
      </div>

      {/* Nama aplikasi */}
      <div className="tv-splash-text mt-5 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#0f172a]">
          TV Keluarga
        </h1>
        <p className="mt-1 text-xs font-medium tracking-wide text-slate-500">
          Ruang Hiburan Rumah
        </p>
      </div>
    </div>
  );
}
