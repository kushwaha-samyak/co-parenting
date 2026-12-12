# Live Swagger message persistence — 11 December 2026

Verified against AWS development account `737498657979`, `ap-south-1`, database
`co_parenting`. The browser used the Google session for `samyak.rout@gmail.com`;
no token was entered or extracted.

The user's `POST /api/v1/message-checks` calls returned HTTP 200. They are previews
and do not persist messages. The response appears in Swagger's **Server response**
section below Execute and the generated request preview.

A labelled synthetic save test through Swagger's form used:

- Subject: `Swagger persistence verification 2026-12-11 04:39 UTC`
- Idempotency-Key: `swagger-persistence-20261211-0439`
- Message ID: `f839f95f8b2effe629cd0122b14093b5`
- Sender: `samyak.rout@gmail.com`
- Saved at: `2026-12-11T04:40:16.2440199Z`

The uppercase subject triggered a tone warning, correctly returning HTTP 409 until
Confirmed was checked. `POST /api/v1/messages` then returned HTTP 201. A repeat of
the identical request returned the same record. `GET /api/v1/messages` returned
HTTP 200 with the saved message.

Direct PostgreSQL verification used an SSM tunnel, validated RDS TLS and the
restricted `co_parenting_app` role. All queries ran in a repeatable-read,
read-only transaction. The ID, subject, body, sender and hash matched the API
response. Exactly **one** row existed for the test subject after replay. The
preview-only subjects had **zero** saved rows in the same private workspace.
The operator command actually run was
`AWS_PROFILE=tesserix-development go run ./.local/verify-message` from
`services/api`; it loaded credentials directly from Secrets Manager in memory
and emitted only the scoped verification result. The temporary SSM tunnel was
closed afterward. The labelled saved test record was retained.
