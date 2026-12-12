# Reproduction: after Back, a page left with `put_page` goes to that page again on its next action

For [bartblast/hologram#2247](https://github.com/bartblast/hologram/issues/2247), on Hologram 0.13.0. The rest of this branch is the Hologram skeleton app; its own README follows below.

An action that navigates with `put_page` leaves `next_page` set on the component Hologram stores. Back brings the page back with that component, so its next action, whatever it puts, goes to the same page again.

## What this branch adds

- `app/first_page.ex`: a page at `/first` with a count, an "Add one" button (its action calls `put_state` only) and a "Go to the second page" button (its action calls `put_page`).
- `app/second_page.ex`: a page at `/second`.
- `repro.mjs`: runs the steps below in headless Chrome and prints where the browser is after each.

Also changed: Hologram is 0.13.0, with the dependency updates it needs (`mix deps.update --all`), and the dev port can be set with `PORT` (`config/dev.exs`).

## Steps

1. Get the dependencies and start the app:

   ```
   mix deps.get
   mix holo
   ```

2. Open [`localhost:4000/first`](http://localhost:4000/first).
3. Click "Add one". The count is 1.
4. Click "Go to the second page".
5. Press the browser's Back button. The first page is back, with the count at 1.
6. Click "Add one".

The browser goes to the second page. Expected: the count goes to 2, and the browser stays on `/first`.

`repro.mjs` runs the same steps in headless Chrome (Node 22 or later, no dependency; `CHROME_PATH` names another Chrome, `PORT` another port):

```
node repro.mjs
```

```
1. opened /first                   /first   First page, count 0
2. clicked "Add one"               /first   First page, count 1
3. clicked "Go to the second page" /second  Second page
4. went Back                       /first   First page, count 1
5. clicked "Add one" again         /second  Second page

Reproduced: "Add one" went to the second page again, as "Go to the second page" did in step 3.
```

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
