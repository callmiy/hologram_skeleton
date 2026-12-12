defmodule HologramSkeleton.PlainPage do
  use Hologram.Page

  route "/plain"

  layout HologramSkeleton.PlainLayout

  def template do
    ~HOLO"<h1>A page whose layout links no stylesheet</h1>"
  end
end
