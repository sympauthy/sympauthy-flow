# Passkeys

How a person uses a passkey on the flow's pages: signing in with one before anything is typed,
choosing one as the second factor, enrolling one and answering a challenge with one, and what the
page shows when the browser's prompt does not succeed. What a passkey is, when a deployment offers
one, which accounts are asked for which passkeys and what the server accepts are the server's —
[its design document on
passkeys](https://github.com/sympauthy/sympauthy/blob/main/docs/design/passkeys.md).

## What the server decides

**Whether a passkey is offered, and where, is the step's.** The sign-in step carries `passkey`
options or none, the choice of a second factor lists a `passkey` method or none, and the enrollment
and the challenge carry the options the browser is handed. A page draws what its step carries, and
never decides itself which browser can use a passkey — [the design
FAQ](design-faq.md#why-does-the-flow-not-hide-the-passkey-from-a-browser-that-cannot-use-one) holds
the fallback that lost. This is the flow's goal of [drawing what the server
decides](../index.md#goals).

**The pages tell the server, once per session, when their browser cannot use a passkey**, and the
server then offers it none: no sign-in options, no `passkey` method, and a session that fails with
the server's message where the account is left with no second factor it can use there — [its
design document](https://github.com/sympauthy/sympauthy/blob/main/docs/design/passkeys.md) holds
what it leaves out. They send `PATCH /api/v1/flow/context` with `{"passkey": false}` as they load
the session's context, and load no step before both have answered or run out of time. A browser
that can use a passkey sends nothing, as the server takes one that says nothing to be able to. A
call that fails or runs out of time is tried again on the next page, and one the server refuses is
not sent again while the page is loaded; until one goes through, the server offers passkeys.

**The pages hand the options to the browser as the server answers them, and send back what the
browser answers as it serializes it.** Both are WebAuthn's own JSON, so a page converts nothing, and
a browser that cannot read or write that JSON counts as one that cannot use a passkey — [the design
FAQ](design-faq.md#why-does-the-flow-not-convert-the-passkey-options-for-an-older-browser) holds
why.

**A refusal is shown with the message the server answers for it, whatever its code**, as every
refusal of the flow is, so the pages word none of the server's passkey refusals themselves — [the
design FAQ](design-faq.md#why-is-a-passkey-refusal-worded-as-the-server-words-it) holds the wording
that lost.

## Signing in before anything is typed

**Where the sign-in step carries `passkey` options, the page offers a *Sign in with a passkey*
button, and the browser's own suggestions in the identifier field.** The button leads the
card, above the providers, as the one way in with nothing typed. The suggestions come from a
request the page starts as it loads, which the browser answers through the identifier field, so a
person who goes to type their identifier is offered their passkeys there, and picking one signs in.
A step without password sign-in has no identifier field, and offers the button alone; a step with no
`passkey` options offers neither.

**The request behind the suggestions stops whenever another way in starts, and starts again
whenever the page is back as it was.** The browser runs one request for a passkey at a time, and
another way in may move the person on. Pressing the button stops it, and so do sending the password
form, signing in with a provider and leaving the page, by *Sign up*, *Forgot password?*, Back or
*Cancel and return to*. A prompt closed, refused or failed, a password sign-in refused, a Back that
fails and the page shown again from the browser's back-forward cache start it again, and so does
the person closing the prompt of a passkey picked in the suggestions. When it fails or is stopped,
the page shows nothing, and the button stays whatever the browser can do. A request the browser
closes as soon as it starts is not started again until the page is busy and back, since it would
close again as fast as it is started.

**The button opens the browser's prompt only when it is pressed, and the page then waits on the
passkey.** The waiting state lasts from the press until the server answers. After a pick in the
suggestions, the browser's prompt is in front and the page does nothing until the browser hands it
the passkey, and the waiting state lasts from then until the server answers. While it lasts, the
button reads *Waiting for your passkey...* and every other control of the page is disabled, as
during a password sign-in.

**A passkey that signs in moves the person on to the `redirect_url` the server answers**, with no
second factor after it, since the server counts the passkey as both. A re-authentication's sign-in
page offers the passkey the same way, and the server's options name that account's passkeys alone.

## Choosing a passkey as the second factor

**A `passkey` method is a row like the authenticator app's**, with the passkey icon and the name
*Passkey*. Its line says what it needs — *Use your fingerprint, face or screen lock* — and, on an
enrollment, that it also signs the person in without a password.

**The rows are drawn in the order the server answers them.** The order is the server's to decide,
like every choice of what a person is offered — [the design
FAQ](design-faq.md#why-are-the-second-factors-drawn-in-the-servers-order) holds the order that
lost.

## Enrolling a passkey and answering a challenge with one

**Each page asks for one action, and opens the browser's prompt only when it is pressed.** The
enrollment asks to *Create a passkey*, says it lets the person sign in next time without a password,
and names the account the passkey is saved for, the `user.name` of its options. The challenge asks
to *Use passkey*, and names no account, since its step does not carry one, as the authenticator
app's challenge names none. Safari creates a passkey only from a tap, and a prompt opening by itself
as a page arrives surprises.

**While the prompt is open and its answer is on its way, the button says it is waiting** — *Waiting
for your device...* on the enrollment, *Waiting for your passkey...* on the challenge. A passkey
registered or accepted moves the person on to the `redirect_url` the server answers, which on an
enrollment may be the choice of another method. A step answering a `redirect_url` in place of its
options sends the person there, as every page loading its step does.

## A prompt that does not succeed

**Nothing the browser fails with is sent to the server.** The person stays on the page, with Back
and every other way on, and what the page shows is:

| What happens | Sign-in | Enrollment | Challenge |
| --- | --- | --- | --- |
| The prompt is closed, or times out | Nothing: the person chose to close it | Warning: *No passkey was created...* | Warning: *No passkey was used...* |
| The device already holds a passkey of the account | — | Warning: *This device already has a passkey for your account...* | — |
| The server refuses the passkey | The server's message | The server's message | The server's message |
| The browser fails otherwise, a browser that cannot run a passkey included | *An unknown error occurred while processing request.* | the same | the same |

WebAuthn does not tell a closed prompt from one that timed out, so the page words both alike. A
warning is the design system's warning alert, and a refusal or another failure its danger alert.

**On sign-in, a passkey's alert is drawn above the passkey button**, and a refused password sign-in
keeps its alert in the form. Each clears when the person tries a way in again — pressing the button,
a password sign-in sent rather than stopped by the form's own check, a provider, or a passkey picked
in the suggestions handed to the page — and the request behind the suggestions starting again by
itself clears nothing. A refusal leaves the fields as they were.

**On the enrollment and the challenge, the alert takes the place of the page's text**, and pressing
the button again clears it and brings the text back. The enrollment keeps the line naming the
account.

**The button's label says what pressing it again does**, and it opens the same prompt whatever it
reads:

| Page | After a closed prompt, a refusal or another failure | After *already on this device* |
| --- | --- | --- |
| Sign-in | *Sign in with a passkey* | — |
| Enrollment | *Try again* | *Try another device* |
| Challenge | *Try again* after a closed prompt, *Use passkey* otherwise | — |

**The button is the design system's, carrying the passkey icon**: outlined on sign-in, beside the
providers, and primary on the enrollment and the challenge, where it is the only action.

## Back and *Cancel and return to* during a prompt

**The enrollment and the challenge draw Back where their step carries a `back_url`**, as [every
page does](going-back.md#where-back-is-drawn), and where it leads is the server's. While a prompt a
passkey button opened is in front and while its passkey is on its way, Back is disabled and the
browser's Back and Forward are held, as [going back](going-back.md#what-going-back-does) holds.

***Cancel and return to* is disabled at the same times**, on sign-in and on the passkey pages, as
it is while a password sign-in or the authenticator app's code is on its way: the passkey is sent
the moment the browser answers, and may complete the session.

## What implements it

**`src/utils/PasskeyUtils.ts` is where a page meets the browser**: the ceremonies, the waiting state
and why a passkey went nowhere, the request behind the sign-in suggestions, the step of the
enrollment and the challenge, and whether the browser can use a passkey at all. The sign-in page
draws the passkey in `src/components/signin/SignInCard.vue`.

**`src/services/SessionContextService.ts` tells the server what the browser cannot do**, with its
load of the session's context.

## What this document does not settle

**A way out for a person who cannot use their passkey**, such as *Can't use your passkey?* on the
challenge. The server has no recovery path for one yet.

**What the choice of a method says once one is enrolled**, such as *Passkey added to your account*
and *Add a backup method*. Its step does not say which method was just enrolled, so it is drawn as
the first optional choice is.

**Naming the account on the challenge**, which waits for the challenge step to carry it.

**A passkey button of the design system, and passkey pages in its flow specification.** The pages
draw the design system's button with an icon of their own.

**Listing, naming or removing one's own passkeys, signing up with a passkey alone, and being offered
a passkey after a password sign-in.** The server builds none of them.

---

← [How the flow works](index.md)
