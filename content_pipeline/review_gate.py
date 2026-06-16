# Deferred — Human approval queue via Telegram (section 8 of SPEC.md)
#
# Pushes verified + tagged questions to a Telegram bot for physician review.
# Approved questions receive status='approved' and are inserted into the DB.
# Physician approval target: ~30 seconds per question.
