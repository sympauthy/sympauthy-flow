# Claim collection

The page a person completes their profile on, when a client asks for claims the account does not
hold yet: which fields it draws, in which groups and order, how wide each one is, and what it says
when a submission fails. Which claims exist, who may write one and which a client may ask for is
the server's — [its design document on the
claims](https://github.com/sympauthy/sympauthy/blob/main/docs/design/claims.md).

This is the layout the page is built toward. Where the code draws otherwise, the code is behind,
and the fix brings it here.

## What the page draws

**The page names the client and asks in plain words.** It is headed *Complete your profile*, says
*{client} asks for the information below* beside the client's tile when the session names a client,
and nothing when it does not, and offers *Cancel and return to {client}* under the card. Each field
is labelled with the name the server answers for its claim, so no field is labelled with the name of
an OpenID claim.

**An input matches its data.** A web address is a `url` input that starts the person on `https://`,
a date is a day, a month and a year, and a time zone or a language is a picker. The gender is a text
field, since OpenID Connect allows any value and the person writes their own — [the design
FAQ](design-faq.md#why-is-the-gender-a-text-field-rather-than-a-list) holds the list it is not. A
claim of a type the flow has no input for is a text field.

**A field the person may leave empty says *(optional)* after its label.** A required field needs no
mark, and neither does one the invitation locks, which the person cannot leave empty either.

**A field says what it is for when its label cannot.** A hint under it carries the server's text,
such as where the client shows a profile picture. A field the invitation locks says it is set by
the invitation in its place, and a value filled in from the device says so while it shows.

**A claim the invitation locks is drawn filled in and read-only.** It keeps its place in its group,
and says it is set by the invitation. It is never checked, since the person could not fix what it
holds.

### What the device knows

**The time zone comes from the device and the language from the browser, for the `zoneinfo` and
`locale` claims only.** A deployment's own time zone or language claim, such as an office's, is not
the person's device's. Each starts on what is detected only when the step answers it neither a value
nor a suggested one, and only where the server's list holds it.

**The detected value is said under its field whenever the field holds it.** *Detected from your
device.* or *Detected from your browser.* shows while the field holds the value it started on,
picked again included, and goes while it holds another.

**The browser's language is matched as the pages' own language is.** The last subtag is dropped
until one matches, so `en-GB` starts on `en` where the list has no `en-GB`.

### The display name

**The display name is filled in from the name parts drawn in its group, until the person edits
it.** As the person types the first, middle and last names, it follows them in that order, separated
by single spaces, and from the first edit on it keeps what the person wrote. While it follows, its
hint says how the name appears in the client and that it is filled in from the fields above, so the
person is never asked for a name twice.

**A display name the step answers a value for is never replaced.** One the account holds, the
invitation locks or a provider suggests is the person's already. One with no value starts on the
name parts the step answers.

**A display name drawn beside no name part is a field like any other.**

## Where a field goes

**A field's place comes from its group, then from the configuration.** Standard groups come first,
in a fixed order, then the groups a deployment declares, then the claims it groups nowhere.

| Standard group | Its standard claims, in order |
|---|---|
| Your name | `given_name` `middle_name` `family_name` `name` |
| About you | `preferred_username` `nickname` `birthdate` `gender` |
| Contact | `email` `phone_number` |
| Links | `website` `profile` `picture` |
| Address | `formatted` or `street_address`, then `locality` `region` `postal_code` `country` |
| Region and language | `zoneinfo` `locale` |

**A claim is placed by the group the server answers, a standard claim included.** Within a standard
group, its own standard claims come first, in the table's order, then every other claim the server
answers in it, in configuration order. *Employee ID* grouped under *About you* comes after the
gender, and a `birthdate` a deployment moves under *Contact* comes after the phone number — [the
design FAQ](design-faq.md#why-is-a-standard-claim-placed-by-the-group-the-server-answers) holds why
the table does not win.

**A custom group comes after every standard group**, in the configuration order of its first claim.
It is headed by the name the deployment configures for it, or by its identifier where it names it
nowhere.

**An ungrouped custom claim comes last**, in configuration order, under *For {client}*, or *For the
application* when the session names no client.

**A required field keeps its place among the optional ones.** Moving the required ones first would
split the rows a pattern below draws.

**Every name claim the step asks for is drawn, the display name right after the last name part in
its group.** It is filled in from them, so it follows them.

**The address group draws `formatted` or the claims it is split into.** It draws `formatted` when it
is required or locked, or when no part is asked for, and the parts when one of them is required or
locked, or when `formatted` is not drawn.

## How wide a field is

**A field's width comes from the fields it is paired with, never from its own type or length.**
Every field is full width, unless a row pattern pairs it with another.

**Fields share a row only when a pattern matches, and only from the `sm` breakpoint.** Below it,
the page is one column, in the same order.

| Row pattern | Claims, in order | Split |
|---|---|---|
| Name parts | `given_name` `middle_name` `family_name` | a third each; a half if two |
| Birth and gender | `birthdate` `gender` | a half each |
| City | `locality` `region` | a half each |
| Postal code | `postal_code` `country` | a half each |
| Region and language | `zoneinfo` `locale` | a half each |

**A pattern fires on at least two of its claims drawn one after the other in the same group**, *For
{client}* included, in the order they are drawn. Two of the three name parts share the row in
halves; a claim left alone in its pattern, or with another field between it and the next, goes full
width.

**Thirds exist for the name parts only.** At about 200px in the large card, nothing else fits in
one.

**A custom claim never matches a pattern, so it is always full width, whatever its type.** Two
unrelated fields side by side read as a pair, and get filled out of order.

## How a group is drawn

**A group is a fieldset whose legend names it**, separated from the next by a rule.

**A standard group whose single field is one of its own standard claims drops its legend.** The
field's label already says what it is: *Language* alone needs no *Region and language* above it.
Every other group of one field keeps its legend — a standard group holding another claim, a custom
group and *For {client}* — since the field's label does not say what it belongs to.

**An empty group is not drawn.**

## A date

**A date is a day, a month picked by its name, and a year of four digits**, labelled *Day*,
*Month* and *Year*, and sent as `YYYY-MM-DD`. The month reads *Month* until one is picked. A date
left wholly empty is sent as an empty field is.

**A date is checked whole, and its error says which part to fix.** One missing a part is refused
with *Enter a full date*, a year of fewer than four digits with *Enter the year in four digits*, and
a date that does not exist, such as 31 February, with *Enter a real date*.

## A submission that fails

**A field is checked as the person leaves it and when the form is sent, then again as they type once
it shows an error.** An error the server answers under a field goes once the person changes that
field.

**A long form leads with a summary of every error.** On a page drawing more than three fields, a
failed send puts the focus on a summary that says how many fields to fix and lists each error as a
link to its field. On three fields or fewer, the focus moves to the first field showing an error.
This is the sign-up page's rule, so every form of the flow fails the same way.

**Each field repeats its own error under it**, so a person who follows a link reads the same
message where they type.

**An error says what to do**, such as *Enter your last name* or *Enter a web address that starts
with https://*, rather than what went wrong. A custom claim left empty says *Enter* and its label.

**An email address and a phone number are checked by the rule the server holds them to**, on this
page and on the sign-up page alike, the spaces around the value set aside as the server sets them
aside. A check stricter than the server's would refuse a value the server stored or suggested. An
email address is one `@` between two parts, and is otherwise refused with *Enter an email address
like name@example.com*. A phone number is a `+` and up to 15 digits with no space between them, and
is otherwise refused with *Enter your phone number with its country code and no spaces, like
+15551234567*.

**An error the server answers under a field is drawn there, in the server's words.** The alert above
the form says the server's general description only when no field shows an error, and an error the
server answers for a claim with no field drawn goes to the alert.

## The time zone and language pickers

**A picker is the design system's combobox, drawn as a sheet on a phone.** It opens with the focus
in its search field where the list is long enough to be searched, as the combobox decides, and
closes from a labelled button.

**The device's value leads the list, and the current choice is marked.** It sits under *From your
device* for a time zone and *From your browser* for a language, whether the field started on it or
not; the rest follow, and nothing leads a list that holds none of them.

**A time zone is a city, its region and its offset, never an IANA identifier.** The rest are grouped
by region, and a search finds a city, a region or an offset: *new york* finds `America/New_York`,
and *+05:30* works too. The arrow keys move the highlight and Enter picks.

**A language is named in its own language, with its tag kept beside it.** The list is the languages
the server lists for the claim, in its order, by tag, so nobody types `en` by hand. A search finds a
name or a tag, and the value sent is the tag.

**A value the list does not hold is listed by its tag, where its tag sorts.** An account holding
`en-US` against a list of bare languages sees `en-US` listed and chosen, and keeps it. A language
the invitation locks shows its name where the list holds it.

**A search that finds nothing says so, and how to search.** It reads as an empty result, not as a
failure: *No time zone matches "zzzz". Try a city, like Paris, or an offset, like +01:00.*

## What the server sends, and what the flow decides

**The server sends each claim's group as an identifier, in configuration order.** A standard group
is one of `identity`, `about`, `contact`, `links`, `address` and `locale`; any other is a group the
deployment declares, and arrives with the name it is headed by, `group_name`. The server also sends
each claim's label and hint.

**A page loads whatever group, type and value the server answers.** A group or a type the flow does
not know is drawn as the rules above draw any other, and a value that is not a text is shown as its
JSON text — `42` as *42* — and sent as typed. [The design
FAQ](design-faq.md#why-does-a-page-load-a-group-a-type-or-a-value-it-does-not-know) holds why.

**The flow owns everything else: the standard order, the row patterns and the widths.** A
deployment cannot set a width, because the width follows from what is collected beside a field,
which the deployment does not see.

**`ClaimFormService` is where the groups and the order are built**, in
`src/services/ClaimFormService.ts`, with the identifiers a standard group may carry in
`src/client/model/config/ClaimGroup.ts`. `ClaimGroupsInput` draws them, and a field's input is its
type's component in `src/components/claim/field/`, chosen by `ClaimInputField`. The display name is
filled in by `src/utils/DisplayNameUtils.ts`, and the words of every error are the translations in
`src/locales/`.

## What this document does not settle

**The address group's rows past the city and the postal code.** `street_address` and `formatted`
are full width, and nothing says whether a country picker replaces the free text.

**How a collected email address or phone number is validated.** The page that asks for its code
follows the collection, and is not this document's subject.

**A claim type the flow has no input for.** It is drawn as text, and nothing says which type gets
an input of its own next.

**The sign-up page's groups, hints and inputs.** It draws the claims a person signs in with in the
identity and address groups or as fields of their own, and nothing says whether it follows this
layout.

---

← [How the flow works](index.md)
