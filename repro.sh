#!/usr/bin/env bash
# Edits three modules that call each other, builds, and checks the saved call graph. Repeats until a build
# has left a call out of the graph, or the builds are used up.
#
#   ./repro.sh        up to 30 builds
#   ./repro.sh 100    up to 100 builds
set -euo pipefail

builds="${1:-30}"
files="app/repro_page.ex app/repro/pipeline.ex app/repro/steps.ex"

# Adds a comment line at the top of the file, or takes it away again. Either moves every line number, which
# is enough for Hologram to see the module as edited.
toggle() {
  if head -1 "$1" | grep -q '^# edited$'; then
    tail -n +2 "$1" > "$1.tmp"
  else
    { echo '# edited'; cat "$1"; } > "$1.tmp"
  fi

  mv "$1.tmp" "$1"
}

echo "first build"
HOLOGRAM_START=1 mix compile > /dev/null

for build in $(seq 1 "$builds"); do
  for file in $files; do toggle "$file"; done
  HOLOGRAM_START=1 mix compile > /dev/null

  result="$(mix run --no-start check_graph.exs)"
  echo "build $build: $(echo "$result" | sed -n 1p)"

  if ! echo "$result" | sed -n 1p | grep -q 'saved graph: 0$'; then
    echo "$result" | tail -n +2
    echo
    echo "The saved call graph is broken, and so is the page's bundle."
    echo "Start the app (mix holo), open /repro and click the button."
    exit 1
  fi
done

echo "no build lost a call in $builds builds"
