# Krampusnacht: Snowflake Summit — v0.9.79

Adds an optional shared online top-10 leaderboard using the existing Supabase `public.leaderboard` table and its anonymous SELECT/INSERT RLS policies. Gameplay and hero rigs are unchanged.

## Configure Supabase

1. Open `js/supabase-config.js`.
2. Replace `PASTE_SUPABASE_PUBLISHABLE_KEY_HERE` with the project's **Publishable** key.
3. Keep the Project URL as supplied in the config. Do not use a secret or service-role key.
4. The table is expected to have `initials`, `score`, and `character` columns. The browser sends only those three fields.

The leaderboard appears after the completed victory sequence. Players enter exactly three letters. Scores are submitted only after Krampus is defeated and all 24 presents have been rescued, including the final-run bonuses.

Serve this folder over localhost (do not open `index.html` directly) so Phaser and the game assets load correctly:

```bash
python3 -m http.server 8768 --bind 127.0.0.1
```

Then open http://127.0.0.1:8768/.
