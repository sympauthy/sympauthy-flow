# SympAuthy flow — documentation

The SympAuthy flow is the set of pages a person signs in through: signing in and signing up, the
claims a client asks for and the codes that validate them, a forgotten password, a second factor,
and the consent a client asks for. It is the default front end of the interactive flow the
[SympAuthy server](https://github.com/sympauthy/sympauthy) serves, and a deployment may replace it.

It is a Vue 3 single-page application written in TypeScript, drawn with the components of
[`@sympauthy/design`](https://sympauthy.github.io/sympauthy-design/flow) and talking to the server
under `/api/v1/flow/`.

These documents are the authority on how the flow is built. They are read before the code they
govern, and a new decision is written here before or alongside the change that implements it. What
they are *not* is a user manual: how to configure and integrate with a running SympAuthy is the
[public documentation](https://sympauthy.github.io).

## The two halves

They come in two kinds, and the folder is which kind a document is. The two are read at different
moments — a design document by somebody about to change the part it describes, a rule by somebody
about to break it — and each kind has a standard of its own saying how one is written, over [the one
that holds of both](standards/docs-standard.md).

- **[How the flow works](design/index.md)**, in `design/` — a document per part of the flow: what
  it does, what implements it, and why it was settled that way.
- **[How the code is written](standards/index.md)**, in `standards/` — the rules a change is held
  to, one subject per document, each named `<subject>-standard.md`. A standard reaches an agent
  when a file it governs is read, through the symlink in `.claude/rules/`.

`release-notes/` is neither half. It holds a file per version released, written by a person and by
the release rather than to either standard; the server's
[releasing](https://github.com/sympauthy/sympauthy/blob/main/docs/design/releasing.md#a-versions-notes)
says what one holds.

## Goals

- **Draw what the server decides.** The server decides what a person is offered, and a page draws
  it as the server answers it: which ways in and which methods are offered, the order of the
  methods and of the providers, which browser is offered what, where the person goes next, and how
  the server words its refusal of what was sent. A deployment may replace the flow, and the flow
  stays simple enough for an operator to build their own: a decision taken here would have to be
  found, understood and rebuilt in every such flow, or be silently missing from it. The flow keeps
  how a page lays out what it draws, which of its translations it draws it in, and how it words
  what it finds before sending anything — a check on what was entered, such as an incomplete date
  or code, and a prompt of the browser that was closed or failed — since none of these is a
  decision an operator's flow would have to rebuild to behave the same.
- **Look like the deployment.** The colours, the logo and the name come from the server under
  `/branding`, so a deployment rebrands its pages without rebuilding them.
- **Speak the language of the client.** A page is drawn in the first language of the client's
  `ui_locales` it translates, and every call asks the server to answer in it.
- **Follow the design system.** A page is drawn with the components of `@sympauthy/design` and
  follows its flow specification, rather than drawing its own.
