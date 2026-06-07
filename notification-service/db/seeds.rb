# Sample on-call schedules
# find_or_create_by! is idempotent — safe to run multiple times
puts "Seeding on-call schedules..."

OnCallSchedule.find_or_create_by!(service: "payment-api", user_email: "alice@example.com") do |s|
  s.user_name = "Alice Chen"
  s.start_time = Time.current.beginning_of_week
  s.end_time = Time.current.end_of_week
  s.active = true
end

OnCallSchedule.find_or_create_by!(service: "auth-service", user_email: "bob@example.com") do |s|
  s.user_name = "Bob Smith"
  s.start_time = Time.current.beginning_of_week
  s.end_time = Time.current.end_of_week
  s.active = true
end

OnCallSchedule.find_or_create_by!(service: "cdn", user_email: "carol@example.com") do |s|
  s.user_name = "Carol Kim"
  s.start_time = Time.current.beginning_of_week
  s.end_time = Time.current.end_of_week
  s.active = true
end

# Sample escalation policies for payment-api
puts "Seeding escalation policies..."

EscalationPolicy.find_or_create_by!(service: "payment-api", level: 1) do |p|
  p.notify_after_minutes = 0
  p.contact_name = "Alice Chen"
  p.contact_email = "alice@example.com"
  p.contact_method = "slack"
end

EscalationPolicy.find_or_create_by!(service: "payment-api", level: 2) do |p|
  p.notify_after_minutes = 10
  p.contact_name = "Dave Wilson (Team Lead)"
  p.contact_email = "dave@example.com"
  p.contact_method = "email"
end

EscalationPolicy.find_or_create_by!(service: "payment-api", level: 3) do |p|
  p.notify_after_minutes = 30
  p.contact_name = "Eve Rodriguez (VP Eng)"
  p.contact_email = "eve@example.com"
  p.contact_method = "webhook"
end

puts "Seeding complete!"
