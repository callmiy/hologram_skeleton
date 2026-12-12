# Reproduction: a CSS change that reaches a tab before its first render leaves a stylesheet link Hologram never removes

For [bartblast/hologram#2243](https://github.com/bartblast/hologram/issues/2243), on Hologram 0.13.0. The rest of this branch is the Hologram skeleton app; its own README follows below.

A page's first render in the browser waits for an animation frame, and the tab's stream to the server opens before it. A tab in the background gets no animation frame, so its first render waits until the tab is shown. When a stylesheet changes in that time, live reload loads it afresh and gives the stylesheet's `<link>` the fresh URL. The first render then finds no link with the URL the template has, so it takes that link for a node it did not render, leaves it, and adds a link of its own.

From then on the document has two links to the stylesheet, and Hologram removes only its own. After a link to a page whose layout has no stylesheet, the first one is still there and still styles the page.

## What this branch adds

- `priv/static/css/page.css`: a green background and a green heading. `app/default_layout.ex` links it.
- `app/home_page.ex`: the home page, with a plain link to itself (to open it in a background tab) and a `Link` to `/plain`.
- `app/plain_layout.ex` and `app/plain_page.ex`: a page at `/plain` whose layout links no stylesheet.
- `repro.mjs`: runs the steps below in headless Chrome and prints the stylesheet links at each step.

Also changed:

- Hologram is 0.13.0, with the dependency updates it needs (`mix deps.update --all`).
- `css` is among the static paths (`lib/hologram_skeleton_web.ex`), and the dev port can be set with `PORT` (`config/dev.exs`).
- `css` is out of Phoenix's live reload patterns (`config/dev.exs`), so that only Hologram's live reload acts on the stylesheet. With it left in, Phoenix's reloader replaces the link before the first render as well, and the home page also ends with two links (I did not go on to `/plain` that way).

## Steps

1. Get the dependencies and start the app:

   ```
   mix deps.get
   mix holo
   ```

2. In another terminal, run the script (Node.js 22 or later, and Chrome; `PORT` and `CHROME_PATH` are read):

   ```
   node repro.mjs
   ```

What it prints:

```
Chrome/158.0.8127.109, the app at http://localhost:4000

A tab in the background until the CSS file has changed
  1. the home page has loaded
     {"tab":"hidden","firstRenderDone":false,"stylesheetLinks":["/css/page.css"],"bodyBackground":"rgb(232, 245, 233)"}
  2. the CSS file has changed, and live reload has loaded it afresh
     {"tab":"hidden","firstRenderDone":false,"stylesheetLinks":["http://localhost:4000/css/page.css?_hologram_css=1797090065438-1"],"bodyBackground":"rgb(232, 245, 233)"}
  3. the tab has come to the front
     {"tab":"visible","firstRenderDone":true,"stylesheetLinks":["http://localhost:4000/css/page.css?_hologram_css=1797090065438-1","/css/page.css"],"bodyBackground":"rgb(232, 245, 233)"}
  4. the page whose layout links no stylesheet, reached by its link
     {"tab":"visible","firstRenderDone":true,"stylesheetLinks":["http://localhost:4000/css/page.css?_hologram_css=1797090065438-1"],"bodyBackground":"rgb(232, 245, 233)"}

A tab in front all along
  1. the home page has loaded
     {"tab":"visible","firstRenderDone":true,"stylesheetLinks":["/css/page.css"],"bodyBackground":"rgb(232, 245, 233)"}
  2. the CSS file has changed, and live reload has loaded it afresh
     {"tab":"visible","firstRenderDone":true,"stylesheetLinks":["http://localhost:4000/css/page.css?_hologram_css=1797090070563-1"],"bodyBackground":"rgb(232, 245, 233)"}
  3. the page whose layout links no stylesheet, reached by its link
     {"tab":"visible","firstRenderDone":true,"stylesheetLinks":[],"bodyBackground":"rgba(0, 0, 0, 0)"}

Reproduced: the page whose layout links no stylesheet still has ["http://localhost:4000/css/page.css?_hologram_css=1797090065438-1"].
```

Expected: the first tab ends as the second does. `/plain` has no stylesheet link and no background.

## The same steps by hand

These are what the script does. I ran them through the script only, in headless Chrome, where the first tab is one created in the background.

1. Open [`localhost:4000`](http://localhost:4000).
2. Cmd-click (Ctrl-click on Windows and Linux) "This page again". It opens in a background tab. Stay on the first tab.
3. In `priv/static/css/page.css`, change `#1b5e20` to `#b71c1c` and save.
4. Go to the background tab. The heading is dark red, so the change arrived. In the Elements panel, `<head>` has two stylesheet links: `…/css/page.css?_hologram_css=…` and `/css/page.css`.
5. Click "To the page whose layout links no stylesheet".

What happens: the page is still green, and the `?_hologram_css=` link is still in `<head>`. In a tab that was in front all along, steps 3 and 5 end with an unstyled page.

## Where it was run

Chrome 158 in its new headless mode, driven over the DevTools protocol by `repro.mjs`. macOS 15.8.3, Elixir 1.20.5, Erlang/OTP 29, Node.js 26.13.1 (for the script only).

## Cause

Three places in `assets/js` of 0.13.0, as far as I can read them:

1. `hologram.mjs`: `#mountPage` leaves the page's first render to `window.requestAnimationFrame`, and its caller opens the stream as soon as `#mountPage` returns (`Sse.start()`). So the stream is open before the first render, and a hidden tab, which runs no animation frame, stays that way until it is shown.
2. `live_reload.mjs`, `#swapStylesheet`: a CSS change ends with `link.href = freshUrl`. Its comment says why that is safe after a render: the virtual DOM "patches attributes from vnode to vnode, so a later render with the same URL leaves the fresh one in place".
3. `vdom.mjs`, `#correspondsTo`: the first render has no earlier vnode. It pairs a rendered link with a link of the document only when their resource keys are equal, and a link's key is its `href`. The swapped link has another `href`, so it is not paired, and since 0.13.0 a node of `<head>` that Hologram did not render is left alone.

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
