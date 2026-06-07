-- Time to acknowledge by severity
--
-- Measures how quickly on-call responds after an incident is triggered.
-- SRE best practice: SEV1 should be acknowledged within 5 minutes.
-- If this metric is high, your alerting/on-call process needs improvement.

SELECT
    severity,
    COUNT(*) AS total_incidents,

    -- Average time to acknowledge (in minutes)
    AVG(
        date_diff('second', created_at, acknowledged_at)
    ) / 60.0 AS avg_tta_minutes,

    -- Percentage acknowledged within SLA
    -- SEV1: 5min, SEV2: 15min, SEV3: 30min, SEV4: 60min
    ROUND(
        100.0 * SUM(
            CASE
                WHEN severity = 1 AND date_diff('second', created_at, acknowledged_at) <= 300 THEN 1
                WHEN severity = 2 AND date_diff('second', created_at, acknowledged_at) <= 900 THEN 1
                WHEN severity = 3 AND date_diff('second', created_at, acknowledged_at) <= 1800 THEN 1
                WHEN severity = 4 AND date_diff('second', created_at, acknowledged_at) <= 3600 THEN 1
                ELSE 0
            END
        ) / CAST(COUNT(*) AS DOUBLE),
        1
    ) AS pct_within_sla

FROM ims_dev.incident_events
WHERE
    event_type = 'acknowledged'
    AND acknowledged_at IS NOT NULL
    AND year >= CAST(year(current_date - interval '90' day) AS VARCHAR)
GROUP BY severity
ORDER BY severity;
