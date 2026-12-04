# ACCA Compass: overview
Live at https://acca-study-compass.lovable.app.
Pages: home, `exam.$id`, settings, auth. Rules in `src/lib/acca.ts` with tests (progress and next exam).
Linked progress: counts from the ATX and AA apps, parsed in `linked-progress.ts`; the URLs (with secret tokens) live in vault secret `acca_linked_sources` as JSON {"ATX": url, "AA": url}, read by `linked_sources()` (0008). Never put them in git. New tokens set 4 Dec 2026.
