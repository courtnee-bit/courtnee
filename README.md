# courtnee

Minimal Python app that talks to an Anthropic **managed agent** over a streaming
session, using the [Anthropic SDK](https://github.com/anthropics/anthropic-sdk-python).

It creates a session against a pre-created agent + environment, opens the event
stream, sends a user message, and prints the agent's reply as it streams.

## Setup

```bash
pip install -r requirements.txt
export ANTHROPIC_API_KEY=sk-ant-...   # or run: ant auth login
```

## Run

```bash
python main.py "your prompt here"
```

With no argument it sends a default greeting.

## What it does

- **Agent:** `agent_01VRmTqVReDpbLPNBNkqK4QK` (referenced by ID — the model,
  system prompt, and tools live on the agent object, not the session)
- **Environment:** `env_014mGM8rPyWnfxPEJpcVd7u4`
- Creates a session with `client.beta.sessions.create`
- Opens the SSE stream with `client.beta.sessions.events.stream` **before**
  sending, then sends a `user.message` via `client.beta.sessions.events.send`
- Prints `agent.message` text blocks as they arrive
- Finishes on `session.status_idle` (terminal stop reason) or
  `session.status_terminated`; exits non-zero on `session.error`
