defmodule HologramSkeleton.DefaultLayout do
  use Hologram.Component
  
  def template do
    ~HOLO"""
    <!DOCTYPE html>
    <html>
      <head>
        <title>Hologram Skeleton</title>
        <link rel="stylesheet" href="/css/page.css" />
        <Hologram.UI.Runtime />
      </head>
      <body>
        <slot />
      </body>
    </html>
    """
  end
end
