class CreateNotifications < ActiveRecord::Migration[8.1]
  def change
    create_table :notifications do |t|
      t.integer :incident_id
      t.string :incident_title
      t.integer :severity
      t.string :service
      t.string :recipient_name
      t.string :recipient_email
      t.string :channel
      t.string :status
      t.integer :escalation_level
      t.datetime :sent_at
      t.text :error_message

      t.timestamps
    end
  end
end
