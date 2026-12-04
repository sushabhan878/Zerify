'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import Lottie from 'lottie-react';
import { ArrowRight, Sparkles, Loader2 } from 'lucide-react';
import successAnimation from '../../../../public/kOr3pk2jUY.json';

interface RegisterSuccessScreenProps {
  role: 'BRAND' | 'INFLUENCER';
  destination: string;
}

export default function RegisterSuccessScreen({ role, destination }: RegisterSuccessScreenProps) {
  const router = useRouter();

  useEffect(() => {
    // Allow the confirmation to be read before continuing.
    const timer = setTimeout(() => {
      router.replace(destination);
    }, 1800);
    return () => clearTimeout(timer);
  }, [destination, router]);

  return (
    <motion.div
      key="step4"
      initial={{ opacity: 0, scale: 0.92, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="text-center py-4 sm:py-6 space-y-5"
    >
      {/* Process Completed Lottie Animation with Glow */}
      <div className="relative w-36 h-36 mx-auto flex items-center justify-center">
        <div className="absolute inset-0 bg-purple-500/20 rounded-full blur-2xl animate-pulse pointer-events-none" />
        <Lottie
          animationData={successAnimation}
          loop={false}
          autoplay={true}
          style={{ width: 140, height: 140 }}
        />
      </div>

      {/* Account Created Title with Playfair Display Typography */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 light:bg-purple-50 border border-purple-500/20 light:border-purple-200 text-[11px] font-bold text-purple-300 light:text-purple-700 shadow-inner">
          <Sparkles className="w-3.5 h-3.5 text-pink-400 light:text-pink-600" />
          <span>Registration Complete</span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-semibold text-white light:text-slate-900 tracking-tight [font-family:'Playfair_Display',Georgia,serif]">
          Account Created <span className="italic text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-400 to-indigo-400 light:from-purple-600 light:via-pink-600 light:to-indigo-600">Successfully!</span>
        </h2>

        <p className="text-xs text-slate-300 light:text-slate-600 max-w-sm mx-auto leading-relaxed">
          Welcome to Zerify! Your {role === 'BRAND' ? 'Brand & Agency' : 'Creator / Influencer'} profile is ready.
        </p>

        {/* Redirecting indicator */}
        <div className="flex items-center justify-center gap-2 text-xs text-purple-300 light:text-purple-600 font-medium pt-1">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400 light:text-purple-600" />
          <span>Opening your workspace…</span>
        </div>
      </div>

      {/* Modern Glowing CTA Button */}
      <div className="pt-2 flex items-center justify-center">
        <button
          type="button"
          onClick={() => router.replace(destination)}
          className="group relative inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 text-white keep-white font-bold text-xs shadow-xl shadow-purple-600/30 hover:shadow-purple-600/50 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 overflow-hidden cursor-pointer"
        >
          <span className="relative z-10 text-white keep-white">Continue</span>
          <ArrowRight className="relative z-10 w-4 h-4 group-hover:translate-x-1 transition-transform text-white keep-white" />
          <div className="absolute inset-0 bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        </button>
      </div>
    </motion.div>
  );
}
