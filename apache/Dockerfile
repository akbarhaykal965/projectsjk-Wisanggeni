FROM php:8.3-apache

# Install ekstensi PHP untuk MariaDB/MySQL dan aktifkan mod_rewrite
RUN docker-php-ext-install pdo pdo_mysql mysqli \
    && a2enmod rewrite

WORKDIR /var/www/html
