# Reproduction: `-/1` returns a float zero unchanged on the client

For [bartblast/hologram#1928](https://github.com/bartblast/hologram/issues/1928), on Hologram 0.12.10. The rest of this branch is the Hologram skeleton app; its own README follows below.

On the BEAM, `-a` flips the sign of a float zero. In the browser it returns the zero as it is. So the same function gives different floats on the server and on the client.

## What this branch adds

`app/negate_page.ex`: a page at `/negate`. It works out `-(0.0)` and `-(-0.0)` twice with the same function: on the server in `init/3`, and in the browser when the button is clicked.

Also changed: the Hologram dependency is 0.12.10, and the dev port can be set with `PORT` (`config/dev.exs`).

## Steps

1. Get the dependencies and start the app:

   ```
   mix deps.get
   mix holo
   ```

2. Open [`localhost:4000/negate`](http://localhost:4000/negate). The first line is the server's result.

3. Click the button. The second line is the browser's result.

What the page then shows:

```
-(0.0) = -0.0; -(-0.0) = 0.0
-(0.0) = 0.0; -(-0.0) = -0.0
```

Expected: the second line is the same as the first.

## Where it was run

The same two lines in Chrome 158, Firefox 159 and WebKit (the engine of Safari 27.2), each headless through Playwright. macOS 15.7.9, Elixir 1.20.5, Erlang/OTP 29, Node.js 26.13.1.

## Cause

The shortcut for zero in `assets/js/erlang/erlang.mjs`:

```js
"-/1": (number) => {
  if (!Type.isNumber(number)) {
    Interpreter.raiseBifError("badarith", "erlang", "-", [number]);
  }

  return number.value == 0 ? number : Type[number.type](-number.value);
},
```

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
