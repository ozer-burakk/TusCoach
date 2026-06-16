# Deferred — Adversarial verification pass (section 8 of SPEC.md)
#
# Independent LLM call that checks:
#   1. Is there more than one defensible correct answer?
#   2. Is the cited guideline current?
#   3. Is the stem unambiguous?
# Questions that fail any check are rejected and not forwarded to review_gate.
