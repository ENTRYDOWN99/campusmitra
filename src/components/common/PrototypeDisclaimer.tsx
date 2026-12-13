import React, { useState } from 'react';
import { ShieldAlert, ChevronDown, ChevronUp } from 'lucide-react';

export const PrototypeDisclaimer: React.FC = () => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bg-amber-50 border-b border-amber-200 pt-safe-top px-safe text-amber-900">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-1.5 sm:py-2 text-[11px] sm:text-xs flex items-start sm:items-center justify-between gap-2">
        <div className="flex items-start sm:items-center gap-1.5 sm:gap-2 min-w-0">
          <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
          <p className="leading-snug min-w-0">
            <strong className="font-semibold">PROTOTYPE NOTICE:</strong>{' '}
            <span className={expanded ? 'inline' : 'hidden sm:inline'}>
              CampusMitra is in prototype mode. The complaint identity vault enforces role-level security in Firestore, but stores records in prototype format rather than production-grade HSM/KMS client-side zero-knowledge encryption.
            </span>
            {!expanded && (
              <span className="sm:hidden">
                Prototype mode &bull; Role-checked demo storage.
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="sm:hidden shrink-0 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-semibold text-[10px]"
          aria-expanded={expanded}
        >
          <span>{expanded ? 'Less' : 'Info'}</span>
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>
    </div>
  );
};
