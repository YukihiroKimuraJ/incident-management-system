-- Incident frequency by severity and service
--
-- Helps identify:
-- - Services that are "noisy" (too many low-severity incidents)
-- - Services with recurring critical incidents (need systemic fixes)
-- - Time patterns (more incidents during deployments? weekends?)

SELECT
    service,
    severity,
    date_trunc('day', created_at) AS day,
    COUNT(*) AS incident_count
FROM ims_dev.incident_events
WHERE
    event_type = 'created'
    AND year >= CAST(year(current_date - interval '30' day) AS VARCHAR)
GROUP BY service, severity, date_trunc('day', created_at)
ORDER BY day DESC, severity ASC;
