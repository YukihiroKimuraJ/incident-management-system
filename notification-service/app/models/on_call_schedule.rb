# On-call schedule: who's responsible for which service and when.
#
# In a real system, this would integrate with PagerDuty or OpsGenie.
# Here we model it directly so you can see how on-call routing works.
class OnCallSchedule < ApplicationRecord
  # Validations — prevent bad data at the model layer.
  # Even if the API doesn't validate, the database won't save invalid records.
  validates :service, presence: true
  validates :user_name, presence: true
  validates :user_email, presence: true, format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :start_time, presence: true
  validates :end_time, presence: true

  # Scopes — reusable query filters.
  # Usage: OnCallSchedule.active.for_service("payment-api").current
  scope :active, -> { where(active: true) }

  # Find who's currently on call (now falls between start and end time)
  scope :current, -> { where("start_time <= ? AND end_time >= ?", Time.current, Time.current) }

  # Filter by service name
  scope :for_service, ->(service) { where(service: service) }

  # Find the on-call person for a given service right now.
  # Returns nil if nobody is on call (which should trigger an escalation).
  def self.current_on_call(service)
    active.current.for_service(service).first
  end
end
