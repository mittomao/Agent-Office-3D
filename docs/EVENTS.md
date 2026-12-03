# Event Contract — Agent Office 3D

All event schemas and TypeScript types live exclusively in `packages/protocol`.
**Rule:** Any protocol change MUST update the Zod schema in `packages/protocol` first before updating server emitters or frontend consumers.

## Envelope Format

Every WebSocket message is wrapped in a validated `EventEnvelope`:

```text
{ id: string, ts: number (ms epoch), seq: number (monotonic >= 0), event: OfficeEvent }
```

- **Ordering**: `seq` is strictly increasing per stream/session. Consumers process events in `seq` order and deduplicate by `id`.
- **Reconnect & Resume**: Clients store the highest processed `seq` as `lastSeq` and pass it when reconnecting to `/ws` so missed events are replayed in order before live streaming resumes.

## Event Catalog

| Event | Payload Fields | Emitted By | 3D Reaction |
| --- | --- | --- | --- |
| `agent.state` | `agentId`, `state` (`idle \| thinking \| walking \| working \| talking`) | Agent runtime / Mock runner | Blends robot skeleton into target pose (breathing, head tilt + dots, typing, nodding) |
| `agent.moveTo` | `agentId`, `target` (`"desk" \| "meeting" \| "lounge" \| { x, z }`) | Orchestrator / Agent runtime | Stands if seated, computes A* path around obstacles, walks at constant speed to target |
| `agent.say` | `agentId`, `to?`, `text` | Agent runtime | Displays overhead speech bubble (~4s fade) and plays talking head-nod animation |
| `tool.call` | `agentId`, `tool`, `status` (`start \| end`), `summary?` | Tool executor | Moves/keeps agent seated at desk in `working` (typing) state; pulses monitor activity |
| `task.update` | `taskId`, `title`, `status` (`todo \| running \| done \| failed`), `priority?` (`normal \| important`), `assigneeId?` | Orchestrator / BullMQ worker | Updates task board UI and highlights the assigned agent's status |
| `approval.request` *(planned)* | `approvalId`, `agentId`, `tool`, `summary`, `status` (`pending \| approved \| denied`) | Security gate / Tool executor | Pauses agent in `thinking`/`idle` with warning badge; prompts user modal for approval |
