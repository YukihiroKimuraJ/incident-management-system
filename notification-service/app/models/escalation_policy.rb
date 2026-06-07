# Escalation policy: defines who to contact at each escalation level.
#
# Example for "payment-api":
#   Level 1 (0 min):  On-call engineer → Slack
#   Level 2 (10 min): Team lead → Slack + Email
#   Level 3 (30 min): VP Engineering → Phone call
#
# If nobody acknowledges at level N, after notify_after_minutes
# the system escalates to level N+1.
class EscalationPolicy < ApplicationRecord
  validates :service, presence: true
  validates :level, presence: true, numericality: { greater_than: 0 }
  validates :notify_after_minutes, presence: true, numericality: { greater_than_or_equal_to: 0 }
  validates :contact_name, presence: true
  validates :contact_email, presence: true
  validates :contact_method, presence: true, inclusion: {
    in: %w[email slack webhook],
    message: "%{value} is not a valid contact method"
  }

  # Default ordering: escalate level 1 → 2 → 3
  default_scope { order(level: :asc) }

  scope :for_service, ->(service) { where(service: service) }

  # Get escalation policies for a service, ordered by level
  def self.policies_for(service)
    for_service(service).order(:level)
  end
end
