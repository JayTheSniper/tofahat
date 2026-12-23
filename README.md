# Fomodeal v4.0 | فوموديل

An Arabic-first marketplace for pre-owned iPhones in Egypt. The interface switches between Arabic and English immediately and remembers the selected language.

## Development

Use Node.js 22.18 or newer.

```sh
npm ci
cp .env.example .env.local
npm run dev
npm run lint
npm test
npm run build
```

Set the Supabase project URL and public anon or publishable key in `.env.local`. Configure the same variables in the Vercel project. Never expose a service-role key. Without configuration the marketplace displays eight explicitly labelled sample listings. Samples cannot receive offers or purchases.

## Marketplace

Browse and filter listings, open listing details, submit offers, and create an order through the authenticated checkout. The Offers page supports acceptance, rejection, withdrawal and counter-offers. Email OTP sign-in requires the Supabase email template and provider configuration. The four-tab dock links to the market, inspection, rewards, and wallet. Inspection, rewards and wallet show authenticated records. Cash withdrawals remain unavailable. The web app supports iOS Add to Home Screen with standalone display and app icons.

New orders use a seller commission of 7% for individuals or 4.5% for certified shops. The buyer commission is zero. Inspection costs EGP 500, allocated to the engineer. Care Kit is an optional EGP 649 add-on. Existing order snapshots are preserved.

## Promotions

The migration creates draft codes with zero budget. An authorized operator must confirm the promotion terms, allocate funding, and activate each code before use. The proposed values are EGP 50 for TOFAHAT50, the inspection fee for FREECHECK, EGP 550 off Care Kit for KIT99, and EGP 200 for AHMED200. Checkout validates eligibility and reserves budget atomically. A quote is revalidated at submission. Reserved budget requires an operator release if an unpaid order expires or is cancelled.

## Release

Review and test `supabase/migrations/20261220001858_tofahat_v4_fees.sql` against a staging copy of the current schema before applying it. The migration updates guarded order and inspection functions, adds checkout and quote RPCs, and protects listing and offer writes. It does not create verified inventory or reviews.

1. Back up the database and record existing function definitions and constraints.
2. Apply the migration to staging and run authenticated RLS, order concurrency, and payment-provider integration tests.
3. Configure real payment and payout providers before accepting payments. Only verified provider events may mark an order paid.
4. Confirm promo funding and activate approved codes.
5. Review the legal copy with Egyptian counsel and verify mobile and desktop Preview deployments before promotion.

Rollback requires restoring the previous function definitions and constraints from the backup. Preserve financial snapshots and reconcile outstanding v4 orders and promotion reservations before removing new columns or tables. See `IMPLEMENTATION-REPORT.md` for verification status.

## Commerce activation

The v4 checkout, counter-offers and inspection submission are gated by
`NEXT_PUBLIC_TOFAHAT_V4_COMMERCE_ENABLED`. Keep it false until the production
migration is explicitly approved, applied and verified. Rebuild after changing
the flag. Payments and promotions require their own provider setup and funding.

## Character and auctions

The supplied Fomodeal character artwork is used in the marketplace and floating guide. The guide respects reduced-motion preferences. Voice is opt-in and uses the browser's speech synthesis, with language and voice availability depending on the device. No human portraits are included in the character artwork.

Visit /auctions for the auction stage. A signed-in owner can start an ascending auction from their active listing. The server serializes bids, enforces the minimum increment and closing time, and exposes per-auction aliases in the public feed. The page refreshes every ten seconds while visible. Bids are non-binding offer requests. After closing, the winning bidder can create an ordinary pending offer for seller acceptance. Existing descending-auction tables remain unchanged. Auctions do not collect payments or automatically complete a purchase.

Apply both live-bidding migrations before deploying the auction interface. The grant migration explicitly restricts write RPCs to authenticated users.

## Social sign-in and sharing

Email OTP remains available. Facebook, X, Google and Apple buttons appear when enabled in Supabase Auth. Configure each provider in the provider console and Supabase, with the Supabase callback URL and allowed application redirect URLs. Snapchat, Instagram and TikTok require separately supported OAuth integrations and credentials. If configured as Supabase custom providers, list their IDs in NEXT_PUBLIC_TOFAHAT_CUSTOM_AUTH_PROVIDERS, for example custom:snapchat. Provider eligibility and permissions must be verified with each platform. WhatsApp sharing opens a user-initiated share link. WhatsApp messaging or phone OTP requires separate provider configuration.

The appearance menu supports system theme, time-of-day theme, and explicit light or dark preferences. The time-of-day setting uses the device's local time.

Public listing thumbnails use local device illustrations. Unreviewed external image URLs are retained in listing records and are never embedded in the public marketplace. A moderation workflow is needed before displaying seller photographs.

The white logo is a scalable SVG traced from the supplied artwork. The original chrome artwork is retained for light surfaces. Transparent assets adapt to the selected theme. Enlarged raster exports preserve the source design and cannot restore detail absent from the supplied image.

## Device guide and character motion

Records marked as samples appear as a device guide without prices or purchase actions. Published listings retain their transaction controls. Device previews provide an interactive, illustrative turntable for supported iPhones and link to the corresponding Apple specifications. Other products show an illustration without unverified measurements.

The character uses the supplied seated Fomodeal artwork. Small movements respect reduced-motion preferences. The source images are raster artwork, so enlargement cannot add original detail.

## Merchant launchpad

Open `/join` to set up a store, record the agreement, and publish 3–10 products as
5-minute auctions or fixed-price listings. Field representatives can open
`/join?kiosk=1&ref=MEMBER_CODE` and reset the local session between stores. Field
activation requires the existing phone-verified account and a sufficiently accurate
location. Public links open the store profile after publishing.

Apply `supabase/migrations/20270102000000_instant_launchpad_and_promo.sql` to the
existing production schema before using store setup. `FOMO2027` is seeded as a
**draft with zero budget**. The existing checkout applies percentage discounts to
the checkout total, so the campaign terms and funding must be approved before an
operator activates it. The seed does not issue 5,000-piaster wallet credits.

For generated reels, configure `AI_REEL_API_URL` and `AI_REEL_API_KEY` for a
provider accepting `title`, `image_urls`, `duration_seconds: 4`, `aspect_ratio:
"9:16"` and `locale`, and returning an HTTPS `video_url` or `url`. Generation after
publication is best effort. Owners can retry from their profile. Without a provider,
products remain available with their photos. Fomo Boost prepares a shareable link
and a budget estimate, then opens Meta Ads Manager for campaign review and payment.
It does not publish or charge for ads automatically. Instagram, TikTok and Snapchat
sharing uses the device share sheet where supported.
