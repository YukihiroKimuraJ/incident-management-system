class CreateEscalationPolicies < ActiveRecord::Migration[8.1]
  def change
    create_table :escalation_policies do |t|
      t.string :service
      t.integer :level
      t.integer :notify_after_minutes
      t.string :contact_name
      t.string :contact_email
      t.string :contact_method

      t.timestamps
    end
  end
end
