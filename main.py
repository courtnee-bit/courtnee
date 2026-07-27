"""Minimal app that talks to an Anthropic managed agent over a streaming session.

Flow:
  1. Create a session that references a pre-created agent + environment.
  2. Open the SSE event stream *before* sending anything (stream-first — the
     stream only delivers events emitted after it opens).
  3. Send a `user.message` event.
  4. Print `agent.message` text as it streams back.
  5. Finish on `session.status_idle` (terminal stop_reason) or
     `session.status_terminated`; exit cleanly on errors.

Auth: reads ANTHROPIC_API_KEY (or an `ant auth login` profile) from the env.
"""

import sys

import anthropic

# Pre-created agent + environment. The agent config (model, system, tools) lives
# on the agent object, so the session only needs to reference it by ID.
AGENT_ID = "agent_01VRmTqVReDpbLPNBNkqK4QK"
ENVIRONMENT_ID = "env_014mGM8rPyWnfxPEJpcVd7u4"


def main() -> int:
    prompt = " ".join(sys.argv[1:]) or "Hello! Briefly introduce yourself."

    client = anthropic.Anthropic()

    try:
        session = client.beta.sessions.create(
            agent=AGENT_ID,
            environment_id=ENVIRONMENT_ID,
        )
    except anthropic.APIError as exc:
        print(f"Failed to create session: {exc}", file=sys.stderr)
        return 1

    print(f"Session: {session.id}")
    print(
        "Trace: "
        f"https://platform.claude.com/workspaces/default/sessions/{session.id}\n"
    )

    try:
        # Stream-first: open the stream, THEN send the message.
        with client.beta.sessions.events.stream(session_id=session.id) as stream:
            client.beta.sessions.events.send(
                session_id=session.id,
                events=[
                    {
                        "type": "user.message",
                        "content": [{"type": "text", "text": prompt}],
                    }
                ],
            )

            for event in stream:
                if event.type == "agent.message":
                    for block in event.content:
                        if block.type == "text":
                            print(block.text, end="", flush=True)

                elif event.type == "session.status_idle":
                    # Idle is transient (e.g. awaiting a tool result). Only stop
                    # on a terminal stop_reason; `requires_action` means the
                    # agent is waiting on us, so keep going.
                    stop_reason = getattr(event, "stop_reason", None)
                    if getattr(stop_reason, "type", None) == "requires_action":
                        continue
                    print()  # trailing newline after the streamed text
                    break

                elif event.type == "session.status_terminated":
                    print("\n[session terminated]", file=sys.stderr)
                    break

                elif event.type == "session.error":
                    message = getattr(getattr(event, "error", None), "message", "unknown")
                    print(f"\n[session error: {message}]", file=sys.stderr)
                    return 1

    except anthropic.APIError as exc:
        print(f"\nAPI error: {exc}", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print("\nInterrupted.", file=sys.stderr)
        return 130

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
