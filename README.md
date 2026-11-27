# Reproduction: `CallGraph.patch/3` loses calls between modules edited in the same build

For [bartblast/hologram#1927](https://github.com/bartblast/hologram/issues/1927), on Hologram 0.12.10. The rest of this branch is the Hologram skeleton app; its own README follows below.

After a build in which modules that call each other were edited, the call graph can lack some of the calls between them. The functions they lead to are then left out of the page's bundle, and the browser raises `UndefinedFunctionError` for a function that exists.

## What this branch adds

| File | What it is |
|---|---|
| `app/repro_page.ex` | A page at `/repro`. Its button runs `Pipeline.run(0)` in the browser and shows the result, `80200`. |
| `app/repro/pipeline.ex` | `Pipeline.run/1` calls the 400 functions of `Steps`, one after the other. |
| `app/repro/steps.ex` | 400 one-line functions. Only `Pipeline.run/1` calls them. |
| `repro.sh` | Edits the three files, builds, and checks the saved call graph. Repeats until a build has lost a call. |
| `check_graph.exs` | Lists the calls that the code of the app's modules makes and the saved call graph does not hold. |
| `patch_race.exs` | Runs `CallGraph.patch/3` alone, 100 times, on the saved call graph. |

Also changed: the Hologram dependency is 0.12.10, and the dev port can be set with `PORT` (`config/dev.exs`).

The two modules are long on purpose. The longer the patch of a module takes, the more often the patch tasks of two modules overlap. In the app where I found this, the modules were ordinary ones, and 4 of 50 edited builds lost a call.

## Steps

1. Get the dependencies:

   ```
   mix deps.get
   ```

2. Run the script. It builds once, then edits the three files (a comment line at the top, added or taken away) and builds again, up to 30 times:

   ```
   ./repro.sh
   ```

   On my machine the first edited build already loses calls:

   ```
   first build
   build 1: 5 modules; calls missing from the saved graph: 59
     {HologramSkeleton.Repro.Pipeline, :run, 1} -> {HologramSkeleton.Repro.Steps, :step_247, 1}
     {HologramSkeleton.Repro.Pipeline, :run, 1} -> {HologramSkeleton.Repro.Steps, :step_362, 1}
     ...

   The saved call graph is broken, and so is the page's bundle.
   Start the app (mix holo), open /repro and click the button.
   ```

3. Start the app and open [`localhost:4000/repro`](http://localhost:4000/repro):

   ```
   mix holo
   ```

   Click the button. The result stays "not run yet", and the browser console has:

   ```
   ** (UndefinedFunctionError) function HologramSkeleton.Repro.Steps.step_386/1 is undefined or private
       (hologram_skeleton 0.1.0) app/repro/pipeline.ex:392: HologramSkeleton.Repro.Pipeline.run/1
       (hologram_skeleton 0.1.0) app/repro_page.ex:21: HologramSkeleton.ReproPage.action/3
   ```

   Stopping and starting the app does not help: nothing changed, so nothing is built.

4. To repair it, stop the app, delete the saved call graph and the record of the last build's inputs, and start it again:

   ```
   rm _build/dev/lib/hologram/priv/call_graph.bin _build/dev/lib/hologram/priv/compile_inputs.bin
   mix holo
   ```

   The button now shows `80200`.

`git checkout app` puts the three files back as they were.

## How often

Edited builds that lost a call, of 12, by the number of schedulers online (`ELIXIR_ERL_OPTIONS="+S 4:4" ./repro.sh` runs with 4). A lost call was repaired before the next build.

| Schedulers | Builds that lost a call |
|---|---|
| 12 | 12 of 12 |
| 8 | 12 of 12 |
| 4 | 6 of 12 |
| 2 | 1 of 12 |
| 1 | 0 of 12 |

`Hologram.Commons.TaskUtils.map_concurrently/3` runs as many tasks at a time as there are schedulers online, so with one online the modules are patched one after the other.

## The patch alone

`patch_race.exs` loads the saved call graph, tells `CallGraph.patch/3` that some modules were edited (nothing was), and counts the calls between those modules that are missing afterwards. It does that 100 times. What it compares with is the same patch done with one scheduler online.

```
HOLOGRAM_START=1 mix compile
mix run --no-start patch_race.exs
```

With no arguments it marks the app's own modules as edited. With arguments it marks those modules, for example standard library ones:

```
mix run --no-start patch_race.exs Enum List Keyword Map String Access Kernel Integer Enumerable Enumerable.List Enumerable.Map Collectable Collectable.List Collectable.Map String.Chars Inspect.Algebra MapSet Range Tuple
```

Patches that lost a call, of 100:

| Modules marked as edited | 12 schedulers | 4 | 2 | 1 |
|---|---|---|---|---|
| The app's 5 modules (401 calls between them) | 43 | 32 | 68 | 0 |
| 17 standard library modules (267 calls between them) | 44 and 61 (two runs) | 38 | 1 | 0 |

The numbers move from run to run. Two of the 19 names in the command are not in this app's call graph, so 17 modules are patched.

## Where it was measured

macOS 15.7.9, Apple M3 Pro (12 cores), Elixir 1.20.5, Erlang/OTP 29, Node.js 26.13.1, Chrome 158.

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
