# Flows: design your own lead communication

**Where it lives:** inside Email Campaign, not on a page of its own. "New email campaign" opens the builder.

**Why:** campaigns have fixed steps ("4 WhatsApps, 2 days apart"). The team wants to draw its own sequence for the people on the Leads page, the way HeyReach's sequence builder does.

**Look:** HeyReach's builder in our matte dark theme. Dotted canvas, "Flow start", + buttons, cards with a "Wait 1 day, then" header, red and green branch labels, a drawer to pick and edit steps, preview per lead.

## Goals
- Steps: WhatsApp, email, phone call, reminder for the team, "if email opened", change lead status, hand to sales. HeyReach is the reference for the look only: this is a CRM, so no LinkedIn steps.
- Every message splits into "No reply yet" and "Replied", a call into "No answer" and "Answered". A reply moves the person to that branch at once.
- Start blank or from a template. Changes save by themselves. Undo.
- Choose people from Leads, see each person's real messages, be warned about missing details.
- "To do" lists what is due. Until sending is connected the team sends it: open WhatsApp or email with the text filled in, then mark it sent.

## Not now
Sending WhatsApp by itself (needs a WhatsApp Business account; email sending was added later), LinkedIn, A/B versions, the inbox (next).

## Approaches
1. **Own tables, shown as email campaigns (chosen).** Leads and branching steps don't fit campaigns, which use `prospects` and numbered steps.
2. Extend campaigns: one place, but the existing dashboards count numbered steps and would all change.
3. A canvas library with free placement: more freedom, more tidying up. A tree lays itself out with plain HTML and works with a keyboard.

## How it works
- `flows.steps` is a list of steps. A step that splits holds `no` and `yes` lists and is always last in its list.
- `flow_people` holds each person's own copy of the steps ahead, so editing a flow affects only people added later.
- `flow_tasks` is what was, or has to be, sent. Finishing a task starts the wait for the next step.
- The database moves people along: at once after a change, and every 5 minutes for waits that have ended. Pausing a flow moves waits back by the length of the pause.
