# Read-only controller for the notification audit log.
# Notifications are created by the IncidentNotifier service,
# not directly by API consumers. This is intentional —
# only the system should create notification records.
module Api
  module V1
    class NotificationsController < ApplicationController
      def index
        notifications = Notification.all.order(created_at: :desc)
        notifications = notifications.for_incident(params[:incident_id]) if params[:incident_id].present?
        render json: notifications
      end

      def show
        notification = Notification.find(params[:id])
        render json: notification
      end
    end
  end
end
