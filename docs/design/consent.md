# Consent

The page a person consents on: it names the client, lists the scopes the server's consent step asks
about, and lets the person accept every one of them or leave. This document covers what the page
lists and how, what each answer does, and what a refused acceptance shows. Which scopes a person is
asked about, when, and what an acceptance records are the server's — [its design document on the
consent](https://github.com/sympauthy/sympauthy/blob/main/docs/design/consent.md). Back on this page
is drawn as on every other, as [going back](going-back.md#where-back-is-drawn) says.

## Where the page sits

**The page is the flow's `/consent`, where the bundled flow serves the server's consent step.** The
server places the step once the person is known, after the sign-in or the sign-up and the second
factor, and before the claims, so the page is reached from those pages and moves on to whichever
step the server answers next. A step answering a `redirect_url` alone needs no page: the card shows
its title and its loading state until the person is sent on.

**Reached from another page of the flow, the page puts the focus on its title**, as the
second-factor pages do, so that an Enter pressed on the page before never lands on an answer.

## What the page draws

**The page draws the consent with a component of the flow's own, not with the design system's
ConfirmRequest.** ConfirmRequest confirms an action a client asks on the person's behalf, guarded by
a warning not to go on unless they started it; a consent grants access on an authorization the
person started themselves, and lists what it grants. So the page carries no warning, and the list
is the flow's: the design system does not describe it, since it is specific to the flow. [The design
FAQ](design-faq.md#why-is-the-consent-not-drawn-with-confirmrequest) holds the shape that lost.

**The card reads *Allow access*, then a box naming the client, the list, a line saying what
declining does, and the answers.** The client is named from the session's context, as on every
page; where the context names none, the box and the line say *An application* and *the
application*, and never the client's id. The rows of the list are read, not ticked: the answer
covers every one of them.

### What the list holds

**The list holds every scope code the step answers, and no other, in the order it answers them.**
Which scopes a person is asked about, and in which order, is the server's decision, and an
operator's own flow would otherwise have to rebuild an order the flow chose — [the design
FAQ](design-faq.md#why-are-the-scopes-listed-in-the-servers-order) holds the order that lost. The
server never sends `openid` nor `offline_access`, so the page never lists either; and under
`prompt=consent`, which asks again the scopes already consented to without marking them, every row
is drawn alike.

### How a scope is worded

**A scope OpenID Connect defines is worded by a name, and a line naming the claims it requests**,
so that the person is told what they give rather than only what it is called. The claims are those
[OpenID Connect Core §5.4](https://openid.net/specs/openid-connect-core-1_0.html#ScopeClaims) has
each scope request, which the server's default configuration follows. Each row carries the icon of
its scope. [The design FAQ](design-faq.md#why-does-a-scope-carry-a-line-naming-its-claims) holds the
wording that lost.

**A scope the flow does not translate is listed as its code**, in a monospace face, with a key icon
and no line. Such a scope is one a deployment defines, and the flow does not guess what it means;
the server leaves the wording of a deployment's scopes to a later feature, and the confirm page
too shows an action it does not translate as its code.

## What the answers do

***Yes, allow* accepts every scope listed, by sending back the scopes the page showed.** The server
refuses an acceptance that leaves out a scope the step asks about now, so that nobody is recorded as
accepting a scope the page did not show them. While it is on its way the button reads
*Allowing...*, and *No, cancel* and Back cannot be used; once it is accepted, the person moves on to
the step the server answers. There is no way to accept some scopes and not others: the step asks
about all of them at once.

***No, cancel* leaves the flow through the step's `cancel_url`**, which ends the session and hands
the person back to the client with `error=access_denied`. It reads *Cancelling...* while the browser
leaves, and is drawn only where the step carries a `cancel_url`, with the line saying what it does.
It is the page's only way out: like the confirm page, the page draws no *Cancel and return to* under
the card, since its own answer already says the same.

### A refused acceptance

**A refused acceptance shows the server's message at the top of the card, and the person stays on
the page** with every answer and Back usable. The server words its refusals, so that the flow does
not say something other than the server for the same failure — [the design
FAQ](design-faq.md#why-is-a-refused-consent-worded-as-the-server-words-it) holds the wording that
lost. Where the list stays as it was, *Yes, allow* takes the focus back where it held it when
pressed, and nothing else has taken it since.

**An acceptance refused because the step now asks about a scope the page did not list loads the
step again**, so that the person reads the new list before accepting it — as after a consent was
revoked while the page was open. Until the step answers, the card keeps the list it showed, with
*Yes, allow* still reading *Allowing...*. A step answering scopes is drawn with its new list under
the server's message, and the focus goes to the title, so that an Enter pressed again never accepts
a list the person has not read. A step answering a `redirect_url` moves the person on, as the
page's first load does. A load that fails leaves the card holding its title and the load's message
alone, and the focus on the title.

## What implements it

**`src/pages/ConsentPage.vue` is the page, and `src/components/consent/ConsentScopeList.vue` the
list.** The list holds which scope codes the flow translates and the icon of each; their words are
`pages.consent.scopes` in `src/locales/`. The box naming the client is
`src/components/card/RequestBox.vue`, which the confirm page draws its request with too. The page
loads its step through `useStepLoad` in `src/utils/StepUtils.ts`, whose `reload` loads it again
after a refusal saying the scopes changed, and whose `cancel` leaves the flow.

**`src/client/api/ConsentApi.ts` reads and accepts the step, and
`src/client/model/ConsentFlowResource.ts` is the schema the step is checked against.** The API names
the error code of a refusal saying the scopes changed, which is the one refusal the page answers by
reading the step again.

## What this document does not settle

**Consenting to some of the scopes and not others.** The server's step asks about all of them at
once, and a later feature there would let a person choose.

**Telling apart, under `prompt=consent`, the scopes already consented to.** The step does not mark
them, so the page draws them all alike.

**Text a deployment writes for its own scopes.** The page shows such a scope as its code until the
server carries a wording for it.

**A client's terms of service, policy and logo on the page**, and linking consent to terms of
service. Neither is drawn.

---

← [How the flow works](index.md)
