# Clinovara edge router

`clinovara.com` serves both editions from one address. A Cloudflare Worker (`worker.js`) sends each request to the
India app or the US app on Railway, and the address bar stays `clinovara.com`.

**How it picks the app**
1. A keyword in the link: `/india`, `/in`, `/us`, `/usa` or `?region=india|in|us|usa`. The choice is also saved in a cookie.
2. The `cv_region` cookie, set by a keyword, the website's footer switch, or an earlier visit.
3. The visitor's IP country from Cloudflare: India goes to the India app.
4. Otherwise, the US app.

**Domains**
- `www.clinovara.com` redirects to `clinovara.com`.
- An India clinic owner who is travelling opens `clinovara.com/india` once and stays on India from then on.

## Set up (once)

1. **Move DNS to Cloudflare.** Add `clinovara.com` to a Cloudflare account (the free plan is enough). In GoDaddy,
   replace the nameservers with the two Cloudflare gives you. Wait until Cloudflare shows the zone as **Active**.
   Remove any old `www` / `@` records that point at the previous site.
2. **Deploy the Worker** from this folder:

   ```bash
   npx wrangler login
   npx wrangler deploy
   ```

   `wrangler.toml` attaches the Worker to `clinovara.com` and `www.clinovara.com` as custom domains. Cloudflare
   creates the DNS records and certificates itself.
3. **Point both apps at the shared address.** On both Railway services (`web` and `web-us`), set:
   - `CLINOVARA_APP_URL_US=https://clinovara.com` and `CLINOVARA_APP_URL_IN=https://clinovara.com`. The website's
     links then stay on `clinovara.com`, and the Worker routes them.
   - `CLINOVARA_FRONTEND_URL=https://clinovara.com/india` on `web`, and `https://clinovara.com/us` on `web-us`.
     Links in emails and invites then always open the right edition.

## Check

```bash
curl -sI https://clinovara.com/ | grep -i x-cv-region
curl -sI https://clinovara.com/india | grep -i -E 'x-cv-region|set-cookie'
```

- The first command should print `us (ip)` from outside India.
- The second should print `in (keyword)` and a `cv_region=in` cookie.
- Set `DEBUG_HEADER = "0"` in `wrangler.toml` to hide these headers.

## Test locally

```bash
node --test worker.test.mjs
EDGE_LIVE=1 node --test worker.test.mjs
```

The first runs the routing tests. The second also sends requests through the Worker to the live Railway apps.
