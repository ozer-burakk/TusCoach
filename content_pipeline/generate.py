# Deferred — Content generation pipeline (section 8 of SPEC.md)
#
# This script will call a frontier LLM (Claude / GPT-4o) to author novel TUS
# questions. It MUST produce a source_citation for every correct answer.
# Local models are NOT used for authoring (see SPEC.md §4 and §8).
#
# Usage (placeholder):
#   python generate.py --subject biyokimya --subtopic glikoliz --count 5
