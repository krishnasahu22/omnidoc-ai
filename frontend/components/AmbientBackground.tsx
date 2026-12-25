import React from 'react';

export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden -z-10"
    >
      <div className="mesh-drift-a absolute -top-32 -left-24 w-[620px] h-[620px] rounded-full bg-soft-lavender/75 blur-3xl" />
      <div className="mesh-drift-b absolute top-16 -right-24 w-[580px] h-[580px] rounded-full bg-ice-blue/85 blur-3xl" />
      <div className="mesh-drift-a absolute bottom-0 left-1/3 w-[520px] h-[420px] rounded-full bg-soft-lavender/45 blur-3xl" />
      <div className="mesh-drift-b absolute -bottom-24 right-1/4 w-[480px] h-[480px] rounded-full bg-ice-blue/65 blur-3xl" />
    </div>
  );
}
