# Запуск (бесплатные тарифы)
1. Распакуйте архив. На github.com: Sign up, затем New repository → Create repository → uploading an existing file. Перетащите содержимое папки → Commit changes.
2. supabase.com: New project. Задайте имя и пароль базы.
3. SQL Editor → New query: вставьте весь файл supabase/migrations/001_init.sql → Run (один раз).
4. Project Settings → API Keys (и Data API): скопируйте Project URL и ключ anon / publishable. Ключ service_role / secret никуда не вставляйте.
5. vercel.com: войдите через GitHub → Add New → Project → Import. В Environment Variables добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY → Deploy.
6. Supabase: Authentication → URL Configuration → Site URL: адрес вашего сайта Vercel.
7. Проверка: зарегистрируйтесь, подтвердите почту, откройте пак, обновите страницу. Карты должны остаться.

Обновления: загрузите изменённые файлы в GitHub, Vercel соберёт сайт сам. Изменения базы добавляйте новыми файлами 002_*.sql, старый не перезапускайте.

Добавить персонажа пока можно в Supabase: Table Editor → characters → Insert row.

Бесплатные лимиты: неактивный проект Supabase может приостанавливаться, встроенная отправка писем сильно ограничена, резервные копии не гарантированы (выгружайте таблицы сами). Vercel Hobby предназначен для некоммерческого использования.

Локально (Node 20+): скопируйте .env.example в .env, затем npm install && npm run dev.

# Бои и админ-панель
1. SQL Editor: выполните supabase/migrations/002_battles.sql (один раз).
2. Edge Functions → Deploy a new function → Via Editor. Имя: game. Файл index.ts замените содержимым нашего index.ts, добавьте файл engine.ts → Deploy.
3. В настройках функции выключите проверку JWT (Verify JWT): токен проверяет сам код.
4. Edge Functions → Secrets: ADMIN_EMAILS = ваша почта. Зарегистрируйтесь в игре с ней и подтвердите почту. Не отключайте подтверждение почты (Confirm email).
5. Обновите файлы в GitHub. Появится вкладка «Админ».

Код способности: async function execute(context, api).
context: self, target, ally (самый раненый союзник), enemies, allies.
api.damage(цель, число до 200); api.heal(союзник, до 100); api.applyEffect(цель, {type, duration до 3, value до 30}).
type: stun, atkUp, defDown, counter, guard. Лимиты: 100 мс, 8 МБ, 20 действий.

# Обновление 3
SQL Editor: выполните 003_manage.sql (один раз). В функции game замените index.ts новым и нажмите Deploy. Обновите файлы в GitHub.

# Обновление 4
Выполните 004_profile.sql, замените index.ts в функции game (Deploy), обновите файлы в GitHub.
Google (по желанию): создайте OAuth Client в Google Cloud Console, включите Authentication → Providers → Google в Supabase, в Vercel задайте VITE_GOOGLE_AUTH=true и сделайте Redeploy.
Резервная копия игровых таблиц (без паролей и картинок): команда в начале scripts/backup.mjs. Ключ service_role держите только у себя на компьютере. Автоматического восстановления из этого файла пока нет.

# Обновление 5
Выполните 005_packs.sql, замените index.ts в функции game, обновите файлы в GitHub. Special Pack выключен: включите его в админ-панели.
Проверка ключей на компьютере: npm run check:config. Восстановление из копии: scripts/restore.mjs (только в тот же проект).

# Обновление 6
Выполните 006_hide_state.sql, замените в функции game ОБА файла (index.ts и engine.ts), обновите файлы в GitHub.
Новый эффект для способностей: await api.applyEffect(context.self, {type:"extraTurn"}).
