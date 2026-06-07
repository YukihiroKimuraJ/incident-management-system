from django.contrib import admin
from .models import Incident, IncidentUpdate, Postmortem


class IncidentUpdateInline(admin.TabularInline):
    """Show timeline updates inline on the incident detail page."""
    model = IncidentUpdate
    extra = 1


@admin.register(Incident)
class IncidentAdmin(admin.ModelAdmin):
    list_display = ['title', 'severity', 'status', 'service', 'commander', 'created_at']
    list_filter = ['severity', 'status', 'service']
    search_fields = ['title', 'description']
    inlines = [IncidentUpdateInline]


@admin.register(Postmortem)
class PostmortemAdmin(admin.ModelAdmin):
    list_display = ['incident', 'author', 'created_at']
