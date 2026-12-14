# Going back

How a person goes back to the step before the one they are on: Back, drawn at the top-left of a card
where the page's step offers a way back, and the browser's own Back and Forward, which the flow maps
onto it within a page load. Which steps offer a way back, where each leads and what each undoes on
the session are the server's — [its design document on the interactive
flow](https://github.com/sympauthy/sympauthy/blob/main/docs/design/interactive-flow.md). How Back
looks is [the design system's
BackButton](https://sympauthy.github.io/sympauthy-design/components/back-button).

## Where Back is drawn

**A page draws Back when its step carries a `back_url`, and draws nothing otherwise.** The server
decides which steps offer a way back, so every page that loads its step follows it, whichever page
it is; a page whose step carries none draws no Back at all rather than a disabled one, so that it
never shows a control that cannot be used. Sign-in at the start of an authorization, sign-up and the
confirmation of a flow a client started carry none, and draw none.

**Back always reads *Back*, and *Going back...* while a back is on its way.** `back_url` says that
the step can go back, not where to, so the word cannot name where it leads.

**The reset's identifier page draws *Remembered it? Back to sign in* only where it draws no Back.**
Reached by going back from the code page, its Back leads to sign-in and withdraws the reset, where
the link would lead there and leave the reset standing.

## What going back does

**Back posts the step's `back_url`, and the person moves on to the `redirect_url` it answers.** It
is a button rather than a link, as *Cancel and return to* is: a link can be opened in another tab or
loaded by a link preview, and going back undoes something on the session. A back that no longer
applies, pressed in a second tab or twice, undoes nothing on the server, and the page moves on to
where the session stands with no message, since the answer does not say the back was stale.

**The page a back lands on takes the place of the one it was pressed on in the browser's history**,
so that the browser's Back from it never returns to a page the back undid. It takes the focus a page
takes when the flow moves to it, and loads its step anew even where it is the page on screen. A page
whose step does not apply takes no place in the history either: the page the server sends the
person on to takes its place, so that the browser's Back never returns to a page that would only
send them on again.

**From the press until the next page arrives, nothing in the card can be used**, and Back shows its
spinner. The card's body is made inert, which keeps its controls as they look but takes them out of
reach of the pointer, the keyboard and Enter in a field. *Cancel and return to* stays usable, since
a back never completes the session. The other way round, Back is drawn disabled while any other
request of the page is on its way — a submission, a resend, a skip, a provider's sign-in, leaving,
a passkey on its way to the server — and while a prompt a passkey button opened is in front, whose
answer is sent the moment it comes, so that a back and another request are never sent together.

**A page the browser shows again from its back-forward cache can be used again.** Left for another
document, by leaving the flow or by a request that moved the person on, it comes back as it was, and
what was on its way then is not anymore.

**A back that fails shows in an alert at the top of the card, on every page**, and the person stays
on the page, where Back and the page's own actions can be used again — [the design
FAQ](design-faq.md#why-does-a-failed-back-stay-on-the-page) holds why it is not the error page.

**An action of the page whose meaning includes going back is a back too.** The reset's *Use a
different {identifier}* posts the code page's `back_url` where it carries one, and shows it on Back,
so that the reset waits for an identifier again. Where it carries none, it moves to the identifier
page without telling the server, as it did before the server offered a way back. However the person
goes back from the code page, the identifier page is filled with the identifier the code page named.

## The browser's Back and Forward

**The flow hears of the browser's Back and Forward only within a page load.** An entry the flow
added since the browser last loaded a page is shown by the app; an entry of an earlier load is
loaded anew by the browser, as on any site, and no back is sent. So the browser's Back from the
first page of a session, from a page reached by a full page load, such as after a provider sign-in,
or from the page a back lands on just after one, leaves the app as it always has. [The design
FAQ](design-faq.md#why-does-the-flow-add-no-history-entry-of-its-own-to-catch-the-browsers-back)
holds why the flow does not catch it there.

**Within a page load, the page on screen decides what the browser's Back and Forward do:**

- **On a page that draws Back, the browser's Back sends its back**, whichever entry the browser
  moved to, and the page the server answers takes that entry's place, so that the history and the
  session say the same thing. Should the back fail, the page's own entry is put back.
- **Elsewhere, the browser's Back or Forward is held where it would show a page of a step the
  session has left**: one the person went on from by a request to the server, such as a submitted
  form, or one a back left behind, until the session stands on its step again. The page's entry is
  put back, and nothing changes. The browser's Forward never sends a back.
- **Otherwise it works as on any site.** A page left by a link that told the server nothing —
  sign-in left for sign-up, the method choice left for the method chosen — still applies, and shows
  again.
- **While a request of the page is on its way, its step load and a passkey included, both are
  held**, and so they are while a prompt a passkey button opened is in front.

A jump of several entries from the browser's history list counts as one press. On the error page,
and on a page whose step could not be loaded, the browser's Back and Forward work as they always
have.

[The design
FAQ](design-faq.md#why-is-the-browsers-back-held-only-on-a-page-of-a-step-the-session-has-left)
holds the rules that were not chosen.

## What implements it

**`src/utils/HistoryUtils.ts` is where the browser's Back and Forward are decided.** It puts the
router's history through a gate before the router hears of a move, so that a held move is undone
without the router showing another page, and a back the browser's Back sent keeps the entry it moved
to. It also holds, in memory, the pages of the steps the session has left within the page load:
moving on after a request marks the page left — `moveOnFrom` and `useSubmission` in
`src/utils/VueUtils.ts` — and arriving at a page forgets it.

**`useBack` in `src/utils/BackUtils.ts` gives a page its way back.** `useStepLoad` in
`src/utils/StepUtils.ts` calls it for every page that loads its step through it, with the page's
other requests; a page loading its step itself calls it directly. The page hands what it returns to
`BasePage`, which provides it to `TitleContentCard`: the card draws `BackButton` above the title and
a failed back at the top of the body, and makes the body inert while a back is on its way. The
`back_url` itself is read with every step's own fields, in `src/client/model/FlowStepResource.ts`,
and posted by `src/client/api/BackApi.ts`.

**`src/App.vue` draws each page the router shows anew**, keyed on every navigation, so that a page
drawn by the same component as the page before, or the page on screen shown again, loads its step.

## What this document does not settle

**A progress indicator showing where the person is in the flow.** Nothing draws one, and the design
system has not specified it.

**Whether a page restored from the browser's back-forward cache reloads its step.** It can be used
again, and nothing here says whether the step it shows is still the one the session stands on.

**A page that handed the browser to a document that never replaces it**, such as a native app's link
answered by the server. The page waits for a document that never comes, and holds the browser's Back
and Forward until it is reloaded.

---

← [How the flow works](index.md)
