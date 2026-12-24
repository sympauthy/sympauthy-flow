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

## Consent

### Why is the consent not drawn with ConfirmRequest?

**Decision:** The consent page draws the consent with a component of the flow's own, which the
design system does not describe, and carries no warning sentence.

**Options considered:**

- **The design system's ConfirmRequest**, as its flow specification and the consent's issue first
  said, with the scopes listed under its summary.
- **The design system describing a consent component** of its own.
- **A component of the flow's own.**

**Rationale:**

ConfirmRequest confirms an action a client asks on the person's behalf, guarded by a warning not to
go on unless they started it. A consent grants access on an authorization the person started
themselves, and lists what it grants, which ConfirmRequest has no place for. The consent is
specific to the flow, so the design system has no component to give it.
[Consent](consent.md#what-the-page-draws) holds the decision.

### Why are the scopes listed in the server's order?

**Decision:** The consent page lists the scopes in the order the step answers them.

**Options considered:**

- **The board's order**, the scopes the flow translates first and the others last.
- **The server's order.**

**Rationale:**

The order of what a person is asked is the server's decision, which an operator's own flow would
otherwise have to rebuild, as for [the second
factors](#why-are-the-second-factors-drawn-in-the-servers-order).
[Consent](consent.md#what-the-list-holds) holds the decision.

### Why does a scope carry a line naming its claims?

**Decision:** Each scope OpenID Connect defines is listed by a name, and a line under it naming the
claims it requests.

**Options considered:**

- **The name of each scope alone.**
- **A name and a line naming its claims.**

**Rationale:**

With a name alone, the person would not be told what they give: *Your profile* says neither that it
holds a date of birth nor a picture. [Consent](consent.md#how-a-scope-is-worded) holds the decision.

### Why is a refused consent worded as the server words it?

**Decision:** An acceptance the server refuses is shown with the message the server answers.

**Options considered:**

- **The board's own wording**, *Your answer could not be saved*.
- **The server's message**, as every other refusal of the flow is shown.

**Rationale:**

The server words its refusals, and the flow's wording would say something other than the server for
the same failure, as for [a passkey
refusal](#why-is-a-passkey-refusal-worded-as-the-server-words-it).
[Consent](consent.md#a-refused-acceptance) holds the decision.

## Going back

### Why does a failed back stay on the page?

**Decision:** A back that fails shows in an alert at the top of the card, and the person stays on
the page.

**Options considered:**

- **Sending the person to the error page**, as a step that cannot be loaded does.
- **Staying on the page**, as a failed submission does.

**Rationale:**

On the pages that offer a way back, a failed submission stays in the card, and the person can try
again; a back is one more action of the page, and fails the same way. [Going
back](going-back.md#what-going-back-does) holds the decision.

### Why is the browser's Back held only on a page of a step the session has left?

**Decision:** On a page that draws no Back, the browser's Back is held where it would show a page
the person went on from by a request to the server, and works as on any site otherwise.

**Options considered:**

- **Holding it on every page that draws no Back.**
- **Leaving it as it was on every page that draws no Back.**
- **Letting it leave the flow from a first step however it was reached, and return only from a
  listed set of pages reached by a link.**
- **Holding it only where the page before belongs to a step the session has left.**

**Rationale:**

Holding it everywhere would keep a person on sign-up reached from sign-in, where the page before
still applies. Leaving it as it was shows pages of steps the session has left — the claims page, the
reset's identifier page, the second factor's pages — drawn again though nothing moved back. Leaving
from a first step reached by going back needs the flow to count and skip its own history entries,
and a list of links is wrong as soon as a page gains one, where telling a page left by a request
from one left by a link needs neither. [Going back](going-back.md#the-browsers-back-and-forward)
holds the decision.

### Why does the flow add no history entry of its own to catch the browser's Back?

**Decision:** On a page the browser loaded, the browser's Back leaves the page load as it always
has, and no back is sent.

**Options considered:**

- **An entry of the flow's own**, added as the page loads, whose leaving the flow hears of.
- **Sending the back as the page closes.**
- **Nothing in place of a Back that leaves the page load.**

**Rationale:**

A browser skips an entry a page adds before the person has clicked or typed on it, so the same press
would send a back or not depending on whether the person had used the page. A page closing for the
browser's Back cannot be told from one closing for a reload or a closed tab, and closing the tab
would undo a step. [Going back](going-back.md#the-browsers-back-and-forward) holds the decision.

## Passkeys

### Why are the second factors drawn in the server's order?

**Decision:** The methods of a choice of a second factor are drawn in the order the server answers
them, which today puts the authenticator app before the passkey.

**Options considered:**

- **The passkey first**, as the design's board draws it.
- **The server's order.**

**Rationale:**

Which methods a person is offered, and in which order, is a decision, and the server takes the
decisions an operator's own flow would otherwise have to rebuild. Reordering them is the server's,
in a change of its own there. [Passkeys](passkeys.md#choosing-a-passkey-as-the-second-factor) holds
the decision.

### Why is a passkey refusal worded as the server words it?

**Decision:** A passkey the server refuses is shown with the message the server answers, whatever
its code.

**Options considered:**

- **The board's own wording** of the refusals of a sign-in, an enrollment and a challenge.
- **The server's message**, as every other refusal of the flow is shown.

**Rationale:**

The server words its refusals, so that an operator's own flow does not have to rebuild them, and a
refusal worded by the flow would say something other than the server for the same failure.
[Passkeys](passkeys.md#what-the-server-decides) holds the decision.

### Why does the flow not hide the passkey from a browser that cannot use one?

**Decision:** The pages offer a passkey wherever their step carries one, and tell the server once
per session when their browser cannot use one, so that its steps carry none.

**Options considered:**

- **A fallback in the flow**, hiding the sign-in button, and drawing on the enrollment and the
  challenge a warning and no button, as the enrollment's board draws it: *This browser can't create
  passkeys. Go back and choose another method.*
- **Drawing what the step carries.**

**Rationale:**

Which browser is offered a passkey is a decision, and it is the server's, so that no operator's
own flow has to rebuild it: the pages only say what their browser can do. A page that hid what its
step carries would also leave a person on an enrollment or a challenge with nothing to press, where
the server can send them elsewhere.
[Passkeys](passkeys.md#what-the-server-decides) holds the decision.

### Why does the flow not convert the passkey options for an older browser?

**Decision:** The options are handed to the browser's own JSON parsing, and the passkey sent as the
browser serializes it; a browser that cannot do either counts as one that cannot use a passkey.

**Options considered:**

- **Converting the options and the answers in the flow** for the browsers that cannot read and write
  them in WebAuthn's JSON: Chrome before 129, Firefox before 119, Safari and iOS before 18.4.
- **Using the browser's own conversion.**

**Rationale:**

The conversion is code that must match the server's spelling byte for byte, kept for browser
versions about twenty months old or more, and every operator's own flow would need it too.
[Passkeys](passkeys.md#what-the-server-decides) holds the decision.

---

← [How the flow works](index.md)
