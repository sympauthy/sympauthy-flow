# Design FAQ

Questions that came up while the flow was designed, the options considered, and what was decided. It
exists so that a settled question stays settled, and so that a decision that looks arbitrary from
the code or from a design document can be read with its reasoning attached.

**An entry belongs here when the answer is a choice rather than a rule.** A rule — something every
future change has to hold to — belongs in the standard that owns it, where it will be found by
somebody about to break it. A choice is something that was decided once, could defensibly have gone
the other way, and does not generalise: it is only ever read by somebody asking "why is it like
this?"

Each entry names the decision, the options that lost, and why. The design document holding the
decision links its entry. An entry may be reopened, and is edited in place when it is.

---

## Claim collection

### Why is the gender a text field rather than a list?

**Decision:** The gender is a text field, in which the person writes their own.

**Options considered:**

- **A select of *Female*, *Male*, *Non-binary* and *Prefer not to say***, as the design's board
  drew it.
- **A text field**, as OpenID Connect allows any value.

**Rationale:**

Gender is a sensitive matter, and a list says which answers the page expects. A person whose answer
is not among them is left to pick the nearest or to say nothing, where a text field takes what they
write. [Claim collection](claim-collection.md#what-the-page-draws) holds the decision.

### Why is a standard claim placed by the group the server answers?

**Decision:** A standard claim is drawn in the group the server answers for it, after that group's
own standard claims, so that a `birthdate` a deployment moves under *Contact* is drawn there.

**Options considered:**

- **The group the design's table gives it, whatever group the server answers** — the table is
  complete for the standard claims, and every page would look the same.
- **The group the server answers** — what the deployment configured.

**Rationale:**

The deployment chose the group. A claim it moved would otherwise sit where its configuration says it
is not, and the deployment would have no way to move one. [Claim
collection](claim-collection.md#where-a-field-goes) holds the decision.

### Why does a page load a group, a type or a value it does not know?

**Decision:** Every page of the flow loads a step whatever group a claim is in, whatever its type,
and whatever JSON type its value has, and draws what it does not know as text; this was made in the
same change that draws what the server's new groups, types and hints carry.

**Options considered:**

- **Refusing a step carrying what the page does not know**, as the pages did, and accepting the new
  groups and types in a change of their own, ahead of drawing them.
- **Accepting them in the change that draws them.**

**Rationale:**

A page refusing a step stops the whole sign-in, while a field drawn as text still lets the person
fill it in. The server's groups, its `locale` type and its hints were made for the claims page's
redesign, so the pages were made to accept them in the change that draws what they carry, rather
than in one that would only stop refusing them. [Claim
collection](claim-collection.md#what-the-server-sends-and-what-the-flow-decides) holds the decision.

---

← [How the flow works](index.md)
