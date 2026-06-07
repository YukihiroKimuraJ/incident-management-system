module Api
  module V1
    class EscalationPoliciesController < ApplicationController
      before_action :set_policy, only: [:show, :update, :destroy]

      def index
        policies = EscalationPolicy.all
        policies = policies.for_service(params[:service]) if params[:service].present?
        render json: policies
      end

      def show
        render json: @policy
      end

      def create
        policy = EscalationPolicy.new(policy_params)

        if policy.save
          render json: policy, status: :created
        else
          render json: { errors: policy.errors.full_messages }, status: :unprocessable_entity
        end
      end

      def update
        if @policy.update(policy_params)
          render json: @policy
        else
          render json: { errors: @policy.errors.full_messages }, status: :unprocessable_entity
        end
      end

      def destroy
        @policy.destroy
        head :no_content
      end

      private

      def set_policy
        @policy = EscalationPolicy.find(params[:id])
      end

      def policy_params
        params.require(:escalation_policy).permit(
          :service, :level, :notify_after_minutes,
          :contact_name, :contact_email, :contact_method
        )
      end
    end
  end
end
