'use client';

// Maps incident status to colors that visually communicate urgency.
// Red/orange = needs attention, green = resolved.
const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  triggered: { label: 'Triggered', className: 'bg-red-100 text-red-800 border-red-300' },
  acknowledged: { label: 'Acknowledged', className: 'bg-orange-100 text-orange-800 border-orange-300' },
  investigating: { label: 'Investigating', className: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  identified: { label: 'Identified', className: 'bg-blue-100 text-blue-800 border-blue-300' },
  mitigated: { label: 'Mitigated', className: 'bg-indigo-100 text-indigo-800 border-indigo-300' },
  resolved: { label: 'Resolved', className: 'bg-green-100 text-green-800 border-green-300' },
};

export default function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] || { label: status, className: 'bg-gray-100 text-gray-800 border-gray-300' };
  return (
    <span className={`px-2 py-1 rounded border text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}
