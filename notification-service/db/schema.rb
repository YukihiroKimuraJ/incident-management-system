# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_06_07_122249) do
  create_table "escalation_policies", force: :cascade do |t|
    t.string "contact_email"
    t.string "contact_method"
    t.string "contact_name"
    t.datetime "created_at", null: false
    t.integer "level"
    t.integer "notify_after_minutes"
    t.string "service"
    t.datetime "updated_at", null: false
  end

  create_table "notifications", force: :cascade do |t|
    t.string "channel"
    t.datetime "created_at", null: false
    t.text "error_message"
    t.integer "escalation_level"
    t.integer "incident_id"
    t.string "incident_title"
    t.string "recipient_email"
    t.string "recipient_name"
    t.datetime "sent_at"
    t.string "service"
    t.integer "severity"
    t.string "status"
    t.datetime "updated_at", null: false
  end

  create_table "on_call_schedules", force: :cascade do |t|
    t.boolean "active"
    t.datetime "created_at", null: false
    t.datetime "end_time"
    t.string "service"
    t.datetime "start_time"
    t.datetime "updated_at", null: false
    t.string "user_email"
    t.string "user_name"
  end
end
