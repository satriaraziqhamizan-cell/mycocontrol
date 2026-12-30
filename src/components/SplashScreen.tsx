import { useEffect, useState } from 'react';

const LOGO_URL = '/images/mycoplast-logo.webp';
const SPLASH_SESSION_KEY = 'mycoplast_splash_shown';

interface SplashScreenProps {
  onFinish: () => void;
}

export function shouldShowSplash(): boolean {
  try {
    return sessionStorage.getItem(SPLASH_SESSION_KEY) !== 'true';
  } catch {
    return false;
  }
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, 'true');
    } catch {
      // ignore storage errors
    }

    const fadeTimer = window.setTimeout(() => {
      setFading(true);
    }, 1850);

    const doneTimer = window.setTimeout(() => {
      onFinish();
    }, 2200);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onFinish]);

  return (
    <div
      role="status"
      aria-label="Memuat MYCOPLAST"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FAFAF8] px-6 transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="animate-splash-in flex flex-col items-center text-center max-w-md">
        <div className="w-24 h-24 rounded-full overflow-hidden bg-[#F3F1EC] border border-[#E4E0D8] mb-6 flex items-center justify-center">
          <img
            src={LOGO_URL}
            alt="Logo MYCOPLAST"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A231C]">
          MYCOPLAST
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[#5A635C] leading-relaxed">
          Turning Agricultural Waste into Sustainable Packaging
        </p>
        <div className="mt-8 w-44 h-0.5 bg-[#E4E0D8] overflow-hidden rounded-full">
          <div className="h-full bg-[#244F31] animate-splash-bar" />
        </div>
      </div>
    </div>
  );
}
