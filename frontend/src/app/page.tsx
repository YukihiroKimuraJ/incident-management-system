'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { incidentApi, Incident } from '@/lib/api';
import SeverityBadge from '@/components/SeverityBadge';
import StatusBadge from '@/components/StatusBadge';

dayjs.extend(relativeTime);

// This is a Client Component ('use client') because it uses React hooks
// (useState, useEffect) to fetch data and manage state in the browser.
// Server Components can't use hooks — they run once on the server.

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Fetch incidents when the component mounts.
    // In a real app, you might use SWR or React Query for caching/revalidation.
    incidentApi.list()
      .then((res) => setIncidents(res.data.results))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-center py-12 text-gray-500">Loading incidents...</div>;
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600 font-medium">Failed to load incidents</p>
        <p className="text-gray-500 text-sm mt-1">{error}</p>
        <p className="text-gray-400 text-xs mt-2">
          Make sure the Django API is running on http://localhost:8000
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Active Incidents</h1>
        <Link
          href="/create"
          className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
        >
          Declare Incident
        </Link>
      </div>

      {/* Incidents table */}
      {incidents.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border">
          <p className="text-gray-500">No incidents found</p>
          <p className="text-gray-400 text-sm mt-1">
            That&apos;s a good thing! Or create a test incident to explore.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg border overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Severity</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Title</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Service</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Commander</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Opened</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {incidents.map((incident) => (
                <tr key={incident.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <SeverityBadge severity={incident.severity} />
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/incidents/${incident.id}`}
                      className="text-sm font-medium text-blue-600 hover:text-blue-800"
                    >
                      {incident.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">{incident.service}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={incident.status} />
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {incident.commander?.username || '—'}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">
                    {dayjs(incident.created_at).fromNow()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
