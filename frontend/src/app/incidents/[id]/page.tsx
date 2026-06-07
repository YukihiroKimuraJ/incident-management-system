'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import duration from 'dayjs/plugin/duration';
import { incidentApi, Incident } from '@/lib/api';
import SeverityBadge from '@/components/SeverityBadge';
import StatusBadge from '@/components/StatusBadge';

dayjs.extend(relativeTime);
dayjs.extend(duration);

// Dynamic route: /incidents/[id]
// Next.js passes route params as props. The [id] folder name
// means this page receives { params: { id: string } }.

export default function IncidentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // In Next.js App Router, params is a Promise that must be unwrapped with use()
  const { id } = use(params);
  const [incident, setIncident] = useState<Incident | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchIncident = () => {
    incidentApi.get(Number(id))
      .then((res) => setIncident(res.data))
      .catch(() => setIncident(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchIncident();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleAcknowledge = async () => {
    setActionLoading(true);
    try {
      const res = await incidentApi.acknowledge(Number(id));
      setIncident(res.data);
    } finally {
      setActionLoading(false);
    }
  };

  const handleResolve = async () => {
    setActionLoading(true);
    try {
      const res = await incidentApi.resolve(Number(id));
      setIncident(res.data);
    } finally {
      setActionLoading(false);
    }
  };

  // Format MTTR into human-readable duration
  const formatMTTR = (seconds: number) => {
    const d = dayjs.duration(seconds, 'seconds');
    if (d.asHours() >= 1) {
      return `${Math.floor(d.asHours())}h ${d.minutes()}m`;
    }
    return `${d.minutes()}m ${d.seconds()}s`;
  };

  if (loading) {
    return <div className="text-center py-12 text-gray-500">Loading...</div>;
  }

  if (!incident) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Incident not found</p>
        <Link href="/" className="text-blue-600 text-sm mt-2 inline-block">
          Back to incidents
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <Link href="/" className="text-sm text-gray-500 hover:text-gray-700 mb-2 inline-block">
            &larr; All Incidents
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <SeverityBadge severity={incident.severity} />
            {incident.title}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Opened {dayjs(incident.created_at).format('YYYY-MM-DD HH:mm:ss')} ({dayjs(incident.created_at).fromNow()})
          </p>
        </div>

        {/* Action buttons — only show relevant actions based on current status */}
        <div className="flex gap-2">
          {incident.status === 'triggered' && (
            <button
              onClick={handleAcknowledge}
              disabled={actionLoading}
              className="bg-orange-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-orange-600 disabled:opacity-50"
            >
              Acknowledge
            </button>
          )}
          {incident.status !== 'resolved' && (
            <button
              onClick={handleResolve}
              disabled={actionLoading}
              className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
            >
              Resolve
            </button>
          )}
        </div>
      </div>

      {/* Info cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <InfoCard label="Status" value={<StatusBadge status={incident.status} />} />
        <InfoCard label="Service" value={incident.service} />
        <InfoCard label="Commander" value={incident.commander?.username || 'Unassigned'} />
        <InfoCard
          label="MTTR"
          value={incident.mttr_seconds ? formatMTTR(incident.mttr_seconds) : 'Ongoing'}
        />
      </div>

      {/* Description */}
      {incident.description && (
        <div className="bg-white rounded-lg border p-4 mb-6">
          <h2 className="text-sm font-medium text-gray-500 mb-2">Description</h2>
          <p className="text-sm text-gray-800 whitespace-pre-wrap">{incident.description}</p>
        </div>
      )}

      {/* Timeline */}
      <div className="bg-white rounded-lg border p-4 mb-6">
        <h2 className="text-sm font-medium text-gray-500 mb-3">Timeline</h2>
        {incident.updates && incident.updates.length > 0 ? (
          <div className="space-y-3">
            {incident.updates.map((update) => (
              <div key={update.id} className="flex gap-3 text-sm">
                <span className="text-gray-400 whitespace-nowrap font-mono">
                  {dayjs(update.created_at).format('HH:mm:ss')}
                </span>
                <span className="text-gray-800">{update.message}</span>
                {update.author && (
                  <span className="text-gray-400">— {update.author.username}</span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400">No timeline updates yet</p>
        )}
      </div>

      {/* Postmortem section */}
      {incident.postmortem && (
        <div className="bg-white rounded-lg border p-4">
          <h2 className="text-sm font-medium text-gray-500 mb-3">Postmortem</h2>
          <div className="space-y-3 text-sm">
            <PostmortemField label="Summary" value={incident.postmortem.summary} />
            <PostmortemField label="Root Cause" value={incident.postmortem.root_cause} />
            <PostmortemField label="Impact" value={incident.postmortem.impact} />
            <PostmortemField label="Detection" value={incident.postmortem.detection} />
            <PostmortemField label="Mitigation" value={incident.postmortem.mitigation} />
            <PostmortemField label="Action Items" value={incident.postmortem.action_items} />
          </div>
        </div>
      )}
    </div>
  );
}

// Small helper components — keeps the main component readable

function InfoCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="bg-white rounded-lg border p-3">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <div className="text-sm font-medium text-gray-900">{value}</div>
    </div>
  );
}

function PostmortemField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-medium text-gray-700">{label}</p>
      <p className="text-gray-600 whitespace-pre-wrap">{value}</p>
    </div>
  );
}
