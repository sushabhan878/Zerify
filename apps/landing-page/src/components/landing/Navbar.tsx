'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import Image from 'next/image';
import { ChevronDown, ArrowRight, Menu, X } from 'lucide-react';
import { APP_ROUTES } from '@/config/env';

export default function Navbar() {
  const [platformOpen, setPlatformOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="fixed top-5 left-1/2 -translate-x-1/2 z-50 w-[94%] max-w-6xl transition-all duration-300">
      {/* 3D Glass Pill Container with Full-Width Bottom Lighting & Downward Shadow */}
      <div className="relative px-6 py-3.5 rounded-full bg-white/[0.05] border-none backdrop-blur-xl shadow-[0_8px_16px_-2px_rgba(0,0,0,0.25),inset_0_1px_1px_rgba(255,255,255,0.15)] flex items-center justify-between transition-all duration-300 hover:bg-white/[0.08]">

        {/* Full-Width Bottom Ambient Lighting Rim */}
        <div className="absolute -bottom-0.5 left-4 right-4 h-1 bg-gradient-to-r from-transparent via-white/20 to-transparent blur-[2px] rounded-full pointer-events-none" />

        {/* Brand Logo */}
        <div className="flex items-center gap-3 z-10">
          <Link href="/" className="flex items-center gap-3 group" aria-label="Zerify Home">
            <div className="relative w-10 h-10 rounded-xl group-hover:scale-110 transition-transform duration-300">
              <Image
                src="/logo.png"
                alt="Zerify Logo"
                width={56}
                height={56}
                className="object-contain w-full h-full scale-125 drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)]"
              />
            </div>
          </Link>
        </div>

        {/* Center Nav Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-white/90 z-10">
          <div className="relative">
            <button
              type="button"
              aria-expanded={platformOpen}
              aria-haspopup="true"
              onClick={() => setPlatformOpen(!platformOpen)}
              className="flex items-center gap-1.5 text-white/90 hover:text-white transition-colors duration-200 focus:outline-none py-1 drop-shadow-sm"
            >
              <span>Platform</span>
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${platformOpen ? 'rotate-180 text-white' : 'text-white/70'}`} />
            </button>

            {platformOpen && (
              <div className="absolute top-full left-0 mt-3 w-56 rounded-2xl bg-slate-950/90 border border-white/25 backdrop-blur-2xl p-2 shadow-[0_20px_50px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.3)] flex flex-col gap-1 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                <Link
                  href="/#platform"
                  className="px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
                  onClick={() => setPlatformOpen(false)}
                >
                  Platform Showcase &amp; Dashboards
                </Link>
                <Link
                  href="/#features"
                  className="px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
                  onClick={() => setPlatformOpen(false)}
                >
                  AI Match &amp; Campaign Tools
                </Link>
                <Link
                  href="/#how-it-works"
                  className="px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
                  onClick={() => setPlatformOpen(false)}
                >
                  3-Step Workflow
                </Link>
                <Link
                  href="/#why-zerify"
                  className="px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
                  onClick={() => setPlatformOpen(false)}
                >
                  Why Zerify vs Agencies
                </Link>
              </div>
            )}
          </div>

          <Link href="/#features" className="hover:text-white transition-colors duration-200 py-1 drop-shadow-sm">
            Features
          </Link>
          <Link href="/#how-it-works" className="hover:text-white transition-colors duration-200 py-1 drop-shadow-sm">
            How It Works
          </Link>
          <Link href="/#success-stories" className="hover:text-white transition-colors duration-200 py-1 drop-shadow-sm">
            Success Stories
          </Link>
          <Link href="/#why-zerify" className="hover:text-white transition-colors duration-200 py-1 drop-shadow-sm">
            Why Zerify
          </Link>
          <Link href="/#early-access" className="text-purple-300 hover:text-white transition-colors duration-200 py-1 drop-shadow-sm flex items-center gap-1 font-semibold">
            <span>Early Access</span>
          </Link>
          <Link href="/#faq" className="hover:text-white transition-colors duration-200 py-1 drop-shadow-sm">
            FAQ
          </Link>
        </nav>

        {/* Right Actions: Sign In & Start for Free */}
        <div className="flex items-center gap-3 z-10">
          <a
            href={APP_ROUTES.login}
            className="hidden sm:inline-flex text-xs font-bold text-slate-300 hover:text-white transition-colors px-3 py-1.5"
          >
            Sign In
          </a>
          <a
            href={APP_ROUTES.register}
            className="flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 hover:opacity-95 text-xs font-bold text-white shadow-lg shadow-purple-500/25 transition-all group"
          >
            <span>Start for free</span>
            <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-0.5 transition-transform" />
          </a>
          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

      </div>

      {mobileMenuOpen && (
        <div className="md:hidden mt-3 rounded-2xl bg-slate-950/95 border border-white/15 backdrop-blur-2xl p-4 flex flex-col gap-2 text-sm font-medium text-slate-200 shadow-2xl">
          <Link href="/#platform" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-white/10">Platform Showcase</Link>
          <Link href="/#features" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-white/10">Features</Link>
          <Link href="/#how-it-works" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-white/10">How It Works</Link>
          <Link href="/#why-zerify" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-white/10">Why Zerify</Link>
          <Link href="/#early-access" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl text-purple-300 hover:bg-white/10">Early Access</Link>
          <Link href="/#faq" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-white/10">FAQ</Link>
          <a href={APP_ROUTES.login} onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-white/10 sm:hidden">Sign In</a>
        </div>
      )}
    </header>
  );
}
