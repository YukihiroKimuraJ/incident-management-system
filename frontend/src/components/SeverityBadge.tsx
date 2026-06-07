'use client';

// Maps severity numbers to display labels and Tailwind colors.
// We use a lookup object instead of if/else — cleaner and easier to extend.
const SEVERITY_CONFIG: Record<number, { label: string; className: string }> = {
  1: { label: 'SEV1', className: 'bg-red-600 text-white' },
  2: { label: 'SEV2', className: 'bg-orange-500 text-white' },
  3: { label: 'SEV3', className: 'bg-yellow-500 text-black' },
  4: { label: 'SEV4', className: 'bg-blue-500 text-white' },
};

export default function SeverityBadge({ severity }: { severity: number }) {
  const config = SEVERITY_CONFIG[severity] || { label: `SEV${severity}`, className: 'bg-gray-500 text-white' };
  return (
    <span className={`px-2 py-1 rounded text-xs font-bold ${config.className}`}>
      {config.label}
    </span>
  );
}
