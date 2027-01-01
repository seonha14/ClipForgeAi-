---
name: uploadin-publish
description: Publish or schedule one short-form video to connected TikTok, YouTube Shorts, Instagram Reels and Facebook Reels accounts through the UploadIn API, and poll the job status.
---

# UploadIn Publish API

UploadIn posts one video to a creator's connected TikTok, YouTube Shorts,
Instagram Reels and Facebook Reels accounts, immediately or on a schedule.

API access is currently by beta invitation. Every request needs the account
owner's API key in the `X-API-Key` header; read it from the environment
(e.g. `UPLOADIN_API_KEY`), never hardcode or print it. Base URL:
`https://uploadin.id`.

## 1. List connected accounts

`GET /api/v1/accounts` with header `X-API-Key: $UPLOADIN_API_KEY`.
Use the returned account IDs to choose publish targets.

## 2. Publish a video

`POST /api/v1/publish` with header `X-API-Key: $UPLOADIN_API_KEY`.
Send JSON with an HTTPS `video_url`, or multipart form data with the file in
the `video` field. Fields:

- `title` (string, required)
- `description` (string, optional)
- `hashtags` (array of strings, or a space/comma-separated string)
- `accounts` (array of account IDs from step 1, or `"all"`)
- `mode`: `"now"` (default) or `"schedule"` with `scheduled_at` (ISO 8601)
- `stagger_minutes` (optional, 0-1440): spacing between accounts

Add an `Idempotency-Key` header (8-200 printable characters, unique per
publish) so a retry cannot double-post.

## 3. Poll the result

`GET /api/v1/uploads/:id` with the same header, until the job is published
or failed. `GET /api/v1/queue` lists queued jobs.

## Public pages

- Home: https://uploadin.id/
- Demo (example data, no sign-in): https://uploadin.id/demo
- Join the beta: https://uploadin.id/join
- Privacy: https://uploadin.id/privacy-policy
- Terms: https://uploadin.id/terms-of-service
- Contact: support@uploadin.id
