# Future Razorpay integration

Razorpay is reserved for the later S5 phase. The current repository has no Razorpay client, credentials, checkout, subscriptions or webhooks.

Keep payment verification and agency subscription transitions provider independent. The future provider adapter should support server-side subscription creation, cancellation, webhook verification and payment reconciliation. Store nullable external identifiers and enforce provider-specific uniqueness. A provider event must map to a trusted agency and agreed price before it can reach the same transactional activation or renewal boundary as verified manual payments.

Test in the Razorpay sandbox before enabling live collection. Verify signatures from the raw request body, deduplicate and audit events, handle out-of-order renewals and refunds, and reconcile provider records with the agency ledger. A browser checkout success indication cannot verify a payment.
