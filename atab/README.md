# ATAB T3 Code

Atab's build of [T3 Code](https://github.com/pingdotgg/t3code), with a few changes for how we work. The original is MIT licensed, and so is this.

> This is an unofficial build for Atab's internal use. It is not made, endorsed or supported by T3 Tools, Inc. Keep this repository private and don't share the build outside Atab. See [TRADEMARK.md](../TRADEMARK.md).

## What's different

- **Grouped sidebar.** The sidebar is more compact, and it groups projects under headings such as Arbor, Yourmart, MP, Products and Internal. A project goes under a heading when its name matches one of that heading's patterns. A chat in a project that matches no heading goes by its title, so "Set up Arbor practice build" in a general project still shows under Arbor.
- **Editing groups.** Right-click a project folder to rename it or move it to another group. Right-click a group heading to rename or remove the group. Settings → Labs holds the full list of groups as text.
- **Group context.** Right-click a group heading → **Edit group context…** to write notes about that client or operation. A new chat started from the heading (the pencil button, or right-click → New thread) begins with those notes in the message box. **Start new chats in ▸** sets which project those chats open in.
- **Annotations work more like Codex.** Annotate mode stays on after you attach a comment, so you can mark several things in a row. You can edit a comment after attaching it. Hold Space to click through to the page itself.
- **Wallpapers.** Settings → Appearance → Wallpaper has six geometric wallpapers, or you can use your own image. **Match colors to wallpaper** builds a theme from the picture.

## Install

You need Linux on x86_64 and the [GitHub CLI](https://cli.github.com) signed in with your Atab GitHub account (`gh auth login`).

```sh
gh repo clone Atab-Group/ATAB-T3Code -- --depth 1
sh ATAB-T3Code/atab/install.sh
```

Then open **ATAB T3 Code** from your app launcher, or run `atab-t3code`. Run the same install command again to update. To install a particular release, give its tag: `sh ATAB-T3Code/atab/install.sh v0.1.13-atab.1`.

The installer puts the app in `~/Applications/atab-t3code.AppImage` and the launcher in `~/.local/bin/atab-t3code`, then adds a menu entry.

### Your existing T3 Code data

ATAB T3 Code uses the same data as stock T3 Code (`~/.t3`), so your projects and chats carry over. Before the first launch the installer copies that data to `~/.t3/backups/pre-atab-t3code`.

- **One at a time.** Only one of the two apps can be open, and the launcher refuses to start while stock T3 Code is running.
- **Going back.** This build may update the data to its own version. If stock T3 Code is newer than this build, it can work the other way round. If either app complains about the data after switching, restore the backup.
- **Groups are set up once.** The first launch turns on the grouped sidebar and adds Atab's starting groups. After that, groups are yours to change, and they're stored per machine.

To keep this build's data separate instead, start it with `T3CODE_HOME=~/.t3-atab atab-t3code`.

## Builds for other systems

Only a Linux AppImage is published. It was built on Arch and should run on any distribution from Ubuntu 22.04 on. If it doesn't start on yours, run `atab-t3code` from a terminal and send the output to whoever looks after this repo. Mac and Windows users can build their own copy from source, which hasn't been tried.

## Building and releasing

Building needs Node 26, pnpm 12, Rust and ImageMagick.

```sh
sh atab/build.sh             # builds release/T3-Code-<version>-x86_64.AppImage
sh atab/build.sh --install   # also installs it for you
```

To publish a build for everyone, tag it after the upstream version, adding `-atab.N`:

```sh
gh release create v0.1.13-atab.2 release/T3-Code-0.1.13-x86_64.AppImage \
  --repo Atab-Group/ATAB-T3Code --title "ATAB T3 Code 0.1.13 (atab.2)" --notes "What changed"
```

### Taking upstream changes

```sh
git remote add upstream https://github.com/pingdotgg/t3code.git
git fetch upstream
git merge upstream/main
```

Our changes touch the sidebar, the preview annotations, the appearance settings and the desktop build scripts. Expect merge conflicts there. Run `vp run check:changed` before releasing.
