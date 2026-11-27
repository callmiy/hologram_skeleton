# Reproduction: a wide big-endian integer segment is built wrong on the client for a small value

For [bartblast/hologram#1937](https://github.com/bartblast/hologram/issues/1937), on Hologram 0.12.10. The rest of this branch is the Hologram skeleton app; its own README follows below.

On the BEAM, `<<1::64>>` is seven zero bytes and then a 1. In the browser the 1 is the fourth byte: a big-endian integer segment wider than 32 bits puts a value under 2^32 in its first four bytes, not its last. So the same function gives different bits on the server and on the client.

## What this branch adds

`app/bits_page.ex`: a page at `/bits`. It builds `<<1::64>>`, `<<1::40>>`, `<<1::32>>`, `<<1::little-64>>` and the float `<<0::1, 1023::11, 1::52>>` twice with the same function: on the server in `init/3`, and in the browser when the button is clicked. The values come in as function arguments.

Also changed: the Hologram dependency is 0.12.10, and the dev port can be set with `PORT` (`config/dev.exs`).

## Steps

1. Get the dependencies and start the app:

   ```
   mix deps.get
   mix holo
   ```

2. Open [`localhost:4000/bits`](http://localhost:4000/bits). The first line is the server's result.

3. Click the button. The second line is the browser's result.

What the page then shows:

```
64 bits = 0,0,0,0,0,0,0,1; 40 bits = 0,0,0,0,1; 32 bits = 0,0,0,1; little 64 bits = 1,0,0,0,0,0,0,0; float = 1.0000000000000002
64 bits = 0,0,0,1,0,0,0,0; 40 bits = 0,0,0,1,0; 32 bits = 0,0,0,1; little 64 bits = 1,0,0,0,0,0,0,0; float = 1.0000000002328306
```

Expected: the second line is the same as the first. The 32-bit and the little-endian segments are already right.

## Where it was run

The same two lines in Chrome 158, Firefox 159 and WebKit (the engine of Safari 27.2), each headless through Playwright. macOS 15.7.9, Elixir 1.20.5, Erlang/OTP 29, Node.js 26.13.1.

## Cause

`#fromSegmentWithIntegerWithinNumberRangeValue` in `assets/js/bitstring.mjs`. For a value under 2^32 the big-endian branch works in a 32-bit integer and assumes the segment is no wider:

```js
const totalBitsInInteger = 32;

// Calculate shift to align with MSB
const initialShift = totalBitsInInteger - bitCount;

let shiftedValue =
  initialShift > 0 ? numberValue << initialShift : numberValue;

// For complete bytes
for (let i = 0; i < completeBytes; i++) {
  bytesArray[i] = (shiftedValue >>> (totalBitsInInteger - 8)) & 0xff;
  shiftedValue = shiftedValue << 8;
}
```

For a 64-bit segment `initialShift` is -32, so the value is not shifted, and the loop writes its four bytes first and zeros after.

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
