'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { incidentApi } from '@/lib/api';

// This page demonstrates "controlled components" — React pattern where
// form inputs are driven by state. Every keystroke updates state,
// and state drives what's displayed. This gives you full control
// over validation, formatting, and submission.

export default function CreateIncidentPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state — each field maps to a Django model field
  const [form, setForm] = useState({
    title: '',
    description: '',
    severity: 2 as 1 | 2 | 3 | 4,
    service: '',
  });

  // Generic change handler — works for any input by reading its name attribute.
  // This avoids writing a separate handler for each field.
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'severity' ? (Number(value) as 1 | 2 | 3 | 4) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); // Prevent browser's default form submission (page reload)
    setSubmitting(true);
    setError(null);

    try {
      const res = await incidentApi.create(form);
      // On success, redirect to the new incident's detail page
      router.push(`/incidents/${res.data.id}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create incident';
      setError(message);
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Declare Incident</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-lg border p-6 space-y-4">
        {/* Title */}
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
            Title
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            value={form.title}
            onChange={handleChange}
            placeholder="e.g., API latency spike in checkout service"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Severity */}
        <div>
          <label htmlFor="severity" className="block text-sm font-medium text-gray-700 mb-1">
            Severity
          </label>
          <select
            id="severity"
            name="severity"
            value={form.severity}
            onChange={handleChange}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value={1}>SEV1 — Critical (customer-facing outage)</option>
            <option value={2}>SEV2 — Major (degraded service)</option>
            <option value={3}>SEV3 — Minor (limited impact)</option>
            <option value={4}>SEV4 — Low (cosmetic/no impact)</option>
          </select>
        </div>

        {/* Service */}
        <div>
          <label htmlFor="service" className="block text-sm font-medium text-gray-700 mb-1">
            Affected Service
          </label>
          <input
            id="service"
            name="service"
            type="text"
            required
            value={form.service}
            onChange={handleChange}
            placeholder="e.g., payment-api, auth-service, cdn"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Description */}
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            value={form.description}
            onChange={handleChange}
            placeholder="What's happening? What's the customer impact?"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Submit */}
        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="bg-red-600 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Declaring...' : 'Declare Incident'}
          </button>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="border px-6 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
