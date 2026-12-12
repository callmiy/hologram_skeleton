defmodule HologramSkeleton.PlainLayout do
  use Hologram.Component

  # As HologramSkeleton.DefaultLayout, but with no stylesheet.
  def template do
    ~HOLO"""
    <!DOCTYPE html>
    <html>
      <head>
        <title>Hologram Skeleton</title>
        <Hologram.UI.Runtime />
      </head>
      <body>
        <slot />
      </body>
    </html>
    """
  end
end
