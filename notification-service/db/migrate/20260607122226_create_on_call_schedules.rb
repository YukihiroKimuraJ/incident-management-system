class CreateOnCallSchedules < ActiveRecord::Migration[8.1]
  def change
    create_table :on_call_schedules do |t|
      t.string :service
      t.string :user_name
      t.string :user_email
      t.datetime :start_time
      t.datetime :end_time
      t.boolean :active

      t.timestamps
    end
  end
end
