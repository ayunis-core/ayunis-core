Release Keynotes
Which full-screen release keynote each user has seen; the keynotes themselves live in the frontend

A release keynote is a full-screen presentation of a release, shown once to existing users the first time they open Ayunis after it. The keynotes (scenes, copy, media) ship with the frontend in `widgets/release-keynote`, so a keynote is available exactly when the release that contains its feature is deployed, with or without Announcable. This module only stores who has seen which keynote.

`ReleaseKeynoteViewRecord` (`release_keynote_views`) is one row per user and keynote: `userId` (FK to users, ON DELETE CASCADE) and `keynoteKey` (the stable key of the keynote in the frontend registry, at most 64 characters), unique together. The key references nothing in the database.

`ReleaseKeynotesController` (`/release-keynotes`) is behind the `releaseKeynotesEnabled` feature flag (`FEATURE_RELEASE_KEYNOTES_ENABLED`, off by default; disabled → 404).

| Method | Path                          | Use case                                                                                                                                           |
| ------ | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/release-keynotes/state`     | `FindMyReleaseKeynoteStateUseCase` — `joinedAt` (when the current user was created) and `seenKeys`; the frontend picks the keynote to play from it |
| POST   | `/release-keynotes/:key/seen` | `MarkReleaseKeynoteSeenUseCase` (204) — `INSERT … ON CONFLICT DO NOTHING`, so marking twice writes nothing; the key must be lowercase kebab case   |

The frontend plays only the newest keynote published after `joinedAt` while it is unseen, and marks it seen as soon as it plays, so users who joined after a release never see its keynote and an older unseen keynote never plays after a newer one.
