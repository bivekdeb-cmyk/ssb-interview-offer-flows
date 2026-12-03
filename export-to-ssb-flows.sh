#!/bin/zsh
# Builds the UG prototype as a static export under /ug-admissions and copies it into ../ssb-flows/public/ug-admissions.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
rsync -a --exclude .git --exclude .next --exclude node_modules --exclude out "$HERE/" "$TMP/"
ln -s "$HERE/node_modules" "$TMP/node_modules"
cd "$TMP"
BP=/ug-admissions
sed -i '' "s#\"/ssb-mark.svg\"#\"$BP/ssb-mark.svg\"#g" components/*.tsx components/screens/*.tsx
sed -i '' "s#\`/illus/#\`$BP/illus/#g" components/ui.tsx
python3 - <<'PY'
p='components/shell.tsx'; t=open(p).read()
t=t.replace('setSrc(`${path}?frame=1&screen=','setSrc(`/ug-admissions${path}?frame=1&screen=')
t=t.replace('`${path}?frame=1`','`/ug-admissions${path}?frame=1`')
t=t.replace('framePath = fw?.location.pathname ?? null;','framePath = fw?.location.pathname.replace(/^\\/ug-admissions/, "") ?? null;')
t=t.replace('e.data.path !== window.location.pathname','e.data.path !== window.location.pathname.replace(/^\\/ug-admissions/, "")')
open(p,'w').write(t)
PY
cat > next.config.ts <<'CFG'
import type { NextConfig } from "next";
const nextConfig: NextConfig = { output: "export", basePath: "/ug-admissions", images: { unoptimized: true }, devIndicators: false };
export default nextConfig;
CFG
npx next build > build.log 2>&1 || { tail -30 build.log; exit 1; }
rm -rf "$HERE/../ssb-flows/public/ug-admissions"
cp -R out "$HERE/../ssb-flows/public/ug-admissions"
echo "exported to ssb-flows/public/ug-admissions"
