import React, { Suspense } from 'react';
import LessonArenaClient from '@/components/LessonArenaClient';

export default function DynamicLessonQueryPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center font-black text-sm">Caricamento lezione...</div>
      }
    >
      <LessonArenaClient />
    </Suspense>
  );
}
