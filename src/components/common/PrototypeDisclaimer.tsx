import React from 'react';
import { ShieldAlert } from 'lucide-react';

export const PrototypeDisclaimer: React.FC = () => {
  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-between">
      <div className="flex items-center gap-2 mx-auto max-w-7xl">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
        <span>
          <strong className="font-semibold">PROTOTYPE NOTICE:</strong> CampusMitra is in prototype mode. 
          The complaint identity vault enforces role-level security in Firestore, but stores records in prototype format rather than production-grade HSM/KMS client-side zero-knowledge encryption.
        </span>
      </div>
    </div>
  );
};
