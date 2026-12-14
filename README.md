# Reproduction: a delayed action is dropped when its page is left, and the page Back brings back never gets it

For [bartblast/hologram#2379](https://github.com/bartblast/hologram/issues/2379), on Hologram 0.13.1. The rest of this branch is the Hologram skeleton app; its own README follows below.

An action puts a next action with a `delay`. When the page is left before the delay runs out, the delayed action is dropped ("Hologram: dropped an action dispatched on a page that has been left"). Back then brings the page back with the state it was left with, which is waiting for that action, and nothing runs it, so the page waits for good. This happens whether the visitor comes back before the delay ran out or after.

## What this branch adds

- `app/first_page.ex`: a page at `/first` whose "Start" button shows "waiting" and puts a `:finish` action with a 3 second delay, which shows "idle" again; and a link to the second page.
- `app/second_page.ex`: a page at `/second`.
- `repro.mjs`: runs the steps below in headless Chrome and prints the status after each, and the browser's console warnings as they come.

Also changed: Hologram is 0.13.1 (`mix.lock` as on the branch `repro-2247-back-repeats-put-page`, then `mix deps.unlock hologram && mix deps.get`), and the dev port can be set with `PORT` (`config/dev.exs`).

## Steps

1. Get the dependencies and start the app:

   ```
   mix deps.get
   mix holo
   ```

2. Open [`localhost:4000/first`](http://localhost:4000/first). It says "idle".
3. Click "Start". It says "waiting", and "idle" again 3 seconds later: the delayed action ran.
4. Click "Start" again, then at once "Go to the second page".
5. Press the browser's Back button within a second or two. The first page is back, saying "waiting".
6. Wait.

It says "waiting" for good. Expected: "idle" once `:finish` has run, as in step 3.

`repro.mjs` runs the same steps in headless Chrome (Node 22 or later, no dependency; `CHROME_PATH` names another Chrome, `PORT` another port):

```
node repro.mjs
```

```
1. opened /first                         /first   First page, idle
2. clicked "Start"                       /first   First page, waiting
3. stayed 4 seconds                      /first   First page, idle
4. clicked "Start" again                 /first   First page, waiting
5. clicked "Go to the second page"       /second  Second page
6. went Back, under a second after 4     /first   First page, waiting
   console warning: Hologram: dropped an action dispatched on a page that has been left: :finish
7. stayed 5 seconds                      /first   First page, waiting

Reproduced: the page Back brought back still says "waiting". Its delayed action never ran, as it did in step 3.
```

The warning comes about 3 seconds after step 4, with the first page already back on screen.

I ran the steps with `repro.mjs` only (headless Chrome 158 on macOS), not by hand in a windowed browser.

---




# Hologram Skeleton

This repository contains a bare-bones skeleton application for the Hologram web framework, built on top of Phoenix. It provides a minimal starting point for:

- Experimenting with Hologram
- Reproducing issues for bug reports
- Learning the basics of Hologram development
- Creating new Hologram applications

## Getting Started

To start your Hologram application:

1. Clone this repository
   ```bash
   git clone https://github.com/bartblast/hologram_skeleton.git
   cd hologram_skeleton
   ```

2. Install dependencies
   ```bash
   mix setup
   ```

3. Start the Phoenix server
   ```bash
   mix phx.server
   ```

Now you can visit [`localhost:4000`](http://localhost:4000) from your browser to see the Hologram application running.

## File Organization

Hologram follows a convention of placing page and component files in the `app` directory. However, you can place your files in any directory that is compiled by the Elixir compiler, such as the `lib` directory.

## Database Configuration

To enable database functionality, uncomment the `HologramSkeleton.Repo` line in `lib/hologram_skeleton/application.ex`:

```elixir
children = [
  HologramSkeletonWeb.Telemetry,
  HologramSkeleton.Repo,  # Uncomment this line
  # ...
]
```

## Learn More

Visit the official Hologram website at [https://hologram.page](https://hologram.page) for comprehensive documentation and guides.

## License

This project is licensed under the same license as Hologram itself.
