# LNA Quiz practice kit

These are public practice questions and fictional names. Keep actual questions, passwords, registrations and completed checklists out of this public repository.

## Set up

1. Use a fresh rehearsal event in development. The [operator guide](../convex/README.md) covers event creation and sign-in. Label it “LNA Practice” so operators can distinguish it from the competition.
2. In Admin → Accounts and credentials, issue a quizmaster password and register the six sample names in [roster.csv](roster.csv) individually. The CSV is a checklist for manual entry. Use made-up rehearsal credentials and send codes privately. Save the generated participant CSV before leaving the page.
3. Use different devices or browser profiles for the operator, players and audience. Sign in at /admin, /quizmaster, /participants and /audience. Open the stage from the operator screen. Check that a participant can sign in for rehearsal. After distributing the practice codes, switch this practice event to quiz day. Verify the old session loses access and the generated password works.
4. In Create a round, import each TXT file separately. Check the questions, points and answers in Preview before saving. Do not paste the instructions into the question bank.

| Question bank | Round title | Timer setting | Self-paced | Expected |
| --- | --- | --- | --- | --- |
| [host-led.txt](host-led.txt) | Practice 1 | 15 seconds default, with 15, 10 and 20 seconds specified in the file | Off | 3 questions, 4 points |
| [sixty-seconds.txt](sixty-seconds.txt) | Practice 2 | 60 seconds total | On | 6 questions, 6 points |

## Run the practice

- **Practice 1**. Open the round, read the rules, then start. Ask players to select an option and submit once. Pause before expiry, confirm submissions close, then resume. Confirm the host tracker counts only competitors. Reveal the answer, choose Next question, then Start question. Let one timer expire and check that late submissions are rejected. End the round after the final reveal.
- **Practice 2**. Start once. Players advance independently after each confirmed answer. Verify that the shared clock keeps counting down. Have one phone switch networks after a confirmed answer and check it resumes at the correct question. End only after submissions close.
- **Score check**. A perfect run earns 10 points across both rounds. Deliberately skipped or late answers reduce that score. Compare competitor and audience boards separately. Test an adjustment with a reason and confirm it appears in the audit log. Disqualify a practice player and check the podium and leaderboard.
- **Venue check**. Record actual mobile observations in a private copy of [phone-check.csv](phone-check.csv). Measure from the host starting the question to a readable prompt and from tapping Submit to visible confirmation. Flag results at or above two seconds. If multiple phones fall behind, pause before the deadline and confirm everyone has reconnected before resuming.

## Prepare approved materials later

Use one blank line between questions. Supply A through D choices as needed for MCQ and use the correct option letter in ANS. For TF use true or false. For FIB use the expected text and separate alternative spellings with a vertical bar. Use whole numbers for POINTS and TIME. Leave TIME out of a self-paced bank.

Use a new competition for the real event. Scores carry over between rounds in the same competition. The password cutover is permanent for that event.
