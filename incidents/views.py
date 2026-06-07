from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone

from .models import Incident, IncidentUpdate, Postmortem
from .serializers import (
    IncidentSerializer, IncidentListSerializer,
    IncidentUpdateSerializer, PostmortemSerializer,
)


class IncidentViewSet(viewsets.ModelViewSet):
    """
    CRUD API for incidents.

    DRF's ModelViewSet automatically provides:
    - GET /incidents/          → list all incidents
    - POST /incidents/         → create a new incident
    - GET /incidents/{id}/     → retrieve one incident
    - PUT /incidents/{id}/     → full update
    - PATCH /incidents/{id}/   → partial update
    - DELETE /incidents/{id}/  → delete
    """
    queryset = Incident.objects.select_related(
        'commander', 'created_by', 'postmortem'
    ).prefetch_related('updates__author')
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'description', 'service']
    ordering_fields = ['severity', 'status', 'created_at']

    def get_serializer_class(self):
        """Use a lighter serializer for list views to improve performance."""
        if self.action == 'list':
            return IncidentListSerializer
        return IncidentSerializer

    def perform_create(self, serializer):
        """Automatically set created_by to the current user."""
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=['post'])
    def acknowledge(self, request, pk=None):
        """
        Custom action: POST /incidents/{id}/acknowledge/
        Transitions an incident to 'acknowledged' and records the timestamp.
        """
        incident = self.get_object()
        incident.status = Incident.Status.ACKNOWLEDGED
        incident.acknowledged_at = timezone.now()
        incident.save()
        return Response(IncidentSerializer(incident).data)

    @action(detail=True, methods=['post'])
    def resolve(self, request, pk=None):
        """
        Custom action: POST /incidents/{id}/resolve/
        Transitions an incident to 'resolved' and records the timestamp.
        """
        incident = self.get_object()
        incident.status = Incident.Status.RESOLVED
        incident.resolved_at = timezone.now()
        incident.save()
        return Response(IncidentSerializer(incident).data)


class IncidentUpdateViewSet(viewsets.ModelViewSet):
    """
    Timeline updates for incidents.
    Nested under incidents: /incidents/{incident_id}/updates/
    """
    serializer_class = IncidentUpdateSerializer

    def get_queryset(self):
        """Filter updates to the parent incident."""
        return IncidentUpdate.objects.filter(
            incident_id=self.kwargs['incident_pk']
        ).select_related('author')

    def perform_create(self, serializer):
        serializer.save(
            incident_id=self.kwargs['incident_pk'],
            author=self.request.user,
        )


class PostmortemViewSet(viewsets.ModelViewSet):
    """CRUD for postmortems."""
    queryset = Postmortem.objects.select_related('incident', 'author')
    serializer_class = PostmortemSerializer

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)
