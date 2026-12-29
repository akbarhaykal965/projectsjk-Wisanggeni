FROM jasonrivers/nagios:4.5.7

# Install check_mysql agar monitoring MariaDB 100% reproducible tanpa instalasi manual
RUN apt-get update \
    && apt-get install -y --no-install-recommends monitoring-plugins-standard \
    && ln -sf /usr/lib/nagios/plugins/check_mysql /opt/nagios/libexec/check_mysql \
    && rm -rf /var/lib/apt/lists/*
