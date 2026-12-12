defmodule HologramSkeleton.HomePage do
  use Hologram.Page

  alias Hologram.UI.Link

  route "/"

  layout HologramSkeleton.DefaultLayout

  def template do
    ~HOLO"""
    <h1>Hello from Hologram!</h1>
    <p><a href="/">This page again</a> (Cmd-click or Ctrl-click it to open it in a background tab)</p>
    <p><Link to={HologramSkeleton.PlainPage}>To the page whose layout links no stylesheet</Link></p>
    """
  end
end
