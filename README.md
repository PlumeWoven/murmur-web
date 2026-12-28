# Murmur

Murmur turns your own EPUB books into audiobooks, read by an English voice that runs on the device itself, with each word lit as it is spoken. This is the version for the Home Screen of an iPhone.

**Open it:** https://plumewoven.github.io/murmur-web/

In Safari, tap Share, then Add to Home Screen, and open Murmur from its icon. The first start downloads about 80 MB; after that it works offline.

Books, notes and progress are kept in the browser's storage on the device and are sent nowhere. There is no account, no server and no tracking.

## Working on it

There is nothing to install or compile.

- `python3 serve.py` serves it on http://localhost:8123 (`--plain` leaves out the headers threads need, as GitHub Pages does; `sw.js` then adds them)
- `python3 build.py` must be run after every change: it fingerprints the files for offline use and checks that every text has a Romanian translation
- `test/walk.swift` walks through the app in WebKit, silently: `swiftc -O -swift-version 5 test/walk.swift -o walk && ./walk http://localhost:8123/ test/play.js pictures`

## Made with

Phonon and its Spencer voice, Literata, Onest, Atkinson Hyperlegible and Open English WordNet. Their licences are in [licenses](licenses/), [engine](engine/) and [voice](voice/).
