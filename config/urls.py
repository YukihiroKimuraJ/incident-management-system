from django.contrib import admin
from django.urls import path, include
from rest_framework import permissions
from drf_yasg.views import get_schema_view
from drf_yasg import openapi

# Swagger/OpenAPI schema configuration
schema_view = get_schema_view(
    openapi.Info(
        title='Incident Management API',
        default_version='v1',
        description='SRE Incident Management System API',
    ),
    public=True,
    permission_classes=[permissions.AllowAny],
)

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/', include('incidents.urls')),
    # Swagger UI — browse and test the API interactively
    path('swagger/', schema_view.with_ui('swagger', cache_timeout=0), name='swagger-ui'),
    # ReDoc — alternative, cleaner API docs
    path('redoc/', schema_view.with_ui('redoc', cache_timeout=0), name='redoc'),
]
