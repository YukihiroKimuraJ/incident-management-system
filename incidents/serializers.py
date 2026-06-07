from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Incident, IncidentUpdate, Postmortem


class UserSummarySerializer(serializers.ModelSerializer):
    """Lightweight user representation for embedding in other responses."""
    class Meta:
        model = User
        fields = ['id', 'username', 'email']


class IncidentUpdateSerializer(serializers.ModelSerializer):
    author = UserSummarySerializer(read_only=True)

    class Meta:
        model = IncidentUpdate
        fields = ['id', 'incident', 'message', 'author', 'created_at']
        read_only_fields = ['author', 'created_at']


class PostmortemSerializer(serializers.ModelSerializer):
    author = UserSummarySerializer(read_only=True)

    class Meta:
        model = Postmortem
        fields = [
            'id', 'incident', 'summary', 'root_cause', 'impact',
            'detection', 'mitigation', 'action_items',
            'author', 'created_at', 'updated_at',
        ]
        read_only_fields = ['author', 'created_at', 'updated_at']


class IncidentSerializer(serializers.ModelSerializer):
    commander = UserSummarySerializer(read_only=True)
    created_by = UserSummarySerializer(read_only=True)
    updates = IncidentUpdateSerializer(many=True, read_only=True)
    postmortem = PostmortemSerializer(read_only=True)

    # Write-only fields for assigning users by ID
    commander_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(), source='commander',
        write_only=True, required=False, allow_null=True,
    )

    # Computed field: time from creation to resolution
    mttr_seconds = serializers.SerializerMethodField()

    class Meta:
        model = Incident
        fields = [
            'id', 'title', 'description', 'severity', 'status', 'service',
            'commander', 'commander_id', 'created_by',
            'created_at', 'updated_at', 'acknowledged_at', 'resolved_at',
            'mttr_seconds', 'updates', 'postmortem',
        ]
        read_only_fields = ['created_by', 'created_at', 'updated_at']

    def get_mttr_seconds(self, obj):
        """Calculate Mean Time To Resolve for this incident."""
        if obj.resolved_at and obj.created_at:
            delta = obj.resolved_at - obj.created_at
            return int(delta.total_seconds())
        return None


class IncidentListSerializer(serializers.ModelSerializer):
    """Lighter serializer for list views — no nested updates/postmortem."""
    commander = UserSummarySerializer(read_only=True)
    created_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = Incident
        fields = [
            'id', 'title', 'severity', 'status', 'service',
            'commander', 'created_by',
            'created_at', 'updated_at', 'acknowledged_at', 'resolved_at',
        ]
