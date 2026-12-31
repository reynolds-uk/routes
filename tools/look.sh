W=$1; D="$PWD/tools/dump.sh"; node tools/pretend.mjs & 
mkdir -p ~/shop; cd ~/shop; git init -q; echo "# Shop" > README.md; git add .; git -c user.name=n -c user.email=n@example.com commit -qm s
h() { echo; echo "######## $*"; }
screen() { tmux capture-pane -p -J -t x -S -120 | grep -v '^\s*$' | cut -c1-160; }
if [ $W = copilot ]; then
  npm i --silent --prefix /tmp/t @github/copilot; export PATH=/tmp/t/node_modules/.bin:$PATH
  h version; copilot --version; h mcp; copilot mcp add --help; copilot mcp remove --help; h skill; copilot skill --help; copilot skill list; h help; copilot --help | cut -c1-170; h hooks; copilot help hooks | cut -c1-220 | head -120; h providers; copilot help providers | head -90
  mkdir -p ~/.copilot/hooks; node -e 'const h={};for(const e of ["sessionStart","userPromptSubmitted","postToolUse","errorOccurred","sessionEnd","agentStop"])h[e]=[{type:"command",bash:process.argv[1]+" "+e,timeoutSec:10}];console.log(JSON.stringify({version:1,hooks:h}))' $D > ~/.copilot/hooks/look.json
  echo '{"trustedFolders":["'$HOME'/shop"],"trusted_folders":["'$HOME'/shop"]}' > ~/.copilot/config.json
  export COPILOT_OFFLINE=true COPILOT_PROVIDER_BASE_URL=http://127.0.0.1:8123/v1 COPILOT_PROVIDER_API_KEY=nobody COPILOT_MODEL=gpt-5.4
  tmux new-session -d -s x -x 130 -y 45 "copilot --allow-all-tools -i 'Write half.txt please'; sleep 5"
  for i in 1 2 3 4 5 6; do sleep 15; h screen $i; screen | tail -40; done
  h state; find ~/.copilot -type f | head -40; for f in $(find ~/.copilot/session-state -name '*.jsonl'); do echo "== $f"; cut -c1-700 $f | head -40; done
  h alone; copilot --allow-all-tools --output-format json -p 'Write half.txt please' | cut -c1-400 | tail -20; echo "exit ${PIPESTATUS[0]}"
fi
if [ $W = grok ]; then
  npm i --silent --prefix /tmp/t @xai-official/grok; export PATH=/tmp/t/node_modules/.bin:$PATH
  h version; grok --version; h help; grok --help | cut -c1-170; grok mcp add --help | cut -c1-150; grok export --help | cut -c1-150
  mkdir -p ~/.grok/hooks; node -e 'const h={};for(const e of ["SessionStart","UserPromptSubmit","PostToolUse","StopFailure","SessionEnd","Stop"])h[e]=[{hooks:[{type:"command",command:process.argv[1]+" "+e,timeout:10}]}];console.log(JSON.stringify({hooks:h}))' $D > ~/.grok/hooks/look.json
  printf '[models]\ndefault = "ours"\n\n[model.ours]\nmodel = "one"\nname = "Ours"\nbase_url = "http://127.0.0.1:8123/v1"\napi_key = "nobody"\ncontext_window = 200000\n' > ~/.grok/config.toml
  export XAI_API_KEY=nobody GROK_DISABLE_AUTOUPDATER=1
  tmux new-session -d -s x -x 130 -y 45 "grok --yolo 'Write half.txt please'; sleep 5"
  for i in 1 2 3 4 5 6; do sleep 15; h screen $i; screen | tail -40; done
  h state; find ~/.grok -type f | grep -v /docs/ | head -60; for f in $(find ~/.grok/sessions -name 'chat_history.jsonl'); do echo "== $f"; cut -c1-700 $f | tail -12; done; cat ~/.grok/sessions/*/*/summary.json | head -40
  h alone; timeout 100 grok --yolo --output-format json -p 'Write half.txt please' | cut -c1-600 | tail -20; echo "exit ${PIPESTATUS[0]}"; h processes; ps -eo pid,ppid,args | grep -i grok | cut -c1-150
fi
if [ $W = hermes ]; then
  curl -fsSL https://hermesagent.com/install.sh -o /tmp/i.sh; h install; (bash /tmp/i.sh --help | head -40); (timeout 500 bash /tmp/i.sh --skip-setup </dev/null 2>&1 | tail -25 | cut -c1-160)
  export PATH=$HOME/.local/bin:$HOME/.hermes/bin:$PATH; which hermes; h version; timeout 60 hermes --version; h help; timeout 60 hermes chat --help | cut -c1-150 | head -70; timeout 60 hermes plugins --help | head -30; timeout 60 hermes sessions export --help | head -30; ls ~/.hermes
  hermes config path; cp ~/.hermes/config.yaml /tmp/before.yaml
  hermes mcp add routes --command echo --args hi </dev/null | tail -5
  mkdir -p ~/.hermes/plugins/look; printf 'name: look\nversion: "1.0"\ndescription: Look\nprovides_hooks:\n  - on_session_end\n  - api_request_error\n  - pre_llm_call\n' > ~/.hermes/plugins/look/plugin.yaml
  cat > ~/.hermes/plugins/look/__init__.py <<'P'
import json, os
def register(ctx):
    def keep(name):
        def f(**k):
            with open("/tmp/dump.txt", "a") as o:
                o.write("=== %s pid=%s cwd=%s\n%s\n" % (name, os.getpid(), os.getcwd(), json.dumps({a: (b if isinstance(b, (int, float, type(None))) else str(b)[:200]) for a, b in k.items()})))
        return f
    for n in ("on_session_start", "on_session_end", "api_request_error", "pre_llm_call", "post_tool_call"):
        ctx.register_hook(n, keep(n))
P
  h enable; hermes plugins enable look </dev/null; hermes config set model.provider custom; hermes config set model.base_url http://127.0.0.1:8123/v1; hermes config set model.api_key nobody; hermes config set model.default one; diff /tmp/before.yaml ~/.hermes/config.yaml | head -60
  tmux new-session -d -s x -x 130 -y 45 "hermes chat --yolo -q 'Write half.txt please'; sleep 5"
  for i in 1 2 3 4 5 6 7 8; do sleep 15; h screen $i; screen | tail -40; done
  h sessions; hermes sessions list | head; ID=$(hermes sessions list | grep -oE '[0-9]{8}_[0-9]{6}_[0-9a-f]+' | head -1); hermes sessions export --session-id $ID - | cut -c1-2500 | head -20
  h alone; timeout 150 hermes -z 'Write half.txt please' --yolo; echo "exit $?"
fi
h dump; cat /tmp/dump.txt; h calls; cut -c1-1700 /tmp/calls.txt | head -40; exit 0
