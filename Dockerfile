FROM php:8.2-apache

# Copie tous les fichiers du projet dans le dossier du serveur Apache
COPY . /var/www/html/

# Configure les permissions d'écriture pour l'écriture des salons de jeu (.json)
RUN mkdir -p /var/www/html/games && \
    chown -R www-data:www-data /var/www/html/ && \
    chmod -R 777 /var/www/html/games

EXPOSE 80
