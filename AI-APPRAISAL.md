# Photo appraisal

The Fomo Agent photo tab sends a selected JPEG, PNG or WebP (up to 4 MB) to
`POST /api/agent/valuate` when the user requests an appraisal. The result can
prefill a sale draft. Publishing remains a separate user action.

## Configuration

Set `GEMINI_API_KEY` and `GEMINI_APPRAISAL_ENABLED=true` in the deployment
environment to opt into paid inference. Without both settings, the endpoint
returns an explicitly illustrative local reference when the supplied model
matches a known example. It otherwise reports that appraisal is unavailable.

The integration requests `gemini-2.5-flash`. Google's model page currently
marks that identifier deprecated and says requests are routed to a replacement.
Confirm model availability and pricing with Google before enabling it.

## Limitations

Prices are model-generated estimates, without live market grounding. Visible
condition cannot establish authenticity or device functionality. SAR is
informational and the listing form uses EGP. The draft does not publish the
photo or schedule an auction.

Tests exercise the handler with a simulated provider and its fallback. A real
provider call requires deployment credentials and has not been verified here.
