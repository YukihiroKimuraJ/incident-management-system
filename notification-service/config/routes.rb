Rails.application.routes.draw do
  # Health check — used by ECS/load balancers
  get "up" => "rails/health#show", as: :rails_health_check

  namespace :api do
    namespace :v1 do
      # RESTful resources — auto-generates standard CRUD routes:
      #   GET    /api/v1/schedules          → index
      #   POST   /api/v1/schedules          → create
      #   GET    /api/v1/schedules/:id       → show
      #   PATCH  /api/v1/schedules/:id       → update
      #   DELETE /api/v1/schedules/:id       → destroy
      resources :on_call_schedules, path: "schedules" do
        # Custom collection route (not tied to a specific :id)
        get "current_on_call", on: :collection
      end

      resources :escalation_policies, path: "policies"
      resources :notifications, only: [:index, :show]

      # Webhook endpoint for receiving incidents from Django
      post "webhooks/incident", to: "webhooks#incident"
    end
  end
end
