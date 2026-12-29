# Practice sessions

Choose the requested format. For mixed practice, rotate through these prompts.

| Mode | Example prompt |
| --- | --- |
| Recognition | What does *immutable* mean when describing a data structure? |
| Reverse recall | Which word describes a value that cannot change after creation? |
| Fill the gap | A value that cannot change after creation is called ____. (Starts with i.) |

## Extra spelling practice

For a spelling drill use `practice --json --limit N` with the requested count
(default 10). Add `--missed` for mistakes only. Ask for one English word from
its definition. Wait for a guess. On request, hint with the first letter and
length. Offer one retry for missed words at the end. Count correct, assisted,
skipped and recovered words separately. Keep the drill read-only, even if
a card is due. Never run `grade` during this drill.

## Scheduled review

1. Load `due --json` for scheduled practice or `missed --json` for mistakes.
   Keep the answers private. If there are no matching cards, say so and stop.
2. Ask one question. Use fresh examples. A plausible synonym deserves a hint
   about the intended term. Wait for the response.
3. Explain the answer briefly in the learner's preferred language. For example,
   “Immutable nghĩa là bất biến. An immutable object cannot change after creation.”
4. For scheduled practice, let the learner choose good or again unless they
   asked for automatic grading. Grade only attempted, due cards. Run
   `grade WORD good --json` or `grade WORD again --json` and report the returned
   date. If another session already graded it, refresh the queue.
5. Keep missed-word drills ungraded unless the learner requests a scheduled
   review and the word is due. Leave skipped cards unchanged. Stop at the
   requested limit or on request and summarize actual results.
