# Django Firehose Integration

## Setup

1. Install boto3:
```bash
pip install boto3
```

2. Copy `firehose_producer.py` to `incidents/signals.py`

3. Add settings to `config/settings.py`:
```python
# Firehose configuration
AWS_REGION = 'ap-northeast-1'
FIREHOSE_STREAM_NAME = 'ims-dev-incident-events'  # from terraform output
```

4. Connect the signal in `incidents/apps.py`:
```python
from django.apps import AppConfig

class IncidentsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'incidents'

    def ready(self):
        from django.db.models.signals import post_save
        from .signals import incident_post_save
        from .models import Incident
        post_save.connect(incident_post_save, sender=Incident)
```

## How it works

Every time an Incident is saved (created or updated), Django fires the
`post_save` signal. Our handler sends the event to Firehose, which
buffers records and writes Parquet files to S3 every 5 minutes or 128MB.
