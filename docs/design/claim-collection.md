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
*{client} asks for the information below* beside the client's tile, and offers *Cancel and return to
{client}* under the card. No field is labelled with the name of an OpenID claim.

**An input matches its data.** A web address is a `url` input that starts the person on `https://`,
a birthdate is a day, a month and a year, and a time zone or a language is a picker. A field the
person may leave empty says *(optional)* after its label, so a required field needs no mark.

**A field says what it is for when its label cannot.** A hint under it carries the server's text,
such as where the client shows a profile picture.

**What the device knows is filled in.** The time zone comes from the device and the language from
the browser, each with a hint saying so, and the display name is filled in from the name parts
above it, so the person is never asked for a name twice.

**A claim the invitation locks is drawn filled in and read-only.** It keeps its place in its group,
and says it is set by the invitation.

## Where a field goes

**A field's place comes from its group, then from the configuration.** Standard groups come first,
in a fixed order, then the groups a deployment declares, then the claims it groups nowhere.

| Standard group | Claims, in order |
|---|---|
| Your name | `given_name` `middle_name` `family_name` `name` |
| About you | `preferred_username` `nickname` `birthdate` `gender` |
| Contact | `email` `phone_number` |
| Links | `website` `profile` `picture` |
| Address | `formatted` or `street_address`, then `locality` `region` `postal_code` `country` |
| Region and language | `zoneinfo` `locale` |

**A custom claim whose group names a standard group follows that group's standard claims**, in
configuration order. *Employee ID* grouped under *About you* comes after the gender.

**A custom group comes after every standard group**, in the configuration order of its first claim.
It is headed by the name the deployment configures for it.

**An ungrouped custom claim comes last**, in configuration order, under *For {client}*.

**A required field keeps its place among the optional ones.** Moving the required ones first would
split the rows a pattern below draws.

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

**A pattern fires when at least two of its claims are collected.** Two of the three name parts
share the row in halves, and a claim left alone in its pattern goes full width.

**Thirds exist for the name parts only.** At about 200px in the large card, nothing else fits in
one.

**A custom claim never matches a pattern, so it is always full width, whatever its type.** Two
unrelated fields side by side read as a pair, and get filled out of order.

## How a group is drawn

**A group is a fieldset whose legend names it**, separated from the next by a rule.

**A group holding a single field keeps its legend only when the field's label does not already say
it.** *Language* alone needs no *Region and language* above it.

**An empty group is not drawn.**

## A submission that fails

**The page scrolls back up and puts the focus on a summary of every error.** The summary says how
many fields to fix, and lists each error as a link to its field.

**Each field repeats its own error under it**, so a person who follows a link reads the same
message where they type.

**An error says what to do**, such as *Enter your last name* or *Enter a web address that starts
with https://*, rather than what went wrong.

## The time zone and language pickers

**A picker is the design system's combobox, drawn as a sheet on a phone.** It opens with the focus
in its search field, and closes from a labelled button.

**The device's value leads the list, and the current choice is marked.** It sits under *From your
device* for a time zone and *From your browser* for a language; the rest follow.

**A time zone is a city, its region and its offset, never an IANA identifier.** The rest are grouped
by region, and a search finds a city, a region or an offset: *new york* finds `America/New_York`,
and *+05:30* works too. The arrow keys move the highlight and Enter picks.

**A language is named in its own language, with its code kept beside it.** The list is the
languages the server supports, so nobody types `en` by hand.

**A search that finds nothing says so, and how to search.** It reads as an empty result, not as a
failure: *No time zone matches "zzzz". Try a city, like Paris, or an offset, like +01:00.*

## What the server sends, and what the flow decides

**The server sends each claim's group as an identifier, in configuration order.** A standard group
is one of `identity`, `about`, `contact`, `links`, `address` and `locale`; any other is a group the
deployment declares, and arrives with the name it is headed by. The server also sends each claim's
label and hint.

**The flow owns everything else: the standard order, the row patterns and the widths.** A
deployment cannot set a width, because the width follows from what is collected beside a field,
which the deployment does not see.

**`ClaimFormService` is where the groups and the order are built**, in
`src/services/ClaimFormService.ts`, with the identifiers a group may carry in
`src/client/model/config/ClaimGroup.ts`. `ClaimsInputGroup` draws them, and a field's input is its
type's component in `src/components/claim/field/`.

## What this document does not settle

**The address group's rows past the city and the postal code.** `street_address` and `formatted`
are full width, and nothing says whether a country picker replaces the free text.

**How a collected email address or phone number is validated.** The page that asks for its code
follows the collection, and is not this document's subject.

**A claim type the flow has no input for.** It is drawn as text, and nothing says which type gets
an input of its own next.

---

← [How the flow works](index.md)
