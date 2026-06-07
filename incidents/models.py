from django.db import models
from django.contrib.auth.models import User


class Incident(models.Model):
    """
    Core incident record.
    Maps to real-world SRE incidents — each row represents one event
    that impacted service reliability.
    """

    # Severity levels (SEV1 = most critical)
    class Severity(models.IntegerChoices):
        SEV1 = 1, 'SEV1 - Critical'
        SEV2 = 2, 'SEV2 - Major'
        SEV3 = 3, 'SEV3 - Minor'
        SEV4 = 4, 'SEV4 - Low'

    # Incident lifecycle states
    class Status(models.TextChoices):
        TRIGGERED = 'triggered', 'Triggered'
        ACKNOWLEDGED = 'acknowledged', 'Acknowledged'
        INVESTIGATING = 'investigating', 'Investigating'
        IDENTIFIED = 'identified', 'Identified'
        MITIGATED = 'mitigated', 'Mitigated'
        RESOLVED = 'resolved', 'Resolved'

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    severity = models.IntegerField(choices=Severity.choices, default=Severity.SEV3)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.TRIGGERED
    )
    service = models.CharField(max_length=100, help_text='Affected service name')

    # People
    commander = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='commanded_incidents',
        help_text='Incident commander leading the response'
    )
    created_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='created_incidents'
    )

    # Timestamps — critical for MTTR calculations
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    acknowledged_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'[{self.get_severity_display()}] {self.title}'


class IncidentUpdate(models.Model):
    """
    Timeline entries for an incident.
    Each update records what happened and when — this becomes
    the incident timeline you'd see in PagerDuty or incident.io.
    """
    incident = models.ForeignKey(
        Incident, on_delete=models.CASCADE, related_name='updates'
    )
    message = models.TextField()
    author = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f'Update on {self.incident.title} at {self.created_at}'


class Postmortem(models.Model):
    """
    Post-incident review document.
    Every resolved incident should have one — this is where you
    capture root cause, impact, and action items to prevent recurrence.
    """
    incident = models.OneToOneField(
        Incident, on_delete=models.CASCADE, related_name='postmortem'
    )
    summary = models.TextField(help_text='Brief summary of what happened')
    root_cause = models.TextField(help_text='What caused the incident')
    impact = models.TextField(help_text='Customer/business impact')
    detection = models.TextField(
        help_text='How the incident was detected (monitoring, customer report, etc.)'
    )
    mitigation = models.TextField(help_text='Steps taken to resolve')
    action_items = models.TextField(help_text='Follow-up tasks to prevent recurrence')
    author = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'Postmortem: {self.incident.title}'
