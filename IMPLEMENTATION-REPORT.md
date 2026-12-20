# Tofahat v4.0 implementation report

## Changes

- Arabic-first marketplace, instant locale switching, glass navigation, supplied brand image, search and model filters.
- Eight local sample listings for fallback, with sample status displayed. Published verified reviews are shown only when returned by the database with verified handover and a five-star rating.
- Authenticated offer submission, counter-offers and response, guarded buy-now checkout, Care Kit and promotion quote flow.
- Legal, inspection, rewards, wallet, selling, offers, and role-checked administration routes.
- SQL migration for new fee snapshots, guarded checkout and quote RPCs, draft promotions, and listing/offer protection.
- Local PostgreSQL migration and checkout tests, fee and locale tests, environment template and README.

## Verification

- `npm run build` passed locally.
- `npm run lint` passed.
- `npm test` passed, including local PostgreSQL migration, checkout, promotion reservation, idempotency, and inspection checks.
- Tests use a reduced PostgreSQL schema fixture. Full Supabase RLS, concurrent sessions, provider webhooks, and end-to-end browser tests remain outstanding.

## Decisions and release holds

- The requested percentages are treated as seller commissions. Buyer commission is zero. The fixed EGP 500 inspection fee is allocated entirely to the engineer, following the handoff. Confirm this allocation before applying the migration.
- The connected production database contained 11 sample listings and no supplied evidence of eight verified live devices. No live inventory or reviews were fabricated or inserted.
- Promo terms were inferred from code names and are draft with zero funding. Confirm the terms and budgets before activation.
- Payment, payout, AI inspection, and push providers have not been configured. Orders remain awaiting payment. No payment webhook or real payouts are enabled.
- Legal pages are initial copy requiring local legal review. Automatic expiry/refund of reserved promo budget remains outstanding.
- The migration has not been applied to production. No production deployment or domain promotion has been performed.

## Production release status

The production migration was rejected by automatic approval review because it
changes financial calculations, security grants, RPCs, constraints and tables.
It requires explicit approval for this exact production mutation. Commerce
actions remain gated until the migration is approved and verified.
