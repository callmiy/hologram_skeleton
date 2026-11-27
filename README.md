# Reproduction: `div/2` is wrong on the client for integers above 2^53

For [bartblast/hologram#1936](https://github.com/bartblast/hologram/issues/1936), on Hologram 0.12.10. The rest of this branch is the Hologram skeleton app; its own README follows below.

On the BEAM, `div/2` is exact for integers of any size. In the browser it divides as JavaScript numbers, which hold whole numbers exactly only up to 2^53. So the same function gives different integers on the server and on the client, and so do `Integer.floor_div/2` and `Float.round/2`, which call it.

## What this branch adds

`app/div_page.ex`: a page at `/div`. It works out `div(9007199254740993, 3)`, `Integer.floor_div(9007199254740993, 3)`, `rem(9007199254740993, 3)` and `Float.round(894409892244004.25, 2)` twice with the same function: on the server in `init/3`, and in the browser when the button is clicked.

Also changed: the Hologram dependency is 0.12.10, and the dev port can be set with `PORT` (`config/dev.exs`).

## Steps

1. Get the dependencies and start the app:

   ```
   mix deps.get
   mix holo
   ```

2. Open [`localhost:4000/div`](http://localhost:4000/div). The first line is the server's result.

3. Click the button. The second line is the browser's result.

What the page then shows:

```
div = 3002399751580331; floor_div = 3002399751580331; rem = 0; round = 894409892244004.2; round is the float itself = true
div = 3002399751580330; floor_div = 3002399751580330; rem = 0; round = 894409892244004.4; round is the float itself = false
```

Expected: the second line is the same as the first. (A float is printed in its shortest form: `…004.2` is `894409892244004.25`, and `…004.4` is `894409892244004.375`, the float after it.)

## Where it was run

The same two lines in Chrome 158, Firefox 159 and WebKit (the engine of Safari 27.2), each headless through Playwright. macOS 15.7.9, Elixir 1.20.5, Erlang/OTP 29, Node.js 26.13.1.

## Cause

`assets/js/erlang/erlang.mjs`:

```js
"div/2": (integer1, integer2) => {
  ...
  // TODO: support integers outside Number range
  return Type.integer(
    Math.trunc(Number(integer1.value) / Number(integer2.value)),
  );
},
```

`BigInt` division truncates toward zero as `div/2` does, so `integer1.value / integer2.value` would be exact, the way `rem/2` already uses `%`.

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
