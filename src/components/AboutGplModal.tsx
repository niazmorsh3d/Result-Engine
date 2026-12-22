import React from 'react';
import {Scale, ShieldCheck, X} from 'lucide-react';

interface AboutGplModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutGplModal: React.FC<AboutGplModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 text-[var(--text-primary)] shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-3">
            <img
              src="/icon.png"
              alt="Result Engine"
              className="h-10 w-10 rounded-xl shadow-sm"
            />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[var(--text-strong)]">
                About Result Engine · Version 2026.12.21
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                অফলাইন স্কুল রেজাল্ট, ট্যাবুলেশন শিট ও প্রগতিপত্র সফটওয়্যার (Class 6–10)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-strong)] cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-xs leading-relaxed">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
            <div className="font-semibold text-[var(--text-strong)]">
              Developed by Niaz Morshed
            </div>
            <div className="mt-0.5 text-[var(--text-muted)]">
              Assistant Teacher, English (18th NTRCA)
            </div>
            <p className="mt-2 text-[var(--text-secondary)]">
              ৬ষ্ঠ থেকে ১০ম শ্রেণির বিদ্যালয়ভিত্তিক পরীক্ষা পরিচালনা, কাস্টম পাস-ফেল ও যৌথ-পত্র নীতিমালা,
              ট্যাবুলেশন শিট ও A4 প্রগতিপত্র তৈরির সম্পূর্ণ অফলাইন, বিজ্ঞাপনমুক্ত ও ওপেনসোর্স সমাধান।
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-[var(--accent-text)]">
              <Scale className="h-4 w-4" />
              <span>ওপেনসোর্স লাইসেন্স: GNU General Public License v3.0 (GPL-3.0)</span>
            </div>
            <p className="text-[var(--text-secondary)]">
              Result Engine একটি মুক্ত ও ওপেনসোর্স সফটওয়্যার। আপনি{' '}
              <strong>GNU General Public License (GPL v3.0)</strong>-এর শর্তাধীনে এই সফটওয়্যারটি
              বিনামূল্যে ব্যবহার, অধ্যয়ন, পরিবর্তন এবং একই ওপেনসোর্স লাইসেন্সের অধীনে অন্যের সাথে
              বিতরণ করতে পারবেন।
            </p>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 font-mono text-[11px] leading-relaxed text-[var(--text-muted)]">
              Copyright (C) 2026 Niaz Morshed
              <br />
              This program is free software: you can redistribute it and/or modify it under the
              terms of the GNU General Public License as published by the Free Software
              Foundation, either version 3 of the License, or (at your option) any later version.
              <br />
              This program is distributed in the hope that it will be useful, WITHOUT ANY WARRANTY.
            </div>
          </div>

          <div className="flex items-center gap-2 text-[var(--text-muted)]">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              সম্পূর্ণ অফলাইন (Zero Telemetry): আপনার বিদ্যালয় ও শিক্ষার্থীদের সব তথ্য কেবল আপনার নিজের ডিভাইসে সংরক্ষিত থাকে।
            </span>
          </div>
        </div>

        <div className="mt-5 flex justify-end border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[var(--accent-bg)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};
