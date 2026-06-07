-- MTTR (Mean Time To Resolve) by service, by week
--
-- This is the #1 SRE metric. It tells you how long it takes
-- to resolve incidents for each service. Trending upward = bad.
--
-- Athena scans only the partitions (date ranges) you specify,
-- so always include partition filters to control cost.

SELECT
    service,
    date_trunc('week', created_at) AS week,
    COUNT(*) AS incident_count,
    AVG(mttr_seconds) / 60.0 AS avg_mttr_minutes,
    APPROX_PERCENTILE(mttr_seconds / 60.0, 0.50) AS p50_mttr_minutes,
    APPROX_PERCENTILE(mttr_seconds / 60.0, 0.95) AS p95_mttr_minutes,
    MAX(mttr_seconds) / 60.0 AS max_mttr_minutes
FROM ims_dev.incident_events
WHERE
    event_type = 'resolved'
    AND mttr_seconds IS NOT NULL
    -- Partition filter: only scan last 90 days
    AND year >= CAST(year(current_date - interval '90' day) AS VARCHAR)
GROUP BY service, date_trunc('week', created_at)
ORDER BY week DESC, avg_mttr_minutes DESC;
