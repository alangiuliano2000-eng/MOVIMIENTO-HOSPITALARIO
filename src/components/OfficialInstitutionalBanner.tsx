import React from 'react';
import { OfficialHospitalHeader } from '../types/officialReport';

interface OfficialInstitutionalBannerProps {
  header: OfficialHospitalHeader;
  subtitle?: string;
}

export const OfficialInstitutionalBanner: React.FC<OfficialInstitutionalBannerProps> = ({
  header,
  subtitle,
}) => {
  return (
    <div className="mb-3 flex flex-col items-center justify-center border-b border-slate-200 pb-3 text-slate-900 dark:border-slate-800 dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-center gap-4 text-center sm:text-left">
        {/* Emblem + Gobierno */}
        <div className="flex items-center gap-2.5">
          <svg
            viewBox="0 0 40 40"
            className="h-9 w-9 shrink-0"
            aria-hidden="true"
          >
            <circle cx="20" cy="20" r="18" fill="none" stroke="#1e293b" strokeWidth="1.5" className="dark:stroke-slate-300" />
            <path d="M8 14 A13 13 0 0 1 32 14" fill="none" stroke="#dc2626" strokeWidth="3" />
            <path d="M8 26 A13 13 0 0 0 32 26" fill="none" stroke="#1d4ed8" strokeWidth="3" />
            <polygon
              points="20,11 22.4,17.2 29,17.4 23.8,21.5 25.6,27.8 20,24 14.4,27.8 16.2,21.5 11,17.4 17.6,17.2"
              fill="#eab308"
            />
          </svg>
          <div className="leading-tight">
            <div className="text-xs font-bold tracking-wide uppercase">
              {header.pais}
            </div>
            <div className="text-[11px] font-semibold tracking-wider text-slate-600 dark:text-slate-400">
              {header.establecimiento}
            </div>
          </div>
        </div>

        <div className="hidden h-8 w-px bg-slate-400 sm:block dark:bg-slate-600" />

        <div className="max-w-[230px] text-[10px] font-semibold leading-snug tracking-wide uppercase">
          {header.ministerio}
        </div>

        <div className="hidden h-8 w-px bg-slate-400 sm:block dark:bg-slate-600" />

        <div className="flex items-center gap-2">
          <span className="font-display text-2xl font-bold tracking-tight">
            {header.regionNumeral}
          </span>
          <div className="text-[10px] font-semibold leading-snug tracking-wide uppercase">
            {header.regionNombre}
          </div>
        </div>
      </div>

      <div className="mt-2.5 text-center text-xs font-bold tracking-[0.28em] uppercase text-slate-900 dark:text-slate-100">
        {subtitle || header.areaTitulo}
      </div>
    </div>
  );
};
