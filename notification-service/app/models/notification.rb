# Notification log: records every notification attempt.
#
# This is an audit trail — critical for SRE because you need to prove
# that on-call was actually notified during an incident review.
class Notification < ApplicationRecord
  validates :incident_id, presence: true
  validates :incident_title, presence: true
  validates :severity, presence: true
  validates :recipient_email, presence: true
  validates :channel, presence: true, inclusion: { in: %w[email slack webhook] }
  validates :status, presence: true, inclusion: { in: %w[pending sent failed] }

  scope :for_incident, ->(incident_id) { where(incident_id: incident_id) }
  scope :pending, -> { where(status: "pending") }
  scope :sent, -> { where(status: "sent") }
  scope :failed, -> { where(status: "failed") }
end
