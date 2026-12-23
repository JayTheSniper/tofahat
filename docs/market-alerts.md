# Market alerts

The notification flow is opt-in. It records selected categories, terms, cities, and a small, recent interest signal list on the device and with each push subscription. This is a deterministic ranking/filter, not a paid LLM call. The worker sends a push only for a market that matches those settings.

## Production setup

1. Apply `supabase/migrations/20270105000000_market_alert_push.sql` to the production Supabase project.
2. Configure `FOMO_MARKET_PUSH_CRON_SECRET` as a long random secret and deploy it as a Vercel environment variable. The scheduled route rejects requests without it.
3. Generate a P-256 VAPID key pair with Node:

   ```sh
   node -e "const c=require('node:crypto').createECDH('prime256v1');c.generateKeys();console.log('FOMO_VAPID_PUBLIC_KEY='+c.getPublicKey().toString('base64url'));console.log('FOMO_VAPID_PRIVATE_KEY='+c.getPrivateKey().toString('base64url'))"
   ```

4. Set the matching public value as `FOMO_VAPID_PUBLIC_KEY` and `NEXT_PUBLIC_FOMO_VAPID_PUBLIC_KEY`; keep the private value only as `FOMO_VAPID_PRIVATE_KEY`. Set `FOMO_VAPID_SUBJECT` to a monitored support address.
5. Use a Vercel plan that permits a one-minute schedule. The configured background sender is checked once per minute; browser and OS delivery timing can still vary.

Until those server settings and the migration are applied, the UI keeps foreground-only reminders and explicitly reports that background Push is not configured. iOS web push requires the user to add the PWA to the Home Screen and grant notification permission.
