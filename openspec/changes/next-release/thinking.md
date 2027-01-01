# Thinking behind the rules

### Spec first for new behaviour
- Rules: New behaviour is thought through before it is built; Small tweaks and lab need no spec
- Pushback: a spec for everything would end the fast try-and-see loop the owner asked for in November, so small tweaks and lab stay free of it. A written instruction can be skipped, so the check refuses rules without thinking behind them.
- Edge cases:
  - he is in a hurry: "just build it" skips the questions; the assumptions are listed
  - a tweak turns out to need a rule: it moves to the spec-first way
  - he changes his mind on beta: the spec changes with the page
  - someone builds a feature and calls it a tweak: the check can't see that, the go-live review looks for it
  - the chat, built before this rule: its spec waits until the owner wants it, and it stays off production until then
- Assumed: nothing
- Approved: 2027-01-01, "Yes, except I don't care about the chat specs just yet"
