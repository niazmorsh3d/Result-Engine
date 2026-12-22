import React from 'react';

export const DeveloperGlowEmblem: React.FC = () => {
  return (
    <div className="relative flex items-center justify-center w-[240px] h-[240px] sm:w-[254px] sm:h-[254px] shrink-0 select-none">
      {/* Soft ambient blue-cyan halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-full bg-[radial-gradient(circle,rgba(14,165,233,0.18)_0%,rgba(37,99,235,0.08)_55%,transparent_75%)] dark:bg-[radial-gradient(circle,rgba(34,211,238,0.16)_0%,rgba(37,99,235,0.09)_55%,transparent_75%)] blur-md"
      />

      {/* Outer Ring — rotates slowly clockwise */}
      <svg
        aria-hidden="true"
        viewBox="0 0 240 240"
        className="pointer-events-none absolute inset-0 h-full w-full animate-orbit-cw drop-shadow-[0_0_8px_rgba(14,165,233,0.45)] dark:drop-shadow-[0_0_8px_rgba(34,211,238,0.5)]"
      >
        <defs>
          <linearGradient id="outerGlowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>
        <circle
          cx="120"
          cy="120"
          r="114"
          fill="none"
          stroke="url(#outerGlowGrad)"
          strokeWidth="2.5"
          strokeDasharray="135 32 70 28 110 35"
          strokeLinecap="round"
        />
        <circle cx="120" cy="6" r="3" fill="#22D3EE" />
        <circle cx="120" cy="234" r="2.5" fill="#2563EB" />
      </svg>

      {/* Inner Ring — rotates slowly counter-clockwise (opposite direction) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 220 220"
        className="pointer-events-none absolute inset-[12px] h-[calc(100%-24px)] w-[calc(100%-24px)] animate-orbit-ccw drop-shadow-[0_0_6px_rgba(37,99,235,0.4)] dark:drop-shadow-[0_0_6px_rgba(59,130,246,0.5)]"
      >
        <defs>
          <linearGradient id="innerGlowGrad" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="50%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
        <circle
          cx="110"
          cy="110"
          r="104"
          fill="none"
          stroke="url(#innerGlowGrad)"
          strokeWidth="2.1"
          strokeDasharray="95 26 45 22 120 30"
          strokeLinecap="round"
          strokeOpacity="0.92"
        />
        <circle cx="6" cy="110" r="2.5" fill="#38BDF8" />
        <circle cx="214" cy="110" r="2.5" fill="#22D3EE" />
      </svg>

      {/* Center Core Content */}
      <div className="relative z-10 flex h-[calc(100%-34px)] w-[calc(100%-34px)] flex-col items-center justify-center rounded-full border border-cyan-500/30 dark:border-cyan-400/25 bg-white/95 dark:bg-[#181D26]/95 px-4 text-center shadow-sm">
        <img
          src="/icon.png"
          alt="Result Engine Icon"
          className="h-9 w-9 rounded-lg mb-1.5 shadow-sm"
        />
        <h1 className="text-base sm:text-[17px] font-bold tracking-tight text-slate-900 dark:text-[#E8F1FA] leading-tight">
          Result Engine
        </h1>
        <div className="my-1.5 h-px w-24 bg-gradient-to-r from-transparent via-cyan-600/50 dark:via-cyan-400/60 to-transparent" />
        <p className="text-[10.5px] font-medium tracking-wide text-cyan-700 dark:text-cyan-300/90">
          Developed by
        </p>
        <p className="mt-0.5 text-[13px] font-bold text-slate-900 dark:text-[#E2F4FC] leading-tight">
          Niaz Morshed
        </p>
        <p className="mt-0.5 text-[10px] sm:text-[10.5px] leading-snug text-slate-600 dark:text-[#9FB8CC]">
          Assistant Teacher, English
          <br />
          <span className="text-cyan-700 dark:text-cyan-300 font-semibold">
            (18th NTRCA)
          </span>
        </p>
      </div>
    </div>
  );
};
