# Деплой POLIGRAFPLAST на постоянный HTTPS-хостинг (24/7)

Проект полностью готов к запуску на **Render.com** (бесплатный тариф, свой постоянный HTTPS без заглушек) или **Railway / VPS** через `Dockerfile`.

## Вариант 1 — Render.com (самый простой, ~2 минуты, бесплатно)

1. Загрузите папку `poligrafplast` в свой приватный или публичный репозиторий на **GitHub**.
2. Откройте [https://dashboard.render.com](https://dashboard.render.com) → нажмите **New + → Blueprint**.
3. Выберите ваш GitHub-репозиторий — Render автоматически прочитает файл `render.yaml`, соберёт Docker-образ на Node 24, сгенерирует криптостойкий `JWT_SECRET` и выдаст постоянную HTTPS-ссылку вида `https://poligrafplast.onrender.com`.
4. После первого входа в `/admin` смените стартовый пароль во вкладке **«Контент і FAQ»**.

> **Совет по БД на Render:** на бесплатном тарифе Render файловая система сбрасывается после перезапуска контейнера. Если нужны постоянные сохранения заявок/товаров на продакшне, подключите Render Persistent Disk (mount path `/app/server/data`) или разверните на VPS через Docker Compose.

## Вариант 2 — Запуск на своём VPS (Ubuntu/Debian)

```bash
cp .env.example .env
# Задайте JWT_SECRET, ADMIN_INIT_PASSWORD и ALLOWED_ORIGINS=https://poligrafplast.com
docker build -t poligrafplast .
docker run -d --name poligrafplast --restart unless-stopped \
  -p 127.0.0.1:3001:3001 \
  --env-file .env \
  -v $(pwd)/server/data:/app/server/data \
  -v $(pwd)/server/uploads:/app/server/uploads \
  -v $(pwd)/server/logs:/app/server/logs \
  poligrafplast
```

Затем подключите готовый Nginx-конфиг из `deploy/nginx-https.conf` и выпустите сертификат Let's Encrypt (`certbot --nginx -d poligrafplast.com -d www.poligrafplast.com`).
