# Service object that orchestrates the notification flow.
#
# Service objects encapsulate complex business logic that doesn't
# belong in a model (too many responsibilities) or controller
# (should stay thin). This is a common Rails pattern.
#
# Flow:
#   1. Receive incident data
#   2. Look up on-call schedule for the affected service
#   3. Look up escalation policy
#   4. Send notification to on-call person (level 1)
#   5. Log the notification attempt
#
# Escalation (levels 2+) is handled by a background job that
# checks if the incident was acknowledged after the delay.
class IncidentNotifier
  # @param incident_data [Hash] incident from the Django API
  #   { id:, title:, severity:, status:, service: }
  def initialize(incident_data)
    @incident = incident_data.symbolize_keys
  end

  def call
    Rails.logger.info "[Notifier] Processing incident ##{@incident[:id]}: #{@incident[:title]}"

    # Step 1: Find who's on call
    on_call = OnCallSchedule.current_on_call(@incident[:service])

    if on_call
      # Notify the on-call person directly
      send_notification(
        recipient_name: on_call.user_name,
        recipient_email: on_call.user_email,
        channel: "slack",
        escalation_level: 0
      )
    else
      Rails.logger.warn "[Notifier] No on-call found for service: #{@incident[:service]}"
    end

    # Step 2: Get escalation policies and schedule them
    policies = EscalationPolicy.policies_for(@incident[:service])

    policies.each do |policy|
      if policy.notify_after_minutes == 0
        # Level 1: send immediately
        send_notification(
          recipient_name: policy.contact_name,
          recipient_email: policy.contact_email,
          channel: policy.contact_method,
          escalation_level: policy.level
        )
      else
        # Levels 2+: schedule for later via ActiveJob
        # The job will check if the incident is still unacknowledged before sending
        EscalationJob.set(wait: policy.notify_after_minutes.minutes).perform_later(
          @incident.to_json,
          policy.id
        )
      end
    end

    Rails.logger.info "[Notifier] Finished processing incident ##{@incident[:id]}"
  end

  private

  def send_notification(recipient_name:, recipient_email:, channel:, escalation_level:)
    # Create the notification record first (status: pending)
    notification = Notification.create!(
      incident_id: @incident[:id],
      incident_title: @incident[:title],
      severity: @incident[:severity],
      service: @incident[:service],
      recipient_name: recipient_name,
      recipient_email: recipient_email,
      channel: channel,
      status: "pending",
      escalation_level: escalation_level
    )

    # Dispatch via the appropriate channel
    begin
      case channel
      when "email"
        deliver_email(notification)
      when "slack"
        deliver_slack(notification)
      when "webhook"
        deliver_webhook(notification)
      end

      notification.update!(status: "sent", sent_at: Time.current)
      Rails.logger.info "[Notifier] Sent #{channel} to #{recipient_email} (level #{escalation_level})"
    rescue StandardError => e
      notification.update!(status: "failed", error_message: e.message)
      Rails.logger.error "[Notifier] Failed #{channel} to #{recipient_email}: #{e.message}"
    end
  end

  def deliver_email(notification)
    # In production: use ActionMailer to send real emails.
    # For now, log the email that would be sent.
    Rails.logger.info "[Email] To: #{notification.recipient_email}"
    Rails.logger.info "[Email] Subject: [SEV#{notification.severity}] #{notification.incident_title}"
  end

  def deliver_slack(notification)
    # In production: POST to Slack Incoming Webhook URL.
    # For now, log the message.
    Rails.logger.info "[Slack] To: #{notification.recipient_email}"
    Rails.logger.info "[Slack] Message: :rotating_light: SEV#{notification.severity} — #{notification.incident_title} (#{notification.service})"
  end

  def deliver_webhook(notification)
    # In production: POST to a configured webhook URL.
    Rails.logger.info "[Webhook] Sending to configured endpoint for #{notification.recipient_email}"
  end
end
