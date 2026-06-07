# Receives incident events from the Django API and triggers notifications.
#
# Django would call POST /api/v1/webhooks/incident with the incident payload
# whenever a new incident is created or its status changes.
#
# This is the integration point between Django (incident management)
# and Rails (notification/escalation).
module Api
  module V1
    class WebhooksController < ApplicationController
      # POST /api/v1/webhooks/incident
      def incident
        # Validate required fields
        required = %i[id title severity service]
        missing = required.select { |f| params[f].blank? }

        if missing.any?
          render json: { error: "Missing fields: #{missing.join(', ')}" }, status: :bad_request
          return
        end

        incident_data = {
          id: params[:id],
          title: params[:title],
          severity: params[:severity].to_i,
          status: params[:status] || "triggered",
          service: params[:service],
          description: params[:description]
        }

        # Run the notification flow
        IncidentNotifier.new(incident_data).call

        render json: {
          status: "processed",
          incident_id: incident_data[:id],
          message: "Notification flow triggered"
        }, status: :ok
      end
    end
  end
end
