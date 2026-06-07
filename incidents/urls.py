from rest_framework.routers import DefaultRouter
from . import views

# DRF Router auto-generates URL patterns from ViewSets:
#   /incidents/           → list, create
#   /incidents/{pk}/      → retrieve, update, delete
#   /postmortems/         → list, create
#   /postmortems/{pk}/    → retrieve, update, delete
router = DefaultRouter()
router.register(r'incidents', views.IncidentViewSet)
router.register(r'postmortems', views.PostmortemViewSet)

urlpatterns = router.urls
