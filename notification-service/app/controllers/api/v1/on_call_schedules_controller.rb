# CRUD controller for on-call schedules.
#
# Rails controllers follow REST conventions by default:
#   index  = GET /schedules       (list all)
#   show   = GET /schedules/:id   (get one)
#   create = POST /schedules      (create)
#   update = PATCH /schedules/:id (update)
#   destroy = DELETE /schedules/:id (delete)
#
# "Strong parameters" (schedule_params) is a Rails security feature
# that whitelists which fields can be mass-assigned. This prevents
# attackers from injecting fields like "admin: true" in a POST body.
module Api
  module V1
    class OnCallSchedulesController < ApplicationController
      before_action :set_schedule, only: [:show, :update, :destroy]

      def index
        schedules = OnCallSchedule.all

        # Optional filters via query params
        schedules = schedules.for_service(params[:service]) if params[:service].present?
        schedules = schedules.current if params[:current] == "true"

        render json: schedules
      end

      def show
        render json: @schedule
      end

      def create
        schedule = OnCallSchedule.new(schedule_params)

        if schedule.save
          render json: schedule, status: :created
        else
          render json: { errors: schedule.errors.full_messages }, status: :unprocessable_entity
        end
      end

      def update
        if @schedule.update(schedule_params)
          render json: @schedule
        else
          render json: { errors: @schedule.errors.full_messages }, status: :unprocessable_entity
        end
      end

      def destroy
        @schedule.destroy
        head :no_content
      end

      # Custom action: GET /schedules/current_on_call?service=payment-api
      # Returns who's currently on call for a given service.
      def current_on_call
        service = params[:service]
        unless service.present?
          render json: { error: "service parameter is required" }, status: :bad_request
          return
        end

        on_call = OnCallSchedule.current_on_call(service)

        if on_call
          render json: on_call
        else
          render json: { message: "No one currently on call for #{service}" }, status: :not_found
        end
      end

      private

      def set_schedule
        @schedule = OnCallSchedule.find(params[:id])
      end

      # Strong parameters — whitelist allowed fields
      def schedule_params
        params.require(:on_call_schedule).permit(
          :service, :user_name, :user_email, :start_time, :end_time, :active
        )
      end
    end
  end
end
