'use client';

import { useEffect, useState } from 'react';
import { HomeScreen } from '@/components/app/HomeScreen';

export default function AppPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="flex-1 flex items-center justify-center bg-alabaster">
        <div className="h-8 w-8 rounded-full border-2 border-emerald border-t-transparent animate-spin" />
      </div>
    );
  }

  return <HomeScreen />;
}
