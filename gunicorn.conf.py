# Gunicorn configuration for production deployment
# Docs: https://docs.gunicorn.org/en/stable/settings.html

# Use gthread worker class (threads instead of processes)
# - More memory-efficient than sync workers (shared memory space)
# - Good for I/O-bound apps (DB queries, API calls)
# - Each worker spawns multiple threads
worker_class = 'gthread'

# Number of worker processes
# Rule of thumb: (2 * CPU cores) + 1
workers = 3

# Threads per worker
# Each worker handles this many concurrent requests
threads = 4

# Bind address
bind = '0.0.0.0:8000'

# Request timeout (seconds) — kill workers that hang
timeout = 30

# Graceful restart timeout
graceful_timeout = 30

# Log level
loglevel = 'info'

# Access log format (useful for monitoring/observability)
accesslog = '-'
access_log_format = '%(h)s %(l)s %(u)s %(t)s "%(r)s" %(s)s %(b)s "%(f)s" "%(a)s" %(D)s'
# %(D)s = request time in microseconds — essential for latency monitoring
