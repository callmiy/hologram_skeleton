defmodule HologramSkeleton.SecondPage do
  use Hologram.Page

  route "/second"

  layout HologramSkeleton.DefaultLayout

  def template do
    ~HOLO"""
    <h1>Second page</h1>
    <p>Press the browser's Back button.</p>
    """
  end
end
