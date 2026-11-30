# Contributing to Solid Blocks

Thank you for wanting to help. Solid Blocks embeds a fork of Scratch's editor and saves a child's projects to their own
Solid Pod, using Solid Accord.

To report a security problem, please don't open an issue: see [SECURITY.md](SECURITY.md).

## Making a change

1. **Open an issue first** for anything bigger than a small fix, so we can agree on the approach before you spend time
   on it.
2. **Fork the repository** and branch off an up-to-date `main`.
3. **Make your change in the right repository.** This app holds what's specific to it. A change to how saving to a Pod
   works belongs in [Solid Accord](https://github.com/viboko/solid-accord), and a change to the editor in the [editor
   fork](https://github.com/viboko/scratch-editor), which holds only generic hooks for an embedding app.
4. **Run `just test` and `just lint`**, and check they pass. [README.md](README.md#running-it) says how to set it up
   and run it.
5. **Write commit messages as plain sentences**, such as "Show the save status in the menu bar", not Conventional
   Commits.
6. **Open a pull request** against `main`, saying why the change is needed as well as what it does.

## The Contributor Licence Agreement

Before your first pull request here can be merged, a bot asks you to sign the [Contributor Licence
Agreement](https://satchel.viboko.dev/cla/v1/), by posting a comment. You only do this once in this repository.

You keep the copyright in what you contribute. The agreement gives the maintainer permission to offer it under other
licences as well as this repository's own, AGPL-3.0, which keeps dual licensing possible.
