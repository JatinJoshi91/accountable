# Intent interview

Questions asked to refine `intent.md`, with the answers given.

## Records

1. What should deleting an organization or contact do to linked records?
   - Unlink and keep.
2. Which links must a contact or deal have?
   - An organization is required; a deal's main contact is optional.
3. If an activity is logged on a deal, where else should it show?
   - On the main contact's timeline too.
4. When a deal moves to Won or Lost, what happens to its close date, and can it be reopened?
   - It's set to today (editable), and the deal can be reopened.
5. Deleting an organization unlinks its contacts and deals, but they need an organization. What should happen?
   - The organization is required only on save: it's left blank until the record is next edited.
6. What happens to activities with nothing else to attach to when their record is deleted?
   - Keep them, unlinked.
7. Must a deal's main contact belong to the deal's organization, even if the contact later moves?
   - Only when picked; the deal keeps the contact if they move.
8. If a deal's main contact changes, what happens to its past activities on timelines?
   - They follow the current main contact.

## Pipeline and dashboard

9. What is each stage's usual probability of close (New / Qualified / Proposal / Negotiation)?
   - 10 / 25 / 50 / 75, with Won 100 and Lost 0.
10. Which closed deals should the Won and Lost columns show?
    - All of them.
11. What period should the monthly won deals and revenue charts cover?
    - The last 12 months.
12. How should the funnel count the value that reaches each stage?
    - Every deal that ever reached it, including deals later lost.

## Users, constraints and success

13. How far ahead is a follow-up "upcoming"?
    - The next 7 days.
14. How much data should the MVP stay fast and usable with?
    - Hundreds of each record type.
15. Who decides the MVP is a success, and how?
    - The project owner's own sign-off; the listed success criteria are enough.
16. Is there a deadline or any other constraint?
    - No deadline; basic accessibility is required.

## Follow-on questions

17. When a deal is deleted, its activities leave the main contact's timeline. Should they move to that contact instead?
    - No, leave them unlinked.
18. Should changing a deal's organization clear its main contact?
    - Yes.
19. Does a deal that skips a stage, or starts partway through, count in the earlier funnel stages?
    - Yes.
20. What are the funnel's steps?
    - New to Won. Lost isn't a step; lost deals count up to the furthest open stage they reached.
