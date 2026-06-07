-- On-call load distribution
--
-- Shows how many incidents each commander handled.
-- Use this to identify:
-- - Uneven on-call burden (one person handling 80% of incidents)
-- - Services that need more investment (too many incidents)
-- - On-call burnout risk

SELECT
    commander,
    service,
    COUNT(*) AS incidents_handled,
    AVG(mttr_seconds) / 60.0 AS avg_mttr_minutes,
    SUM(CASE WHEN severity = 1 THEN 1 ELSE 0 END) AS sev1_count,
    SUM(CASE WHEN severity = 2 THEN 1 ELSE 0 END) AS sev2_count
FROM ims_dev.incident_events
WHERE
    event_type = 'resolved'
    AND commander IS NOT NULL
    AND year >= CAST(year(current_date - interval '30' day) AS VARCHAR)
GROUP BY commander, service
ORDER BY incidents_handled DESC;
