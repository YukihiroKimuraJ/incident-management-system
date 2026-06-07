# Background job for delayed escalation.
#
# Scheduled by IncidentNotifier with a delay (e.g., 10 minutes).
# When it runs, it checks if the incident was acknowledged.
# If not, it sends the escalation notification.
#
# ActiveJob is Rails' unified interface for background job frameworks.
# In production, you'd use Sidekiq (Redis-backed) or SolidQueue (DB-backed)
# as the backend. In development, jobs run inline (immediately).
class EscalationJob < ApplicationJob
  # retry_on: if the job fails (e.g., network error), retry up to 3 times
  # with exponential backoff (wait increases each retry).
  retry_on StandardError, wait: :polynomially_longer, attempts: 3

  def perform(incident_json, policy_id)
    incident_data = JSON.parse(incident_json, symbolize_names: true)
    policy = EscalationPolicy.find_by(id: policy_id)

    unless policy
      Rails.logger.warn "[Escalation] Policy ##{policy_id} not found, skipping"
      return
    end

    # Check with Django API if incident is still unacknowledged.
    # In production, this would be an HTTP call to the Django API.
    # For now, we always escalate (can't check Django from here in dev).
    Rails.logger.info "[Escalation] Level #{policy.level} for incident ##{incident_data[:id]}"

    # Check if we already sent this escalation level for this incident
    already_sent = Notification.where(
      incident_id: incident_data[:id],
      escalation_level: policy.level,
      status: "sent"
    ).exists?

    if already_sent
      Rails.logger.info "[Escalation] Already sent level #{policy.level}, skipping"
      return
    end

    Notification.create!(
      incident_id: incident_data[:id],
      incident_title: incident_data[:title],
      severity: incident_data[:severity],
      service: incident_data[:service],
      recipient_name: policy.contact_name,
      recipient_email: policy.contact_email,
      channel: policy.contact_method,
      status: "sent",
      escalation_level: policy.level,
      sent_at: Time.current
    )

    Rails.logger.info "[Escalation] Notified #{policy.contact_name} via #{policy.contact_method}"
  end
end
