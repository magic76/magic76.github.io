#!/usr/bin/env bash
# Opt-in staging only. No PR creation, merge, credentials, or protection bypass.
set -euo pipefail
# Reserve status 3 solely for the explicit legacy selection above any Git I/O.
trap 'exit 1' ERR
publisher="${1:?publisher required}"
case "$publisher" in spa|shorts-pages|briefing|shorts-ai) ;; *) echo "Unknown publisher" >&2; exit 1;; esac
selection="${KOOLO_PUBLISH_STAGE:-}"
case "$selection" in ''|spa|shorts-pages|briefing|shorts-ai|all) ;; *) echo "Invalid KOOLO_PUBLISH_STAGE" >&2; exit 1;; esac
if [[ "$selection" != "$publisher" && "$selection" != all ]]; then
  exit 3 # explicit legacy route; caller may use its existing direct push
fi
[[ "${GITHUB_REF:-}" == refs/heads/master ]] || { echo "Staging requires a master workflow run" >&2; exit 1; }
[[ "${GITHUB_RUN_ID:-}" =~ ^[0-9]+$ && "${GITHUB_RUN_ATTEMPT:-}" =~ ^[0-9]+$ ]] || { echo "Invalid run identity" >&2; exit 1; }
git fetch --no-tags origin master
base="$(git rev-parse origin/master)"
head="$(git rev-parse HEAD)"
# Never publish a stale build or include another source commit.
[[ "$(git rev-list --parents -n 1 HEAD)" == "$head $base" ]] || { echo "Generated commit is not a single child of current master" >&2; exit 1; }
list="$(mktemp)"
trap 'rm -f "$list"' EXIT
git diff --name-only --no-renames -z "$base" "$head" > "$list"
count=0
while IFS= read -r -d '' path; do
  case "$publisher:$path" in
    spa:crew-app/*|spa:package-lock.json|shorts-pages:features/teacher/shorts/*|briefing:web-spa/public/briefings/*|briefing:crew-app/briefings/*|briefing:web-spa/public/language-news/*|shorts-ai:content/crew-shorts/approved/*|shorts-ai:features/teacher/shorts/*) ;;
    *) echo "Unexpected generated path: $path" >&2; exit 1;;
  esac
  count=$((count+1))
done < "$list"
[[ "$count" -gt 0 ]] || { echo "Empty generated commit" >&2; exit 1; }
branch="publish-stage/$publisher/$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
# No force, no master push, and no fallback if staging fails.
git push origin "HEAD:refs/heads/$branch"
printf 'Staged %s at %s (base %s); NOT deployed.\n' "$branch" "$head" "$base"
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  printf 'Publisher staging only: `%s` at `%s` (base `%s`). No master push or deployment.\n' "$branch" "$head" "$base" >> "$GITHUB_STEP_SUMMARY"
fi
