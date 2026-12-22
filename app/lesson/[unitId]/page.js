import React, { Suspense } from 'react';
import { CURRICULUM_UNITS } from '@/lib/seedData';
import { ZERO_TO_A1_UNITS } from '@/lib/zeroToA1Data';
import LessonArenaClient from '@/components/LessonArenaClient';

export function generateStaticParams() {
  const all = [...ZERO_TO_A1_UNITS, ...CURRICULUM_UNITS];
  return all.map((u) => ({ unitId: u.id }));
}

export default async function LessonPage({ params }) {
  const resolved = await params;
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center font-black text-sm">Caricamento lezione...</div>
      }
    >
      <LessonArenaClient initialUnitId={resolved?.unitId} />
    </Suspense>
  );
}
