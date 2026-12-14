#!/usr/bin/env bash
# Proves Rooms works without dsh-weave: a disposable container profile with
# dsh-chat and the local delivery plugin only, no host mounts or credentials.
set -euo pipefail
cd "$(dirname "$0")/../.."
COPYFILE_DISABLE=1 tar --format=ustar --exclude=.git --exclude=node_modules --exclude=internal -cf - dsh-chat dsh-bridge dsh-connect |
  docker run --rm -i --entrypoint sh dsh-lab:0.3.0-rc.1 -ec '
    tar xf -
    export DSH_INSTALL_DIR="$(npm root -g)/@deepseek-ai/dsh"
    mkdir -p "$DSH_HOME/profiles/web"
    cd "$DSH_HOME/profiles/web"
    printf "packages:\n  - .\nnodeLinker: hoisted\nautoInstallPeers: false\noverrides:\n  dsh-chat: file:/lab/dsh-chat\n  dsh-bridge: file:/lab/dsh-bridge\n" > pnpm-workspace.yaml
    printf "%s" "{\"name\":\"chat-lab\",\"private\":true,\"dsh\":{\"profile\":{\"bundles\":[\"@deepseek-ai/dsh-base\",\"@deepseek-ai/dsh-web-app\"]}}}" > package.json
    dsh plugin --profile web add file:/lab/dsh-chat file:/lab/dsh-bridge
    node -e "const fs=require(\"fs\"),p=process.env.DSH_HOME+\"/profiles/web/package.json\",j=JSON.parse(fs.readFileSync(p));j.dsh??={};j.dsh.profile??={};j.dsh.profile.bundles=[\"@deepseek-ai/dsh-base\",\"@deepseek-ai/dsh-web-app\",\"dsh-chat\",\"dsh-bridge\"];fs.writeFileSync(p,JSON.stringify(j,null,2))"
    node -e "const p=require(process.env.DSH_HOME+\"/profiles/web/package.json\"),d=Object.keys(p.dependencies).sort().join();if(d!==\"dsh-bridge,dsh-chat\")throw new Error(\"unexpected profile: \"+d)"
    # The probe imports the transport from the source copy, which has no own
    # node_modules in the container. Mirror the installed profile plus the host
    # runtime peers, which the DSH plugin loader would normally provide.
    mkdir -p /lab/node_modules/@deepseek-ai
    for d in "$DSH_HOME/profiles/web/node_modules"/*; do ln -sfn "$d" /lab/node_modules/$(basename "$d"); done
    for d in "$DSH_INSTALL_DIR/node_modules/@deepseek-ai"/*; do ln -sfn "$d" /lab/node_modules/@deepseek-ai/$(basename "$d"); done
    timeout 60 dsh --patch /lab/dsh-chat/test/standalone.yml --profile web --no-open --port 0 >/tmp/host.log 2>&1 || true
    sed -e "s/token=[A-Za-z0-9_-]*/token=***/g" /tmp/host.log | tail -12
    grep -q CHAT_STANDALONE_READY /tmp/host.log
  '
